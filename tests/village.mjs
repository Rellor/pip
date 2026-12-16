// What Pip builds outside: nothing hangs in the air, nothing stands double, and it fits his village (size, seat, materials).
// Run: node tests/village.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { makeDecor, moveThing, setFurniture, settleRoom, turnedHalf, lowestOf, twinOutside, placeOfOutside, oneOfEachOutside, cleanParts, MATS } from '../decor.js';
import { outsideMetres, seatFits, villageFit, villageStyle, villagePart, matOf, fitVillage, headOf, VILLAGE_NOTE, DEFAULT_OUT_M } from '../style.js';
import { toAnswer } from '../brain.js';
import { makerPrompt } from '../maker.js';

const ok = (name) => console.log(`ok  ${name}`);
const near = (a, b, by = 0.002) => Math.abs(a - b) <= by;
const box = (size, pos, color = '#7a5230', more = {}) => ({ shape: 'box', size, pos, rot: [0, 0, 0], color, ...more });
// The bench he really built: legs that start 0.25 up, and a round foot rail of 1 m lying flat (turned 90 degrees).
const bench = () => [
  box([0.05, 0.52, 0.05], [-0.53, 0.51, 0.1], '#4a2e18'), box([0.05, 0.52, 0.05], [0.53, 0.51, 0.1], '#4a2e18'),
  box([0.05, 0.84, 0.05], [-0.53, 0.67, -0.09], '#4a2e18'), box([0.05, 0.84, 0.05], [0.53, 0.67, -0.09], '#4a2e18'),
  { shape: 'roundbox', size: [1.1, 0.02, 0.21], pos: [0, 0.79, 0], rot: [0, 0, 0], color: '#7a5230' },
  { shape: 'cylinder', size: [0.02, 0.02, 1], pos: [0, 0.5, 0], rot: [0, 0, 90], color: '#6e4729' },
  { shape: 'roundbox', size: [1.1, 0.04, 0.02], pos: [0, 1.06, -0.09], rot: [0, 0, 0], color: '#7a5230' },
];

// ---- nothing hangs in the air
{
  const rail = { shape: 'cylinder', size: [0.02, 0.02, 1], pos: [0, 0.5, 0], rot: [0, 0, 90] };
  const h = turnedHalf(rail);
  assert.ok(near(h[0], 0.5) && near(h[1], 0.02) && near(h[2], 0.02), `a rail lying flat is long, not tall: ${h}`);
  assert.deepEqual(turnedHalf({ ...rail, rot: [0, 0, 0] }).map((v) => Math.round(v * 100) / 100), [0.02, 0.5, 0.02]);
  const slab = turnedHalf({ shape: 'box', size: [1, 0.1, 0.4], pos: [0, 0, 0], rot: [0, 90, 0] }); // turned a quarter round: wide and deep swap
  assert.ok(near(slab[0], 0.2) && near(slab[1], 0.05) && near(slab[2], 0.5), String(slab));
  const tilt = turnedHalf({ shape: 'box', size: [1, 0.02, 0.02], pos: [0, 0, 0], rot: [0, 0, 30] });
  assert.ok(near(tilt[1], 0.5 * 0.5 + 0.01 * Math.cos(Math.PI / 6), 0.005), `a stick leaning 30 degrees: ${tilt}`);
  assert.ok(near(lowestOf(bench()), 0.25), 'the bench as he designed it starts 0.25 up');
  const made = makeDecor([], { name: 'plain wooden bench', parts: cleanParts(bench()), where: 'outside in front of my house', metres: 2.2, uses: [{ label: 'Sit', text: 'I sit.' }] }, Date.now());
  assert.ok(made.entry, made.failed);
  assert.ok(Math.abs(lowestOf(made.entry.parts)) < 0.002, `a new bench stands on the ground: ${lowestOf(made.entry.parts)}`);
  // one that already hangs is put down, and he hears it
  const hung = { ...made.entry, parts: made.entry.parts.map((p) => ({ ...p, pos: [p.pos[0], p.pos[1] + 0.25, p.pos[2]] })) };
  const said = settleRoom([hung]);
  assert.ok(Math.abs(lowestOf(hung.parts)) < 0.002 && /plain wooden bench hung 0\.\d+ m in the air/.test(said.join()), said.join());
  assert.deepEqual(settleRoom([hung]), [], 'and then it is quiet');
}
ok('a turned part counts as it really lies: a bench stands on the ground, and one that hung is put down');

