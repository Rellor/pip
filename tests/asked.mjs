// Something Bas asks Pip to do (tasks/*.json): he says yes or no himself, a "yes" stays in front of him until a step
// of his really does it, the game ticks it off by itself, and he may still change his mind.
// (Before: a "yes" was shown once and never again, and nothing in his answer could mark it done.)
// Run: node tests/asked.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { brainPrompt } from '../brain.js';

const ok = (name) => console.log(`ok  ${name}`);
const ASK = 'It is almost Christmas. Would you like to make a Christmas tree? Only if you want to: you can say no.';

// ---- what he is shown
{
  const base = { soul: 'I am Pip.', now: 'now', feelings: [], doing: [], events: [], messages: [], memories: [], projects: [], moves: [{ name: 'rest', line: 'rest: {}' }] };
  const p = brainPrompt({ ...base, tasks: [`[xmas] ${ASK}`], tasksYes: [] });
  assert.match(p, /Things Bas asked me to do \(I say yes or no in tasks_answer\):[\s\S]*\[xmas\]/);
  assert.doesNotMatch(p, /said yes to, not done yet/);
  const q = brainPrompt({ ...base, tasks: [], tasksYes: [`[xmas] ${ASK}`] });
  assert.match(q, /I said yes to, not done yet[\s\S]*ticked off by itself[\s\S]*\[xmas\]/);
  assert.doesNotMatch(brainPrompt(base), /Bas asked/);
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
  run({ PIP_FAKE_MOVE: 'write_diary', PIP_FAKE_TASKS: 'xmas:yes' });
  assert.equal(task()?.status, 'accepted', JSON.stringify(read().tasks));
  assert.ok(!fs.existsSync(path.join(work, 'tasks/xmas.json')), 'the little file is taken in');
  ok('he reads what Bas asks and says yes');

  home(read());
  run({ PIP_FAKE_MOVE: 'decorate', PIP_FAKE_WHAT: 'a zq wooden bee' });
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

  // a full computer: "code a small program" in a free step says why nothing was made
  const full = read();
  while (full.apps.length < 12) full.apps.push({ id: `zq${full.apps.length}`, name: `zq program ${full.apps.length}`, file: 'made/none.html', v: 1, createdAt: '2026-12-01T10:00:00.000Z' });
  home(full);
  const out = run({ PIP_FAKE_MOVE: 'do', PIP_FAKE_WHAT: 'code a small zq program that rings like a phone' });
  const after = read();
  assert.equal(after.apps.length, 12, 'no thirteenth program');
  assert.match(JSON.stringify(after.log.slice(-3)), /My computer is full: it holds 12 programs/, out.slice(-1200));
  ok('a full computer: he hears why, and what he can do instead');
  fs.rmSync(work, { recursive: true, force: true });
}
// ---- a move that could only fail is not on his list: a full computer starts no new program
{
  const { availableMoves } = await import('../moves.js');
  const { MAX_APPS } = await import('../apps.js');
  const live = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  Object.assign(live, { where: null, energy: 8, fullness: 8, last: { ...(live.last ?? {}), sleeping: false }, today: { ...(live.today ?? {}), done: {} } });
  delete live.tired; delete live.resting;
  const app = (i) => ({ id: `a${i}`, name: `zq program ${i}`, file: `made/a${i}.html`, v: 1, createdAt: '2026-12-01T10:00:00.000Z' });
  const at = Date.parse(`${new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}T10:00:00Z`);
  const seen = (n) => { const c = { make_app: 0, update_app: 0, line: '' }; for (let i = 0; i < 40; i++) for (const m of availableMoves({ ...structuredClone(live), apps: Array.from({ length: n }, (_, k) => app(k)) }, { now: at + i * 1000, random: Math.random })) if (m.name in c) { c[m.name]++; if (m.name === 'update_app') c.line = m.line; } return c; };
  const full = seen(MAX_APPS);
  assert.equal(full.make_app, 0, 'a full computer: a new program is not offered');
  assert.ok(full.update_app > 0 && /My computer is full \(12 programs\)/.test(full.line), full.line);
  const room = seen(MAX_APPS - 1);
  assert.ok(room.make_app > 0, 'one place left: he can write a new one');
  assert.doesNotMatch(room.line, /computer is full/);
  ok('a full computer offers growing a program, not a new one that could only fail');
}
console.log('asked: all good');
