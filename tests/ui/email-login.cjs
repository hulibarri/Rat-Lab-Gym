'use strict';
const fs = require('node:fs'), assert = require('node:assert/strict');
const http = require('node:http'), { chromium } = require('playwright');
const root=require('node:path').resolve(__dirname,'..','..')+'/';
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:8997');
assert.equal(base.hostname,'127.0.0.1');
assert.equal(base.protocol,'http:');
const server = http.createServer((req,res)=>{
  const filename = req.url.slice(1).split('?')[0] || 'index.html';
  if (!/^[\w.\-]+$/.test(filename) || !fs.existsSync(root+filename)) {
    res.writeHead(404);return res.end();
  }
  const mime = {js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',webp:'image/webp',woff:'font/woff',webmanifest:'application/manifest+json'};
  res.setHeader('Content-Type',mime[filename.split('.').pop()]||'application/octet-stream');
  res.end(fs.readFileSync(root+filename));
});
const users = new Map(), sessions = new Map(), codes = new Set(), errors = [];
const first = 'first@example.invalid', second = 'second@example.invalid';
const sends = [], puts = [], exits = [], service = {offline:false};
async function mock(route) {
  const req = route.request(), url = new URL(req.url()), p = url.pathname;
  if (url.origin !== base.origin) {errors.push('External request blocked');return route.abort();}
  if (p === '/accounts.js') {
    const source = fs.readFileSync(root+'accounts.js','utf8');
    const body = source.replace(/const gymServices\s*=\s*[^;]*;/,
      'const gymServices = '+JSON.stringify({auth:base.origin+'/testauth',api:base.origin+'/testapi'})+';');
    return route.fulfill({contentType:'text/javascript',body,status:200});
  }
  if(!p.startsWith('/test'))return route.continue();
  if(service.offline) return route.abort('internetdisconnected');
  const {email,otp,type,revision,data,account} = req.postDataJSON() || {};
  const method=req.method(), result=(json={},status=200)=>route.fulfill({json,status});
  if(p==='/testauth/email-otp/send-verification-otp'&&method==='POST') {
    assert.ok([first,second].includes(email)); assert.equal(type,'sign-in');
    codes.add(email); sends.push(email);return result({success:true});
  }
  if(p==='/testapi/verify'&&method==='POST') {
    if(!codes.has(email)||otp!=='123456')return result({},401);
    codes.delete(email);
    if(!users.has(email))users.set(email,{account:'account'+(users.size+1),revision:0,data:null});
    const token='mock_'+crypto.randomUUID();sessions.set(token,email);
    return result({account:users.get(email).account,token,email});
  }
  const token = req.headers().authorization?.slice(7), who = sessions.get(token);
  if(!who)return result({},401);
  const user=users.get(who);
  if(p==='/testapi/progress'&&method==='GET')return result(user);
  if(p==='/testapi/progress'&&method==='PUT') {
    if(account!==user.account){errors.push('wrong account');return result({},403)}
    if(user.revision!==revision)return result({},409);
    puts.push(who); user.data=data;user.revision++;return result({account,revision:user.revision});
  }
  if(p==='/testapi/logout'&&method==='POST') {
    sessions.delete(token);exits.push(who);return result({success:true});
  }
  errors.push(method+' '+p);return result({},404);
}
async function verify(){
  const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  try {
    const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await c.route('**/*',r=>mock(r).catch(e=>{errors.push(e.message);return r.abort()}));
    const p=await c.newPage();p.setDefaultTimeout(4300);
    p.on('pageerror',e=>errors.push(e.message)); let copy=true,requests=0;p.on('dialog',d=>{if(d.message().startsWith('Copy this')){requests++;if(!copy)return d.dismiss()}return d.accept()});
    const click=selector=>p.locator(selector).first().click(), act=(a,k)=>click('[data-a="'+a+'"]'+(k?'[data-k="'+k+'"]':''));
    const speeds=()=>p.evaluate(()=>S.chs.map(e=>e.v));
    const status=state=>p.waitForFunction(st=>sync.status().state===st,state);
    const addSpeed=async(speed)=>{await act('chsAdd');await p.fill('#chsSwing1',String(speed));await click('#chsLog button.primaryBtn')};
    async function checkPrivacy() {
      const ls=await p.evaluate(()=>JSON.stringify(localStorage));
      assert.ok(!ls.includes(first)&&!ls.includes(second)&&!ls.includes('mock_'));
    }
    await p.goto(base.href);
    try {
      await addSpeed(91.5);await act('switch','medball');await p.reload();
      assert.deepEqual(await speeds(),[91.5]);assert.equal(await p.evaluate(()=>S.equip.medball),true);
      assert.equal(sends.length,0);assert.equal(puts.length,0);
      console.log('Guest edits retained after reload, no auth or cloud writes');
      const signIn=async(email,optIn,bad=false)=>{
        copy=optIn;
        await click('#syncStatus');await p.fill('#signIn input',email);await click('#signIn button');
        if (bad) {
          await p.fill('#verify input','000000');await click('#verify button');
          await p.locator('#verify .authError:visible').waitFor();
          assert.deepEqual(await speeds(),[91.5]);
          assert.equal(await p.evaluate(()=>!!GymAccounts.read()),false);
        }
        await p.fill('#verify input','123456');
        await Promise.all([p.waitForNavigation({waitUntil:'load'}),click('#verify button')]);
        await status('ok');
        assert.equal(await p.evaluate(()=>GymAccounts.read()?.email),email);
        await checkPrivacy();
      };
      const logout=async()=>{
        await click('#syncStatus');
        await Promise.all([p.waitForNavigation({waitUntil:'load'}),act('disconnect')]);
        assert.equal(await p.evaluate(()=>!!GymAccounts.read()),false);
        assert.deepEqual(await speeds(),[91.5]);
        assert.equal(await p.evaluate(()=>sessionStorage.getItem('ratlab.gym.tab.v1')),null);
        await checkPrivacy();
      };
      const saved=email=>users.get(email).data.chs.map(x=>x.v);
      await signIn(first,true,true);
      assert.equal(requests,1);assert.deepEqual(saved(first),[91.5]);assert.equal(users.get(first).data.equip.medball,true);
      await addSpeed(104.8);await status('ok');await p.reload();await status('ok');
      assert.deepEqual(saved(first),[91.5,104.8]);assert.deepEqual(await speeds(),saved(first));
      await act('testLog');
      for(let i=0;i<5;i++)await p.locator('#testForm input[name=speed]').nth(i).fill(String(98+i));
      await click('#testForm button.primaryBtn');
      await act('start');
      await p.evaluate(()=>{
        const draft=S.draft;
        for(const [i,item] of draft.items.entries()){
          document.querySelector('.step[data-k="'+i+'"]').click();
          const load=document.querySelector('[data-field=w]');
          if(load){
            load.value=item.id==='toss'?'6':'20';
            load.dispatchEvent(new Event('input',{bubbles:true}));
          }
          for(const j of item.sets.keys()) document.querySelector('[data-a=done][data-k="'+j+'"]').click();
        }
      });
      await act('finish');await act('close');await status('ok');
      assert.equal(users.get(first).data.sessions[0].credit,true);
      assert.equal(users.get(first).data.sessions[0].n,6);
      console.log('Invalid code blocked, guest opt in, account sync and reload passed');
      await logout();assert.deepEqual(exits,[first]);
      assert.equal(await p.evaluate(()=>cycleState().count),0);
      await signIn(second,false);assert.equal(requests,2);assert.deepEqual(await speeds(),[]);
      assert.equal(await p.evaluate(()=>cycleState().count),0);
      assert.equal(users.get(second).revision,0);assert.equal(await p.evaluate(()=>S.equip.medball),false);
      await addSpeed(84.3);await status('ok');assert.deepEqual(saved(second),[84.3]);
      console.log('Logout returns guest data only, second account can decline guest copy');
      service.offline=true;
      await addSpeed(87.1);await p.evaluate(()=>sync.sync());
      await status('pending');assert.deepEqual(saved(second),[84.3]);
      await p.reload();await status('pending');
      assert.deepEqual(await speeds(),[84.3,87.1]);
      service.offline=false;
      await p.evaluate(()=>window.dispatchEvent(new Event('online')));await status('ok');
      assert.deepEqual(saved(second),[84.3,87.1]);console.log('Offline edit retained across tab reload and retried on reconnect');
      service.offline=true;
      await addSpeed(88.2);await p.evaluate(()=>sync.sync());await status('pending');
      const other=users.get(second);
      other.revision++;other.data.savedAt++;other.data.chs.push({d:'2026-01-01',v:85,club:'Driver'});
      const count=puts.length;
      service.offline=false;await p.evaluate(()=>window.dispatchEvent(new Event('online')));await status('conflict');
      assert.equal(puts.length,count);assert.deepEqual(await speeds(),[84.3,87.1,88.2]);assert.deepEqual(saved(second),[84.3,87.1,85]);
      await click('#syncStatus');await act('version','remote');await status('ok');
      assert.deepEqual(await speeds(),saved(second));assert.equal(puts.length,count);
      await act('close');await logout();
      await signIn(first,false);
      assert.equal(requests,2);assert.deepEqual(await speeds(),[91.5,104.8,100]);
      assert.deepEqual(await p.evaluate(()=>[cycleState().count,day,cycleChecks(1)[0].v]),[1,'B',100]);
      await logout();
      assert.deepEqual(exits,[first,second,first]);assert.equal(sessions.size,0);
      assert.deepEqual(errors,[]);
      console.log('Conflict did not overwrite either copy, account isolation and repeat sign in passed');
    }catch(e){
      console.error('Page errors:',errors,'UI:',(await p.locator('body').innerText()).slice(-650));
      throw e;
    }
  }finally{await b.close()}
}
server.listen(Number(base.port),'127.0.0.1',()=>verify().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close()));
