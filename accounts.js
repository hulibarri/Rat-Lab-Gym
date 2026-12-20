'use strict';
// Only public endpoints belong here. Enable both together after the service is verified.
const gymServices = {auth:'https://ep-tiny-glade-bm3y20jn.neonauth.c-18.us-east-1.aws.neon.tech/neondb/auth',api:'https://br-gentle-feather-bmbfu482-gym.compute.c-18.us-east-1.aws.neon.tech'};
const GymAccounts = (() => {
  const key = 'ratlab.gym.tab.v1';
  const safe = s => JSON.parse(s, (k,v) => {
    if (['__proto__', 'constructor', 'prototype'].includes(k)) throw Error('Invalid backup');
    return v;
  });
  function read() {
    if (!gymServices) return null;
    try {
      const s = safe(sessionStorage.getItem(key));
      if (s && expired(s) && !s.dirty) { sessionStorage.removeItem(key);return null; }
      if (s && typeof s.account === 'string' && s.token && Number.isSafeInteger(s.revision)) return s;
    } catch {}
    return null;
  }
  const persist = s => sessionStorage.setItem(key, JSON.stringify(s));
  const expired = s => s.until <= Date.now();
  async function request(path, session, body, method, signal) {
    const send = path === '/email-otp/send-verification-otp';
    const url = (send ? gymServices.auth : gymServices.api) + path;
    const payload = body ? JSON.stringify(body) : undefined;
    const response = await fetch(url, {
      method: method || (body ? 'POST' : 'GET'), mode: 'cors', credentials: 'omit',
      redirect: 'error', cache: 'no-store', referrerPolicy:'no-referrer',
      headers: {Accept: 'application/json', ...(body && {'Content-Type': 'application/json'}),
        ...(session && {Authorization: 'Bearer ' + session.token})},
      body: payload,
      keepalive: path === '/logout' || (method === 'PUT' && new TextEncoder().encode(payload).length < 60000),
      signal: signal || AbortSignal.timeout(18000)
    });
    if (!response.ok) throw response.status;
    if (response.status === 204) return {};
    return safe(await response.text());
  }
  async function send(email) {
    const answer = await request('/email-otp/send-verification-otp',null,{email,type:'sign-in'});
    if (!answer.success) throw 503;
  }
  function checked(s, r) {
    if (!r || r.account !== s.account || !Number.isSafeInteger(r.revision) || r.revision < 0 ||
        (r.revision === 0 ? r.data !== null : !r.data)) throw 502;
    return r;
  }
  const pull = async s => checked(s,await request('/progress',s));
  const revoke = s => request('/logout',s,{}).catch(()=>{});
  async function login(email, otp, previous, validate) {
    const result = await request('/verify',null,{email,otp});
    if (!result?.account || !result.token || result.email?.toLowerCase() !== email.toLowerCase()) throw 401;
    const account = {account:result.account, token:result.token, email:result.email, until:Date.now()+86400000};
    try {
      if (previous && previous.account !== account.account) throw 403;
      const r = await pull(account);
      const doc = {revision:r.revision,data:validate(r.data),dirty:false,at:Date.now()};
      if (previous?.dirty) Object.assign(doc,{revision:previous.revision,data:previous.data,dirty:true});
      return {...doc,...account};
    } catch (e) { await revoke(account); throw e; }
  }
  function enter(s) {
    persist(s);
    location.reload();
  }
  function sync(s,{get, apply, notify, validate}) {
    let status = {state:'local',message:'Checking account…'}, flight, timer, conflict, stopped=false, retry=4000;
    const report = (state,message) => {
      status={state,message};notify();
    };
    const schedule = ms => {clearTimeout(timer); if(!stopped)timer=setTimeout(run,ms)};
    const store = () => {
      try { persist(s); return true; }
      catch { report('error','This tab could not save. Export a backup before leaving.'); return false; }
    };
    function changed(){
      s.data=get();s.dirty=true;
      if(stopped || !store() || conflict)return;
      if(expired(s)){report('expired','Sign in again to sync this tab.');return}
      report('pending','Waiting to sync');
      schedule(1200);
    }
    function disagree(remote) {
      if (!remote.data) throw 502;
      conflict={revision:remote.revision,data:validate(remote.data)};
      report('conflict','Both copies changed. Choose one to keep.');
    }
    async function exchange(choice) {
      if (expired(s)) throw 401;
      // A versioned write is atomic. Dispatch it directly so backgrounding
      // a phone does not require a second network trip to start saving.
      const r = s.dirty && !choice ? {revision:s.revision} : await pull(s);
      if (stopped) return;
      const local = get();
      const same = r.data && JSON.stringify(validate(r.data)) === JSON.stringify(local);
      if (choice && conflict?.revision !== r.revision) return disagree(r);
      if (!same && r.revision !== s.revision && s.dirty && !choice) return disagree(r);
      if (!same && (choice === 'remote' || (!s.dirty && r.revision !== s.revision))) {
        if (!r.data || !apply(r.data)) throw 422;
        s.data=get(); s.dirty=false;
      } else if (!same && s.dirty) {
        const stamp = local.savedAt;
        const response = await request('/progress',s,{account:s.account,revision:r.revision,data:local},'PUT');
        if(stopped)return;
        if(response.account !== s.account || response.revision !== r.revision+1)throw 502;
        r.revision=response.revision;
        s.dirty=get().savedAt !== stamp;
      } else if (same) s.dirty=false;
      s.revision=r.revision; s.at=Date.now(); conflict=null; retry=4000;
      if (!store()) return;
      if(s.dirty){report('pending','Waiting to sync');schedule(250)}
      else report('ok','Synced');
    }
    async function run(choice) {
      if(stopped || flight || (conflict && !choice))return flight;
      clearTimeout(timer);
      flight=(async()=>{
        report('syncing','Syncing…');
        try {
          try { await exchange(choice); }
          catch(e) {
            if(e!==409)throw e;
            const latest=await pull(s);
            if(stopped)return;
            if(latest.data && JSON.stringify(validate(latest.data))===JSON.stringify(get())){
              s.revision=latest.revision;s.dirty=false;s.at=Date.now();conflict=null;retry=4000;
              if(store())report('ok','Synced');
            } else disagree(latest);
          }
        } catch(e){
          if(stopped)return;
          if(e===401 || e===403){
            s.until=0;store();
            report('expired','Sign in again to sync this tab.');
          } else if(e===400 || e===413 || e===422){
            report('error','Cloud save rejected. Export a backup before leaving.');
          } else {
            report(conflict?'conflict':'pending','Cloud unavailable. Keep this tab open to retry.');
            if(!conflict){schedule(retry); retry=Math.min(retry*2,120000)}
          }
        } finally {flight=null;}
      })();
      return flight;
    }
    function start(){
      window.addEventListener('online',()=>run());
      document.addEventListener('visibilitychange',()=>{if(s.dirty || !document.hidden)run()});
      window.addEventListener('pagehide',()=>{if(s.dirty)run()});
      return run();
    }
    async function disconnect(){
      stopped=true;clearTimeout(timer);sessionStorage.removeItem(key);
      document.body.replaceChildren();
      await Promise.race([revoke(s),new Promise(ok=>setTimeout(ok,2000))]);
      location.reload();
    }
    return {start,changed,sync:()=>run(),disconnect,
      status:()=>({...status,connected:true,at:s.at,remote:conflict?.data}),
      resolve:choice=>conflict && ['local','remote'].includes(choice)?run(choice):undefined};
  }
  return {read,send,login,enter,sync,revoke};
})();
