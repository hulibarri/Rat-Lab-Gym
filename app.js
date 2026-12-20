'use strict';
const $=s=>document.querySelector(s), view=$('#view'), modal=$('#modal');
const LS='speedgym.v1', BEFORE='speedgym.beforeV2', units=['lb','kg'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const two=n=>String(n).padStart(2,'0'), round=n=>+n.toFixed(1);
function today(){const d=new Date();return `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`}
const dateLabel=d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const clock=s=>Math.floor(s/60)+':'+two(s%60);
const glyphs={
  train:'M6 4v16m-3-13v10M18 4v16m3-13v10M6 12h12M1 12h2m18 0h2',
  speed:'M3 18a10 10 0 1 1 18 0M12 14l5-5M5.5 11l1.5 1M12 6v2M10.3 15a1.7 1.7 0 1 0 3.4 0 1.7 1.7 0 1 0-3.4 0',
  log:'M4 5v15h17M8 16v-4m5 4V7m5 9V4',
  gear:'M3 6h2m5 0h11M3 18h10m5 0h3M3 12h7m5 0h6M5 4h5v4H5zM10 10h5v4h-5zM13 16h5v4h-5z',
  cloud:'M7 18h11a4.6 4.6 0 0 0 0-9.2 6.5 6.5 0 0 0-12.4 1A4.2 4.2 0 0 0 7 18Z',
  clock:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m9-5v5l3 2',
  plus:'M4 12h16M12 4v16',next:'m9 5 7 7-7 7',go:'M3 12h18m-7-7 7 7-7 7',
  back:'M21 12H3m7 7-7-7 7-7',x:'M5 5l14 14M5 19 19 5',check:'m4 12 5 5L20 6',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  settings:'M9 4l1-2h4l1 2 2 1 2-.2 2 3.5-1.3 2v3.4l1.3 2-2 3.5-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2-3.5 1.3-2v-3.4L3 8.3l2-3.5L7 5zM8.6 12a3.4 3.4 0 1 0 6.8 0 3.4 3.4 0 1 0-6.8 0',
  bar:'M2 10v4m3-8v12M8 5v14m8-14v14m3-13v12m3-8v4M2 12h20',
  rack:'M5 21V3h14v18M2 21h6m8 0h6M1 10h22M3 8v4m18-4v4M5 16h3m8 0h3',
  dead:'M1 19h22M4 15v7m3-8v8m10-8v8m3-7v7M12 14V3m-4 4 4-4 4 4',
  ball:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M5 5l14 14M5 19 19 5M12 2a10 10 0 0 0 10 10M2 12a10 10 0 0 1 10 10',
  gym:'M4 6h16v14H4zM9 6V3h6v3M8 6v14M16 6v14',
  trash:'M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
  off:'M6 21V3m12 18V3M2 12h20m-19-5v10m18-10v10',
  info:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0m10-1v5m0-9v.3',
  layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  export:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',external:'M6 18 18 6M6 6h12v12'
};
function icon(k){return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`}
function btn(a,label,k='',cls='ghost',attrs=''){return `<button type="button" class="${cls}" data-a="${a}" data-k="${esc(k)}" ${attrs}>${label}</button>`}
function small(a,i,title,k=''){return btn(a,icon(i),k,'square',`aria-label="${esc(title)}"`)}
function toggle(a,k,label,on,help='',i=''){
 return btn(a,`${i?icon(i):''}<span class="grow">${label}${help?`<small>${help}</small>`:''}</span><span class="switch"></span>`,k,'toggle',`role="switch" aria-label="${esc(label)}" aria-checked="${!!on}"`)
}
function toast(msg){
 const el=$('#toast');el.textContent=msg;el.classList.add('open');clearTimeout(el.t);
 el.t=setTimeout(()=>el.classList.remove('open'),3000)
}
let sheet='';
function popup(title,body,key='info'){
 sheet=key;modal.innerHTML=`<div class="between modalhead"><h2 id="dialogTitle">${esc(title)}</h2>${small('close','x','Close')}</div><div class="stack pad">${body}</div>`;
 if(!modal.open)modal.showModal();modal.scrollTop=0
}
function close(){modal.close();sheet=''}
modal.addEventListener('close',()=>{if(!modal.open){sheet='';modal.innerHTML=''}});
modal.addEventListener('click',e=>{if(e.target===modal&&e.target.getBoundingClientRect().top>e.clientY)close()});
const props=['barbell','rack','deadlifts','medball'];
const equipment=(e={})=>Object.fromEntries(props.map(k=>[k,e[k]===true]));
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
function validDate(v){return typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))}
function migrate(raw){
 if(raw && (!isObj(raw.hist)||![raw.chs,raw.sessions,raw.bw||[]].every(a=>Array.isArray(a)&&a.every(r=>isObj(r)&&validDate(r.d)))||
  !Object.values(raw.hist).every(a=>Array.isArray(a)&&a.every(x=>isObj(x)&&validDate(x.d)&&Array.isArray(x.sets)&&x.sets.every(isObj)))||
  raw.chs.some(x=>!Number.isFinite(x.v)||x.v<=0)||!Number.isFinite(raw.savedAt??0)||(raw.gymVersion||0)>2))throw Error('Invalid backup');
 const s=raw||{}, old=!s.gymVersion, unit=s.unit==='kg'?'kg':'lb';
 const data={gymVersion:2,plan:planData(s),unit,rest:s.rest!==false,savedAt:s.savedAt||0,
   hist:s.hist||{},sessions:s.sessions||[],chs:s.chs||[],bw:s.bw||[],setups:isObj(s.setups)?s.setups:{},
   equip:equipment(old?{}:s.equip),dbmax:Math.max(0,Number(s.dbmax)||0),last:s.last==='A'||s.last==='B'?s.last:null,
   draft:old?null:s.draft||null,legacyDraft:old?s.draft||null:s.legacyDraft||null,
   originalUnit:units.includes(s.originalUnit)?s.originalUnit:unit,goals:isObj(s.goals)?s.goals:{},
   previousDraft:s.previousDraft||null,legacyGear:s.legacyGear||(old&&s.equip?{equip:s.equip,setup:s.setup,pref:s.pref}:null)};
 if(old && s.setup==='Full gym')data.dbmax=0;
 if(data.draft){
   const d=data.draft;
   if(!['A','B'].includes(d.day)||!units.includes(d.unit)||!Array.isArray(d.items)||!d.items.length||!isObj(d.eq)||
     !d.items.every(x=>isObj(x)&&typeof x.id==='string'&&eligible(x.id,d.eq)&&Array.isArray(x.sets)&&x.sets.length>0&&x.sets.every(r=>isObj(r)&&(!r.done||setOK(moves[x.id],r)))))throw Error('Bad draft');
   if(!Number.isInteger(d.pos)||d.pos<0||d.pos>=d.items.length)d.pos=0;
 }
 return data
}
function parseJSON(s){return JSON.parse(s,(k,v)=>{if(['__proto__','constructor','prototype'].includes(k))throw Error('Invalid key');return v})}
const profile=GymAccounts.read();
function wasPaired(){
 try{return !!(localStorage.getItem('ratlab.cloud.base.gym')||localStorage.getItem('ratlab.cloud.key.gym'))}
 catch{return false}
}
let S,storeIssue=false,blocked=false;
try{
 const old=profile?null:localStorage.getItem(LS),raw=profile?profile.data:old?parseJSON(old):null;
 S=migrate(raw);
 if(!profile&&raw&&!raw.gymVersion&&!localStorage.getItem(BEFORE))localStorage.setItem(BEFORE,old)
}catch{blocked=true;S??=migrate()}
let page='train',day=preferredDay(),active=false,club='Driver',historyTab='Workouts',lift='',timer=null;
const handlers={get:()=>S,validate:migrate,apply(raw){
 const next=migrate(raw);
 if(blocked)return false;
 if(!profile)localStorage.setItem(LS,JSON.stringify(next));
 S=next;storeIssue=false;active=false;day=preferredDay();stopTimer();
 if(modal.open&&sheet!=='cloud')close();
 render();toast('Loaded your cloud save');return true
},notify:updateStatus};
const sync=profile?GymAccounts.sync(profile,handlers):wasPaired()?window.GymSync(handlers):{
 status:()=>({state:'local',connected:false,message:'On this device'}),start(){},changed(){}
};
function save(){
 if(blocked){toast('Storage unavailable. Export a backup in Settings.');return}
 S.savedAt=Math.max(Date.now(),S.savedAt+1);
 if(!profile)try{localStorage.setItem(LS,JSON.stringify(S));storeIssue=false}catch{storeIssue=true}
 sync.changed();updateStatus()
}
function updateStatus(){
 const s=sync.status(),label={expired:'Sign in',local:gymServices&&!blocked?'Sign in':'On device',ok:'Synced',pending:'Pending',syncing:'Syncing',error:'Sync issue',conflict:'Review saves'};
 $('#syncStatus').innerHTML=icon('cloud')+'<span>'+(blocked||storeIssue?'Check storage':label[s.state])+'</span>';
 $('#notice').innerHTML=blocked||storeIssue?'Device save unavailable. Export your backup in Settings before leaving.':profile&&s.state==='pending'&&s.message.includes('unavailable')?btn('cloud','Offline edits in this tab. Reconnect before closing.','','link'):s.state==='expired'?btn('cloud','Sign in again to sync.','','link'):s.state==='conflict'?btn('cloud','Two saves need review. Choose a copy.','','link'):'';
 if(sheet==='cloud'&&modal.open)cloudPanel()
}
function render(){
 const tabs=[['train','Train'],['speed','Speed'],['log','History'],['gear','Equipment']];
 $('nav').innerHTML=tabs.map(([k,label])=>btn('page',icon(k)+label,k,'navbtn',page===k?'aria-current="page"':'')).join('');
 $('#settings').innerHTML=icon('settings');
 view.innerHTML=page==='train'?(active&&S.draft?workout():home()):page==='speed'?speedScreen():page==='log'?historyScreen():gearScreen();
 updateStatus();tick()
}
function jump(p){page=p;active=false;render();window.scrollTo(0,0)}
function sectionTitle(title,right=''){return `<div class="between sectionTitle"><h2>${title}</h2>${right}</div>`}
function seg(act,arr,picked){return `<div class="seg">${arr.map(e=>btn(act,e,e,'',`aria-pressed="${picked===e}"`)).join('')}</div>`}
function numDone(d){return d.items.reduce((n,x)=>n+x.sets.filter(s=>s.done).length,0)}
function total(d){return d.items.reduce((n,x)=>n+x.sets.length,0)}
function heroPattern(){
 const paths=Array.from({length:31},(_,i)=>`<path d="M${85+9*i} -28 C${500+7*i} ${145-i*5},${180+i*10} ${285+i*6}, ${560+i*6} 360"/>`).join('');
 return `<svg class="contours" viewBox="0 0 690 334" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>`
}
function home(){
 const c=cycleState();
 if(!S.draft&&c.stage==='review')return cycleReview(c);
 if(!S.draft&&c.done.includes(day))day=preferredDay();
 const d=S.draft,eq=d?.eq||S.equip,code=d?.day||day,ids=d?d.items.map(x=>x.id):planIds(day,eq,c);
 const legacy=d&&!matchesWeek(d,c);
 const sets=d?total(d):ids.reduce((n,id)=>n+prescribed(id).sets,0);
 const detail=d?`${numDone(d)} of ${sets} sets logged`:`${sets} sets`;
 return `<div class="dashboard"><div class="primary stack">
 <section class="hero">${heroPattern()}<img class="emblem" src="fitness.webp" alt="RatLab Fitness">
 <div class="heroBody"><div class="eyebrow"><i class="stripes"></i> ${d?'In progress':c.stage==='recovery'?'Easy session':'Speed training'} &nbsp; / &nbsp; ${code}</div>
 <h1>${c.stage==='recovery'?'Active<br>recovery':c.block===2?'Golf<br>Power':'Golf<br>Strength'}</h1>
 <div class="meta">${icon('train')}${ids.length} exercises <b>·</b> ${detail}</div>
 ${btn('start',(d?'Resume workout':'Start workout')+icon('go'),'','primaryBtn')}
 </div></section>
 ${legacy?'<div class="callout">You started this workout before the new plan. Finish it to save your sets. Your 12 weeks start with the next workout.</div>':phaseBar(c)}
 <section class="panel">
 ${sectionTitle(d?'In progress':'Workout plan',d?btn('discard','Discard','','link muted'):dayPicker(c,code))}
 ${legacy?'':`<div class="blockGuide">${blocks[c.block].guide}</div>`}
 <div class="plan">${ids.map((id,i)=>{
   const m=prescribed(id),comp=d?.items[i].sets.every(s=>s.done);
   return btn('details',`<span class="index">${comp?icon('check'):two(i+1)}</span><span class="grow">${m.name}<small>${m.mode==='bb'?'Barbell':m.mode==='db'?'Dumbbells':m.mode==='ball'?'Medicine ball':'Bodyweight'} · ${m.group}</small></span><span class="dose">${dose(m)}</span>${icon('next')}`,id,'exercise')
 }).join('')}</div>
 ${!d&&!eq.medball&&c.stage==='train'?btn('noJump',skipJump?'Add jumps back':'No landing space? Skip jumps','','link jumpChoice'):''}
 ${btn('research',icon('book')+`<span>Adapted workout · View research</span>`+icon('next'),'','evidence')}
 </section>
 </div><aside class="stack">${checkCard()}${equipmentCard(true)}${speedCard()}${S.legacyDraft?legacyCard():''}</aside></div>`
}
function equipmentCard(brief=false){
 const e=S.equip;
 const needs=!e.barbell&&(e.deadlifts||e.rack);
 return `<section class="panel setup">
 ${sectionTitle('Equipment',brief?small('page','gear','Manage equipment','gear'):btn('saveSetup','Save setup','','link'))}
 <div class="inset">
 <p class="subtitle">Dumbbells and an adjustable bench are always included.</p>
 ${props.map(k=>toggle('switch',k,gear[k][0],e[k],brief?'':gear[k][1],gear[k][2])).join('')}
 ${needs?'<p class="hint">Turn on Barbell to use the rack or add deadlifts.</p>':''}
 ${e.medball&&brief?'<p class="hint">Only throw in a clear, approved space.</p>':''}
 ${S.draft?'<p class="hint">Changes apply to your next session. Your current workout stays intact.</p>':''}
 </div></section>`
}
function gearScreen(){
 const presets=Object.keys(S.setups).filter(k=>isObj(S.setups[k])&&isObj(S.setups[k].equip));
 return `<div class="narrow stack">${equipmentCard()}
 <section class="panel">${sectionTitle('Dumbbell limit')}<form class="inset" id="limit"><label>Heaviest dumbbell per hand (${S.unit})</label>
 <div class="row"><input type="number" inputmode="decimal" min="0" max="1000" step="any" name="max" aria-label="Dumbbell limit" value="${S.dbmax||''}" placeholder="No limit"><button class="ghost">Save</button></div>
 <p class="subtitle">New weight suggestions stop at this limit.</p></form></section>
 ${presets.length?`<section class="panel">${sectionTitle('Saved setups')}<div class="inset">${presets.map(k=>`<div class="between line">${btn('loadSetup',esc(k),k,'link')}${small('delSetup','trash','Remove setup',k)}</div>`).join('')}</div></section>`:''}
 ${btn('page','View workout '+icon('go'),'train','primaryBtn')}</div>`
}
function evidenceCards(id){
 return Object.entries(moves[id].refs).map(([k,use])=>{
   const [name,summary,url,full,ref]=studies[k];
   return `<article class="paper"><h3>${name}</h3><p>${use}.</p><p>${summary}</p><div class="row"><a target="_blank" rel="noopener noreferrer" href="${url}">${full?'Study':'Study · '+ref} ${icon('external')}</a>${full?`<a target="_blank" rel="noopener noreferrer" href="${full}">${ref} ${icon('external')}</a>`:''}</div></article>`
 }).join('')
}
function details(id){
 const m=prescribed(id);
 popup(m.name,`<div class="eyebrow">${dose(m)} · Rest ${clock(m.rest)}</div><p>${m.cue}</p>
 <h3>Why it’s here</h3><p>These programs included this movement and improved clubhead speed. Each study tested a full program. The effect of this movement alone is unknown.</p>${evidenceCards(id)}`)
}
function research(){
 const ids=S.draft?S.draft.items.map(x=>x.id):planIds(day,S.equip);
 popup('The research',`<p>Every movement appears in at least two separate programs that increased measured clubhead speed. Tap a movement for the studies and the exercise tables.</p>
 <p>The RatLab sessions are adaptations. The exact sequence, reps, loads and rest periods have not been tested together. Individual results vary.</p>
 <div>${ids.map(id=>btn('details',moves[id].name+icon('next'),id,'wideLink')).join('')}</div>
 <h3>Training schedule</h3><p>Alternate A and B on two nonconsecutive days a week. Start with a comfortable load. Measure speed under similar conditions using the same club and device.</p>
 <p>A 2026 review found an average benefit of about 2.3 mph across controlled training studies, with low certainty. That average is for varied programs and does not predict your gain.</p><a href="https://pubmed.ncbi.nlm.nih.gov/42658467/" target="_blank" rel="noopener noreferrer">Read the review ${icon('external')}</a>`)
}

// Keep the original lift keys and units so earlier records remain useful.
const keyFor=m=>m.old||m.name;
const convert=(n,from,to)=>from===to?+n:round(+n*(to==='kg'?0.45359237:2.20462262));
function previous(m){return S.hist[keyFor(m)]?.at(-1)}
function suggestion(m){
 return planLoad(m,cycleState(),S.hist[keyFor(m)],S.unit,S.originalUnit,S.dbmax)
}
function start(){
 if(!S.draft){
   const c=cycleState();
   if(c.stage==='review'||c.done.includes(day))return;
   const items=planIds(day,S.equip,c).map(id=>{
     const m=prescription(id,c),w=suggestion(m);
     return {id,eff:'',target:m.reps,rest:m.rest,sets:Array.from({length:m.sets},()=>({w,r:m.reps,done:false}))}
   });
   if(!items.length)return toast('No eligible exercises for this setup.');
   S.draft={...stamp(c),day,eq:equipment(S.equip),unit:S.unit,items,pos:0,started:Date.now(),skippedJump:skipJump&&!S.equip.medball};skipJump=false;
   save()
 }
 active=true;render();scrollTo(0,0)
}
function setOK(m,r){return Number.isInteger(+r.r)&&+r.r>0&&+r.r<=999&&(!loadMode(m)||(Number.isFinite(+r.w)&&+r.w>0&&+r.w<3000))}
function workout(){
 const d=S.draft,x=d.items[d.pos],m=prescribed(x.id),weighted=loadMode(m),p=previous(m);
 const pos=d.pos,done=numDone(d),count=total(d),last=pos===d.items.length-1;
 const guide=m.mode==='db'?'Weight per hand':m.mode==='bb'?'Total weight with bar':m.mode==='ball'?'Ball weight':'Bodyweight';
 return `<section class="narrow stack">
 <div class="between">${btn('page',icon('back')+' Plan','train','link')}<span class="eyebrow">Workout ${d.day} · ${done} / ${count} sets</span></div>
 <div class="steps">${d.items.map((item,i)=>btn('pos',item.sets.every(r=>r.done)?icon('check'):two(i+1),i,'step',`aria-label="${moves[item.id].name}" aria-current="${pos===i}"`)).join('')}</div>
 <section class="panel pad stack training">
 <div class="between"><span class="eyebrow">${m.group} · ${dose(m)}</span>${small('details','book','Sources and instructions',x.id)}</div>
 <h1>${m.name}</h1>
 <p>${m.cue}</p>
 ${['jump','toss'].includes(x.id)&&d.stage&&!x.sets.every(r=>r.done)?btn('skipPower',x.id==='jump'?'Skip remaining jumps':'Skip remaining throws','','ghost'):''}
 ${weighted&&d.stage?`<small class="weightNote">${d.stage==='recovery'?'Keep it easy. Use less weight than usual.':d.week>=9?'Use a lighter load. Lift fast with control. Stop if reps slow down.':m.mode==='ball'?'Choose a light ball you can throw quickly.':'Adjust the suggestion to suit the weights available. Leave a couple of reps in reserve.'}</small>`:''}
 <div class="callout">${guide}${m.each?' · Log each side equally':''}${p?`<small>Last time &nbsp; ${setsText(p)}</small>`:weighted?'<small>Choose a comfortable load. Leave a couple of reps in reserve.</small>':''}</div>
 <div class="setgrid ${weighted?'loaded':''}">
 <small>Set</small>${weighted?`<small>${d.unit}</small>`:''}<small>${m.mode==='time'?'Seconds':'Reps'}</small><small>Done</small>
 ${x.sets.map((r,j)=>`<b>${two(j+1)}</b>${weighted?entryField(j,r,'w',d.unit):''}${entryField(j,r,'r',m.mode==='time'?'seconds':'reps')}${btn('done',icon('check'),j,'check',`aria-label="Complete set ${j+1}" aria-pressed="${!!r.done}"`)}`).join('')}
 </div>
 ${weighted&&m.mode!=='ball'?`<div class="between"><b>Effort</b>${seg('eff',['Easy','Steady','Hard'],{easy:'Easy',steady:'Steady',hard:'Hard'}[x.eff])}</div>`:''}
 <div class="row navrow">${pos>0?btn('pos',icon('back')+'Back',pos-1):''}${last||done===count?btn('finish','Finish workout'+icon('check'),'','primaryBtn'):btn('pos','Next exercise'+icon('go'),pos+1,'primaryBtn')}</div>
 ${last||done===count?'':btn('finish','Finish early','','link muted')}
 </section>
 <p class="subtitle">Warm up before lifting. Stop a set for pain or if form breaks down. Use rack safeties for squats and an approved space for throws.</p>
 </section>`
}
function entryField(j,r,field,label){return `<input aria-label="Set ${j+1} ${label}" type="number" min="${field==='w'?0.01:1}" step="${field==='w'?'any':'1'}" inputmode="${field==='w'?'decimal':'numeric'}" data-set="${j}" data-field="${field}" value="${esc(r[field])}" placeholder="0" ${r.done?'readonly':''}>`}
function toggleSet(j){
 const d=S.draft,x=d.items[d.pos],m=prescribed(x.id),r=x.sets[j];
 if(!r.done&&!setOK(m,r)){toast('Enter a valid '+(loadMode(m)?'weight and ':'')+(m.mode==='time'?'hold time.':'rep count.'));return}
 r.done=!r.done;
 if(r.done&&loadMode(m)){
   for(const next of x.sets.slice(j+1))if(!next.done&&next.w==='')next.w=r.w;
 }
 stopTimer();
 if(r.done&&S.rest&&numDone(d)<total(d))startTimer(m.rest);
 save();render()
}
function finish(){
 const d=S.draft,n=numDone(d);
 if(!n)return toast('Check off a set before finishing.');
 const c=cycleState(),tracked=matchesWeek(d,c),credit=tracked&&n===total(d);
 if(n<total(d)&&!confirm(`Save ${n} completed sets and end this workout?${tracked?' A partial session stays in History and does not advance your week.':''}`))return;
 const date=today(),key=crypto.randomUUID(),summary=[];
 for(const item of d.items){
   const m=moves[item.id],sets=item.sets.filter(r=>r.done).map(r=>({w:+r.w||0,r:+r.r}));
   if(!sets.length)continue;
   const rec={d:date,unit:d.unit,eff:item.eff,sets,key,id:item.id,
     ...(tracked?{...stamp(c),targetSets:item.sets.length,targetReps:item.target,complete:sets.length===item.sets.length}:{})};
   (S.hist[keyFor(m)]??=[]).push(rec);summary.push(rec)
 }
 S.sessions.push({d:date,w:d.day,n:summary.length,key,equip:equipment(d.eq),count:n,
   ...(tracked?{...stamp(c),credit,skippedJump:!!d.skippedJump,skippedThrow:!!d.skippedThrow}:{})});
 S.last=d.day;S.draft=null;active=false;stopTimer();day=tracked&&!credit?d.day:preferredDay();save();jump('train');
 const next=cycleState();
 popup('Workout saved',`<div class="eyebrow">Workout ${d.day} · ${n} sets</div>
 <div>${summary.map(r=>`<div class="line"><b>${moves[r.id].name}</b><small>${setsText(r)}</small></div>`).join('')}</div>
 <p>${next.stage==='review'?(next.recovered?'Recovery complete. Your next cycle is ready.':'All 24 workouts are complete. Review your driver results before the next cycle.'):tracked&&!credit?'Saved as a partial workout. Your place in the plan is unchanged.':`Next up is ${next.stage==='recovery'?'recovery':'week '+next.week}, workout ${day}. Leave a full day between sessions.`}</p>${btn('close',next.stage==='review'?'Review cycle':'Done','','primaryBtn')}`)
}
function stopTimer(){clearInterval(timer?.interval);timer=null;$('#timer').hidden=true}
function startTimer(seconds){timer={end:Date.now()+seconds*1000,interval:setInterval(tick,500)};tick()}
function tick(){
 if(!timer)return;
 const secs=Math.ceil((timer.end-Date.now())/1000),el=$('#timer');
 if(secs<1){stopTimer();toast('Rest complete');return}
 el.hidden=page!=='train'||!active;
 if(!el.querySelector('time')||el.hidden)el.innerHTML=`${icon('clock')} Rest <time></time>${btn('extend','+30s','','link')}${btn('skip','Skip','','link')}`;
 el.querySelector('time').textContent=clock(secs)
}
function setsText(x){
 const unit=units.includes(x.unit)?x.unit:S.originalUnit;
 return x.sets.map(r=>(+r.w>0?`${esc(r.w)} ${unit} × `:'')+esc(r.r)+(Object.hasOwn(moves,x.id)&&moves[x.id].mode==='time'?' sec':'')).join('  ·  ')
}
function legacyCard(){
 const old=S.legacyDraft?.ex;
 if(!Array.isArray(old))return '';
 return `<section class="panel">${sectionTitle('Earlier workout')}<div class="inset"><p>Saved from the previous app. Only checked sets can join your history.</p>${old.filter(x=>x&&Array.isArray(x.sets)).map(x=>`<div class="line">${esc(x.opt)}<small>${setsText({sets:x.sets.filter(r=>r?.done)})||'No sets logged'}</small></div>`).join('')}${btn('legacy','Archive workout','','ghost')} </div></section>`
}
function archiveOld(){
 if(!confirm('Archive the earlier workout and add any checked sets to history?'))return;
 const old=S.legacyDraft,dt=validDate(old.date)?old.date:today(),key=crypto.randomUUID();
 let n=0;
 for(const item of old.ex){
   if(!Array.isArray(item?.sets)||typeof item.opt!=='string'||item.opt in Object.prototype)continue;
   const sets=item.sets.filter(r=>r?.done);if(!sets.length)continue;
   (S.hist[item.opt]??=[]).push({d:dt,sets,unit:S.originalUnit,key});n++
 }
 if(n)S.sessions.push({d:dt,w:'Earlier workout',n,key});
 S.previousDraft=old;S.legacyDraft=null;save();render()
}
function historyScreen(){
 const names=Object.keys(S.hist).filter(k=>S.hist[k].length).sort();
 if(!names.includes(lift))lift=names[0];
 const tab=historyTab;
 let content='';
 if(tab==='Workouts'){
   content=S.sessions.slice().reverse().map(x=>{
     const recs=x.key?Object.entries(S.hist).flatMap(([k,v])=>v.filter(y=>y.key===x.key).map(y=>[k,y])):[];
     return `<details class="line"><summary><b>Workout ${esc(x.w)}</b>${sessionLabel(x)?`<small class="sessionLabel">${sessionLabel(x)}</small>`:''}<small>${dateLabel(x.d)} · ${esc(x.n)} exercises${x.count?' · '+esc(x.count)+' sets':''}</small></summary>
     ${recs.length?recs.map(([k,y])=>`<p>${esc(moves[y.id]?.name||k)}<small>${setsText(y)}</small></p>`).join(''):'<p>Earlier records are listed under Lifts by date.</p>'}</details>`
   }).join('')||'<p>Your completed workouts will appear here.</p>'
 }else if(tab==='Lifts'){
   content=names.length?`<select id="lift" aria-label="Lift history">${names.map(k=>`<option ${k===lift?'selected':''} value="${esc(k)}">${esc(k)}</option>`).join('')}</select>
    ${S.hist[lift].slice().reverse().map(x=>`<div class="line"><b>${dateLabel(x.d)}</b> ${esc(x.eff)}<small>${setsText(x)}</small></div>`).join('')}`:'<p>Check off sets and finish your workout to see a lift here.</p>'
 }else{
   content=`<form id="body"><label>Body weight (${S.unit})</label><div class="row"><input type="number" min="1" max="1500" step="any" inputmode="decimal" name="weight" aria-label="Body weight" required><button class="ghost">Log</button></div></form>${S.bw.slice().reverse().map((x,i)=>`<div class="line between">${dateLabel(x.d)}<b>${esc(x.v)} ${esc(x.unit||S.originalUnit)}</b>${small('deleteWeight','trash','Remove weight',S.bw.length-1-i)}</div>`).join('')}`
 }
 return `<div class="narrow stack"><section class="panel">${sectionTitle('Training history')}<div class="stack inset">${seg('history',['Workouts','Lifts','Weight'],tab)}${tab==='Workouts'?cycleHistory():''}<div>${content}</div></div></section>${S.legacyDraft?legacyCard():''}</div>`
}
function showSettings(){
 popup('Settings',`<div class="between"><b>Weight units</b>${seg('unit',units,S.unit)}</div>
 ${toggle('rest','','Rest timer',S.rest,'Starts after each checked set.')}
 ${btn('cloud','Cloud save '+icon('next'),'','wideLink')}
 <div><h3>Weight suggestions</h3><p>During Foundation and Strength, finish every target rep and mark a lift Easy to get a small increase within that phase. Hard sets and the start of Power lower the suggestion. Recovery uses lighter weights and never replaces your normal training loads. Adjust for your equipment and how you feel.</p></div>
 <h3>Backups</h3><div class="row">${btn('backup',icon('export')+' Export')}${btn('restore','Import')}</div>
 ${hasOld()?btn('oldBackup','Export original v1 backup','','link'):''}
 <small>RatLab Gym 2.3 · Backups contain your training data.</small>`,'settings')
}
function hasOld(){if(profile)return false;try{return !!localStorage.getItem(BEFORE)}catch{return false}}
function backup(data,name='gym'){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=`RatLab_${name}_${today()}.json`;
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
let signInEmail='';
function cloudPanel(){
 const s=sync.status(),busy=s.state==='syncing';
 const opt=(v,k,name)=>`<article class="paper"><h3>${name}</h3><p>${v.sessions.length} workouts · ${v.chs.length} speed logs</p><small>${v.savedAt?new Date(v.savedAt).toLocaleString():'No date'}</small><div class="row">${btn('version','Keep this copy',k)}${btn('copyOut','Export',k,'link')}</div></article>`;
 const status=`<div class="callout" role="status">${profile?`<b class="address">${esc(profile.email)}</b>`:''}${esc(s.message)}${s.connected&&s.at?`<small>Last sync · ${new Date(s.at).toLocaleString()}</small>`:''}</div>`;
 const backupLink=btn('backup','Export backup','','link');
 if(!s.connected){
   if(gymServices&&!blocked){
     popup('Save your progress',`<p>Use your email to sync your workouts and clubhead speed across devices. Guest progress stays on this device unless you choose to copy it.</p>
       ${emailForm()}<div class="between">${btn('close','Stay as guest','','link')}${backupLink}</div>`,'login');
   }else{
     popup('Device backup',`<p>Workouts and clubhead speed are saved in this browser. Export a copy before clearing your data or switching phones.</p>
      ${btn('backup','Export backup','','primaryBtn')}${btn('restore','Import backup')}`,'cloud');
   }
   return;
 }
 const logout=btn('disconnect',profile?'Sign out':'Disconnect this device','','link');
 let body;
 if(s.state==='expired')body=emailForm(profile.email);
 else if(busy)body='<p>Checking your progress…</p>';
 else if(s.remote)body=`<p>Export both copies first if you want to keep them. Choosing a copy replaces the other one.</p>${opt(S,'local','This device')}${opt(s.remote,'remote','Cloud')}`;
 else body=`<p>${profile?'Workouts, equipment and speed history sync here. Wait for Synced before closing this tab. Sign in again on a new device or after 24 hours.':'This device is linked to your original RatLab save. Disconnect to use a separate email account.'}</p>${btn('sync','Sync now','','primaryBtn')}`;
 popup('Cloud save',status+body+`<div class="between">${backupLink}${logout}</div>`,s.state==='expired'?'login':'cloud')
}
function emailForm(email=''){
 return `<form id="signIn" class="stack"><label>Email address<input type="email" inputmode="email" required autocomplete="email" placeholder="you@example.com" autocapitalize="none" maxlength="254" spellcheck="false" value="${esc(email)}" name="email" ${profile?'readonly':''}></label>
 <small class="authError" role="alert" hidden></small><button class="primaryBtn">Email me a code</button></form>`
}
function codeForm(email){
 signInEmail=email;
 popup('Check your email',`<p>Enter the six digit code sent to <b class="address">${esc(email)}</b>.</p>
 <form id="verify" class="stack"><label>Sign in code<input name="code" required maxlength="6" inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code"></label>
 <small class="authError" role="alert" hidden></small><button class="primaryBtn">Sign in</button></form>
 ${btn('cloud',profile?'Request another code':'Change email or resend','','link')}`,'login');
 $('#verify input').focus()
}
async function signIn(form,fields){
 const send=form.id==='signIn', email=send?fields.get('email').trim().toLowerCase():signInEmail;
 const output=form.querySelector('.authError'), button=form.querySelector('button'), label=button.textContent;
 if(button.disabled)return;
 button.disabled=true;button.textContent=send?'Sending…':'Signing in…';output.hidden=true;
 const current=()=>form.isConnected&&modal.open;
 try{
   if(send){
     await GymAccounts.send(email);
     if(current())codeForm(email);
     return
   }
   const account=await GymAccounts.login(email,fields.get('code'),profile,migrate);
   if(!current()){await GymAccounts.revoke(account);return}
   if(!profile&&account.revision===0&&S.savedAt&&confirm(`Copy this device’s ${S.sessions.length} workouts, ${S.chs.length} speed logs, equipment body weight and any unfinished sets to ${email}? The original stays on this device. Cancel to start with an empty account.`)){
     account.data=S;account.dirty=true
   }
   try{GymAccounts.enter(account)}catch(e){await GymAccounts.revoke(account);throw e}
 }catch(e){
   if(!current())return;
   output.hidden=false;
   output.textContent=e===429?'Too many attempts. Wait a few minutes before trying again.':
     e===403?'Check that you used the same email address.':
     !send&&[400,401,422].includes(e)?'That code is invalid or expired. Try again or request another.':
     e?.name==='QuotaExceededError'?'This tab could not save your session. Free up space first.':
     send?'Could not send a code. Check your address and connection.':'Could not finish signing in. Your current progress is unchanged.';
   button.disabled=false;button.textContent=label
 }
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button[data-a]');if(!b)return;
 const {a,k}=b.dataset;
 if(a.startsWith('test'))return checkClick(a,k);
 if(['roadmap','noJump','skipPower','recovery','nextCycle'].includes(a))return planAction(a);
 if(a.startsWith('chs'))return speedClick(a,k);
 switch(a){
 case 'page':close();jump(k);break;
 case 'close':close();break;
 case 'settings':showSettings();break;
 case 'research':research();break;
 case 'details':details(k);break;
 case 'day':if(!cycleState().done.includes(k)){day=k;render()}break;
 case 'switch':S.equip[k]=!S.equip[k];save();render();break;
 case 'saveSetup':popup('Save this setup','<form id="savePreset" class="stack"><label>Setup name<input name="gym" placeholder="Setup name" required maxlength="45"></label><button class="primaryBtn">Save setup</button></form>');break;
 case 'loadSetup':{
   const preset=S.setups[k];S.equip=equipment(preset.equip);S.dbmax=convert(+preset.dbmax||0,preset.unit||S.originalUnit,S.unit);
   save();render();toast('Setup loaded');break
 }
 case 'delSetup':if(confirm('Remove this saved setup?')){delete S.setups[k];save();render()}break;
 case 'start':start();break;
 case 'pos':S.draft.pos=+k;save();render();scrollTo(0,0);break;
 case 'done':toggleSet(+k);break;
 case 'eff':{const x=S.draft.items[S.draft.pos];x.eff=x.eff===k.toLowerCase()?'':k.toLowerCase();save();render();break}
 case 'extend':if(timer){timer.end+=30000;tick()}break;
 case 'skip':stopTimer();break;
 case 'finish':finish();break;
 case 'discard':if(confirm('Discard this unfinished workout and its sets?')){S.draft=null;active=false;stopTimer();save();render()}break;
 case 'history':historyTab=k;render();break;
 case 'legacy':archiveOld();break;
 case 'deleteWeight':if(confirm('Remove this weight entry?')){S.bw.splice(+k,1);save();render()}break;
 case 'unit':
   if(S.draft&&S.unit!==k)return toast('Finish your workout before changing units.');
   S.dbmax=convert(S.dbmax,S.unit,k);S.unit=k;save();render();showSettings();break;
 case 'rest':S.rest=!S.rest;if(!S.rest)stopTimer();save();showSettings();break;
 case 'cloud':cloudPanel();break;
 case 'disconnect':if(confirm(profile?(profile.dirty?'Changes have not synced. Signing out discards them. Sign out anyway?':'Sign out of this tab and return to guest mode?'):'Disconnect Gym here? The cloud copy stays saved.'))sync.disconnect();break;
 case 'sync':sync.sync();break;
 case 'version':if(confirm('Keep the '+(k==='local'?'device':'cloud')+' version and replace the other?'))sync.resolve(k);break;
 case 'copyOut':backup(k==='remote'?sync.status().remote:S,k);break;
 case 'backup':backup(S);break;
 case 'oldBackup':backup(parseJSON(localStorage.getItem(BEFORE)),'original');break;
 case 'restore':$('#import').click();break
 }
});
document.addEventListener('input',ev=>{
 const i=ev.target;
 if(!i.dataset.field||!S.draft)return;
 const r=S.draft.items[S.draft.pos].sets[+i.dataset.set];
 if(!r.done){r[i.dataset.field]=i.value===''?'':+i.value;save()}
});
document.addEventListener('submit',ev=>{
 ev.preventDefault();const f=ev.target;
 if(f.id.startsWith('chs'))return speedSubmit(ev);
 const fields=new FormData(f);
 if(f.id==='signIn'||f.id==='verify')return signIn(f,fields);
 if(f.id==='limit'){S.dbmax=+fields.get('max')||0;toast('Dumbbell limit saved')}
 else if(f.id==='savePreset'){
   const n=fields.get('gym').trim();
   if(!n||n in Object.prototype||n==='prototype')return toast('Choose a different name.');
   if(S.setups[n]&&!confirm('Replace the existing setup?'))return;
   S.setups[n]={equip:equipment(S.equip),dbmax:S.dbmax,unit:S.unit};close()
 }else if(f.id==='body')S.bw.push({d:today(),unit:S.unit,v:+fields.get('weight')});
 else return;
 save();render()
});
document.addEventListener('change',async ev=>{
 const e=ev.target;
 if(e.id==='lift'){lift=e.value;render()}
 if(e.id!=='import'||!e.files.length)return;
 const f=e.files[0];e.value='';
 try{
   if(f.size>4000000)throw Error();
   const raw=parseJSON(await f.text());if(!raw)throw Error();
   const next=migrate(raw);
   if(!confirm(`Restore ${next.sessions.length} workouts and ${next.chs.length} speed entries? This replaces local data${sync.status().connected?' and syncs to the cloud':''}.`))return;
   if(!profile)localStorage.setItem('speedgym.beforeImport',JSON.stringify(S));
   blocked=false;S=next;day=preferredDay();stopTimer();close();save();jump('train');toast('Backup restored')
 }catch{toast('Check the backup format and available storage.')}
});
window.addEventListener('storage',e=>{
 if(profile||e.key!==LS||!e.newValue||storeIssue||blocked)return;
 try{
  const incoming=migrate(parseJSON(e.newValue));
  if(incoming.savedAt<=S.savedAt)return;
  S=incoming;if(!S.draft){active=false;stopTimer()}
  day=preferredDay();render()
 }catch{toast('Could not read the update from another tab.')}
});
render();
if(!blocked)sync.start();
if(profile){
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 window.addEventListener('beforeunload',e=>{
   if(profile.dirty && document.body.childElementCount && !document.querySelector('#verify')){e.preventDefault();e.returnValue=true}
 })
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>toast('Offline app files unavailable. Try reloading.'));

