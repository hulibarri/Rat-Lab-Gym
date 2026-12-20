// Run offline with node --test. These tests protect the reviewed catalog.
// They verify the study mappings and filtering logic, not the trial results.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');

const path = ['../program.js', './program.js', './gym/program.js']
  .map(name => resolve(__dirname, name)).find(existsSync);
const source = readFileSync(path, 'utf8');
function app() {
  // A fresh context isolates tests that deliberately remove studies or movements.
  return vm.runInNewContext(source + '\n({studies,moves,gear,qualifies,eligible,routine,loadMode,dose,setupName})');
}
const studiesFor = {
  lunge: ['weston','shaw'],
  bridge: ['shaw','thompson','weston'],
  bench: ['doan','oranchuk'],
  shoulder: ['fletcher','oranchuk'],
  row: ['doan','fletcher'],
  plank: ['shaw','weston'],
  side: ['shaw','weston'],
  squat: ['oranchuk','shaw','coughlan'],
  bent: ['oranchuk','coughlan'],
  rdl: ['oranchuk','coughlan','shaw'],
  toss: ['shaw','choi']
};
const gates = ['barbell','rack','deadlifts','medball'];
const combinations = Array.from({length: 16}, (_, mask) =>
  Object.fromEntries(gates.map((name,i) => [name, !!(mask & (1 << i))])));
const days = ['A','B'];
function expected(day, eq, valid = () => true) {
  const pick = (...options) => options.find(id => id && valid(id));
  return [
    eq.medball && 'toss',
    pick(eq.barbell && eq.rack && 'squat',day === 'A' ? 'lunge' : 'bridge'),
    eq.barbell && eq.deadlifts && 'rdl',
    day === 'A' ? 'bench' : 'shoulder',
    pick(eq.barbell && 'bent','row'),
    day === 'A' ? 'plank' : 'side'
  ].filter(id => id && valid(id));
}

test('each reviewed movement cites at least two distinct primary studies', () => {
  const { studies, moves, qualifies } = app();
  assert.deepEqual(Object.keys(moves).sort(), Object.keys(studiesFor).sort());
  const unique = new Set();
  for (const [id, [title, result, url, full, locator]] of Object.entries(studies)) {
    assert.ok(title.trim() && result.trim() && locator.trim(), id);
    assert.equal(new URL(url).protocol, 'https:');
    if (full) assert.equal(new URL(full).protocol, 'https:');
    const article = new URL(url);
    article.hash = '';
    assert.ok(!unique.has(article.href), id);
    unique.add(article.href);
  }
  for (const [id, m] of Object.entries(moves)) {
    assert.deepEqual(Object.keys(m.refs).sort(), [...studiesFor[id]].sort(), id);
    const sources = new Set();
    for (const [key, where] of Object.entries(m.refs)) {
      assert.ok(Object.hasOwn(studies, key) && where.trim(), id + ' ' + key);
      sources.add(studies[key][2]);
    }
    assert.ok(sources.size >= 2 && qualifies(m), id);
  }
});

test('unknown IDs, inherited IDs, absent sources and duplicate links cannot qualify', () => {
  const { studies, qualifies, eligible } = app();
  for (const id of ['unknown', 'constructor', 'toString', '__proto__']) {
    assert.equal(eligible(id, combinations[15]), false);
  }
  studies.copy = [...studies.doan];
  studies.copy[3] = 'https://example.org/different-full-text';
  for (const refs of [undefined, {}, {doan:'x'}, {doan:'x', unknown:'x'},
    {constructor:'x', toString:'x'}, {doan:'x', copy:'x'}]) {
    assert.equal(qualifies({refs}), false);
  }
  assert.equal(qualifies(undefined), false);
});

test('both hotel sessions use only bodyweight, dumbbells and adjustable bench', () => {
  const { moves, routine, setupName } = app();
  assert.equal(setupName({}), 'Hotel gym');
  for (const day of days) {
    const ids = [...routine(day, {})];
    assert.deepEqual(ids, expected(day, {}));
    assert.ok(ids.some(id => moves[id].mode === 'db'));
    assert.ok(ids.every(id => ['db','time','body'].includes(moves[id].mode)));
  }
});

test('four independent equipment flags cover every movement across 32 session variants', () => {
  const { gear, moves, eligible, routine, setupName } = app();
  assert.deepEqual(Object.keys(gear).sort(), [...gates].sort());
  const seen = new Set();
  for (const eq of combinations) {
    const type = Object.values(eq).every(Boolean) ? 'Full gym' :
      Object.values(eq).some(Boolean) ? 'Custom gym' : 'Hotel gym';
    assert.equal(setupName(eq), type);
    const allowed = {
      squat:eq.barbell && eq.rack, rdl:eq.barbell && eq.deadlifts,
      bent:eq.barbell, toss:eq.medball
    };
    for (const id of Object.keys(moves)) assert.equal(eligible(id,eq), allowed[id] ?? true, id);
    for (const day of days) {
      const ids = [...routine(day, eq)];
      assert.deepEqual(ids, expected(day, eq), day + JSON.stringify(eq));
      assert.equal(ids.length, new Set(ids).size);
      ids.forEach(id => seen.add(id));
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(moves).sort());
});

test('stale truthy values cannot switch on optional equipment', () => {
  const { routine } = app();
  for (const value of ['true', 'false', 1, {}, null, undefined]) {
    const stale = Object.fromEntries(gates.map(k => [k,value]));
    for (const day of days) assert.deepEqual([...routine(day,stale)], expected(day, {}));
  }
});

test('withdrawing any study removes unsupported moves, including equipment substitutions', () => {
  for (const lost of Object.keys(app().studies)) {
    const { studies, moves, qualifies, routine } = app();
    delete studies[lost];
    const valid = id => studiesFor[id].filter(ref => ref !== lost).length >= 2;
    for (const id of Object.keys(moves)) assert.equal(qualifies(moves[id]), valid(id), lost + ' ' + id);
    for (const eq of combinations) for (const day of days) {
      assert.deepEqual([...routine(day,eq)], expected(day,eq,valid),
        'Missing ' + lost + ', session ' + day + ', ' + JSON.stringify(eq));
    }
  }
});

test('no eligible studies leaves the routine empty in every gym', () => {
  const { studies, routine } = app();
  for (const id of Object.keys(studies)) delete studies[id];
  for (const eq of combinations) for (const day of days) {
    assert.deepEqual([...routine(day,eq)], []);
  }
});

test('all prescriptions use exercise sets with appropriate load and time units', () => {
  const { moves, loadMode, dose } = app();
  for (const [id,m] of Object.entries(moves)) {
    assert.ok(['db','bb','ball','body','time'].includes(m.mode), id);
    assert.ok([m.sets, m.reps, m.rest].every(n => Number.isInteger(n) && n > 0));
    assert.ok(m.name.trim() && m.cue.trim());
    assert.doesNotMatch(m.name + ' ' + m.cue, /\b(steroids?|supplements?|drugs?|doping|sarms?|testosterone)\b/i);
    assert.equal(loadMode(m), ['db','bb','ball'].includes(m.mode));
    assert.equal(dose(m).includes('sec'), m.mode === 'time');
    assert.equal(dose(m).includes('side'), !!m.each);
  }
});
