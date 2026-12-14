// Six things that help the small free model he runs on (Bas: "Yes build all 6 points"). From his real days of 8 to 12
// December: "I finished my goals" in 48 of 231 thoughts, "a quiet moment by the window" in 23, 72 beginning "I want to";
// the free step "do" his most chosen move; 2 to 11 of 45 smart calls used; a quarter of his prompt the same lines every time.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { leaned, leansOn, guardNote, guardLeft, noteGuard, lineScore, noteLine, shownBest, GUARD_PER_DAY, LEAN_AT, BEST_KEEP, BEST_SHOWN } from '../voice.js';
import { wantsTakes, pastWork, takesPrompt, pickTake, alike, laterLook, TOO_ALIKE } from '../takes.js';
import { noteLearned, learnedLines, LEARNED_KEEP } from '../howto.js';
import { availableMoves, doRests, DO_MAX } from '../moves.js';
import { brainPrompt, brainSchema, fakeReply } from '../brain.js';
import { makerPrompt, FORMATS } from '../maker.js';
import { weatherLines } from '../weather.js';

const H = 3_600_000;
const now = Date.parse('2026-12-13T12:00:00Z');
const thought = (text, i = 0) => ({ at: new Date(now - (100 - i) * 600_000).toISOString(), text, short: text });

// ---- 1. the word guard
{
  const varied = ['The kettle clicked off and I forgot about it again.', 'A sparrow sat on the sill and looked at my basil.', 'Gear nine still drags when I turn the crank slowly.', 'The fog came in over the square before lunch.', 'My flute sounds thin in this cold room.', 'Somebody left a note by the pond for me.', 'The lamp in the corner hums when it is on.', 'I counted eleven squares in the hopscotch.', 'The ice holds, so the skates can come out.', 'Paint dries slowly when the stove is cold.', 'The clock on the shelf is four minutes ahead.', 'A kite got stuck in the oak on the field.'];
  const tic = (i) => thought(`I finished my goals for today and ${['want a quiet moment', 'will sit down', 'feel done', 'look around', 'rest a bit', 'wait'][i % 6]}.`, i);
  const some = [...varied.map(thought), ...[0, 1, 2, 3].map(tic)];
  assert.equal(leaned(some).length, 0, `${LEAN_AT - 1} times is not a tic yet`);
  const many = [...some, tic(4), tic(5)];
  const l = leaned(many);
  assert.ok(l.some((x) => x.kind === 'phrase' && x.phrase === 'i finished my goals' && x.n === 6), JSON.stringify(l));
  assert.ok(!l.some((x) => /^(so|and) i want to$/.test(x.phrase)), 'four small words are not a phrase');
  const hit = leansOn('I finished my goals early, so the pond it is.', many);
  assert.equal(hit.phrase, 'i finished my goals');
  assert.equal(leansOn('The pond is frozen and my skates are by the door.', many), null);
  assert.equal(leansOn('', many), null);
  // a beginning he uses all the time
  const starts = [...varied.map(thought), ...Array.from({ length: 9 }, (_, i) => thought(`I want to ${['skate', 'draw', 'eat', 'read', 'sing', 'walk', 'build', 'nap', 'cook'][i]} now.`, i))];
  const op = leansOn('I want to fly my kite on the field.', starts);
  assert.deepEqual([op.kind, op.phrase], ['opener', 'i want to']);
  assert.equal(leansOn('My kite wants wind, and the field has it.', starts), null);
  // only his last forty count: an old tic is forgiven
  assert.equal(leansOn('I finished my goals early.', [...many, ...Array.from({ length: 40 }, (_, i) => thought(`${varied[i % 12]} ${i}`, i))]), null);
  // the very sentence of his thought just before, once more: a line he said before (short step labels are left alone)
  const stone = 'I have been inside enough and want to head out to the green stone for a quiet moment.';
  const lately = [...varied.map(thought), thought(stone, 50)];
  assert.deepEqual([leansOn(stone, lately)?.kind, leansOn(stone, lately)?.phrase], ['line', stone]);
  assert.equal(leansOn('I have been inside enough, and I want to head out to the green stone for one quiet moment.', lately)?.kind, 'line', 'nearly the same words too');
  assert.equal(leansOn('The green stone is cold today, so I take my scarf and walk the long way round by the pond.', lately), null, 'the same place in a new sentence is fine');
  assert.equal(leansOn(stone, [thought(stone, 1), ...varied.slice(0, 7).map(thought)]), null, 'seven thoughts ago is long enough');
  assert.equal(leansOn('water dry mint', [thought('water dry mint', 1)]), null);
  // what he is asked the second time
  assert.ok(/"i finished my goals" in 6 of my last thoughts/.test(guardNote(hit)) && /What I choose to do can stay the same/.test(guardNote(hit)));
  assert.ok(/begin my sentence another way/.test(guardNote(op)));
  // a few times a day at most
  const s = {};
  assert.equal(guardLeft(s, now), GUARD_PER_DAY);
  for (let i = 0; i < GUARD_PER_DAY; i++) noteGuard(s, hit, { better: i % 2 === 0, now });
  assert.equal(guardLeft(s, now), 0);
  assert.deepEqual([s.guard.n, s.guard.better, s.guard.last.phrase], [GUARD_PER_DAY, GUARD_PER_DAY / 2, 'i finished my goals']);
  assert.equal(guardLeft(s, now + 24 * H), GUARD_PER_DAY);
}

