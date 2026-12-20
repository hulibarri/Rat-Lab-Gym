import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createApi } from './account-api.mjs';

const db = new PGlite();
const schema = await readFile(new URL('./account-schema.sql', import.meta.url), 'utf8');
await db.exec(schema);
await db.exec(schema);
after(() => db.close());

const origin = 'https://hulibarri.github.io';
const authBase = 'https://auth.invalid/db/auth/';
const host = 'https://gym.invalid';
const email = 'alice@example.invalid';
const otp = '012345';
const makeRequest = (path, { method = 'GET', body, token, from = origin, headers = {} } = {}) =>
  new Request(host + path, { method, headers: {
    ...(from && { origin: from }),
    ...(body !== undefined && { 'content-type': 'application/json' }),
    ...(token && { authorization: 'Bearer ' + token }), ...headers
  }, body: typeof body === 'string' ? body : JSON.stringify(body) });

const calls = [];
const fakeAuth = async (url, opts) => {
  calls.push({ url, ...opts });
  if (url.endsWith('/sign-out')) return Response.json({ success: true });
  const { email } = JSON.parse(opts.body);
  const headers = new Headers();
  headers.append('Set-Cookie', 'opaque=provider_session; HttpOnly; Secure; Path=/');
  headers.append('Set-Cookie', 'second=provider_value; HttpOnly; Path=/');
  return Response.json({
    token: 'not-a-gym-token',
    user: { email, emailVerified: true, id: email.split('@')[0] }
  }, { headers });
};
const api = createApi({ db, authBase, fetchAuth: fakeAuth });
const login = async (address = email) => {
  const r = await api(makeRequest('/verify', { method: 'POST', body: { email: address, otp } }));
  assert.equal(r.status, 200);
  return r.json();
};
const backup = {
  unit: 'lb', gymVersion: 2, savedAt: 8, hist: { row: [{ d: '2026-12-01', sets: [{ load: 12 }] }] },
  sessions: [{ d: '2026-12-01' }], chs: [{ d: '2026-12-01', v: 97.4 }], bw: [],
  draft: { day: 'A', unit: 'lb', eq: {}, items: [{ id: 'row', sets: [{}] }] }
};
const put = (s, revision, data = backup, account = s.account) =>
  api(makeRequest('/progress', { method: 'PUT', token: s.token, body: { account, revision, data } }));
const get = s => api(makeRequest('/progress', { token: s.token }));

test('CORS only allows the configured origin, no caching or credentialed browser requests', async () => {
  for (const from of ['', 'null', origin + '.other', 'https://other.invalid']) {
    const bad = await api(makeRequest('/verify', { method: 'OPTIONS', from }));
    assert.equal(bad.status, 403);
    assert.equal(bad.headers.has('access-control-allow-origin'), false);
    assert.equal(bad.headers.get('cache-control'), 'no-store');
  }
  const r = await api(makeRequest('/progress', { method: 'OPTIONS' }));
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), origin);
  assert.equal(r.headers.get('access-control-allow-methods'), 'GET, PUT');
  assert.equal(r.headers.get('access-control-allow-credentials'), null);
  assert.equal((await api(makeRequest('/send'))).status, 404);
  assert.equal((await api(makeRequest('/verify'))).status, 405);
  assert.equal((await api(makeRequest('/progress'))).status, 401);
  assert.equal((await api(makeRequest('/logout', { method: 'POST' }))).status, 401);
  assert.equal(calls.length, 0);
});

test('verification creates a hashed session for no longer than 24 hours; retires provider cookies', async () => {
  const response = await api(makeRequest('/verify', { method: 'POST',
    body: { email: ' ALICE@example.invalid ', otp, id: 'bob' }, headers: { cookie: 'untrusted=ignore' } }));
  const s = await response.json();
  assert.equal(response.headers.has('set-cookie'), false);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(s.account, 'alice');
  assert.deepEqual(Object.keys(s).sort(), ['account', 'email', 'token']);
  assert.match(s.token, /^[\w-]{43}$/);
  assert.equal(calls[0].url, authBase + 'sign-in/email-otp');
  assert.equal(calls[0].redirect, 'error');
  assert.equal(calls[0].headers.origin, origin);
  assert.equal(calls[0].headers.cookie, undefined);
  assert.deepEqual(JSON.parse(calls[0].body), { email, otp });
  assert.equal(calls[1].url, authBase + 'sign-out');
  assert.equal(calls[1].redirect, 'error');
  assert.equal(calls[1].headers.cookie, 'opaque=provider_session; second=provider_value');
  const { rows } = await db.query('SELECT * FROM ratlab_gym_private.gym_sessions');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].token_hash, createHash('sha256').update(s.token).digest('hex'));
  assert.equal(JSON.stringify(rows).includes(s.token), false);
  assert.equal(+rows[0].expires_at - +rows[0].created_at, 86_400_000);
  assert.deepEqual(await (await get(s)).json(), { account: 'alice', email, data: null, revision: 0 });
});

