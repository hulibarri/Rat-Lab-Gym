'use strict';
/* RatLab Gym sync. The save server speaks GitHub's contents protocol.
   Only this app’s preferences are changed. Leave the shared RatLab key intact. */
window.GymSync = function GymSync({ get, apply, notify = () => {} }) {
  const root = 'https://saves.ratlabgolf.com/repos/hulibarri/Rat-lab-saves';
  const path = '/contents/rat-lab-gym.json';
  const shared = 'ratlab.cloud.key', override = 'ratlab.cloud.key.gym';
  const checkpoint = 'ratlab.cloud.base.gym', lastSync = 'ratlab.cloud.at.gym';
  const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const fail = message => { throw new Error(message); };
  function store(k, value) {
    try { localStorage.setItem(k, value); }
    catch { fail('Device storage unavailable. Export a backup and free space.'); }
  }
  const token = () => read(override) ?? read(shared) ?? '';
  let key = token(), base;
  try { base = JSON.parse(read(checkpoint)); } catch {}
  if (!base || typeof base.sha !== 'string' || !Number.isFinite(base.stamp)) base = null;
  let at = Number(read(lastSync)) || 0, state = 'local', message = 'On this device';
  let job, timer, clash, started = false, dirty = false, delay = 5000;
  const status = () => ({ state, message, at, connected: !!key, remote: clash?.data || null });
  function show(s, msg) {
    state = s;
    message = msg;
    notify();
  }
  function stop() {
    clearTimeout(timer);
    job?.controller.abort();
    job = null;
    clash = null;
  }
  function schedule(ms) {
    clearTimeout(timer);
    timer = setTimeout(sync, ms);
  }
  function changed() {
    dirty = true;
    if (!key || clash) return;
    if (job) { job.edited = true; return; }
    show('pending', 'Waiting to sync');
    schedule(1800);
  }

  const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const valid = d => isObject(d) && isObject(d.hist)
    && Object.values(d.hist).every(entries => Array.isArray(entries) &&
      entries.every(x => isObject(x) && Array.isArray(x.sets) && x.sets.every(isObject)))
    && [d.sessions, d.chs, d.bw ?? []].every(list => Array.isArray(list) && list.every(isObject))
    && (d.draft == null || isObject(d.draft))
    && Number.isFinite(d.savedAt ?? 0);
  function snapshot() {
    const { tab, summary, liftSel, ...data } = get();
    if (!valid(data)) fail('Check the local backup before syncing.');
    return data;
  }
  function encode(data) {
    const text = JSON.stringify(data);
    if (text.length > 1900000) throw 413;
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 32768)
      binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(binary);
  }
  function decode(file) {
    try {
      const binary = atob(file.content);
      const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0));
      const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes), (k, v) => {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') throw new Error();
        return v;
      });
      if (valid(data) && typeof file.sha === 'string' && file.sha) return { sha: file.sha, data };
    } catch {}
    fail('Cloud save unreadable. Both copies are unchanged.');
  }
  function empty(d) {
    return !d.savedAt && !d.sessions.length && !d.chs.length && !d.bw?.length &&
      !Object.keys(d.hist).length && !d.draft && !d.legacyDraft;
  }
  function history(d) {
    return JSON.stringify([d.hist, d.sessions, d.chs, d.bw || [], d.legacyDraft || d.draft || null]);
  }

  async function request(task, url, body) {
    const signal = task.controller.signal;
    const r = await fetch(root + url, {
      method: body ? 'PUT' : 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error',
      headers: { Authorization: 'Bearer ' + task.key, Accept: 'application/json',
        ...(body && { 'Content-Type': 'application/json' }) },
      body, signal, keepalive: !!body && body.length < 60000
    });
    if (!r.ok) throw r.status;
    return r.json().catch(() => fail('Unexpected reply from cloud storage. Try again.'));
  }
  async function pull(task) {
    try { return decode(await request(task, path)); }
    catch (error) {
      if (error !== 404) throw error;
      // A missing file is trustworthy only if the account itself is accessible.
      const account = await request(task, '');
      if (account.full_name !== 'hulibarri/Rat-lab-saves') throw 403;
      return { sha: null, data: null };
    }
  }

  function complete(sha, stamp) {
    const record = { sha, stamp: stamp || 0 };
    store(checkpoint, JSON.stringify(record));
    base = record;
    at = Date.now();
    store(lastSync, String(at));
    dirty = job.edited;
    clash = null;
    delay = 5000;
    show(dirty ? 'pending' : 'ok', dirty ? 'Waiting to sync' : 'Synced');
  }
  function conflict(copy) {
    if (!copy.data) fail('Cloud copy disappeared. Check your backup before syncing.');
    clash = copy;
    show('conflict', 'Two versions found. Choose which copy to keep.');
  }
  async function exchange(task, choice) {
    const remote = await pull(task);
    if (job !== task) return;
    if (task.connecting) {
      store(override, task.key);
      key = task.key;
    }
    const local = snapshot(), other = remote.data;
    const same = base && remote.sha === base.sha;
    const edited = dirty || !base || (local.savedAt || 0) !== base.stamp;
    if (choice) {
      // Consent was for the two versions on screen at the time of the decision.
      if (remote.sha !== clash?.sha || task.edited) return conflict(remote);
    } else {
      if (!other && base) return conflict(remote);
      if (other && (JSON.stringify(other) === JSON.stringify(local) ||
        (same && !edited) ||
        (!base && local.savedAt && local.savedAt === other.savedAt && history(local) === history(other)))) {
        task.edited = false;
        return complete(remote.sha, local.savedAt);
      }
      // Safari can evict the workout file while retaining sync metadata.
      // A pristine device should never replace a populated cloud record.
      if (other && empty(local) && !empty(other)) choice = 'remote';
      else if (other && !same) {
        if (edited && !empty(local)) return conflict(remote);
        choice = 'remote';
      }
    }
    if (choice === 'remote') {
      try {
        if (apply(other) === false) throw new Error();
      } catch { fail('Could not load that save. Check your device storage and backup.'); }
      task.edited = false;
      return complete(remote.sha, snapshot().savedAt);
    }
    // Capture the exact revision sent. Edits during PUT will run another pass.
    task.edited = false;
    const body = JSON.stringify({ message: 'RatLab Gym save', content: encode(local),
      ...(remote.sha && { sha: remote.sha }) });
    try {
      const response = await request(task, path, body);
      if (job !== task) return;
      const sha = response?.content?.sha;
      if (typeof sha !== 'string' || !sha) fail('Save unconfirmed. Sync again to verify.');
      complete(sha, local.savedAt);
    } catch (err) {
      if (![409, 422].includes(err)) throw err;
      // Never replace a newer cloud version by blindly retrying its new SHA.
      const latest = await pull(task);
      if (job === task) conflict(latest);
    }
  }
  async function run(candidate, choice) {
    clearTimeout(timer);
    const task = { key: candidate || key, connecting: !!candidate,
      controller: new AbortController(), edited: false };
    job = task;
    const timeout = setTimeout(() => task.controller.abort(), 20000);
    show('syncing', 'Syncing…');
    try { await exchange(task, choice); }
    catch (err) {
      if (job !== task) return;
      const retry = err instanceof TypeError || err?.name === 'AbortError' || err === 429 || err >= 500;
      const text = {
        401: 'Key rejected. Check your RatLab save key.',
        403: 'This key cannot access RatLab saves.',
        404: 'RatLab saves could not be reached.',
        413: 'Cloud storage limit reached. Export your backup.'
      }[err];
      if (clash) show('conflict', 'Sync failed. Both versions need review.');
      else if (retry && key && task.key === key) {
        show('pending', 'Cloud unavailable. Will retry.');
        schedule(delay);
        delay = Math.min(120000, delay * 2);
      } else show('error', text || (retry ? 'Connection failed. Try again.' : err?.message || 'Could not sync.'));
    } finally {
      clearTimeout(timeout);
      if (job === task) {
        job = null;
        if (task.edited && key && !clash && state === 'pending') schedule(1000);
      }
    }
  }
  function sync() {
    if (job) return job.promise;
    if (!key || clash) return Promise.resolve();
    const task = run();
    job.promise = task;
    return task;
  }
  function connect(value) {
    const candidate = String(value || '').trim();
    if (!/^(github_pat_|ghp_)[a-zA-Z0-9_]{16,}$/.test(candidate)) {
      if (!job && !clash) show('error', 'Enter a valid RatLab save key.');
      return Promise.resolve();
    }
    stop();
    const task = run(candidate);
    job.promise = task;
    return task;
  }
  function disconnect() {
    stop();
    key = '';
    try { store(override, ''); show('local', 'On this device'); }
    catch { show('error', 'Sync paused. Device storage blocked disconnect on restart.'); }
  }
  function resolve(choice) {
    if (!clash || job || !['local', 'remote'].includes(choice)) return Promise.resolve();
    const task = run(undefined, choice);
    job.promise = task;
    return task;
  }
  function start() {
    if (!started) {
      started = true;
      window.addEventListener('online', sync);
      window.addEventListener('pagehide', () => { if (dirty) sync(); });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' || dirty) sync();
      });
      window.addEventListener('storage', event => {
        if (event.key === override || event.key === shared || event.key === null) {
          if (token() === key) return;
          stop();
          key = token();
          if (key) sync(); else show('local', 'On this device');
        }
      });
    }
    return sync();
  }
  return { start, changed, sync, connect, disconnect, resolve, status };
};