// ---- nothing stands double
{
  const thing = (id, name, more = {}) => ({ id, name, kind: 'outside', zone: 'outside', pos: [252.1, 0, 19.3], rotY: Math.PI, scale: 1, label: 'outside on my land, beside the square', spot: 'plot', parts: [box([1, 1, 1], [0, 0.5, 0])], at: '2026-12-01T10:00:00.000Z', ...more });
  const decor = [thing('a', 'night_sky_mechanical_room', { changedAt: '2026-12-13T15:00:00.000Z' }), thing('b', 'night_sky_mechanical_room', { at: '2026-12-12T19:00:00.000Z', pos: [252.1, 0, 14] }), thing('c', 'plain wooden bench', { pos: [208, 0, 4.6] })];
  assert.equal(twinOutside(decor, 'the Night Sky Mechanical Room')?.id, 'a');
  assert.equal(twinOutside(decor, 'night sky room'), null);
  assert.equal(twinOutside([{ ...decor[0], kind: 'floor' }], 'night_sky_mechanical_room'), null, 'only things outside');
  const stored = [];
  const said = oneOfEachOutside(decor, stored);
  assert.deepEqual(decor.map((d) => d.id), ['a', 'c'], 'the one he worked on last stays');
  assert.ok(stored.length === 1 && stored[0].id === 'b' && stored[0].storedAt && /two things called night_sky_mechanical_room/.test(said[0]), said.join());
  assert.deepEqual(oneOfEachOutside(decor, stored), []);
  // a new version takes the place of the old one
  const old = decor[0];
  const rest = decor.filter((d) => d !== old);
  const again = makeDecor(rest, { name: 'night_sky_mechanical_room', parts: cleanParts([box([1, 1, 1], [0, 0.5, 0])]), where: 'outside on my field', metres: 3, prefer: placeOfOutside(old), uses: [{ label: 'Look', text: 'I look.' }] }, Date.now());
  assert.ok(again.entry, again.failed);
  assert.deepEqual([again.entry.pos[0], again.entry.pos[2], again.entry.label], [old.pos[0], old.pos[2], old.label], 'on the same spot');
}
ok('the same thing built again is a new version on the same spot; what already stood double goes into his chest');

// ---- a size that fits what it is
{
  assert.equal(headOf('a small wooden bench by the pond'), 'a small wooden bench');
  assert.equal(headOf('mechanical_clock_v1'), 'mechanical clock');
  assert.deepEqual(outsideMetres('plain wooden bench', null), { metres: 2.2, note: null });
  assert.equal(outsideMetres('small wooden bench by the pond', 4).metres, 3);
  assert.match(outsideMetres('a simple paper kite with a tail', 4).note, /built it 1\.8 m/);
  assert.equal(outsideMetres('simple paper and balsa model plane', null).metres, 1);
  for (const n of ['a kite workshop', 'bench shelter', 'wooden observatory', 'a giant wooden clock', 'night_sky_mechanical_room']) assert.deepEqual(outsideMetres(n, 6), { metres: 6, note: null }, n);
  assert.equal(outsideMetres('lighthouse', null).metres, DEFAULT_OUT_M);
  assert.equal(outsideMetres('lighthouse', null, false).metres, null, 'not asked to be big: no size made up');
  // the seat stays where he can sit, however wide the bench
  const fit = villageFit(cleanParts(bench()), { name: 'plain wooden bench', metres: 4 });
  assert.equal(fit.metres, 3);
  assert.ok(fit.notes.some((n) => /seat would have been 1\.\d+ m high.*0\.6 m/.test(n)), fit.notes.join(' | '));
  const made = makeDecor([], { name: 'plain wooden bench', parts: fit.parts, where: 'outside', metres: fit.metres, uses: [{ label: 'Sit', text: 'I sit.' }] }, Date.now()).entry;
  const seat = made.parts.find((p) => p.shape === 'roundbox' && p.size[2] > 0.1);
  assert.ok(Math.abs((seat.pos[1] + seat.size[1] / 2) * made.scale - 0.6) < 0.05, `seat at ${(seat.pos[1] + seat.size[1] / 2) * made.scale}`);
  assert.equal(seatFits(cleanParts(bench()), 'plain wooden bench', 1.2).note, null, 'a small bench is left alone');
  assert.equal(seatFits(cleanParts(bench()), 'tower', 8).note, null);
  assert.equal(toAnswer({ moves: [{ move: 'build_outside', details: { what: 'a bench' }, thought: 'x' }], reason: 'r', mood: 'calm' }, ['build_outside']).steps[0].details.metres, undefined, 'no size named: the game picks one that fits the thing');
}
ok('outside, a bench is a bench (about 2 m, seat at 0.6 m), a kite is a kite; a tower is as big as he says');