// ---- 2. his best lines
{
  const base = Array.from({ length: 14 }, (_, i) => thought(`I want to look at the window and the door of my room ${i}.`, i));
  assert.ok(lineScore('My hands itch to build something, so I saw some scrap pine for a tray.', base) > lineScore('I finished my goals for today and want to rest.', base));
  assert.ok(lineScore('(fake) This feels right now.', base) < 0);
  assert.ok(lineScore('Hungry.', base) < lineScore('The brass crank of my night sky simulation feels a bit stiff this morning.', base));
  const s = { thoughts: [...base] };
  assert.equal(noteLine(s, 'I want to look at the window and the door of my room once more.', { now }), null, 'what he always says is not one of his best');
  const kept = noteLine(s, 'My hands itch to build something, so I saw some scrap pine for a tray.', { now });
  assert.ok(kept && s.bestLines.length === 1);
  assert.equal(noteLine(s, 'Hungry.', { now }), null);
  // saying it again: then it was a tic, and it is no longer one of his best
  assert.equal(noteLine(s, 'My hands itch to build something so I saw scrap pine for another tray.', { now }), null);
  assert.equal(s.bestLines.length, 0);
  // his first live day: a tic with one new thing in it is not one of his best ("I finished my plans ... brass counterweight")
  assert.equal(noteLine(s, 'I finished my plans for today, but the mechanical room project calls to me, so I want to add that small brass counterweight now.', { now }), null);
  assert.ok(lineScore('The ice is holding, so I might as well skate.', base) > lineScore('The ice is holding, so I want to skate on my project today.', base));
  // one that got in before is taken out again, and a near repeat removes a line even when the repeat itself scores low
  s.bestLines = [{ text: 'I finished my plans for today, but the project calls to me.', score: 5, at: new Date(now).toISOString(), shown: 0 }, { text: 'The heron stood on the frozen pond like an umbrella somebody forgot.', score: 5, at: new Date(now).toISOString(), shown: 0 }];
  s.thoughts.push(thought('The heron stood on the frozen pond like an umbrella somebody forgot.', 99));
  assert.equal(noteLine(s, 'The heron stood on the frozen pond like an umbrella again.', { now }), null);
  assert.equal(s.bestLines.length, 0);
  s.thoughts.pop();
  // the weakest gives way, and they do not stay for ever
  const good = ['The brass crank of my simulation turns stiffly since the frost came.', 'A heron stood on the frozen pond like a forgotten umbrella.', 'Somebody chalked eleven squares, and nobody knows the rules for eleven.', 'My flute answers the kettle when the stove ticks.', 'The oak on the field is holding three kites hostage.', 'Fog swallowed the bakery chimney before breakfast today.', 'Pine shavings curl like little yellow snails on my workbench.', 'The lighthouse lamp blinks slower than my patience tonight.', 'Wool smells of rain even when the sky stays dry.', 'A sparrow inspected my birdhouse and filed a complaint.', 'Moonlight makes my clumsy shelf look almost deliberate.', 'Graphite dust settles on everything except the paper.'];
  for (const [i, g] of good.entries()) noteLine(s, g, { now: now + i });
  assert.ok(s.bestLines.length <= BEST_KEEP && s.bestLines.length >= 6, String(s.bestLines.length));
  const first = shownBest(s, { count: true }).map((b) => b.text);
  const second = shownBest(s, { count: true }).map((b) => b.text);
  assert.equal(first.length, BEST_SHOWN);
  assert.ok(second.every((t) => !first.includes(t)), 'they take turns');
  // nearly one of them, said again: the guard sees it
  assert.equal(leansOn(`${first[0]} Again.`, s.thoughts, shownBest(s).concat(s.bestLines)).kind, 'line');
  noteLine(s, 'Something entirely different about copper kettles and marmalade jars upstairs.', { now: now + 30 * 24 * H });
  assert.ok(s.bestLines.every((b) => Date.parse(b.at) > now + 5 * 24 * H), 'old ones are gone');
  // in his prompt
  const ctx = { soul: 'I am Pip.', now: 'now', feelings: [], doing: [], events: [], messages: [], memories: [], projects: [], moves: [{ name: 'rest', line: 'rest: {}' }] };
  const p = brainPrompt({ ...ctx, voice: ['A heron stood on the frozen pond like a forgotten umbrella.'] });
  assert.ok(/HOW I SOUND WHEN I SAY IT WELL/.test(p) && p.includes('- "A heron stood on the frozen pond like a forgotten umbrella."') && p.indexOf('HOW I SOUND') < p.indexOf('MOVES I CAN MAKE NOW'));
  assert.ok(!/HOW I SOUND/.test(brainPrompt(ctx)));
}

