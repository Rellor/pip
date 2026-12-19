// Operation less boring. He was stuck, not choosing: making a thing was never on his list, the game told him to stop
// making, quiet was pushed on him all day, his list was the same every time, and "build a rack" in free words made nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { availableMoves, MAX_MOVES, HOME_MAKING, QUIET_PUSHED, WILD } from '../moves.js';
import { saidMaking } from '../said.js';
import { recall, alikeMemory, saidBefore } from '../memory.js';
import { markIntentions } from '../intent.js';
import { goalPrompt } from '../goals.js';

const live = () => JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const fresh = () => { const s = live(); s.today = { ...s.today, done: {} }; s.recent = { ...s.recent, moves: [] }; s.where = null; s.fullness = 8; s.energy = 8; delete s.tired; delete s.resting; return s; }; // (his real state of today, without what he happens to be resting from)
const LATER = Date.parse(`${new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}T10:10:00Z`); // tomorrow morning: never before what his real state holds (a clock behind his data took go_out off his list)
const offered = (s, n = 60, at = LATER) => {
  const count = {};
  for (let i = 0; i < n; i++) for (const m of availableMoves(JSON.parse(JSON.stringify(s)), { now: at + i * 1000, random: rnd(i + 1) })) count[m.name] = (count[m.name] ?? 0) + 1;
  return count;
};

// ---- his list
{
  const s = fresh();
  const c = offered(s);
  const home = HOME_MAKING.reduce((a, m) => a + (c[m] ?? 0), 0);
  assert.ok(home >= 60, `a way to make something at home is on his list every time (${home} of 60)`);
  assert.equal(c.quiet, 60, 'quiet is there');
  assert.equal(c.go_out, 60);
  assert.equal(c.do, 60);
  if (!(s.projects ?? []).some((p) => p.status === 'working')) assert.equal(c.start_project, 60, 'no project going: starting one is always possible');
  assert.ok(Object.keys(c).length >= MAX_MOVES + 8, `his list changes from one thought to the next (${Object.keys(c).length} different moves in 60 thoughts)`);
  for (const m of availableMoves(s, { now: Date.now(), random: rnd(7) })) assert.ok(m.line.length < 240, `${m.name}: ${m.line.length}`);
  assert.ok(availableMoves(s, { now: Date.now(), random: rnd(7) }).length <= MAX_MOVES);
  assert.ok(WILD >= 2);
  // after a few quiet moments in a day, quiet is not pushed on him any more
  s.today.done.quiet = QUIET_PUSHED;
  s.recent.moves = Array.from({ length: 4 }, () => ({ move: 'quiet', kind: 'quiet' }));
  const later = offered(s);
  assert.ok((later.quiet ?? 0) < 30, `quiet has to earn its place now (${later.quiet ?? 0} of 60)`);
  assert.equal(later.go_out, 60, 'going out never drops off');
}
// ---- saying it is not making it
{
  assert.deepEqual(saidMaking('Build a plain wooden rack to clear the floor'), { move: 'decorate', what: 'a plain wooden rack to clear the floor' });
  assert.deepEqual(saidMaking('carve a wooden whistle that makes a dry sound.'), { move: 'decorate', what: 'a wooden whistle that makes a dry sound' });
  assert.equal(saidMaking('I will start building a small boat').move, 'decorate');
  assert.equal(saidMaking('paint the pond at dusk').move, 'draw');
  assert.equal(saidMaking('write a short tune for the whistle').move, 'record_song');
  assert.equal(saidMaking('sew a red scarf').move, 'make_clothes');
  for (const t of ['draw the curtains', 'sketch what I see', 'make a plan', 'build a fire', 'go on building small iron stove', 'Sit by the window', 'build on my stove', 'Plan the steps for my project', 'look closely at my plant', '', null]) assert.equal(saidMaking(t), null, String(t));
}
// ---- he does not remember the same thought five times
{
  assert.ok(alikeMemory('Quiet moments and stars help settle the mind.', 'Quiet time by the window settles the mind after a busy day.'));
  assert.ok(alikeMemory('Quiet time settles me better than rushing into another project.', 'Quiet moments settle the mind.'));
  assert.ok(!alikeMemory('I carved a whistle and it is too thick.', 'Fenna says four in the afternoon is the best time of day.'));
  const at = (h) => new Date(Date.now() - h * 3_600_000).toISOString();
  const mem = (text, h, weight = 9) => ({ id: text, text, at: at(h), importance: weight, weight, tier: 'long' });
  const s = { memories: [mem('Quiet moments and stars help settle the mind.', 50, 10), mem('Quiet moments in the library help settle the mind too.', 40, 10), mem('Quiet time settles the mind better than rushing.', 30, 10), mem('Quiet time by the window settles the mind after a busy day.', 20, 10), mem('I carved a whistle and it is too thick.', 10, 6), mem('Fenna says four in the afternoon is the best time of day.', 8, 6), mem('The ice on the pond held for the first time.', 6, 6)] };
  const got = recall(s, 'quiet window', 5).map((m) => m.text);
  assert.equal(got.filter((t) => /quiet/i.test(t)).length, 1, 'one of the quiet ones');
  assert.ok(got.some((t) => /whistle/.test(t)) && got.some((t) => /Fenna/.test(t)) && got.some((t) => /pond/.test(t)), 'and the rest of his life');
  assert.ok(saidBefore(s, 'Quiet moments by the window settle my mind.'));
  assert.ok(!saidBefore(s, 'The print workshop smells of hot plastic.'));
  assert.ok(!saidBefore(s, undefined));
}
// ---- "build a rack" is not ticked off by moving another thing
{
  const s = { projects: [], intent: { day: '2026-12-09', items: [{ cat: 'make', text: 'Build a plain wooden rack to get half this junk off the floor.', done: false }, { cat: 'make', text: 'make my night sky box better', done: false }] } };
  markIntentions(s, [{ action: 'change_thing', name: 'night_sky_simulation' }]);
  assert.deepEqual(s.intent.items.map((i) => i.done), [false, true], 'changing another thing is not building the rack');
  markIntentions(s, [{ action: 'decorate', name: 'plain wooden rack' }]);
  assert.equal(s.intent.items[0].done, true);
}
// ---- his morning goals are not talked down any more
{
  const p = goalPrompt({ soul: 'SOUL', feelings: [], projects: [], skills: 'x', interests: [] });
  assert.ok(!/Not every day needs a new thing/.test(p) && !/small goals/.test(p));
  assert.ok(/something that takes days/.test(p) && /never tried/.test(p));
}
// ---- in the game: "build a rack" in a free step really builds a rack
{
  const os = await import('node:os'); const path = await import('node:path'); const { execFileSync } = await import('node:child_process');
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-rack-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [], today: { ...(st.today ?? {}), done: {} } });
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  if (st.plan) st.plan.queue = [];
  const before = st.decor.length;
  fs.writeFileSync(file, JSON.stringify(st));
  const out = execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_FAKE_MOVE: 'do', PIP_FAKE_WHAT: 'Build a plain wooden rack zq to clear the floor' }, timeout: 120_000 });
  assert.ok(out.includes('he really makes it (decorate)'), out.slice(0, 600));
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(s.decor.length >= before && /rack zq/.test(s.decor.at(-1).name) && s.decor.filter((d) => /rack zq/.test(d.name)).length === 1, 'the rack stands in his room'); // (by name: his wake-up may also tidy what stood double outside)
  assert.ok(s.log.some((e) => e.action === 'decorate' && /rack zq/.test(e.name ?? '') && !e.failed));
  fs.rmSync(work, { recursive: true, force: true });
}
console.log('lessboring: ok');
