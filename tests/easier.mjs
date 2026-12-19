// Making what he finds interesting, made easier (13 Dec): an ideas notebook, a softer "my hands can rest", a day that
// does not end when his goals are done, skill cards for coding, his own tricks, and one program per name.
process.env.PIP_ONE_WORDING = '1'; // (the game's fixed lines take turns in wording, wording.js: here always the first)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { noteIdea, ideaLines, ideaMade, fadeIdeas, sameIdea, openIdeas, ideaWords, IDEAS_KEEP, IDEA_DAYS } from '../ideas.js';
import { cardsFor, cardText, noteLearned, learnedLines, CARDS, LEARNED_KEEP } from '../howto.js';
import { bodyText, noteMove, ensureBody, MAKE_COST, MUSIC_COST, MADE_PLENTY } from '../body.js';
import { brainPrompt, brainSchema, toAnswer } from '../brain.js';
import { makerPrompt } from '../maker.js';
import { CHANGES } from '../changes.js';

const now = Date.parse('2026-12-13T12:00:00Z');
// ---- 1. the ideas notebook
{
  const s = {};
  assert.deepEqual(ideaWords('a toy boat for the boat race'), ['toy', 'boat', 'race']);
  assert.equal(noteIdea(s, 'null'), null);
  assert.equal(noteIdea(s, ''), null);
  const idea = noteIdea(s, 'I want to make a toy boat for the boat race.', { now });
  assert.equal(idea.what, 'make a toy boat for the boat race');
  assert.equal(noteIdea(s, 'a little toy boat', { now: now + 3_600_000 }), null, 'the same idea again is not a second idea');
  assert.equal(s.ownIdeas.length, 1);
  assert.equal(s.ownIdeas[0].again, 1);
  assert.match(ideaLines(s, now + 86_400_000 + 5)[0], /toy boat.*yesterday, and it came back/);
  assert.ok(sameIdea('a toy boat for the boat race', 'small wooden toy boat with a sail') && !sameIdea('a toy boat for the boat race', 'a paper kite') && sameIdea('a kite', 'simple paper kite with a tail'));
  assert.equal(ideaMade(s, 'a simple paper kite'), null);
  const made = ideaMade(s, 'a small toy boat toy_boat_v1', now + 2 * 86_400_000);
  assert.ok(made && made.madeAt && openIdeas(s).length === 0);
  assert.deepEqual(ideaLines(s, now), []);
  for (let i = 0; i < IDEAS_KEEP + 3; i++) noteIdea(s, ['a clock that runs backwards', 'a song for the pond', 'a hat for winter', 'a maze game', 'a bird feeder', 'a telescope stand', 'a weather vane', 'a lantern', 'a sundial'][i], { now: now + i * 1000 });
  assert.equal(openIdeas(s).length, IDEAS_KEEP);
  assert.equal(ideaLines(s, now).length, 3);
  s.notebook = [{ title: 'Moon', query: 'old moon maps', at: '2026-11-01T10:00:00Z' }]; // his research notebook (growth.js) is something else, and is left alone
  const gone = fadeIdeas(s, now + (IDEA_DAYS + 1) * 86_400_000);
  assert.equal(s.notebook.length, 1);
  assert.ok(!ideaLines({ notebook: s.notebook }).length);
  assert.equal(gone.length, IDEAS_KEEP);
  assert.equal(openIdeas(s).length, 0);
}
// ---- 2. his brain: the idea is asked for, read, and shown back; goals that are done do not end the day
{
  assert.ok(brainSchema().properties.idea && brainSchema().propertyOrdering.includes('idea'));
  assert.equal(toAnswer({ reason: 'x', moves: [], mood: 'calm', idea: 'a toy boat' }).idea, 'a toy boat');
  assert.equal(toAnswer({ reason: 'x', moves: [], mood: 'calm', idea: null }).idea, undefined);
  const ctx = { soul: 'I am Pip.', now: 'Sunday', feelings: [], doing: [], events: [], messages: [], memories: [], projects: [], moves: [{ name: 'do', line: 'x' }], goals: ['[x] walk'], goalsDone: 'All done. That was my plan for today, not my whole day: what comes now is up to me.', ideas: ['a toy boat (I thought of it yesterday)'] };
  const p = brainPrompt(ctx);
  assert.match(p, /\[x\] walk\nAll done\. That was my plan for today, not my whole day/);
  assert.match(p, /IDEAS I HAD AND HAVE NOT MADE YET[^\n]*\n- a toy boat/);
  assert.match(p, /"idea": "something I would like to make or try some time/);
  assert.ok(!brainPrompt({ ...ctx, ideas: [], goalsDone: '' }).includes('IDEAS I HAD'));
}
// ---- 3. making no longer empties him at once
{
  const s = { log: [], decor: [], energy: 6, fullness: 6, mood: 'calm' };
  ensureBody(s, now); s.body.creativity = 6;
  noteMove(s, 'decorate', { now });
  assert.equal(s.body.creativity, 6 - MAKE_COST);
  assert.ok(!bodyText(s).join(' ').includes('my hands can rest'), 'one thing made: no word about resting hands');
  noteMove(s, 'record_song', { now });
  assert.equal(s.body.creativity, 6 - MAKE_COST - MUSIC_COST);
  noteMove(s, 'draw', { now });
  assert.ok(s.body.creativity <= MADE_PLENTY);
  assert.match(bodyText(s).join(' | '), /I made a lot just now: my hands can rest, unless an idea pulls at me/);
}
// ---- 4. skill cards for coding, and his own tricks
{
  assert.deepEqual(cardsFor('a game where a frog jumps over cars').map((c) => c.id), ['game']);
  assert.deepEqual(cardsFor('a low drone synth that rumbles').map((c) => c.id), ['sound']);
  assert.deepEqual(cardsFor('a little simulation of the night sky').map((c) => c.id), ['world']);
  assert.deepEqual(cardsFor('a machine that makes up excuses').map((c) => c.id), ['machine']);
  assert.deepEqual(cardsFor('a story with choices about a lost key').map((c) => c.id), ['story']);
  assert.deepEqual(cardsFor('something nice'), []);
  assert.ok(cardsFor('a game with sound and a score in a little world').length <= 2);
  for (const c of CARDS) assert.ok(c.lines.length >= 3 && cardText([c]).length < 900, c.id);
  const s = {};
  assert.equal(noteLearned(s, 'none'), null);
  assert.ok(noteLearned(s, 'Ramp the gain slowly or the sound clicks.', { name: 'shelf_drone' }));
  assert.equal(noteLearned(s, 'ramp the gain slowly, or the sound clicks'), null, 'a trick he has already');
  assert.match(learnedLines(s)[0], /Ramp the gain slowly.*from "shelf_drone"/);
  for (const x of ['clamp positions inside the canvas edges', 'keep pressed keys in one object', 'draw text after shapes so it stays readable', 'store time with Date.now differences', 'skip the same random result twice', 'start audio only after a click', 'give every scene a restart button', 'use percent widths for small screens', 'round line caps look softer', 'filter lowpass makes a tone warm', 'label each slider with its number', 'test hits with plain rectangles first']) noteLearned(s, x);
  assert.equal(s.codeTricks.length, LEARNED_KEEP);
  const mp = makerPrompt({ soul: 'I am Pip.', step: { action: 'make_app', details: { what: 'a frog game' } }, rules: '', howto: cardText(cardsFor('a frog game')), tricks: learnedLines(s, 2) });
  assert.match(mp, /HOW I WRITE THIS KIND OF PROGRAM \(my skill cards\)\nA GAME\n- One state object/);
  assert.match(mp, /TRICKS I WROTE DOWN FROM PROGRAMS I MADE BEFORE\n- /);
  assert.match(mp, /"learned": "one short sentence/);
  assert.ok(!makerPrompt({ soul: 'I am Pip.', step: { action: 'draw', details: { what: 'a frog' } }, rules: '' }).includes('skill cards'));
}
// ---- 5. two programs with one name become one (his two Shelf Drones)
{
  const s = { apps: [{ id: 'a1', name: 'frog', file: 'made/a1.html', createdAt: '2026-11-27T10:00:00Z' }, { id: 'a2', name: 'shelf_drone', file: 'made/a2.html', createdAt: '2026-12-13T09:09:00Z', v: 2, why: 'low rumble' }, { id: 'a3', name: 'shelf_drone', file: 'made/a3.html', createdAt: '2026-12-13T09:32:00Z', why: 'lower threshold' }] };
  CHANGES.find((c) => c.id === '2026-12-13 one program per name').run(s);
  assert.deepEqual(s.apps.map((a) => a.id), ['a1', 'a2']);
  assert.deepEqual([s.apps[1].v, s.apps[1].file, s.apps[1].why], [3, 'made/a3.html', 'lower threshold']);
  assert.match(s.apps[1].changes.at(-1).change, /written again/);
}
// ---- 5b. an idea that strayed into his research notebook moves to its own place
{
  const s = { notebook: [{ title: 'Moon', query: 'moon maps', at: '2026-12-13T08:00:00Z' }, { id: 'ideax', what: 'a toy boat', at: '2026-12-13T13:00:00Z' }] };
  CHANGES.find((c) => c.id === '2026-12-13 ideas have their own page').run(s);
  assert.deepEqual([s.notebook.length, s.notebook[0].title, s.ownIdeas.length, s.ownIdeas[0].what], [1, 'Moon', 1, 'a toy boat']);
}
// ---- 6. in the game
{
  const root = path.resolve(new URL('..', import.meta.url).pathname);
  const setUp = (tag) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `pip-easier-${tag}-`));
    fs.cpSync(root, dir, { recursive: true, filter: (q) => !q.includes(`${path.sep}.git`) && !q.includes('node_modules') && !q.includes(`${path.sep}web${path.sep}archive`) && !q.includes(`${path.sep}web${path.sep}photos`) });
    const file = path.join(dir, 'web/state.json');
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    Object.assign(s, { energy: 8, fullness: 9, where: null, outings: [], ownIdeas: [], today: { ...(s.today ?? {}), day: new Date().toISOString().slice(0, 10), done: {} } });
    s.inbox = (s.inbox ?? []).map((m) => ({ ...m, read: true }));
    s.apps = (s.apps ?? []).slice(0, 6); // (room on his computer: a full one starts no new program)
    if (s.plan) s.plan.queue = [];
    fs.writeFileSync(file, JSON.stringify(s));
    return { dir, file, s };
  };
  const run = (dir, env) => execFileSync('node', ['pip.js'], { cwd: dir, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_NO_OUT: '1', ...env }, timeout: 240_000 });
  const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
  { // an idea is written down, shown back, and crossed off when he makes it
    const { dir, file } = setUp('idea');
    let out = run(dir, { PIP_FAKE_MOVE: 'do', PIP_FAKE_WHAT: 'sit by the window', PIP_FAKE_IDEA: 'a toy boat for the boat race' });
    let s = read(file);
    assert.equal(openIdeas(s).length, 1, out.slice(-800));
    assert.ok(s.notebook.length >= (JSON.parse(fs.readFileSync(path.join(root, 'web/state.json'), 'utf8')).notebook ?? []).length && s.notebook.every((n) => !n.what), 'his research notebook is left alone');
    assert.match(out, /an idea for later: a toy boat for the boat race/);
    const dump = path.join(dir, 'dump.txt');
    s.plan.queue = []; s.pace = null; fs.writeFileSync(file, JSON.stringify(s));
    out = run(dir, { PIP_FAKE_MOVE: 'decorate', PIP_FAKE_WHAT: 'a small toy boat', PIP_DUMP: dump, PIP_CLOCK_SHIFT_MIN: '20' });
    assert.match(fs.readFileSync(dump, 'utf8'), /IDEAS I HAD AND HAVE NOT MADE YET[^\n]*\n- a toy boat for the boat race \(I thought of it today\)/);
    s = read(file);
    assert.equal(openIdeas(s).length, 0, out.slice(-1500));
    assert.ok(s.ownIdeas[0].madeAt);
    assert.ok(s.memories.some((m) => /I had an idea of my own, "a toy boat for the boat race", and I made it/.test(m.text)));
    fs.rmSync(dir, { recursive: true, force: true });
  }
  { // an idea he is making right now is not written down as "for later"
    const { dir, file } = setUp('now');
    run(dir, { PIP_FAKE_MOVE: 'decorate', PIP_FAKE_WHAT: 'a small toy boat', PIP_FAKE_IDEA: 'a toy boat' });
    assert.equal(openIdeas(read(file)).length, 0);
    fs.rmSync(dir, { recursive: true, force: true });
  }
  { // the same program written again is a new version, not a second program
    const { dir, file, s: s0 } = setUp('twin');
    const env = { PIP_FAKE_MOVE: 'make_app', PIP_FAKE_TITLE: 'zq hummer', PIP_FAKE_WHAT: 'a zq hummer program' };
    run(dir, env);
    let s = read(file);
    assert.equal(s.apps.length, new Set((s0.apps ?? []).map((a) => a.name.toLowerCase())).size + 1); // (two with one name in the live state become one first)
    const name = s.apps.at(-1).name;
    s.plan.queue = []; s.pace = null; delete s.tired; s.recent.moves = []; fs.writeFileSync(file, JSON.stringify(s)); // (and he is not tired of making: on a day he made a lot, making rests for an hour, loops.js)
    const out = run(dir, { ...env, PIP_CLOCK_SHIFT_MIN: '20' });
    s = read(file);
    assert.equal(s.apps.filter((a) => a.name === name).length, 1, out.slice(-1500));
    assert.equal(s.apps.at(-1).v, 2);
    assert.match(s.apps.at(-1).changes.at(-1).change, /written again/);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
console.log('easier: ok');