// ---- 3a. five ways before he makes something
{
  const mk = (action, details, extra = {}) => ({ action, make: true, details, ...extra });
  assert.ok(wantsTakes(mk('draw', { what: 'the pond at night' })));
  assert.ok(wantsTakes(mk('decorate', { what: 'a lamp for the corner' })) && wantsTakes(mk('record_song', { what: 'a slow tune' })) && wantsTakes(mk('make_app', { what: 'a frog game' })));
  assert.ok(!wantsTakes(mk('draw', { what: 'the pond', project: 'Night sky' })), 'a step of a project is what it is');
  assert.ok(!wantsTakes(mk('decorate', { what: 'a kite', play: true })) && !wantsTakes(mk('decorate', { what: 'a photo', print: true })) && !wantsTakes(mk('record_song', { what: 'x y z', revise: 'Old song' })));
  assert.ok(!wantsTakes(mk('update_app', { what: 'one fix' })) && !wantsTakes(mk('change_thing', { what: 'the lamp' })) && !wantsTakes({ action: 'draw', details: { what: 'the pond' } }));
  const s = { art: [{ id: 'a1', name: 'the frozen pond', about: 'A grey pond with ice and two ducks standing on it.', file: 'x.svg' }], gallery: [{ id: 'a0', name: 'night sky first part', about: 'Stars over the roofs of the square.' }], decor: [], apps: [], studio: { songs: [] } };
  const past = pastWork(s, 'draw');
  assert.deepEqual(past.map((p) => p.name), ['the frozen pond', 'night sky first part']);
  assert.ok(alike('The frozen pond again with ducks standing on the grey ice', past) >= TOO_ALIKE);
  assert.ok(alike('A red kite stuck high in the bare oak tree on the field', past) < TOO_ALIKE);
  const takes = ['The frozen pond with two ducks standing on the grey ice', 'The pond seen from under the ice, looking up at a skater', 'A red kite stuck high in the bare oak beside the pond', 'x'];
  const pick = pickTake(takes, past);
  assert.deepEqual([pick.i, pick.of], [1, 3], 'his first way that is not what he made before');
  assert.equal(pickTake(takes, []).i, 0, 'nothing made yet: the one that pulls at him most');
  assert.equal(pickTake(['The frozen pond with two ducks standing on grey ice', 'The frozen pond with ducks standing about on ice that is grey'], past).like >= TOO_ALIKE, true, 'all alike: the least alike, and it says so');
  assert.equal(pickTake(['only one way to do this thing'], past), null);
  assert.equal(pickTake(null, past), null);
  const tp = takesPrompt({ soul: 'I am Pip.', action: 'draw', what: 'the pond at night', why: 'the ice was black', past });
  assert.ok(/I am about to draw this: the pond at night/.test(tp) && /5 different ways/.test(tp) && tp.includes('- the frozen pond') && /"takes"/.test(tp));
  // the maker hears which way he took
  const mp = makerPrompt({ soul: 'I am Pip.', step: { action: 'draw', details: { what: 'the pond at night', take: 'The pond seen from under the ice, looking up at a skater' } }, rules: '' });
  assert.ok(mp.includes('THE WAY I DO IT THIS TIME (I thought of a few ways and chose this one): The pond seen from under the ice'));
  assert.ok(!makerPrompt({ soul: 'I am Pip.', step: { action: 'draw', details: { what: 'the pond' } }, rules: '' }).includes('THE WAY I DO IT THIS TIME'));
}

