// Four things found by reading his week (8 December): a project started inside a free step, a finished project that
// fell off his list, cooking with an empty pantry, and what the store has for it. (Late trips: tests/outside.mjs.
// Travellers' notes: tests/strangers.mjs.)
// Run: node tests/fixes.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toAnswer } from '../brain.js';
import { byName } from '../moves.js';
import { cook, missingFor, plainRecipe } from '../food.js';
import { buy, canTake, TAKES_PER_DAY, CATALOGUE } from '../shop.js';
import { applyChanges, CHANGES } from '../changes.js';
const ok = (name) => console.log(`ok  ${name}`);
const now = Date.parse('2026-12-08T11:00:00Z');

// ---- "do: start_project: Build a clock" is the real move (he wrote it that way five times, and no project came of it)
{
  const said = (what, more = {}) => toAnswer({ moves: [{ move: 'do', details: { what, ...more }, thought: 'Start a project to build clocks' }], reason: 'r', mood: 'calm' }, ['do', 'quiet']);
  for (const [what, title] of [['start_project: Build a little simulation of building clocks: something that moves by itself', 'Build a little simulation of building clocks: something that moves by itself'], ['start_project "Build a little simulation of night sky"', 'Build a little simulation of night sky'], ['Start project: carve a spoon.', 'carve a spoon']]) {
    const a = said(what);
    assert.equal(a.projects_add[0]?.title, title, what);
    assert.ok(a.projects_add[0].steps.length >= 3 && a.projects_add[0].why, 'it has steps and a why');
    assert.deepEqual([a.steps[0].action, a.steps[0].as, a.steps[0].details.what], ['do', 'start_project', `plan my new project: ${title}`]);
  }
  const bare = said('start_project');
  assert.ok(bare.projects_add.length === 0 && !bare.steps.some((x) => x.as === 'start_project'), 'no name, no project, and no pretend step either');
  assert.equal(said('start_project', { title: 'A sundial' }).projects_add[0].title, 'A sundial');
  assert.equal(said('sit by the window').projects_add.length, 0, 'any other free step stays what it is');
  const real = (details) => toAnswer({ moves: [{ move: 'start_project', details, thought: 'x' }], reason: 'r', mood: 'calm' }, ['start_project']);
  assert.equal(real({ title: 'Carve a wooden whistle', why: 'a dry quiet sound' }).projects_add[0].title, 'Carve a wooden whistle');
  assert.equal(real({ what: 'Carve a wooden whistle' }).projects_add[0].title, 'Carve a wooden whistle', 'the name in another field is still the name');
  assert.equal(real({}).projects_add.length + real({}).steps.length, 0);
  ok('a project he starts inside a free step is a real project');
}

