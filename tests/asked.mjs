// Something Bas asks Pip to do (tasks/*.json): he says yes or no himself, a "yes" stays in front of him until a step
// of his really does it, the game ticks it off by itself, and he may still change his mind.
// (Before: a "yes" was shown once and never again, and nothing in his answer could mark it done.)
// Run: node tests/asked.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { brainPrompt, brainSchema } from '../brain.js';

const ok = (name) => console.log(`ok  ${name}`);
const ASK = 'It is almost Christmas. Would you like to make a Christmas tree? Only if you want to: you can say no.';

// ---- what he is shown
{
  const base = { soul: 'I am Pip.', now: 'now', feelings: [], doing: [], events: [], messages: [], memories: [], projects: [], moves: [{ name: 'rest', line: 'rest: {}' }] };
  const p = brainPrompt({ ...base, tasks: [`[xmas] ${ASK}`], tasksYes: [] });
  assert.match(p, /BAS ASKED ME SOMETHING[\s\S]*No is a fine answer[\s\S]*\[xmas\]/);
  assert.doesNotMatch(p, /said yes to, not done yet/);
  assert.match(p, /I answer now, whatever else I do/);
  assert.match(p.slice(-400), /"tasks_answer": \[\{"id"/, 'and the answer has its place in what he writes back');
  assert.doesNotMatch(brainPrompt(base).slice(-400), /tasks_answer/);
  const q = brainPrompt({ ...base, tasks: [], tasksYes: [`[xmas] ${ASK}`] });
  assert.match(q, /I said yes to, not done yet[\s\S]*ticked off by itself[\s\S]*\[xmas\]/);
  assert.doesNotMatch(brainPrompt(base), /Bas asked/);
  // an open question makes an answer part of his reply: right after his reason, and only for an id that exists
  const plain = brainSchema(['rest']);
  assert.ok(!plain.required.includes('tasks_answer') && plain.propertyOrdering.at(-2) === 'tasks_answer');
  const sc = brainSchema(['rest'], ['xmas']);
  assert.deepEqual(sc.required, ['reason', 'tasks_answer', 'moves', 'mood']);
  assert.deepEqual(sc.propertyOrdering.slice(0, 2), ['reason', 'tasks_answer']);
  assert.deepEqual(sc.properties.tasks_answer.items.properties.id.enum, ['xmas']);
  assert.deepEqual([...sc.propertyOrdering].sort(), [...plain.propertyOrdering].sort(), 'nothing else changes');
  ok('an open ask and a "yes" that is not done yet are both in front of him');
}

// ---- through his real wake-ups
{
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-asked-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  for (const dir of ['inbox', 'tasks']) { fs.mkdirSync(path.join(work, dir), { recursive: true }); for (const f of fs.readdirSync(path.join(work, dir))) if (f.endsWith('.json')) fs.rmSync(path.join(work, dir, f)); }
  const file = path.join(work, 'web/state.json');
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  const home = (s) => { // (an hour later, at home, rested)
    Object.assign(s, { energy: 8, fullness: 9, where: null, outings: [], tired: undefined, resting: undefined });
    if (s.plan) s.plan.queue = [];
    if (s.last) s.last.sleeping = false;
    s.inbox = (s.inbox ?? []).map((m) => ({ ...m, read: true }));
    for (const d of s.decor) if (/zq/.test(d.name)) { d.at = new Date(Date.parse(d.at) - 3_600_000).toISOString(); d.createdAt = '2026-12-01T10:00:00.000Z'; delete d.readyAt; }
    fs.writeFileSync(file, JSON.stringify(s));
  };
  const st = read();
  st.decor = st.decor.filter((d) => d.image || d.kind === 'outside' || /simulator|stove|lamp/.test(d.name)); // (room in his room: a full room sends new things to his museum)
  st.tasks = [];
  home(st);
  const run = (env) => execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', ...env }, timeout: 120_000 });
  const task = () => read().tasks.find((t) => t.id === 'xmas');

  fs.writeFileSync(path.join(work, 'tasks/xmas.json'), JSON.stringify({ id: 'xmas', at: new Date().toISOString(), text: ASK }));
  run({ PIP_FAKE_MOVE: 'write_diary', PIP_FAKE_TASKS: '[xmas]:yes' });
  assert.equal(task()?.status, 'accepted', JSON.stringify(read().tasks));
  assert.ok(!fs.existsSync(path.join(work, 'tasks/xmas.json')), 'the little file is taken in');
  ok('he reads what Bas asks and says yes');

  home(read());
  const dump = path.join(work, 'prompt.txt');
  run({ PIP_FAKE_MOVE: 'decorate', PIP_FAKE_WHAT: 'a zq wooden bee', PIP_DUMP: dump });
  assert.match(fs.readFileSync(dump, 'utf8'), /I said yes to, not done yet[\s\S]*\[xmas\][^\n]*\(I can do it now, with decorate( or build_outside)?\)/, 'his yes is in front of him, with the move that does it');
  assert.ok(read().decor.some((d) => d.name === 'a zq wooden bee'), read().log.at(-1)?.failed ?? 'no bee');
  assert.equal(task().status, 'accepted', 'making something else does not tick it off');
  ok('something else he makes does not count');

  home(read());
  run({ PIP_FAKE_MOVE: 'decorate', PIP_FAKE_WHAT: 'a zq Christmas tree' });
  const s = read();
  assert.ok(s.decor.some((d) => d.name === 'a zq Christmas tree'), s.log.at(-1)?.failed ?? 'no tree');
  assert.ok(task().status === 'done' && task().doneAt, `the game ticks it off itself: ${JSON.stringify(task())}`);
  ok('he makes the tree, and the ask is done without him having to report it');

  // another ask: yes, and then he changes his mind
  fs.writeFileSync(path.join(work, 'tasks/other.json'), JSON.stringify({ id: 'other', at: new Date().toISOString(), text: 'Could you make a paper star?' }));
  home(read());
  run({ PIP_FAKE_MOVE: 'write_diary', PIP_FAKE_TASKS: 'other:yes' });
  home(read());
  run({ PIP_FAKE_MOVE: 'write_diary', PIP_FAKE_TASKS: 'other:no,xmas:no' });
  const t = read().tasks;
  assert.equal(t.find((x) => x.id === 'other').status, 'declined', 'he may change his mind');
  assert.equal(t.find((x) => x.id === 'xmas').status, 'done', 'what is done stays done');
  ok('a yes can still become a no');

  // no limit on his programs: with twelve already, "code a small program" in a free step writes the thirteenth
  const many = read();
  while (many.apps.length < 12) many.apps.push({ id: `zq${many.apps.length}`, name: `zq filler ${many.apps.length}`, file: 'made/none.html', v: 1, createdAt: '2026-12-01T10:00:00.000Z' });
  const had = many.apps.length;
  home(many);
  const out = run({ PIP_FAKE_MOVE: 'do', PIP_FAKE_WHAT: 'code a small zq program that rings like a phone' });
  let after = read();
  assert.equal(after.apps.length, had + 1, out.slice(-1200));
  const made = after.apps.at(-1);
  assert.ok(fs.existsSync(path.join(work, 'web', made.file)), 'its file is there');
  ok(`no limit: program number ${had + 1} is written`);

  // and one he does not like just goes: off his computer, its file too, with a line of his about it
  home(after);
  const out2 = run({ PIP_FAKE_MOVE: 'take_apart', PIP_FAKE_NAME: made.name, PIP_FAKE_WHY: 'It rings and rings and I do not like the sound of it.' });
  after = read();
  assert.ok(!after.apps.some((a) => a.id === made.id), `it is gone from his computer\n${out2.slice(-1500)}`);
  assert.equal(after.apps.length, had);
  assert.ok(!fs.existsSync(path.join(work, 'web', made.file)), 'its file is gone too');
  const rec = (after.gone ?? []).find((g) => g.id === made.id);
  assert.ok(rec?.program && /do not like the sound/.test(rec.said) && rec.parts.length === 0, JSON.stringify(rec));
  assert.ok(out2.includes(`threw away his program: ${made.name}`), 'and it is said plainly');
  ok('a program he does not like is thrown away for good');
  fs.rmSync(work, { recursive: true, force: true });
}
// ---- his list: no limit on programs, and throwing one away is his to choose
{
  const { availableMoves, byName } = await import('../moves.js');
  const { takeApart, takeable, unlikedFirst } = await import('../views.js');
  const live = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  Object.assign(live, { where: null, energy: 8, fullness: 8, last: { ...(live.last ?? {}), sleeping: false }, today: { ...(live.today ?? {}), done: {} } });
  delete live.tired; delete live.resting; if (live.recent) live.recent.moves = [];
  const app = (i, more = {}) => ({ id: `a${i}`, name: `zq program ${i}`, file: `made/a${i}.html`, v: 1, createdAt: `2026-11-${String(10 + (i % 18)).padStart(2, '0')}T10:00:00.000Z`, ...more });
  const at = Date.parse(`${new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}T10:00:00Z`);
  const s = { ...structuredClone(live), apps: Array.from({ length: 40 }, (_, k) => app(k)) };
  let n = 0;
  for (let i = 0; i < 40; i++) if (availableMoves(structuredClone(s), { now: at + i * 1000, random: Math.random }).some((m) => m.name === 'make_app')) n++;
  assert.ok(n >= 20, `forty programs: a new one is still on his list (${n} of 40 thoughts)`);
  // the move names the programs he sounded least happy about
  s.apps[7].thinks = 'It works, but it is too plain and dry.';
  s.apps[21].thinks = { text: 'Honestly a bit pointless.' };
  assert.deepEqual(unlikedFirst(s.apps).slice(0, 2).map((a) => a.id).sort(), ['a21', 'a7']);
  const line = byName('take_apart').line(s);
  assert.ok(/throw away a program/.test(line) && line.includes('zq program 7') && line.includes('zq program 21') && line.length < 240, `${line.length}: ${line}`);
  assert.ok(takeable(s).some((d) => d.id === 'a7'));
  // by its exact name, also when a thing in his room is named nearly alike
  s.decor = [...s.decor, { id: 'thing1', name: 'zq program 7 box', kind: 'floor', parts: [{ shape: 'box', size: [1, 1, 1], pos: [0, 0.5, 0], rot: [0, 0, 0], color: '#777777' }] }];
  assert.match(takeApart(s, 'zq program 7', '', at).failed, /without a reason/);
  const g = takeApart(s, 'zq_program_7', 'Too plain, and I will not miss it.', at).gone;
  assert.ok(g.program && g.file === 'made/a7.html' && g.from === 'computer', JSON.stringify(g));
  assert.ok(!s.apps.some((a) => a.id === 'a7') && s.apps.length === 39 && s.decor.some((d) => d.id === 'thing1'), 'the program went, the thing stayed');
  ok('no limit on programs; one he does not like is his to throw away');
}
// ---- what he said yes to can come true: the move that does it is on his list in every thought
{
  const { availableMoves } = await import('../moves.js');
  const { yesMoves, yesMoveOf } = await import('../growth.js');
  const live = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  Object.assign(live, { where: null, energy: 8, fullness: 8, last: { ...(live.last ?? {}), sleeping: false }, today: { ...(live.today ?? {}), done: {} } });
  delete live.tired; delete live.resting; if (live.recent) live.recent.moves = [];
  live.decor = live.decor.filter((d) => d.createdAt < '2026-12-01' || d.kind === 'outside'); // (not a day on which he made all he may)
  const at = Date.parse(`${new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}T10:00:00Z`);
  const count = (s, name, short) => { let n = 0; for (let i = 0; i < 30; i++) if (availableMoves(structuredClone(s), { now: at + i * 1000, random: Math.random, short }).some((m) => m.name === name)) n++; return n; };
  const task = (text, status = 'accepted') => ({ id: 't1', at: '2026-12-19T12:54:05Z', text, status, note: '' });
  const yes = { ...live, tasks: [task(ASK)] };
  assert.deepEqual(yesMoves(yes), ['decorate', 'build_outside']);
  assert.equal(count(yes, 'decorate', true), 30, 'his short list');
  assert.equal(count(yes, 'decorate', false), 30, 'his long list');
  assert.ok(count(yes, 'build_outside', true) >= 25 && count(yes, 'build_outside', false) >= 25, 'and out in his world, when his room feels full to him');
  assert.deepEqual(yesMoves({ tasks: [task(ASK, 'open')] }), [], 'only after he said yes');
  assert.deepEqual(yesMoves({ tasks: [task(ASK, 'done')] }), []);
  assert.deepEqual(yesMoveOf(task('Could you draw a picture of the pond?')), ['draw']);
  assert.deepEqual(yesMoveOf(task('Can you write a small program that counts sheep?')), ['make_app']);
  assert.deepEqual(yesMoveOf(task('Would you sing a song for me?')), ['record_song']);
  assert.deepEqual(yesMoveOf(task('How are you today?')), []);
  assert.equal(count({ ...live, tasks: [task('Could you draw a picture of the pond?')] }, 'draw', true), 30);
  ok('a yes brings the move that does it onto his list, every thought');
}
console.log('asked: all good');
