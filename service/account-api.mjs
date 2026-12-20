import { createHash, randomBytes } from 'node:crypto';
import { Pool } from 'pg';
import { attachDatabasePool } from '@neon/functions';

const MAX_SAVE = 4_000_000;
const routes = { '/verify': ['POST'], '/progress': ['GET', 'PUT'], '/logout': ['POST'] };
const hash = token => createHash('sha256').update(token).digest('hex');
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const dated = x => obj(x) && typeof x.d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(x.d) && Number.isFinite(Date.parse(x.d));
const sets = x => Array.isArray(x.sets) && x.sets.every(obj);

function validBackup(d) {
  if (!obj(d) || !obj(d.hist) || ![undefined, 1, 2].includes(d.gymVersion) ||
      !Number.isFinite(d.savedAt ?? 0) ||
      ![d.sessions, d.chs, d.bw ?? []].every(a => Array.isArray(a) && a.every(dated)) ||
      !d.chs.every(x => Number.isFinite(x.v) && x.v > 0) ||
      !Object.values(d.hist).every(a => Array.isArray(a) && a.every(x => dated(x) && sets(x)))) return false;
  const w = d.draft;
  if (w == null || !d.gymVersion) return w == null || obj(w);
  return obj(w) && ['A', 'B'].includes(w.day) && ['lb', 'kg'].includes(w.unit) &&
    obj(w.eq) && Array.isArray(w.items) && w.items.length > 0 && w.items.every(
      x => obj(x) && typeof x.id === 'string' && x.id.length && sets(x) && x.sets.length);
}

class Failure extends Error {
  constructor(status) { super(); this.status = status; }
}

// Limit the actual stream as well as any declared length.
async function readBody(request, limit) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    throw new Failure(415);
  if (Number(request.headers.get('content-length')) > limit) throw new Failure(413);
  if (!request.body) throw new Failure(400);
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let size = 0, text = '';
    for await (const chunk of request.body) {
      size += chunk.byteLength;
      if (size > limit) throw new Failure(413);
      text += decoder.decode(chunk, { stream: true });
    }
    const value = JSON.parse(text + decoder.decode(), (key, v) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype' ||
          (typeof v === 'number' && !Number.isFinite(v))) throw new Failure(400);
      return v;
    });
    if (!obj(value)) throw new Failure(400);
    return value;
  } catch (err) {
    throw err instanceof Failure ? err : new Failure(400);
  }
}

async function verify({ email, otp }, base, origin, fetchAuth) {
  email = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^@\s\x00-\x1f]+@[^@\s\x00-\x1f]+\.[^@\s\x00-\x1f]+$/.test(email) ||
      typeof otp !== 'string' || !/^\d{6}$/.test(otp)) throw new Failure(400);
  if (!base || new URL(base).protocol !== 'https:') throw new Failure(503);
  const post = (path, body, cookie) => fetchAuth(base.replace(/\/+$/, '') + path, {
    method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(cookie ? 2500 : 10000),
    headers: { origin, 'content-type': 'application/json', ...(cookie && { cookie }) },
    body: JSON.stringify(body)
  });
  const result = await post('/sign-in/email-otp', { email, otp });
  if (result.status === 429) throw new Failure(429);
  if (!result.ok) throw new Failure(result.status >= 500 ? 503 : 401);
  try {
    const { user } = await result.json();
    if (user?.emailVerified !== true || typeof user.email !== 'string' ||
        user.email.trim().toLowerCase() !== email || typeof user.id !== 'string' ||
        !/^[^\s\x00-\x1f]{1,128}$/.test(user.id)) throw new Failure(401);
    return { account: user.id, email };
  } finally {
    // The provider cookie is used only to retire its session, even for a rejected user.
    const cookie = result.headers.getSetCookie().map(s => s.split(';')[0]).join('; ');
    if (cookie) {
      try { await post('/sign-out', {}, cookie); } catch { /* Best effort. */ }
    }
  }
}