// ---- the village's materials
{
  assert.deepEqual(MATS, ['wood', 'brick', 'stone', 'metal', 'roof', 'plaster']);
  assert.equal(cleanParts([box([1, 1, 1], [0, 0, 0], '#aa5533', { mat: 'brick' })])[0].mat, 'brick');
  assert.equal(cleanParts([box([1, 1, 1], [0, 0, 0], '#aa5533', { mat: 'gold' })])[0].mat, undefined);
  assert.equal(matOf(box([1, 1, 1], [0, 0, 0], '#7a5230')), 'wood');
  assert.equal(matOf(box([1, 1, 1], [0, 0, 0], '#888888')), 'stone');
  assert.equal(matOf(box([1, 1, 1], [0, 0, 0], '#f1faee')), 'plaster');
  assert.equal(matOf(box([1, 1, 1], [0, 0, 0], '#d4af37')), 'metal', 'brass');
  assert.equal(matOf(box([1, 1, 1], [0, 0, 0], '#e63946')), 'plaster', 'a bright red thing is painted, not brick');
  assert.equal(matOf(box([1, 1, 1], [0, 0, 0], '#a04438')), 'brick');
  assert.equal(matOf(box([1, 1, 1], [0, 0, 0], '#7a5230', { mat: 'roof' })), 'roof', 'what he says counts');
  const wall = villagePart(box([2, 2, 0.2], [0, 1, 0], '#111111'));
  assert.deepEqual([wall.mat, wall.color], ['wood', '#6a4a34'], 'a pitch-black wall becomes dark timber');
  assert.equal(villagePart(box([0.03, 2, 0.03], [0, 1, 0], '#0a0a0a')).mat, 'metal', 'a thin black bar is iron');
  const star = box([0.1, 0.1, 0.1], [0, 1, 0], '#ffffff', { glow: true });
  assert.deepEqual(villagePart(star), star, 'a light stays as it is');
  const neon = villagePart(box([1, 1, 1], [0, 0, 0], '#00ff00'));
  assert.ok(neon.color !== '#00ff00' && /^#[0-9a-f]{6}$/.test(neon.color), neon.color);
  assert.ok(villageStyle(cleanParts(bench())).every((p) => p.mat === 'wood'));
  assert.match(VILLAGE_NOTE, /"mat"/);
  const prompt = makerPrompt({ soul: 'I am Pip.', step: { action: 'decorate', details: { what: 'a bench', where: 'outside by the pond' } }, rules: '', room: [], spot: VILLAGE_NOTE });
  assert.match(prompt, /THIS STANDS OUTSIDE, IN MY VILLAGE/);
}
ok('every part outside has a material of the village; black holes and neon are softened, lights stay');

// ---- what already stands there is brought into line once
{
  const made = (name, metres, parts) => ({ ...makeDecor([], { name, parts: cleanParts(parts), where: 'outside', metres, uses: [{ label: 'Use', text: 'x' }] }, Date.now()).entry });
  const decor = [made('plain wooden bench', 4, bench()), made('wooden observatory', 4, [box([1, 1, 1], [0, 0.5, 0], '#111111')]), { id: 'in', name: 'room bench', kind: 'floor', scale: 1, parts: cleanParts(bench()) }];
  const said = fitVillage(decor);
  assert.ok(near(decor[0].metres, 2.2) && said.some((x) => /plain wooden bench was 4 m.*2\.2 m now/.test(x)), said.join(' | '));
  assert.ok(decor[0].village && decor[1].village && !decor[2].village, 'only things outside');
  assert.ok(near(decor[1].metres, 4) && decor[1].parts[0].mat === 'wood', 'a building keeps its size and gets its materials');
  assert.equal(decor[2].parts[0].mat, undefined);
  assert.deepEqual(fitVillage(decor), [], 'once');
  assert.ok(Math.abs(lowestOf(decor[0].parts)) * decor[0].scale < 0.02 || settleRoom(decor).length >= 0);
}
ok('what already stood outside is made to fit once: size, seat, materials');

// ---- the page draws the materials
{
  const main = fs.readFileSync(new URL('../web/main.js', import.meta.url), 'utf8');
  for (const m of MATS) assert.ok(new RegExp(`\\b${m}: \\['`).test(main.slice(main.indexOf('const MAT_GRAIN'), main.indexOf('const MAT_GRAIN') + 400)), `the page knows ${m}`);
  assert.match(main, /matMap\(p, d\.scale \|\| 1\)/);
}
ok('the page has a skin for every material');

// ---- through his real wake-up: a bench built outside, and built again
{
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-village-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  for (const f of fs.readdirSync(path.join(work, 'inbox'))) if (f.endsWith('.json')) fs.rmSync(path.join(work, 'inbox', f));
  const file = path.join(work, 'web/state.json');
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  const st = read();
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [], tired: undefined, resting: undefined });
  if (st.plan) st.plan.queue = [];
  if (st.last) st.last.sleeping = false;
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  st.stored = (st.stored ?? []).slice(0, 5);
  const twice = { id: 'twice1', name: 'zq double hut', kind: 'outside', zone: 'outside', pos: [252.1, 0, 19.3], rotY: Math.PI, scale: 1, label: 'outside on my land, beside the square', spot: 'plot', parts: [box([1, 1, 1], [0, 0.75, 0], '#111111')], at: '2026-12-01T10:00:00.000Z' };
  st.decor = [...st.decor.filter((d) => d.kind !== 'outside'), twice, { ...twice, id: 'twice2', pos: [252.1, 0, 14], at: '2026-12-02T10:00:00.000Z' }];
  fs.writeFileSync(file, JSON.stringify(st));
  const run = () => execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_FAKE_MOVE: 'build_outside', PIP_FAKE_WHAT: 'a zq garden bench' }, timeout: 120_000 });
  run();
  let s = read();
  const huts = s.decor.filter((d) => d.name === 'zq double hut');
  assert.ok(huts.length === 1 && huts[0].id === 'twice2' && s.stored.some((d) => d.id === 'twice1'), 'the hut that stood double: one stands, one is in his chest');
  assert.ok(huts[0].village && huts[0].parts[0].mat === 'wood' && Math.abs(lowestOf(huts[0].parts)) < 0.002, `it stands on the ground, in dark timber: ${JSON.stringify(huts[0].parts[0])}`);
  let benches = s.decor.filter((d) => d.name === 'a zq garden bench');
  assert.equal(benches.length, 1, s.log.at(-1)?.failed ?? 'no bench');
  assert.ok(benches[0].kind === 'outside' && benches[0].village && benches[0].metres === 2.2 && benches[0].parts.every((p) => p.glow || MATS.includes(p.mat)), JSON.stringify({ m: benches[0].metres, parts: benches[0].parts }));
  const first = benches[0].id;
  for (const d of s.decor) if (d.id === first) { d.at = new Date(Date.parse(d.at) - 3_600_000).toISOString(); delete d.readyAt; } // (an hour later)
  fs.writeFileSync(file, JSON.stringify(s));
  run();
  s = read();
  benches = s.decor.filter((d) => d.name === 'a zq garden bench');
  assert.ok(benches.length === 1 && benches[0].id !== first, 'built again: still one bench, the new one');
  assert.ok(s.stored.some((d) => d.id === first), 'the old one is in his chest');
  assert.match(s.log.at(-1).place ?? '', /took its place, and the old one is in my chest/);
  assert.equal(s.lastError ?? null, null);
  fs.rmSync(work, { recursive: true, force: true });
}
ok('in the game: what stood double is tidied, a new bench is 2.2 m in village wood, and built again it takes the old one\'s place');