// ---- cooking: what a dish asks for and he does not have, he fetches at the store first
{
  assert.ok(['potatoes', 'carrots', 'onions', 'bread', 'eggs'].every((x) => CATALOGUE.some((c) => c.item === x && c.kind === 'food')));
  const s = { pantry: [{ name: 'mint', kind: 'ingredient', qty: 1 }, { name: 'potatoes', kind: 'ingredient', qty: 0 }], decor: [{ name: 'small stove' }], tools: [], garden: { seeds: [], plots: [] } };
  assert.deepEqual(missingFor(s, { dish: 'soup', ingredients: ['potatoes', 'carrots', 'mint'] }), ['potatoes', 'carrots']);
  assert.deepEqual(plainRecipe('a warm soup'), ['potatoes', 'carrots', 'onions']);
  assert.deepEqual(plainRecipe('baked roots', ['mint']), ['mint'], 'a dish it does not know: what is there');
  assert.deepEqual(plainRecipe(''), ['bread', 'cheese']);
  for (const w of missingFor(s, { ingredients: ['potatoes', 'carrots'] })) assert.ok(buy(s, w, now, { cooking: true }).bought, w);
  assert.ok(canTake(s, now) && s.bought.every((b) => b.cooking), 'what he fetches for a dish does not use up what he may carry home that day');
  assert.ok(cook(s, { dish: 'soup', ingredients: ['potatoes', 'carrots'] }, now).ok && s.pantry.some((p) => p.kind === 'dish' && p.name === 'soup'));
  assert.ok(buy(s, 'garden greens', now, { cooking: true }).failed && buy(s, 'carrot seeds', now, { cooking: true }).failed, 'food only');
  for (let i = 0; i < TAKES_PER_DAY; i++) buy(s, 'bread', now);
  assert.ok(!canTake(s, now) && buy(s, 'eggs', now, { cooking: true }).bought, 'also after a full day of carrying');
  const line = byName('cook').line({ pantry: [] }, now);
  assert.ok(line.length < 240 && /fetch at the grocery store/.test(line) && /potatoes/.test(line), line);
  { const live = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8')); // his real state, with nothing to eat in the house
    Object.assign(live, { fullness: 5, cookedAt: [], pantry: [], decor: [...(live.decor ?? []), { name: 'small stove' }] });
    assert.ok(byName('cook').when(live, now), 'an empty pantry does not take cooking off his list'); }
  ok('cooking: he fetches what he misses at the grocery store, and a soup is made of what a soup is made of');
}

// ---- the whistle project is on his list again (and stays there)
{
  const ID = '2026-12-08 the whistle is a finished project';
  const had = CHANGES.map((c) => c.id).filter((id) => id !== ID); // (every older change has been done already)
  const s = { changes: [...had], decor: [{ name: 'carved wooden whistle', project: 'Carve a wooden whistle' }], projects: Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, title: `old ${i}`, status: 'done', since: '2026-11-15T10:00:00.000Z', updatedAt: `2026-11-${15 + i}T10:00:00.000Z` })) };
  applyChanges(s, now);
  const w = s.projects.find((p) => p.title === 'Carve a wooden whistle');
  assert.ok(w && w.status === 'done' && w.proud && w.versions.length === 2 && w.steps.every((x) => x.done));
  applyChanges(s, now + 1000);
  assert.equal(s.projects.filter((p) => p.title === 'Carve a wooden whistle').length, 1, 'only once');
  const none = { changes: [...had], decor: [], projects: [] };
  applyChanges(none, now);
  assert.equal(none.projects.length, 0, 'a Pip who never made it does not get it');
}

