const {test}= require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {resolve}=require('node:path');
const source=fs.readFileSync(['../sync.js','./sync.js','./gym/sync.js']
  .map(name=>resolve(__dirname,name)).find(fs.existsSync),'utf8');
const token='ghp_'+'x'.repeat(32), shared='ratlab.cloud.key', override='ratlab.cloud.key.gym';
function data(savedAt=0) {return {savedAt,hist:{},sessions:[],chs:[],bw:[],draft:null};}
function testApp(local=data(), remote=null, ls=new Map([[shared, token]])){
  let target={local, remote, ls, reads:0, writes:0, version:1, mode:'', timers:new Map(), failStore:false};
  const events={};
  const listen=(key,cb)=>events[key]=cb;
  target.trigger=key=>events[key]();
  const response=(status,json={})=>({status,ok:status>=200 && status<300,json:async()=>json});
  const sandbox={
    window: {addEventListener:listen}, document:{addEventListener:listen},
    localStorage:{getItem:k=>ls.get(k)??null,setItem:(k,v)=>{if(target.failStore)throw Error();ls.set(k,v)}},
    TextEncoder, TextDecoder,btoa,atob, AbortController, TypeError,console,
    setTimeout:(fn,ms)=>{target.timers.set(fn,ms);return fn},clearTimeout:key=>target.timers.delete(key),
    fetch:async(url,o)=>{
      if(target.mode==='offline') throw new TypeError('offline');
      if(target.mode==='denied') return response(401);
      if(!url.includes('/contents/'))return response(200,{full_name:'hulibarri/Rat-lab-saves'});
      if(o.method==='GET'){
        target.reads++;
        if(target.waitPull) await target.waitPull();
        if(!target.remote)return response(404);
        return response(200,{sha:'sha'+target.version, content:Buffer.from(JSON.stringify(target.remote)).toString('base64')});
      }
      if(o.method==='PUT'){
        const body=JSON.parse(o.body);
        if(target.mode==='race'){
          target.version++; target.remote=data(50); return response(409);
        }
        assert.equal(body.sha,target.remote?'sha'+target.version:undefined);
        target.writes++;
        target.remote=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));
        target.version++;
        if (target.waitPush) await target.waitPush();
        return response(200,{content:{sha:'sha'+target.version}});
      }
    }
  };
  vm.runInNewContext(source,sandbox);
  target.api=sandbox.window.GymSync({get:()=>target.local,apply:d=>{
    if(target.failApply)return false;
    target.local=structuredClone(d);
  }});
  target.status=()=>target.api.status().state;
  return target;
}
test('no key, no network',async()=>{const t=testApp(data(),data(3),new Map());await t.api.start();t.api.changed();await t.api.sync();assert.equal(t.reads,0);assert.equal(t.status(),'local')});
test('preserve shared key and disconnect across restarts',async()=>{
  const t=testApp();await t.api.start();assert.equal(t.status(),'ok');assert.equal(t.writes,1);
  t.api.disconnect();assert.equal(t.ls.get(shared),token);assert.equal(t.status(),'local');
  const t2=testApp(t.local,t.remote,t.ls);await t2.api.start();assert.equal(t2.reads,0);
  await t2.api.connect(token);assert.equal(t2.status(),'ok');assert.equal(t2.ls.get(override),token);
});
test('unverified key never persisted',async()=>{
  const t=testApp(data(),null,new Map());await t.api.connect('bad');assert.equal(t.reads,0);
  t.mode='denied';await t.api.connect(token);assert.equal(t.status(),'error');assert.equal(t.ls.has(override),false);
});
test('Unicode upload and local edit, pull on second device',async()=>{
  const t=testApp({...data(15),n:'ABC 🌟 漢字',tab:'train'});await t.api.start();assert.equal(t.remote.n,t.local.n);assert.equal('tab' in t.remote,false);
  t.local.savedAt=16;t.api.changed();assert.equal(t.status(),'pending');await t.api.sync();assert.equal(t.remote.savedAt,16);assert.equal(t.writes,2);
  const t2=testApp(data(),t.remote);await t2.api.start();assert.equal(t2.local.n,t.local.n);assert.equal(t2.writes,0);
});
test('upgrade matching old history does not prompt',async()=>{
  const t=testApp({...data(20),version:2},{...data(20),version:1});await t.api.start();assert.equal(t.status(),'ok');assert.equal(t.writes,0);
});
test('changed remote accepted if clean',async()=>{
  const t=testApp(data(3),data(3));await t.api.start();t.remote=data(8);t.version++;await t.api.sync();assert.equal(t.local.savedAt,8);assert.equal(t.writes,0);
});
test('default conflict then choose remote or local',async()=>{
  for(const choice of ['local','remote']) {
    const t=testApp(data(3),data(99));await t.api.start();assert.equal(t.status(),'conflict');assert.equal(t.writes,0);
    await t.api.resolve(choice);assert.equal(t.status(),'ok');assert.equal(t.remote.savedAt,choice==='local'?3:99);assert.equal(t.local.savedAt,t.remote.savedAt);
  }
});
test('new cloud revision after consent requires review again',async()=>{
  const t=testApp(data(3),data(99));await t.api.start();t.remote=data(100);t.version++;await t.api.resolve('local');
  assert.equal(t.status(),'conflict');assert.equal(t.api.status().remote.savedAt,100);assert.equal(t.writes,0);
});
test('write races never blindly retry',async()=>{
  const t=testApp(data(3),data(3));await t.api.start();t.local.savedAt=5;t.api.changed();t.mode='race';await t.api.sync();
  assert.equal(t.status(),'conflict');assert.equal(t.api.status().remote.savedAt,50);assert.equal(t.writes,0);
});
test('abort late reads after disconnect',async()=>{
  const t=testApp(data(),data(3));let complete;t.waitPull=()=>new Promise(r=>complete=r);const read=t.api.start();t.api.disconnect();complete();await read;
  assert.equal(t.local.savedAt,0);assert.equal(t.writes,0);assert.equal(t.status(),'local');
});
test('local edit during read cannot be overwritten',async()=>{
  const t=testApp(data(),data(3));let complete;t.waitPull=()=>new Promise(r=>complete=r);const read=t.api.start();t.local.savedAt=8;t.api.changed();complete();await read;
  assert.equal(t.local.savedAt,8);assert.equal(t.status(),'conflict');
});
test('local edits during PUT survive and queue another save',async()=>{
  const t=testApp(data(3),data(3));await t.api.start();t.local.savedAt=4;t.api.changed();t.waitPush=async()=>{t.local.savedAt=5;t.api.changed()};
  await t.api.sync();assert.equal(t.status(),'pending');assert.equal(t.remote.savedAt,4);assert.equal(t.local.savedAt,5);
  t.waitPush=null;await t.api.sync();assert.equal(t.status(),'ok');assert.equal(t.remote.savedAt,5);assert.equal(t.writes,2);
});
test('offline resume and persistent conflict across tabs',async()=>{
  const t=testApp(data(3),data(3));await t.api.start();t.local.savedAt=5;t.api.changed();t.mode='offline';await t.api.sync();
  assert.equal(t.status(),'pending');t.mode='';t.remote=data(8);t.version++;await t.trigger('online');assert.equal(t.status(),'conflict');assert.equal(t.local.savedAt,5);
  const t2=testApp(t.local,t.remote,t.ls);t2.version=t.version;await t2.api.start();assert.equal(t2.status(),'conflict');
});
test('malformed cloud copy, failed import and blocked device storage',async()=>{
  const t=testApp(data(2),{bad:true});await t.api.start();assert.equal(t.status(),'error');assert.equal(t.writes,0);
  const t2=testApp(data(),data(2));t2.failApply=true;await t2.api.start();assert.equal(t2.status(),'error');assert.equal(t2.local.savedAt,0);
  const t3=testApp(data(2),data(2));t3.failStore=true;await t3.api.start();assert.equal(t3.status(),'error');
});
test('local file eviction never replaces a populated cloud copy', async()=>{
  const t=testApp(data(20),data(20));await t.api.start();
  const t2=testApp(data(),t.remote,t.ls);await t2.api.start();
  assert.equal(t2.writes,0);assert.equal(t2.local.savedAt,20);assert.equal(t2.status(),'ok');
});
test('missing cloud file when already paired cannot trigger blind recreation',async()=>{
  const t=testApp(data(3),data(3));await t.api.start();t.remote=null;await t.api.sync();
  assert.equal(t.status(),'error');assert.equal(t.writes,0);
});
