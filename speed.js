'use strict';
const chsClubs = [
  'Driver', '5 iron', '3 wood', '5 wood', '7 wood',
  '2 hybrid', '3 hybrid', '4 hybrid', '5 hybrid',
  '2 iron', '3 iron', '4 iron', '6 iron', '7 iron', '8 iron', '9 iron',
  'Pitching wedge', 'Gap wedge', 'Sand wedge', 'Lob wedge'
];
function chsName(entry) {
  return chsClubs.includes(entry.club) ? entry.club : 'Unspecified';
}
function chsRows(name = club) {
  return S.chs.map((entry, index) => ({entry, index}))
    .filter(({entry}) => chsName(entry) === name)
    .map(({entry, index}) => {
      const swings = Array.isArray(entry.swings) && entry.swings.length > 0 &&
        entry.swings.length <= 50 && entry.swings.every(x => Number.isFinite(x) && x > 0)
        ? entry.swings : [entry.v];
      return {index, d:entry.d, swings, avg:round(swings.reduce((a,b) => a+b,0)/swings.length),
        peak:Math.max(...swings)};
    }).sort((a,b) => a.d.localeCompare(b.d) || a.index-b.index);
}
const chsFmt = n => n.toFixed(1);
const chsGoal = () => Number.isFinite(S.goals?.[club]) && S.goals[club] > 0 ? S.goals[club] : 0;
function chsGauge() {
  // Decorative speedometer. It never encodes a sample reading.
  return `<svg class="chsGauge" viewBox="0 0 108 80" aria-hidden="true">
    <path d="M10 68A47 47 0 1 1 98 68" fill="none" stroke="var(--line)" stroke-width="9"/>
    <path d="M10 68A47 47 0 1 1 98 68" fill="none" stroke="var(--red)" stroke-width="9" pathLength="100" stroke-dasharray="73 27"/>
    <path d="M18 65A38 38 0 1 1 90 65" fill="none" stroke="var(--muted)" stroke-width="5" pathLength="100" stroke-dasharray="0.85 5.35"/>
    <path d="M48 48L84 24 57 56Z" fill="var(--cream)"/>
    <circle cx="53" cy="51" r="7" fill="var(--red)"/><circle cx="53" cy="51" r="3" fill="var(--panel)"/>
    </svg>`;
}
function speedCard() {
  const last = chsRows().at(-1);
  return `<section class="panel chsCard">
    ${sectionTitle('Clubhead speed',btn('chsView','Details '+icon('next'),'','link chsDetails'))}
    <div class="inset">
      <div class="chsOverview">${chsGauge()}
        <div>${last ? `<strong class="chsReading">${chsFmt(last.avg)} <span>mph</span></strong>
        <p>${esc(club)} · Last average</p>` :
        `<strong>Set your baseline</strong><p>Log your first ${esc(club === 'Driver' ? 'driver' : club)} speed.</p>`}</div>
      </div>
      ${btn('chsAdd',icon('plus')+'Log speed','','ghost chsLogBtn')}
    </div></section>`;
}
function chsGraph(rows) {
  const sample = rows.slice(-12);
  if (sample.length < 2) return `<p class="subtitle chsEmpty">Log ${sample.length ? 'one more session' : 'two sessions'} with the same club to see your trend.</p>`;
  const values = sample.flatMap(r => [r.avg,r.peak]);
  const span = Math.max(4, Math.max(...values) - Math.min(...values));
  const step = Math.ceil(span/4);
  const lo = Math.max(0, Math.floor(Math.min(...values))-step);
  const hi = Math.max(lo+4, Math.ceil(Math.max(...values))+step);
  const x = i => round(52+292*i/(sample.length-1));
  const y = n => round(118-103*(n-lo)/(hi-lo));
  const series = (prop,color) => `
    <polyline points="${sample.map((r,i)=>x(i)+','+y(r[prop])).join(' ')}"
      fill="none" stroke="${color}" stroke-width="${prop==='avg'?3:1.5}" stroke-linejoin="round"/>
    ${sample.map((r,i)=>`<circle cx="${x(i)}" cy="${y(r[prop])}" r="3.2" fill="${color}"><title>${dateLabel(r.d)} · ${chsFmt(r[prop])} mph</title></circle>`).join('')}`;
  const start=sample[0].d, end=sample.at(-1).d;
  return `<div class="chsLegend"><span>Average</span><span>Peak</span><small>Last ${sample.length} sessions · mph</small></div>
    <svg class="chsGraph" role="img" aria-label="${esc(club)} speed from ${dateLabel(start)} to ${dateLabel(end)}. Each point is one session. Values are listed below." viewBox="0 0 360 132">
    ${[lo,(lo+hi)/2,hi].map(n=>`<path d="M45 ${y(n)}H352" stroke="var(--line)"/><text x="0" y="${y(n)+4}">${n}</text>`).join('')}
    ${series('peak','var(--cream)')}${series('avg','var(--red)')}</svg>
    <div class="between chsDates"><span>${dateLabel(start)}</span><span>${dateLabel(end)}</span></div>`;
}
function speedScreen() {
  const rows = chsRows(), last = rows.at(-1), target = chsGoal();
  const other = !['Driver','5 iron'].includes(club);
  const legacy = club === 'Unspecified';
  const change = last && round(last.avg-rows[0].avg);
  const fastest = rows.reduce((p,r)=>Math.max(p,r.peak),0);
  return `<div class="narrow stack chsPage">
    <section class="panel">${sectionTitle('Clubhead speed',btn('chsAdd',icon('plus')+'Log speed','','primaryBtn chsAdd'))}
      <div class="inset">
        <div class="seg chsTabs">${['Driver','5 iron'].map(name=>btn('chsClub',name,name,'',`aria-pressed="${club===name}"`)).join('')}
          ${btn('chsOther',(other?esc(club):'More')+icon('next'),'','',`aria-pressed="${other}" aria-label="Select another club"`)}</div>
        ${legacy?'<p class="subtitle">Earlier entries had no club label. They stay separate from your club averages.</p>':''}
        ${last ? `<div class="chsStats">
          <div><span>Latest avg</span><strong>${chsFmt(last.avg)}</strong></div>
          <div><span>Best swing</span><strong>${chsFmt(fastest)}</strong></div>
          <div><span>Avg change</span><strong>${rows.length > 1 ? (change>0?'+':'')+chsFmt(change) : '…'}</strong></div>
        </div><p class="subtitle">All speeds in mph. Change compares your latest average with your first session.</p>${chsGraph(rows)}` :
        `<div class="chsIntro">${chsGauge()}<h3>Set your ${esc(club === 'Driver' ? 'driver' : club)} baseline</h3>
         <p class="subtitle">Enter one or more clubhead speeds from your launch monitor. Use the same club, device and swing intent each time.</p></div>`}
        ${legacy?'':`<div class="between chsGoal"><div>${target?`<strong>Average goal · ${chsFmt(target)} mph</strong>${last?`<p>${last.avg>=target?'Reached in your latest session':chsFmt(target-last.avg)+' mph to go'}</p>`:''}`:'Target average'}</div>
          ${btn('chsSetGoal',target?'Edit goal':'Set goal','','link')}</div>`}
        ${!legacy && S.chs.some(e=>chsName(e)==='Unspecified')?btn('chsClub','View earlier untagged speeds '+icon('next'),'Unspecified','wideLink'):''}
      </div>
    </section>
    ${club==='Driver'?checkCard():''}
    ${last ? `<section class="panel">${sectionTitle('Speed history',`<span class="subtitle">${rows.length} session${rows.length===1?'':'s'}</span>`)}
      <div class="inset">${rows.slice().reverse().map(r=>`<div class="between line chsHistory"><div class="grow">
        <strong>${dateLabel(r.d)}</strong>${S.chs[r.index].test&&S.chs[r.index].src==='GC3'?`<small>GC3 · Cycle ${esc(S.chs[r.index].cycle)} · Week ${esc(S.chs[r.index].week)}</small>`:''}
        <p>${chsFmt(r.avg)} avg · ${chsFmt(r.peak)} peak · mph</p>
        ${r.swings.length>1?`<details><summary>${r.swings.length} swings</summary><p>${r.swings.map(chsFmt).join(' · ')}</p></details>`:''}
        </div>${small('chsDelete','trash','Remove speed session from '+dateLabel(r.d),r.index)}</div>`).join('')}</div></section>` : ''}
  </div>`;
}
function chsInput(n) {
  return `<div class="row chsEntry">
  <label for="chsSwing${n}">Swing ${n}</label>
  <input id="chsSwing${n}" name="speed" aria-label="Swing ${n} speed in mph" type="text" inputmode="decimal" autocomplete="off" maxlength="400" placeholder="mph" required>
  ${n>1?small('chsDrop','x','Remove swing '+n,n):''}</div>`;
}
function chsLog() {
  popup('Log speed',`<form id="chsLog" class="stack">
    <div class="chsFields"><label>Club<select name="club">${chsClubs.map(c=>`<option${club===c?' selected':''}>${c}</option>`).join('')}</select></label>
    <label>Date<input name="date" type="date" required min="1900-01-01" max="${today()}" value="${today()}"></label></div>
    <div><h3>Clubhead speed · mph</h3><p class="subtitle">Add a field for each swing or paste readings separated by spaces or commas.</p></div>
    <div id="chsInputs">${chsInput(1)}</div>
    ${btn('chsMore',icon('plus')+'Add swing','','ghost')}
    <p class="chsError" role="alert"></p><button class="primaryBtn">Save session</button>
    </form>`,'chs');
}
function speedClick(a,k) {
  if (a==='chsView') jump('speed');
  else if (a==='chsAdd') chsLog();
  else if (a==='chsClub') {
    if (![...chsClubs,'Unspecified'].includes(k)) return;
    if (modal.open) close();
    club=k;
    render();
  } else if (a==='chsOther') {
    const names=chsClubs.slice(2);
    if (S.chs.some(e=>chsName(e)==='Unspecified')) names.push('Unspecified');
    popup('Choose a club',`<div class="chsPicker">${names.map(name=>{
      const count=S.chs.filter(e=>chsName(e)===name).length;
      return btn('chsClub',name+(count?` <small>(${count})</small>`:''),name,'ghost');
    }).join('')}</div>`,'chs');
  } else if (a==='chsMore') {
    const n=$('#chsInputs').children.length+1;
    if (n>50) return toast('Up to 50 swings per session.');
    $('#chsInputs').insertAdjacentHTML('beforeend',chsInput(n));
    $('#chsSwing'+n).focus();
  } else if (a==='chsDrop') {
    const inputs=$('#chsInputs'), values=[...inputs.querySelectorAll('input')].map(input=>input.value);
    values.splice(Number(k)-1,1);
    inputs.innerHTML=values.map((_,i)=>chsInput(i+1)).join('');
    [...inputs.querySelectorAll('input')].forEach((input,i)=>input.value=values[i]);
  } else if (a==='chsDelete') {
    const item=S.chs[k];
    if(item && chsName(item)===club && confirm('Remove this '+club+' session from '+dateLabel(item.d)+'?')){
      S.chs.splice(Number(k),1);save();render();if (!blocked && !storeIssue) toast('Speed session removed');
    }
  } else if (a==='chsSetGoal') {
    popup('Target average',`<form class="stack" id="chsGoal">
      <label>${esc(club)} speed in mph<input type="number" min="1" max="250" step="0.1" inputmode="decimal" name="target" value="${chsGoal()||''}" required></label>
      <p class="chsError" role="alert"></p>
      <button class="primaryBtn">Save goal</button>${chsGoal()?btn('chsClear','Remove goal','','ghost'):''}</form>`,'chs');
  } else if(a==='chsClear') {
    delete S.goals[club]; close();save();render();
  }
}
function speedSubmit(event) {
  const form=event.target, fields=new FormData(form);
  const error=msg=>{form.querySelector('.chsError').textContent=msg};
  if (form.id==='chsGoal') {
    const goal=Number(fields.get('target'));
    if (!Number.isFinite(goal)||goal<1||goal>250) return error('Enter a target between 1 and 250 mph.');
    S.goals[club]=round(goal);close();save();render();if (!blocked && !storeIssue) toast('Goal saved');
    return;
  }
  if (form.id!=='chsLog') return;
  const selected=fields.get('club'), d=fields.get('date');
  if (!chsClubs.includes(selected)) return error('Choose a club.');
  if (!validDate(d)||d>today()||d<'1900-01-01'||new Date(d).toISOString().slice(0,10)!==d)
    return error('Choose today or an earlier date.');
  const values=fields.getAll('speed').flatMap(v=>v.trim().split(/[,;\s]+/));
  if (!values.length || values.length>50) return error('Enter between 1 and 50 speeds.');
  if (values.some(v=>!/^\d+(?:\.\d{1,2})?$/.test(v)||Number(v)<1||Number(v)>250))
    return error('Each speed must be between 1 and 250 mph. Use a decimal point for fractions.');
  const swings=values.map(Number), v=round(swings.reduce((a,b)=>a+b,0)/swings.length);
  club=selected;
  S.chs.push({d,v,src:'manual',club,swings});
  close();save();render();
  if (!blocked && !storeIssue) toast(`${club} · ${chsFmt(v)} avg · ${chsFmt(Math.max(...swings))} peak`);
}