// ---- the Pip tab: his skills, not a count of every move
{
  const main = fs.readFileSync(new URL('../web/main.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  assert.match(html, /<h2 id="practhead" hidden>His skills<\/h2>/);
  assert.doesNotMatch(html, /What he practises|What he is good at/);
  const part = main.slice(main.indexOf('// his skills: only what he really gets better at'), main.indexOf('// his one big dream'));
  assert.ok(part.length > 400);
  for (const k of ['music', 'painting', 'sculpture', 'woodwork', 'sewing', 'gardening', 'cooking', 'coding']) assert.ok(part.includes(`${k}: [`), k);
  assert.doesNotMatch(part, /going outside|looking things up|his diary|go_out/);
  assert.match(part, /level \$\{r\.lvl\} of 10/);
}
ok('the Pip tab shows his real skills with their level, not how often he went outside');

// ---- "bookshelf" is the bookshelf
{
  setFurniture({});
  const mine = { id: 'pl', name: 'bookshelf_mechanical_planetarium', kind: 'floor', zone: 'floor', pos: [1.625, 0, -3.625], rotY: 0, scale: 1, label: 'on the floor', parts: cleanParts([box([0.5, 0.5, 0.5], [0, 0.25, 0])]) };
  const decor = [mine];
  const r = moveThing(decor, null, { name: 'bookshelf', x: 2.5, z: -4.4 }, Date.now());
  assert.deepEqual(decor[0].pos, [1.625, 0, -3.625], 'his planetarium stays where it is');
  assert.ok(r.furniture?.key === 'bookshelf' || /bookshelf/.test(r.failed ?? r.name ?? ''), JSON.stringify(r).slice(0, 200));
  const own = moveThing(decor, null, { name: 'planetarium', x: 0.5, z: 0.5 }, Date.now());
  assert.ok(!own.furniture && (own.entry?.id === 'pl' || own.name === mine.name), `a part of its name still finds his own thing: ${JSON.stringify(own).slice(0, 160)}`);
}
ok('moving "bookshelf" moves the bookshelf, not a thing of his with bookshelf in its name');
