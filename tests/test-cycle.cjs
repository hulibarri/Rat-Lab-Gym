'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'), {resolve}=require('node:path'), vm=require('node:vm');
const source=['program','cycle','checks'].map(name=>readFileSync(resolve(__dirname,'../'+name+'.js'),'utf8')).join('\n');
function fixture(){
 const S={plan:{cycle:1,recovery:false},sessions:[],chs:[]};
 const round=n=>+n.toFixed(1);
 const app=vm.runInNewContext(source+'\n({planData,cycleState,preferredDay,planIds,prescription,planLoad,cycleChecks,testSummary})',{
   S,round,convert:(n,a,b)=>a===b?+n:round(+n*(b==='kg'?0.45359237:2.20462262)),
   today:()=> '2026-12-20',validDate:d=>Number.isFinite(Date.parse(d)),document:{addEventListener(){}}
 });
 function add(week,w,options={}){S.sessions.push({cycle:1,week,w,stage:'train',credit:true,...options})}
 function fill(n=12){for(let i=1;i<=n;i++){add(i,'B');add(i,'A')}}
 return {S,add,fill,...app};
}

test('Old sessions, partial saves, repeated days and a missing week cannot move the plan forward',()=>{
 const {S,add,cycleState,preferredDay,planData}=fixture();
 S.plan=planData({});S.sessions.push({w:'A',d:'2025-12-01'});
 add(1,'A',{credit:false});S.last='A';
 assert.equal(cycleState().count,0);
 assert.equal(preferredDay(),'A');
 add(1,'B');add(1,'B');add(2,'B');add(2,'A',{cycle:2});
 assert.equal(cycleState().count,1);
 assert.equal(preferredDay(),'A');
 add(1,'A');
 assert.equal(cycleState().week,2);
 assert.equal(cycleState().count,3);
});

test('A and B in either order complete 24 sessions across three training blocks',()=>{
 const {add,cycleState,planIds,prescription,preferredDay}=fixture();
 for(let week=1;week<=12;week++){
   const c=cycleState(),block=Math.floor((week-1)/4);
   assert.equal(c.week,week);assert.equal(c.block,block);
   assert.equal(prescription('bench',c).reps,[8,6,5][block]);
   assert.equal(prescription('jump',c).sets,[2,3,4][block]);
   assert.equal(planIds('A',{}).length,6);
   const order=week%2?['B','A']:['A','B'];
   add(week,order[0]);
   assert.equal(preferredDay(),order[1]);
   add(week,order[1]);
 }
 assert.equal(cycleState().stage,'review');
 assert.equal(cycleState().count,24);
 assert.equal(planIds('A',{}).length,0);
});

test('Recovery is optional, has no throws or jumps and never changes the next cycle count',()=>{
 const {S,fill,add,cycleState,planIds,prescription}=fixture();
 fill();S.plan.recovery=true;
 assert.equal(cycleState().stage,'recovery');
 for(const medball of [true,false]){
   const ids=planIds('B',{barbell:true,rack:true,deadlifts:true,medball});
   assert.equal(ids.length,5);
   assert.ok(!ids.some(id=>['jump','toss'].includes(id)));
   for(const id of ids)assert.ok(prescription(id,cycleState()).sets<=2);
 }
 add(12,'A',{stage:'recovery'});assert.equal(cycleState().done.length,1);
 add(12,'B',{stage:'recovery'});assert.ok(cycleState().recovered);
 assert.equal(cycleState().stage,'review');
 S.plan={cycle:2,recovery:false};
 assert.equal(cycleState().count,0);assert.equal(cycleState().week,1);
 assert.equal(S.sessions.length,26);
});

test('Suggestions respect effort, all reps, units, caps, new blocks and prior normal weights',()=>{
 const {cycleState,prescription,planLoad}=fixture();
 const base=cycleState();
 const record={cycle:1,week:1,stage:'train',unit:'lb',sets:Array.from({length:3},()=>({w:50,r:8})),complete:true,targetSets:3,targetReps:8,eff:'easy'};
 const load=({history=[record],c=base,cap=0,unit='lb',id='bench'}={})=>planLoad(prescription(id,c),c,history,unit,'lb',cap);
 assert.equal(load(),52.5);assert.equal(load({id:'squat'}),55);
 assert.equal(load({cap:40}),40);
 assert.equal(load({unit:'kg'}),23.7);
 assert.equal(load({history:[{...record,eff:'hard'}]}),45);
 assert.equal(load({history:[{...record,complete:false}]}),50);
 assert.equal(load({history:[{...record,sets:[...record.sets.slice(1),{w:50,r:7}]}]}),50);
 assert.equal(load({c:{...base,block:2,week:9}}),45);
 assert.equal(load({c:{...base,block:3,stage:'recovery'}}),37.5);
 const recovery={...record,stage:'recovery',sets:[{w:20,r:5}]};
 assert.equal(load({history:[record,recovery],c:{...base,cycle:2}}),50);
 assert.equal(load({id:'toss'}),50);
 assert.equal(load({id:'plank'}),'');
});

test('Weekly comparisons require valid five swing driver tests in the selected cycle',()=>{
 const {S,fill,cycleChecks,testSummary}=fixture();
 const row={cycle:1,week:1,club:'Driver',src:'GC3',d:'2026-01-01',v:100,test:true,swings:[98,99,100,101,102]};
 S.chs.push({...row,src:'manual'},{...row,club:'5 iron'},{...row,swings:[100]},{...row,v:101},
   {...row,week:2},{...row,d:'2026-02-30'},row);
 assert.equal(cycleChecks(1).length,1);
 assert.doesNotMatch(testSummary(1),/finish missing/);
 fill();assert.match(testSummary(1),/finish missing/);
 S.chs.push({...row,week:12,v:105,swings:[103,104,105,106,107]});
 assert.match(testSummary(1),/\+5\.0/);
 S.plan.cycle=2;
 assert.equal(cycleChecks(2).length,0);assert.equal(cycleChecks(1).length,3);
 assert.match(testSummary(1),/\+5\.0/);
});