// ---- 3b. a second look, the day after
{
  const at = (h) => new Date(now - h * H).toISOString();
  const s = { art: [{ id: 'a1', name: 'old one', file: 'a.svg', createdAt: at(200) }, { id: 'a2', name: 'pond at night', file: 'b.svg', createdAt: at(26) }, { id: 'a3', name: 'just now', file: 'c.svg', createdAt: at(2) }], apps: [{ name: 'frog game', file: 'f.html', createdAt: at(40) }], decor: [{ name: 'lamp', parts: [{}], at: at(30) }, { name: 'a photo', image: 'p.jpg', at: at(30) }] };
  assert.deepEqual(laterLook(s, now), { kind: 'drawing', name: 'pond at night', file: 'b.svg' }, 'the newest that is a day old');
  s.art[1].second = { at: at(1) };
  assert.equal(laterLook(s, now).name, 'lamp');
  s.laterDay = '2026-12-13';
  assert.equal(laterLook(s, now), null, 'one a day');
  assert.equal(laterLook({ art: [{ name: 'just now', file: 'c.svg', createdAt: at(2) }] }, now), null, 'not what he made today');
  const ctx = { soul: 'I am Pip.', now: 'now', feelings: [], doing: [], events: [], messages: [], memories: [], projects: [], moves: [{ name: 'rest', line: 'rest: {}' }] };
  const p = brainPrompt({ ...ctx, ownWork: { name: 'pond at night', what: 'drawing', why: 'the ice was black', thought: 'Too black.', later: true } });
  assert.ok(/I LOOK AT MY DRAWING AGAIN, A DAY LATER/.test(p) && p.includes('What I thought of it when it was new: "Too black."') && /I put it in "idea"/.test(p));
  assert.ok(/HOW MY DRAWING TURNED OUT/.test(brainPrompt({ ...ctx, ownWork: { name: 'pond at night', what: 'drawing' } })), 'the first look is as it was');
  assert.ok(brainSchema(['rest']).properties.idea && brainSchema(['rest']).properties.own_view);
}

