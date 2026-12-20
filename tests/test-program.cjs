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
  return vm.runInNewContext(source + '\n({studies,moves,gear,qualifies,eligible,routine,loadMode,dose})');
}
const studiesFor = {
  jump: ['bliss','shaw'],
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
function expected(day, eq, noJump = false, valid = () => true) {
  const pick = (...options) => options.find(id => id && valid(id));
  return [
    pick(eq.medball && 'toss',!noJump && 'jump'),
    pick(eq.barbell && eq.rack && 'squat','lunge'),
    pick(eq.barbell && eq.deadlifts && 'rdl','bridge'),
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
  studies.anchor = [...studies.doan];
  studies.anchor[2] += '#methods';
  studies.empty = [];
  for (const refs of [undefined, {}, {doan:'x'}, {doan:'x', unknown:'x'},
    {constructor:'x', toString:'x'}, {doan:'x', copy:'x'}, {doan:'x', anchor:'x'},
    {doan:'x', empty:'x'}, {doan:'x', shaw:' '}, {doan:'x', shaw:null}]) {
    assert.equal(qualifies({refs}), false);
  }
  assert.equal(qualifies(undefined), false);
});

test('both default sessions use only bodyweight, dumbbells and adjustable bench', () => {
  const { moves, routine } = app();
  for (const day of days) {
    const ids = [...routine(day, {})];
    assert.deepEqual(ids, expected(day, {}));
    assert.ok(ids.some(id => moves[id].mode === 'db'));
    assert.ok(ids.every(id => ['db','time','body'].includes(moves[id].mode)));
  }
});

test('jump uses a bodyweight dose shared by both programs and gives landing guidance', () => {
  const { moves, studies, dose, loadMode } = app();
  assert.equal(dose(moves.jump), '3 × 5');
  assert.equal(loadMode(moves.jump), false);
  assert.match(moves.jump.cue, /land softly on both feet/i);
  assert.match(moves.jump.cue, /skip/i);
  for (const id of ['bliss','shaw']) {
    assert.match(studies[id][1], /junior/);
    assert.match(moves.jump.refs[id], /3 × 5/);
  }
  assert.match(studies.bliss[1], /5 iron/);
});

test('four independent equipment flags and skipping jumps cover all 64 session variants', () => {
  const { gear, moves, eligible, routine } = app();
  assert.deepEqual(Object.keys(gear).sort(), [...gates].sort());
  const seen = new Set();
  for (const eq of combinations) {
    const allowed = {
      squat:eq.barbell && eq.rack, rdl:eq.barbell && eq.deadlifts,
      bent:eq.barbell, toss:eq.medball
    };
    for (const id of Object.keys(moves)) assert.equal(eligible(id,eq), allowed[id] ?? true, id);
    for (const day of days) for (const noJump of [false, true]) {
      const ids = [...routine(day, eq, noJump)];
      assert.deepEqual(ids, expected(day, eq, noJump), JSON.stringify({day,eq,noJump}));
      if (!noJump) assert.deepEqual([...routine(day, eq)], ids);
      assert.equal(ids.length, noJump && !eq.medball ? 5 : 6);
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
    for (const eq of combinations) for (const day of days) for (const noJump of [false,true]) {
      assert.deepEqual([...routine(day,eq,noJump)], expected(day,eq,noJump,valid),
        JSON.stringify({lost,day,eq,noJump}));
    }
  }
});

test('no eligible studies leaves the routine empty in every gym', () => {
  const { studies, routine } = app();
  for (const id of Object.keys(studies)) delete studies[id];
  for (const eq of combinations) for (const day of days) for (const noJump of [false,true]) {
    assert.deepEqual([...routine(day,eq,noJump)], []);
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