// ---- once a week: what he can do and never does is put on his list, for two wake-ups
{
  const { untriedNow, untriedLines, UNTRIED_WORDS, UNTRIED_SHOWS, UNTRIED_EVERY_DAYS } = await import('../growth.js');
  const { availableMoves } = await import('../moves.js');
  const live = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  Object.assign(live, { where: null, energy: 8, fullness: 8, untried: undefined, last: { ...(live.last ?? {}), sleeping: false }, today: { ...(live.today ?? {}), done: {} } }); // (a fresh day: after a few quiet moments quiet is no longer pushed onto his list)
  const DAY = 86_400_000, t0 = Date.parse(`${new Date(Date.now() + DAY).toISOString().slice(0, 10)}T10:00:00Z`); // tomorrow morning: never before what his real state holds (a clock behind his data took go_out off his list)
  const names = (at) => availableMoves(live, { now: at, random: () => 0.5 }).map((m) => m.name);
  const first = names(t0);
  const picked = live.untried.moves;
  assert.ok(picked.length >= 1 && picked.length <= 3 && picked.every((m) => UNTRIED_WORDS[m] && (live.ever?.[m] ?? 0) <= 2 && first.includes(m)), `${picked} in ${first}`);
  assert.ok(first.length <= 16 && ['do', 'go_out', 'quiet'].every((m) => first.includes(m)), 'his list is no longer for it, and the free moves stay');
  const line = untriedLines(live, first, t0)[0];
  assert.match(line, /^Once a week I look at what I can do and never do\. This week: /);
  assert.ok(picked.every((m) => line.includes(`(${m}: `)) && /I do not have to/.test(line) && line.length < 600, line);
  assert.equal(untriedLines(live, names(t0 + 600_000), t0 + 600_000).length, 1);
  assert.equal(live.untried.shown, UNTRIED_SHOWS);
  assert.deepEqual(untriedLines(live, names(t0 + 1_200_000), t0 + 1_200_000), [], 'after two wake-ups it is out of his way');
  assert.deepEqual(untriedNow(live, first, t0 + 3 * DAY), [], 'and nothing for the rest of the week');
  const next = names(t0 + (UNTRIED_EVERY_DAYS + 1) * DAY);
  assert.ok(live.untried.shown === 0 && live.untried.moves.length && !live.untried.moves.some((m) => picked.includes(m) && Object.keys(UNTRIED_WORDS).filter((k) => next.includes(k) && (live.ever?.[k] ?? 0) <= 2).length > 3), `a week later: other ones (${live.untried.moves})`);
  const did = { ...live, untried: undefined, ever: Object.fromEntries(Object.keys(UNTRIED_WORDS).map((k) => [k, 9])) };
  availableMoves(did, { now: t0, random: () => 0.5 });
  assert.deepEqual([did.untried.moves, untriedLines(did, first, t0)], [[], []], 'a Pip who has tried everything is told nothing');
  const tired = { ...live, untried: undefined, last: { sleeping: true } };
  assert.deepEqual(untriedNow(tired, first, t0), [], 'not as the first thing when he wakes up');
  assert.equal(tired.untried, undefined);
  ok('once a week he is shown up to three things he never or hardly ever did, and they are on his list for two wake-ups');
}

// ---- a real run: he cooks soup with an empty pantry, and a project he just finished is not the one that falls off his list
{
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-fixes-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  const f = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(f, 'utf8'));
  Object.assign(st, { where: null, fullness: 5, energy: 9, cookedAt: [], bought: [] });
  for (const p of st.pantry ?? []) p.qty = 0;
  st.plan = { ...(st.plan ?? {}), queue: [] };
  const old = Array.from({ length: 10 }, (_, i) => ({ id: `o${i}`, title: `Old project ${i}`, status: 'done', steps: [], versions: [], notes: [], needs: [], since: '2026-11-10T10:00:00.000Z', updatedAt: `2026-11-${10 + i}T10:00:00.000Z` }));
  st.projects = [{ id: 'new1', title: 'Just finished', status: 'done', steps: [], versions: [], notes: [], needs: [], since: '2026-12-08T10:00:00.000Z', updatedAt: '2026-12-08T10:30:00.000Z' }, ...old]; // (it stood in front, as a project that was "working" a moment ago does)
  fs.writeFileSync(f, JSON.stringify(st));
  const out = execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_NO_OUT: '1', PIP_FAKE_MOVE: 'cook', PIP_FAKE_TITLE: '', PIP_FAKE_WHAT: 'soup' }, timeout: 120_000 });
  const after = JSON.parse(fs.readFileSync(f, 'utf8'));
  const e = after.log.filter((x) => x.action === 'cook').at(-1);
  assert.ok(e && !e.failed && e.fetched?.length >= 1, `${JSON.stringify(e)}\n${out.slice(-600)}`);
  assert.ok(after.pantry.some((p) => p.kind === 'dish' && p.qty > 0), 'the dish is in his pantry');
  assert.ok(after.projects.some((p) => p.id === 'new1') && !after.projects.some((p) => p.id === 'o0') && after.projects.filter((p) => p.status !== 'working').length === 10, after.projects.map((p) => p.id).join(' '));
  fs.rmSync(work, { recursive: true, force: true });
  ok('a real wake-up: soup from an empty pantry (fetched first), and the ten projects he finished last are the ten he keeps');
}
console.log('fixes: ok');
