'use strict';
// Only a five swing GC3 test counts toward the weekly comparison.
// Ordinary Driver entries remain visible in Speed.
function testDay(d) {
  return validDate(d) && d >= '1900-01-01' && d <= today() &&
    new Date(d).toISOString().slice(0,10) === d;
}
function testAverage(swings) {
  return round(swings.reduce((sum,v)=>sum+v,0) / swings.length);
}
function cycleChecks(cycle) {
  const current = cycleState();
  if (!Number.isSafeInteger(cycle) || cycle < 1 || cycle > current.cycle) return [];
  const maxWeek = cycle === current.cycle ? current.week : 12;
  return S.chs.filter(r=>r?.test === true && r.src === 'GC3' && r.club === 'Driver' &&
    r.cycle === cycle && Number.isInteger(r.week) && r.week >= 1 && r.week <= maxWeek &&
    testDay(r.d) && Array.isArray(r.swings) && r.swings.length === 5 &&
    r.swings.every(n=>Number.isFinite(n) && n>=1 && n<=250) &&
    Number.isFinite(r.v) && round(r.v) === testAverage(r.swings))
    .sort((a,b)=>a.week-b.week);
}
function testSummary(cycle) {
  const rows=cycleChecks(cycle), first=rows[0], last=rows.at(-1);
  const metric=r=>`<div><span>Week ${r.week}</span><strong>${r.v.toFixed(1)}</strong></div>`;
  const missing=[];
  if (first?.week!==1) missing.push('Week 1 baseline missing');
  const state=cycleState();
  if (last?.week!==12 && (cycle<state.cycle || state.week===12)) missing.push('Week 12 finish missing');
  let values='<p>No weekly tests logged for this cycle.</p>';
  if (first && first.week===last.week) {
    values=`<p><b>Week ${first.week} · ${first.v.toFixed(1)} mph</b><br>One test logged. A second week is needed to compare.</p>`;
  } else if (first) {
    const delta=round(last.v-first.v);
    values=`<div class="gcMetrics">${metric(first)}${metric(last)}
      <div><span>Change</span><strong>${delta>0?'+':''}${delta.toFixed(1)}</strong></div>
    </div>`;
  }
  return `<div class="gcSummary"><div class="eyebrow">Driver averages · mph</div>
    ${values}${missing.length?`<small>${missing.join(' · ')}.</small>`:''}</div>`;
}
function checkCard() {
  const {cycle,week}=cycleState(), tests=cycleChecks(cycle);
  const current=tests.find(r=>r.week===week);
  const steps=Array.from({length:12},(_,i)=>`<i class="${tests.some(r=>r.week===i+1)?'done':i+1===week?'now':''}"></i>`).join('');
  return `<section class="panel gcCard">
    ${sectionTitle('GC3 driver test',btn('testList','History '+icon('next'),'','link'))}
    <div class="inset">
      <div class="between"><b>Week ${week}</b><span class="subtitle">${tests.length} of 12 logged</span></div>
      <div class="gcSteps" aria-hidden="true">${steps}</div>
      ${current?`<p><b>${current.v.toFixed(1)} mph</b> average · ${Math.max(...current.swings).toFixed(1)} peak</p>`:
        `<p>${week===1?'Set your baseline':week===12?'Record your final average':'Track this week’s average'} with five driver swings.</p>`}
      ${btn('testLog',current?icon('check')+'Review test':icon('plus')+'Log five swings',week,'ghost')}
    </div>
  </section>`;
}
function checkClick(a,k) {
  const state=cycleState(), rows=cycleChecks(state.cycle);
  if (a==='testList') {
    const list=Array.from({length:state.week},(_,i)=>{
      const week=state.week-i, r=rows.find(x=>x.week===week);
      const text=r?`<b>${r.v.toFixed(1)}</b> avg · ${Math.max(...r.swings).toFixed(1)} peak`:'Log test';
      return btn('testLog',`<span class="grow">Week ${week}<small>${r?dateLabel(r.d):'No entry'}</small></span>
        <span>${text}</span>${icon('next')}`,week,'gcWeek');
    }).join('');
    popup('Cycle '+state.cycle+' · GC3 tests',testSummary(state.cycle)+
      `<p class="subtitle">Log a missed week only if you recorded all five clubhead speeds for that date.</p><div>${list}</div>`,'testList');
    return;
  }
  if (a!=='testLog') return;
  const week=k==null||k===''?state.week:Number(k);
  if (!Number.isInteger(week) || week<1 || week>state.week) return toast('Choose a current or earlier week.');
  const entry=rows.find(x=>x.week===week);
  const selected=entry?.d || (week===state.week ? today() : '');
  const inputs=Array.from({length:5},(_,i)=>`<label>Swing ${i+1}
    <input type="number" inputmode="decimal" name="speed" min="1" max="250" step="0.01"
      aria-label="Swing ${i+1} in mph" required value="${entry?.swings[i]??''}" placeholder="mph"></label>`).join('');
  popup('Week '+week+' · Driver test',`
    <form id="testForm" class="stack" data-cycle="${state.cycle}" data-week="${week}">
      <p>After your usual warmup, record five consecutive driver swings on your GC3. Use the same driver and swing intent each week.</p>
      <label>Test date<input type="date" name="date" min="1900-01-01" max="${today()}" value="${selected}" required></label>
      <div><h3>Clubhead speed · mph</h3><div class="gcInputs">${inputs}</div></div>
      <output class="gcPreview" aria-live="polite"></output>
      <p class="gcError" role="alert"></p>
      <button class="primaryBtn">${entry?'Replace':'Save'} week ${week} test</button>
      ${btn('testList','Weekly history','','link')}
    </form>`,'testLog');
  testPreview($('#testForm'));
}
function testSpeeds(form) {
  const nums=new FormData(form).getAll('speed').map(Number);
  return nums.length===5 && nums.every(v=>Number.isFinite(v) && v>=1 && v<=250) ? nums : null;
}
function testPreview(form) {
  const swings=testSpeeds(form);
  form.querySelector('.gcPreview').textContent=swings
    ? testAverage(swings).toFixed(1)+' mph average · '+Math.max(...swings).toFixed(1)+' peak'
    : 'Enter all five speeds to see your average.';
  form.querySelector('.gcError').textContent='';
}
document.addEventListener('input',ev=>{
  if (ev.target.form?.id==='testForm') testPreview(ev.target.form);
});
document.addEventListener('submit',ev=>{
  const form=ev.target;
  if (form.id!=='testForm') return;
  ev.preventDefault();
  const error=msg=>{form.querySelector('.gcError').textContent=msg};
  const state=cycleState(), cycle=Number(form.dataset.cycle), week=Number(form.dataset.week);
  if (blocked) return error('Storage unavailable. Export a backup in Settings before editing.');
  if (cycle!==state.cycle || !Number.isInteger(week) || week<1 || week>state.week)
    return error('Your training week has changed. Reopen weekly history.');
  const d=form.elements.date.value, swings=testSpeeds(form);
  if (!testDay(d)) return error('Enter the actual test date, today or earlier.');
  if (!swings) return error('Enter five readings between 1 and 250 mph.');
  const rows=cycleChecks(cycle);
  if (rows.some(r=>(r.week<week && r.d>d)||(r.week>week && r.d<d)))
    return error('Check the date. Tests must be in week order.');
  const previous=rows.filter(r=>r.week===week);
  if (previous.length && !confirm('Replace the five GC3 readings for week '+week+'? This changes your speed history.')) return;
  const record={club:'Driver', d, t:Date.now(), v:testAverage(swings), swings, src:'GC3', cycle, week, test:true};
  if (previous.length) S.chs=S.chs.filter(r=>!previous.includes(r));
  S.chs.push(record);
  save(); close(); render();
  if (!storeIssue) toast('Week '+week+' · '+record.v.toFixed(1)+' mph average');
});