test('reject invalid inputs, failed verification, impostors, unverified or missing identities', async () => {
  const req = (body = { email, otp }) => makeRequest('/verify', { method: 'POST', body });
  for (const body of [null, {}, { email, otp: 123456 }, { email, otp: '200' }, { email: null, otp }, '{']) {
    assert.equal((await api(req(body))).status, 400);
  }
  for (const user of [{ email, id: 'a', emailVerified: false }, { email, id: 'a', emailVerified: 'true' },
    { email, emailVerified: true }, { email: 'bob@example.invalid', id: 'b', emailVerified: true }]) {
    const reject = createApi({ db, authBase, fetchAuth: async () => Response.json({ user }) });
    assert.equal((await reject(req())).status, 401);
  }
  for (const [upstream, status] of [[400, 401], [401, 401], [429, 429], [500, 503]]) {
    const reject = createApi({ db, authBase, fetchAuth: async () => Response.json({ email, otp }, { status: upstream }) });
    const r = await reject(req());
    assert.equal(r.status, status);
    assert.deepEqual(await r.json(), { error: status });
  }
  assert.equal((await db.query('SELECT * FROM ratlab_gym_private.gym_sessions')).rows.length, 1);
});

test('concurrent devices race on first save and update, without losing either committed revision', async () => {
  const a = await login(), b = await login();
  assert.notEqual(a.token, b.token);
  assert.equal((await put(a, 2)).status, 409);
  const first = await Promise.all([put(a, 0), put(b, 0)]);
  assert.deepEqual(first.map(r => r.status).sort(), [200, 409]);
  const saved = await (await get(b)).json();
  assert.equal(saved.revision, 1);
  assert.equal(JSON.stringify(saved.data), JSON.stringify(backup));
  const later = await Promise.all([put(a, 1, { ...backup, savedAt: 11 }), put(b, 1, { ...backup, savedAt: 12 })]);
  assert.deepEqual(later.map(r => r.status).sort(), [200, 409]);
  assert.deepEqual(await later.find(r => r.ok).json(), { account: 'alice', revision: 2 });
  assert.equal((await put(a, 1)).status, 409);
  assert.equal((await put(a, 0)).status, 409);
  assert.equal((await (await get(b)).json()).data.savedAt, later[0].ok ? 11 : 12);
});

test('accounts cannot write to or read from another account; logout affects only one token', async () => {
  const a = await login(), b = await login('bob@example.invalid');
  assert.equal((await put(a, 0, backup, b.account)).status, 403);
  assert.equal((await put(b, 2, backup, a.account)).status, 403);
  assert.equal((await (await get(b)).json()).data, null);
  assert.equal((await put(b, 0)).status, 200);
  assert.equal((await api(makeRequest('/logout', { method: 'POST', token: b.token }))).status, 200);
  assert.equal((await get(b)).status, 401);
  assert.equal((await put(b, 1)).status, 401);
  assert.equal((await get(a)).status, 200);
  const b2 = await login('bob@example.invalid');
  assert.equal((await (await get(b2)).json()).revision, 1);
});

test('malformed or oversized saves never replace valid data', async () => {
  const s = await login('test@example.invalid');
  for (const data of [{}, { ...backup, chs: [{ d: '2026-12-01', v: -5 }] },
    { ...backup, sessions: [{}] }, { ...backup, draft: {} }, { ...backup, hist: { key: [{ sets: [{}] }] } },
    { ...backup, ['__proto__']: 1 }, { ...backup, gymVersion: 73 }]) assert.equal((await put(s, 0, data)).status, 400);
  assert.equal((await put(s, -1)).status, 400);
  assert.equal((await put(s, 0, { ...backup, extra: 'é'.repeat(2_000_000) })).status, 413);
  assert.equal((await (await get(s)).json()).revision, 0);
});

test('expired sessions fail closed and are purged on the next successful verification', async () => {
  const s = await login('expiry@example.invalid');
  await db.query("UPDATE ratlab_gym_private.gym_sessions SET created_at=now()-interval '25 hours', expires_at=now()-interval '1 hour' WHERE account='expiry'");
  assert.equal((await get(s)).status, 401);
  assert.equal((await put(s, 0)).status, 401);
  await login();
  assert.equal((await db.query("SELECT * FROM ratlab_gym_private.gym_sessions WHERE account='expiry'")).rows.length, 0);
});