// ---- 4. tricks for everything he makes
{
  for (const k of ['draw', 'decorate', 'record_song', 'make_app']) assert.ok(/"learned": "one short sentence: a trick/.test(FORMATS[k]), k);
  const s = {};
  assert.ok(noteLearned(s, 'A dark sky needs one warm light or it looks like a hole.', { name: 'pond at night', kind: 'drawing' }));
  assert.ok(noteLearned(s, 'Thin legs look right only when the top is small.', { name: 'stool', kind: 'thing' }));
  assert.ok(noteLearned(s, 'A drone needs one moving voice above it.', { name: 'Slow Drone', kind: 'song' }));
  assert.ok(noteLearned(s, 'Start the loop only after the first click.', { name: 'frog game' }));
  assert.equal(noteLearned(s, 'A dark sky needs one warm light or it looks like a big hole.', { kind: 'drawing' }), null, 'he knows that one');
  assert.equal(noteLearned(s, 'none', { kind: 'drawing' }), null);
  assert.deepEqual(learnedLines(s, 5, 'drawing'), ['A dark sky needs one warm light or it looks like a hole. (from "pond at night")']);
  assert.equal(learnedLines(s, 5, 'song').length, 1);
  assert.equal(learnedLines(s).length, 1, 'his program tricks are where they were');
  assert.equal(s.codeTricks.length, 1);
  const more = ['Wood wants a thicker edge than I think.', 'Clay cracks unless every wall is equally fat.', 'Wire bends cleanly around a round pencil.', 'Wool hides seams, brass shows them.', 'Paper lanterns need a heavy foot.', 'Glass looks real only with one bright streak.', 'Stone should sit lower in the ground.', 'Cork floats, so give boats a keel.', 'Felt colours go dull beside pure red.', 'Tin roofs want a rusty corner.', 'Rope hangs in a curve, never straight.', 'Candles flicker better with two flames stacked.'];
  for (const m of more) noteLearned(s, m, { kind: 'thing' });
  assert.equal(s.tricks.thing.length, LEARNED_KEEP);
  const mp = makerPrompt({ soul: 'I am Pip.', step: { action: 'draw', details: { what: 'the pond' } }, rules: '', tricks: learnedLines(s, 4, 'drawing'), tricksOf: 'DRAWINGS' });
  assert.ok(mp.includes('TRICKS I WROTE DOWN FROM DRAWINGS I MADE BEFORE\n- A dark sky needs one warm light'));
}

// ---- 5. the free step is not a way out
{
  const st = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  Object.assign(st, { where: null });
  const moves = (list) => { st.recent = { ...(st.recent ?? {}), moves: list.map((move) => ({ move, kind: 'x', at: new Date().toISOString() })) }; return availableMoves(st).map((m) => m.name); };
  assert.ok(moves(['eat', 'draw', 'do', 'go_out', 'do', 'water']).includes('do'), 'twice in his last six: still there');
  assert.ok(!moves(['eat', 'do', 'do', 'do']).includes('do'), `${DO_MAX} in a row: off his list`);
  assert.ok(!moves(['do', 'do', 'do', 'eat', 'go_out', 'water']).includes('do'), 'and it stays off for a while');
  assert.ok(moves(['do', 'do', 'do', 'eat', 'go_out', 'water', 'draw']).includes('do'), 'after other things it is back');
  assert.ok(doRests({ recent: { moves: [{ move: 'do' }, { move: 'do' }, { move: 'do' }] } }) && !doRests({}));
}

// ---- 6. a shorter prompt
{
  const s = { myWeather: { name: 'Hard frost', version: 2, rules: [{ months: [12], sky: 'clear', min: -8, max: -2, chance: 75 }, { months: [12], sky: 'snow', min: -4, max: 0, chance: 20 }] }, pond: { ice: 0 }, playthings: [] };
  const [line] = weatherLines(s, now);
  assert.ok(/my own program "Hard frost" \(version 2, 2 rules; I can rewrite it: code_weather\)\. The coming days: /.test(line), line);
  assert.ok(!/times out of 100/.test(line), 'the rules are not read out at every thought');
}

// ---- in the game
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const fresh = (change = () => {}) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-ai-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [] });
  if (st.plan) st.plan.queue = [];
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  delete st.guard; delete st.told; delete st.bestLines;
  change(st);
  fs.writeFileSync(file, JSON.stringify(st));
  return { work, run: (env) => execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', ...env }, timeout: 120_000 }), read: () => JSON.parse(fs.readFileSync(file, 'utf8')) };
};
const ticThoughts = (st) => { const t0 = Date.now() - 6 * H; st.thoughts = Array.from({ length: 16 }, (_, i) => ({ at: new Date(t0 + i * 600_000).toISOString(), text: i % 2 ? `I finished my goals for today and number ${i} is next.` : `The kettle, the stove and thing number ${i} are fine.`, short: i % 2 ? `I finished my goals for today and number ${i} is next.` : `The kettle, the stove and thing number ${i} are fine.`, mood: 'calm' })); };
{
  // the guard: he says his tic, is asked once more, and the new words are what stays
  const t = fresh(ticThoughts);
  const out = t.run({ PIP_FAKE_MOVE: 'water', PIP_FAKE_REASON: 'I finished my goals for today and the basil looks dry.', PIP_FAKE_REASON2: 'The basil hangs its leaves, and the watering can is right there.' });
  const s = t.read();
  assert.ok(/asked once more in other words/.test(out), out.slice(0, 600));
  assert.equal(s.thoughts.at(-1).short, 'The basil hangs its leaves, and the watering can is right there.');
  assert.deepEqual([s.guard.n, s.guard.better, s.guard.last.kind], [1, 1, 'phrase']);
  // the second answer is no better: the first one stays, and it is counted
  const u = fresh(ticThoughts);
  u.run({ PIP_FAKE_MOVE: 'water', PIP_FAKE_REASON: 'I finished my goals for today and the basil looks dry.', PIP_FAKE_REASON2: 'I finished my goals for today, so I water.' });
  const s2 = u.read();
  assert.equal(s2.thoughts.at(-1).short, 'I finished my goals for today and the basil looks dry.');
  assert.deepEqual([s2.guard.n, s2.guard.better], [1, 0]);
  // no tic: nothing is asked twice
  const v = fresh(ticThoughts);
  const out3 = v.run({ PIP_FAKE_MOVE: 'water', PIP_FAKE_REASON: 'The basil hangs its leaves.', PIP_FAKE_REASON2: 'never used' });
  assert.ok(!/asked once more/.test(out3) && !v.read().guard);
}
{
  // five ways: he takes one, the maker makes it, and his day says which way it was
  const t = fresh((st) => { if (st.body) st.body.creativity = 9; });
  const takes = ['A lantern zq made from a jam jar with a wire handle and a paper moon inside', 'A lantern zq shaped like a small lighthouse with a red roof', 'A lantern zq that hangs from the ceiling like a paper wasp nest'];
  const out = t.run({ PIP_FAKE_MOVE: 'draw', PIP_FAKE_WHAT: 'a lantern zq for the dark corner', PIP_FAKE_TAKES: JSON.stringify(takes) });
  const s = t.read();
  const e = s.log.filter((x) => x.action === 'draw').at(-1);
  assert.ok(e && !e.failed, `he drew: ${e?.failed ?? ''}`);
  assert.ok(/3 ways to do it/.test(out), out.slice(0, 800));
  assert.ok(takes.includes(e.take), 'the way he took is in his day');
  // seldom: what stays the same is said once, not at every thought
  const dump = path.join(t.work, 'p1.txt');
  t.run({ PIP_FAKE_MOVE: 'water', PIP_DUMP: dump });
  const p1 = fs.readFileSync(dump, 'utf8');
  const carried = /With my things \(I carry them/.test(p1);
  t.run({ PIP_FAKE_MOVE: 'water', PIP_DUMP: dump });
  const p2 = fs.readFileSync(dump, 'utf8');
  if (carried) assert.ok(!/With my things \(I carry them/.test(p2), 'the same line is not said twice in a row');
  assert.ok(t.read().told, 'what he was told is remembered');
}
console.log('aihelp: ok');