async function save(db, digest, { account, revision, data }) {
  if (typeof account !== 'string' || !account.length || account.length > 128 ||
      !Number.isSafeInteger(revision) || revision < 0 || revision > 2147483647 || !validBackup(data))
    throw new Failure(400);
  const json = JSON.stringify(data);
  if (Buffer.byteLength(json) > MAX_SAVE) throw new Failure(413);
  // Lock the session through the write, so a concurrent logout is ordered against it.
  // A stale update can never recreate a missing record or overwrite the latest one.
  const write = revision === 0
    ? `INSERT INTO ratlab_gym_private.gym_progress(account, revision, data)
         SELECT account, 1, $3::json FROM caller WHERE account = $2
         ON CONFLICT (account) DO NOTHING RETURNING revision`
    : `UPDATE ratlab_gym_private.gym_progress AS p
         SET revision = p.revision + 1, data = $3::json, updated_at = now()
         FROM caller WHERE p.account = caller.account AND caller.account = $2 AND p.revision = $4
         RETURNING p.revision`;
  const args = [digest, account, json];
  if (revision > 0) args.push(revision);
  const { rows: [row] } = await db.query(`
    WITH caller AS (
      SELECT account FROM ratlab_gym_private.gym_sessions
      WHERE token_hash = $1 AND expires_at > now() FOR SHARE
    ), saved AS (${write})
    SELECT account, (SELECT revision FROM saved) AS revision FROM caller`, args);
  if (!row) throw new Failure(401);
  if (row.account !== account) throw new Failure(403);
  if (row.revision == null) throw new Failure(409);
  return row;
}

export function createApi({ db, authBase, fetchAuth = fetch, origin = 'https://hulibarri.github.io' }) {
  return async function handle(request) {
    const allowed = request.headers.get('origin') === origin;
    const headers = new Headers({ 'cache-control': 'no-store', vary: 'Origin' });
    if (allowed) headers.set('access-control-allow-origin', origin);
    const reply = (data, status = 200) => Response.json(data, { status, headers });
    const reject = status => reply({ error: status }, status);
    if (!allowed) return reject(403);
    const path = new URL(request.url).pathname;
    const methods = routes[path];
    if (!methods) return reject(404);
    if (request.method === 'OPTIONS') {
      headers.set('access-control-allow-methods', methods.join(', '));
      headers.set('access-control-allow-headers', 'Authorization, Content-Type');
      return new Response(null, { status: 204, headers });
    }
    if (!methods.includes(request.method)) return reject(405);
    if (!db) return reject(503);

    try {
      if (path === '/verify') {
        const { account, email } = await verify(await readBody(request, 2048), authBase, origin, fetchAuth);
        const token = randomBytes(32).toString('base64url');
        await db.query(`
          WITH expired AS (DELETE FROM ratlab_gym_private.gym_sessions WHERE expires_at <= now())
          INSERT INTO ratlab_gym_private.gym_sessions(token_hash, account, email) VALUES ($1,$2,$3)`,
          [hash(token), account, email]);
        return reply({ token, account, email });
      }
      const token = /^Bearer ([a-z0-9_-]{43})$/i.exec(request.headers.get('authorization'))?.[1];
      if (!token) return reject(401);
      const digest = hash(token);
      if (path === '/logout') {
        await db.query('DELETE FROM ratlab_gym_private.gym_sessions WHERE token_hash = $1', [digest]);
        return reply({ ok: true });
      }
      if (request.method === 'PUT') return reply(await save(db, digest, await readBody(request, MAX_SAVE)));
      const { rows: [row] } = await db.query(`
        SELECT s.account, s.email, COALESCE(p.revision, 0) AS revision, p.data
        FROM ratlab_gym_private.gym_sessions s
        LEFT JOIN ratlab_gym_private.gym_progress p ON p.account = s.account
        WHERE s.token_hash = $1 AND s.expires_at > now()`, [digest]);
      return row ? reply(row) : reject(401);
    } catch (err) {
      // Never send provider, database or user data in error messages or logs.
      return reject(err instanceof Failure ? err.status : 503);
    }
  };
}

const db = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 8000 })
  : null;
if (db) attachDatabasePool(db);
export default {fetch:createApi({ db, authBase: process.env.NEON_AUTH_BASE_URL })};
