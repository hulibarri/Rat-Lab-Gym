'use strict';
// The calendar is advisory. Only a finished A and B can advance a training week.
const blocks=[
 {name:'Foundation',range:'Weeks 1 to 4',guide:'Use comfortable weights. Finish with a few reps in reserve and practice steady landings.'},
 {name:'Strength',range:'Weeks 5 to 8',guide:'Use controlled reps. Add weight only after every target feels easy. Keep two reps in reserve.'},
 {name:'Power',range:'Weeks 9 to 12',guide:'Use lighter weights. Move with speed on the way up and control the return. End a set when speed drops.'},
 {name:'Recovery',range:'After week 12',guide:'Take two easy sessions with fewer sets and lighter weights. Skip jumps and throws. Leave a full day between sessions.'}
];
function planNumber(n){return Number.isSafeInteger(n)&&n>0&&n<1000000}
function planData(raw){
 const cycle=planNumber(raw.plan?.cycle)?raw.plan.cycle:1;
 return {cycle,recovery:raw.plan?.recovery===true};
}
function cycleState(data=S){
 const {cycle,recovery}=data.plan;
 const finished=new Set();
 for(const x of data.sessions){
   if(x.cycle!==cycle||x.credit!==true||!['A','B'].includes(x.w))continue;
   if(x.stage==='train'&&Number.isInteger(x.week)&&x.week>=1&&x.week<=12)finished.add(x.week+x.w);
   if(x.stage==='recovery'&&x.week===12)finished.add('r'+x.w);
 }
 let week=1;
 while(week<=12&&finished.has(week+'A')&&finished.has(week+'B'))week++;
 const complete=week===13;
 if(complete)week=12;
 const recovered=complete&&finished.has('rA')&&finished.has('rB');
 const stage=!complete?'train':(recovery&&!recovered?'recovery':'review');
 const done=['A','B'].filter(w=>finished.has((stage==='recovery'?'r':week)+w));
 const count=complete?24:2*(week-1)+done.length;
 const block=stage==='recovery'?3:Math.floor((week-1)/4);
 return {cycle,week,stage,block,count,done,recovered};
}
function preferredDay(data=S){
 const c=cycleState(data);
 if(data.draft)return data.draft.day;
 if(c.done.length===1)return c.done[0]==='A'?'B':'A';
 const last=data.sessions.at(-1);
 if(last?.credit===false&&matchesWeek({...last,day:last.w},c)&&['A','B'].includes(last.w))return last.w;
 return c.count===0&&c.cycle===1&&data.last==='A'?'B':'A';
}
function stamp(c){return {cycle:c.cycle,week:c.week,stage:c.stage}}
function matchesWeek(d,c){
 return d.cycle===c.cycle&&d.week===c.week&&d.stage===c.stage&&c.stage!=='review'&&!c.done.includes(d.day)
}
// Each phase is an adaptation. Earlier drafts keep their original sets, reps and timer.
function prescription(id,c,item){
 const base=moves[id];
 let {sets,reps,rest}=base;
 if(item)return {...base,sets:item.sets.length,reps:Number.isInteger(item.target)?item.target:reps,rest:Number.isInteger(item.rest)?item.rest:rest};
 const p=c.block;
 if(id==='jump'||id==='toss'){
   sets=[2,3,4,0][p];reps=3;rest=120;
 }else if(loadMode(base)){
   sets=[3,3,3,2][p];reps=[8,6,5,5][p];rest=[90,120,120,90][p];
 }else if(base.mode==='time'){
   sets=[2,3,2,1][p];reps=(id==='side'?[20,25,20,15]:[25,35,30,20])[p];
 }else {
   sets=[2,3,2,1][p];reps=(id==='lunge'?[8,8,6,6]:[10,12,8,8])[p];
 }
 return {...base,sets,reps,rest}
}
let skipJump=false;
function planIds(day,eq,c=cycleState()){
 return c.stage==='review'?[]:routine(day,eq,skipJump||c.stage==='recovery')
   .filter(id=>c.stage!=='recovery'||(id!=='jump'&&id!=='toss'))
}
function prescribed(id){
 const item=S.draft?.items.find(x=>x.id===id);
 return prescription(id,cycleState(),item)
}
function planLoad(m,c,history,unit,originalUnit,cap){
 if(!loadMode(m))return '';
 const last=history?.findLast(x=>x.stage!=='recovery'&&x.sets.length);
 if(!last)return '';
 let w=Math.min(...last.sets.map(s=>convert(s.w,last.unit||originalUnit,unit)));
 if(!Number.isFinite(w)||w<=0)return '';
 const sameBlock=last.stage==='train'&&Math.floor((last.week-1)/4)===c.block&&last.cycle===c.cycle;
 const full=last.complete===true&&last.sets.length>=(last.targetSets||m.sets)&&last.sets.every(s=>s.r>=(last.targetReps||m.reps));
 if(m.mode!=='ball'){
   const step=unit==='kg'?(m.mode==='bb'?2.5:1):(m.mode==='bb'?5:2.5);
   const reduce=last.eff==='hard'||(!sameBlock&&c.block===2);
   const factor=c.stage==='recovery' ? 0.75 : reduce ? 0.9 : 1;
   if(factor<1){
     const adjusted=Math.round(w*factor/step)*step;
     w=adjusted>0&&adjusted<w?adjusted:w*factor
   }else if(sameBlock&&full&&last.eff==='easy'&&c.block!==2)w+=Math.min(step,w*.1)
 }
 if(m.mode==='db'&&cap)w=Math.min(w,cap);
 return round(w)>0?round(w):''
}
function sessionLabel(s){
 if(!planNumber(s.cycle)||!Number.isInteger(s.week))return '';
 return `Cycle ${s.cycle} · ${s.stage==='recovery'?'Recovery':'Week '+s.week}${s.credit===false?' · Partial':''}`
}
function recoveryHint(c){
 const last=S.sessions.findLast(x=>x.stage==='train'||x.stage==='recovery');
 if(!last)return '';
 const since=(Date.parse(today())-Date.parse(last.d))/86400000;
 if(since>=0&&since<2)return 'Plan a full day off between lifts. Wait until you feel recovered.';
 if(since>=14)return 'Returning after a break? Start lighter and check your form before adding weight.';
 return '';
}
function phaseBar(c){
 const marks=Array.from({length:12},(_,i)=>`<i class="${(i+1)*2<=c.count?'hit':i+1===c.week?'now':''}"></i>`).join('');
 const recovery=c.stage==='recovery', hint=recoveryHint(c);
 const logged=cycleChecks(c.cycle).some(x=>x.week===c.week);
 return `<section class="panel progressPanel">
   ${btn('roadmap',`<span class="between"><span><b>${recovery?'Recovery week':'Week '+c.week+' of 12'}</b><span class="cycleTag">${recovery?'Cycle '+c.cycle:blocks[c.block].name}</span></span>${icon('next')}</span>
   <span class="weekTrack" aria-hidden="true">${marks}</span>`,'','roadmapBtn')}
   <div class="between cycleFoot"><span>${recovery?c.done.length+' of 2 easy sessions':'Cycle '+c.cycle+' · '+c.count+' of 24 done'}</span>${recovery?btn('nextCycle','Next cycle '+icon('next'),'','link'):btn(logged?'testList':'testLog',icon('speed')+(logged?'Test saved':'GC3 test'),'','link')}</div>
   ${hint?`<small class="recoverNote">${hint}</small>`:''}
 </section>`
}
function phaseInfo(){
 const c=cycleState();
 popup('Your 12 week plan',`<div class="eyebrow">Cycle ${c.cycle} · ${c.count} of 24 workouts</div>
 <p>Complete A and B on separate days, with at least one day off in between. Missed time keeps your place. Finishing early saves the sets you did and leaves the session open on your plan.</p>
 <div class="phaseList">${blocks.map((p,i)=>`<article class="${c.block===i&&c.stage!=='review'?'current':''}"><span class="eyebrow">${p.range}</span><h3>${p.name}</h3><p>${p.guide}</p></article>`).join('')}</div>
 <h3>After week 12</h3><p>Compare your weekly driver tests. Take an optional lighter week, then start a new cycle when ready. Your training history and weights carry over. Each cycle gets its own speed baseline.</p>
 <p class="subtitle">RatLab adapts exercises from successful programs. The timing, load changes and recovery week are coaching choices.</p>
 ${btn('testList','Weekly driver tests '+icon('next'))}${btn('research','Exercise studies '+icon('book'),'','link')}`)
}
function cycleReview(c){
 const tests=cycleChecks(c.cycle),end=tests.some(x=>x.week===12);
 const ready=c.recovered;
 return `<div class="dashboard"><div class="primary stack">
 <section class="hero reviewHero">${heroPattern()}<img class="emblem" src="fitness.webp" alt="RatLab Fitness">
 <div class="heroBody"><div class="eyebrow"><i class="stripes"></i>Cycle ${c.cycle} complete</div><h1>12 weeks<br>done</h1>
 <div class="meta">${icon('check')}24 workouts</div>
 ${btn(ready?'nextCycle':'recovery',(ready?'Start cycle '+(c.cycle+1):'Take recovery week')+icon('go'),'','primaryBtn')}
 </div></section>
 <section class="panel pad stack"><h2>Driver results</h2>${testSummary(c.cycle)}
 ${end?'':btn('testLog','Log week 12 test','','ghost')}${btn('testList','Review weekly tests','',end?'ghost':'link')}</section>
 <section class="panel pad stack"><h2>What’s next</h2>
 <p>${ready?'Your two recovery workouts are done. Start your next cycle when you feel ready.':'I recommend a lighter week with two easy sessions, fewer sets and no jumps or throws. You can also take time off and start the next cycle when ready.'}</p>
 <p>All previous results stay in History. Cycle ${c.cycle+1} starts at week 1 with a fresh driver baseline and your previous training weights as a guide.</p>
 ${!ready?btn('nextCycle','Start cycle '+(c.cycle+1)+' now','','ghost'):''}</section>
 </div><aside class="stack">${speedCard()}${equipmentCard(true)}</aside></div>`
}
function planAction(a){
 const c=cycleState();
 if(a==='roadmap')return phaseInfo();
 if(a==='noJump'&&!S.draft){skipJump=!skipJump;render();return}
 if(a==='skipPower'&&S.draft){
   const d=S.draft;
   if(!['jump','toss'].includes(d.items[0]?.id)||d.items.length<2)return;
   const x=d.items[0], logged=x.sets.filter(r=>r.done);
   if(logged.length===x.sets.length)return;
   if(logged.length)x.sets=logged;
   else d.items.shift();
   d.pos=logged.length?1:0;
   if(x.id==='jump')d.skippedJump=true;
   else d.skippedThrow=true;
   stopTimer();save();render();return
 }
 if(S.draft||blocked)return;
 if(a==='recovery'&&c.stage==='review'&&!c.recovered){
   S.plan.recovery=true;
 }else if(a==='nextCycle'&&c.count===24){
   if(!confirm(`Start cycle ${c.cycle+1} at week 1? Your workouts and speed tests stay in History. ${cycleChecks(c.cycle).some(x=>x.week===12)?'':'You have not logged the final driver test. '}This closes cycle ${c.cycle}.`))return;
   S.plan={cycle:c.cycle+1,recovery:false};
 }else return;
 skipJump=false;day='A';close();save();jump('train')
}
function cycleHistory(){
 const c=cycleState();
 const cycles=[...new Set(S.sessions.filter(x=>planNumber(x.cycle)&&x.week===12&&x.credit).map(x=>x.cycle))]
 .filter(n=>n<c.cycle||(n===c.cycle&&c.count===24)).sort((a,b)=>b-a);
 if(!cycles.length)return '';
 return `<section class="stack"><h3>Cycle results</h3>${cycles.map(n=>`<details class="cycleResult" ${n===cycles[0]?'open':''}><summary>Cycle ${n}</summary>${testSummary(n)}</details>`).join('')}</section>`
}

function dayPicker(c,value){
 return `<div class="seg">${['A','B'].map(w=>btn('day',w+(c.done.includes(w)?icon('check'):''),w,'',`aria-pressed="${value===w}" ${c.done.includes(w)?'disabled':''}`)).join('')}</div>`
}
