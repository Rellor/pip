// Where Pip's things go. Bas: "he just places his stuff in a line in one spot. Make sure he can place it everywhere and
// make it logical for him to place it in better spots. Also move the items to a good location for him."
// (Before: outside every thing went to the nearest free spot to ONE point of a place, so they stood shoulder to shoulder
// in a row at the edge of his land; on his wall his clocks hung in one heap.)
// Run: node tests/goodplaces.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeDecor, moveThing, partOf, partName, plotPartAt, landNote, ownOutsideNamed, arrangeOutside, arrangeWalls } from '../decor.js';
import { TOWN_X, PLOT, WORLD, BUILD_PLACES, buildProblem } from '../web/town.js';
import { spotNote } from '../placement.js';
import { MOVES } from '../moves.js';
import { CHANGES, applyChanges } from '../changes.js';

const ok = (name) => console.log(`ok  ${name}`);
const now = Date.parse('2026-12-29T10:00:00Z');
const block = (w, h = 1, d = w) => [{ shape: 'box', size: [w, h, d], pos: [0, h / 2, 0], rot: [0, 0, 0], color: '#8a5a2b' }];
const add = (decor, details) => { const r = makeDecor(decor, { why: 'test', ...details }, now, now + decor.length * 1000); assert.ok(r.entry, `${details.name}: ${r.failed}`); r.entry.createdAt = '2026-12-01T10:00:00.000Z'; delete r.entry.readyAt; decor.push(r.entry); return r.entry; }; // (made on an earlier day: the limit per day is not what is tested here)
const X = (e) => e.pos[0] - TOWN_X;
const half = (e) => { const p = e.parts[0]; return [(p.size[0] * e.scale) / 2, (p.size[2] * e.scale) / 2]; };
const gap = (a, b) => { const [aw, ad] = half(a), [bw, bd] = half(b); return Math.hypot(Math.max(Math.abs(X(a) - X(b)) - aw - bw, 0), Math.max(Math.abs(a.pos[2] - b.pos[2]) - ad - bd, 0)); };
const minGap = (list) => Math.min(...list.flatMap((a, i) => list.slice(i + 1).map((b) => gap(a, b))));
// three or more things with their middles on one line (within a metre), close together: a row
const rows = (list) => list.filter((a) => list.filter((b) => b !== a && gap(a, b) < 12 && (Math.abs(X(a) - X(b)) < 1 || Math.abs(a.pos[2] - b.pos[2]) < 1)).length >= 2).length;
const free = (e) => { const [w, d] = half(e); return buildProblem(X(e) - w, X(e) + w, e.pos[2] - d, e.pos[2] + d); };

// ---- the words for a part of a place
{
  assert.deepEqual(partOf('on the north side of my land', true), [0, -1]);
  assert.deepEqual(partOf('the south-east corner of my land', true), [1, 1]);
  assert.deepEqual(partOf('in the middle of my land', true), [0, 0]);
  assert.deepEqual(partOf('at the front of my land', true), [-1, 0], 'on his land the front is the side by the square');
  assert.deepEqual(partOf('at the back', true), [1, 0]);
  assert.deepEqual(partOf('the east part'), [1, 0]);
  assert.equal(partOf('outside on my land', true), null);
  assert.deepEqual([[0, 0], [-1, 0], [0, -1], [1, 1]].map(partName), ['the middle', 'the west side', 'the north side', 'the south-east corner']);
  assert.deepEqual(plotPartAt(PLOT.x0 + 1, (PLOT.z0 + PLOT.z1) / 2), [-1, 0]);
  ok('a part of a place in his words: a side, a corner, the middle');
}

// ---- no place said: his land fills with air between things, no row at the edge
{
  const decor = [];
  const sizes = [['stone sundial', 1.1], ['small hut', 4], ['garden lantern', 0.8], ['wooden gate', 3], ['bird table', 1.4], ['look-out tower', 5], ['flag pole', 0.6], ['stone well', 2]];
  for (const [name, m] of sizes) add(decor, { name, where: 'outside on my field', metres: m, parts: block(1, 1.2) });
  assert.ok(decor.every((e) => e.spot === 'plot' && X(e) > PLOT.x0 && X(e) < PLOT.x1 && e.pos[2] > PLOT.z0 && e.pos[2] < PLOT.z1 && !free(e)), 'all on his land');
  assert.ok(minGap(decor) >= 5, `a lot of room between them (the closest two: ${minGap(decor).toFixed(2)} m)`);
  assert.equal(rows(decor), 0, `no three in a row: ${decor.map((e) => `${X(e)},${e.pos[2]}`).join(' ')}`);
  const xs = decor.map(X), zs = decor.map((e) => e.pos[2]);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 10 && Math.max(...zs) - Math.min(...zs) > 10, `they use the land, not one edge of it (${xs.join(' ')} / ${zs.join(' ')})`);
  const small = decor.filter((e) => e.metres < 1.6), big = decor.filter((e) => e.metres >= 3.5);
  assert.ok(Math.max(...small.map(X)) < Math.min(...big.map(X)), 'small things near the square, big ones further back: they do not hide each other');
  assert.match(decor[0].label, /^outside on my land/);
  ok('with no place said his land fills up with air between things: no row at one edge');

  // a part he names
  for (const [where, part] of [['outside on the north-east corner of my land', [1, -1]], ['outside, the south side of my land', [0, 1]], ['on my land, west side', [-1, 0]], ['outside in the middle of my land', [0, 0]]]) {
    const e = add(decor, { name: ['corner beacon', 'southern trough', 'western signpost', 'middle totem'][[[1, -1], [0, 1], [-1, 0], [0, 0]].findIndex((q) => q[0] === part[0] && q[1] === part[1])], where, metres: 1, parts: block(1, 1.5) });
    assert.deepEqual(plotPartAt(X(e), e.pos[2]), part, `${where}: stands at ${X(e)}, ${e.pos[2]}`);
    assert.equal(e.label, `outside on my land, ${partName(part)}`);
  }
  assert.ok(minGap(decor) >= 1, `and still not against each other (${minGap(decor).toFixed(2)})`);
  ok('he can name a part of his land: a side, a corner, the middle');

  const note = landNote(decor);
  assert.match(note, /My land is 32 x 30 m\. I can name a part of it/);
  assert.match(note, /Now 12 things of mine stand on it \(/);
  assert.match(landNote([]), /Nothing stands on it yet\./);
  const maker = spotNote({ decor }, { what: 'a windmill', where: 'outside' });
  assert.match(maker, /My land is 32 x 30 m/);
  assert.match(maker, /Or next to a thing of mine out there: "outside next to my /);
  assert.match(maker, /"outside in the east part of the north field"/);
  assert.doesNotMatch(maker, /46 x 34/);
  assert.match(maker, /nothing of mine stands by the pond, by the willow, by the green stone, in the north field, in the west field, in the east field yet\./);
  assert.match(maker, /a lot of room around it \(8 m and more\), away from the rim of my world/);
  ok('before he designs it he hears what stands where on his land, and which parts are empty');
}

// ---- next to a thing of his own, and what a name says
{
  const decor = [];
  const loop = add(decor, { name: 'skating loop', where: 'outside in the north field', metres: 4, parts: block(1, 0.2) });
  const obs = add(decor, { name: 'small wooden observatory', where: 'outside in the north field', metres: 4, parts: block(1, 1) });
  assert.equal(ownOutsideNamed(decor, 'outside next to my skating loop'), loop);
  assert.equal(ownOutsideNamed(decor, 'by the observatory'), obs, 'the last word of its name is enough');
  assert.equal(ownOutsideNamed(decor, 'outside by the pond'), null);
  const hut = add(decor, { name: 'warming hut', where: 'outside next to my skating loop', metres: 2, parts: block(1, 1) });
  assert.ok(gap(hut, loop) >= 0.6 && gap(hut, loop) <= 3, `next to it, not against it: ${gap(hut, loop).toFixed(2)} m`);
  assert.equal(hut.label, 'outside, next to my skating loop');
  assert.equal(hut.spot, 'north');
  const left = add(decor, { name: 'lamp post', where: 'outside left of my small wooden observatory', metres: 1, parts: block(0.3, 3) });
  assert.ok(X(left) < X(obs) && gap(left, obs) <= 3, 'on the side he said');
  // the name says where it belongs, and he named no real place
  const shelter = add(decor, { name: 'small wooden shelter by the skating loop', where: 'on my field', metres: 3, parts: block(1, 1) });
  assert.ok(shelter.spot === 'north' && gap(shelter, loop) <= 3.5, `a shelter by the skating loop stands by the skating loop: ${shelter.label}`);
  const bench = add(decor, { name: 'small wooden bench by the pond', where: 'on my field', metres: 2.2, parts: [{ shape: 'box', size: [1, 0.25, 0.3], pos: [0, 0.3, 0], rot: [0, 0, 0], color: '#8a5a2b' }] });
  const pond = BUILD_PLACES.find((p) => p.key === 'pond');
  assert.equal(bench.spot, 'pond', bench.label);
  { const [dx, dz] = [pond.at[0] - X(bench), pond.at[1] - bench.pos[2]]; assert.ok(Math.sin(bench.rotY) * dx + Math.cos(bench.rotY) * dz > 0.7 * Math.hypot(dx, dz), `and it is turned to look at the water (turned ${bench.rotY})`); }
  // but a place he really names wins over the name
  const b2 = add(decor, { name: 'reading bench by the pond', where: 'outside on the north side of my land', metres: 2, parts: block(1, 0.5, 0.4) });
  assert.equal(b2.spot, 'plot');
  ok('next to a thing of his own; and "a bench by the pond" goes to the pond, facing it');

  // moving a thing that stands out there
  const m1 = moveThing(decor, [], { name: 'lamp post', next_to: 'skating loop' }, now, now + 60_000);
  assert.ok(!m1.failed && /next to my skating loop/.test(left.label), m1.failed ?? left.label);
  const m2 = moveThing(decor, [], { name: 'lamp post', where: 'the south side of my land' }, now, now + 120_000);
  assert.ok(!m2.failed && left.spot === 'plot' && left.label === 'outside on my land, the south side', m2.failed ?? left.label);
  ok('a thing out there can be moved next to another, or to a part of his land');
}

// ---- a field, and the grass in front of his house
{
  const decor = [];
  for (let i = 0; i < 6; i++) add(decor, { name: ['wind harp', 'scarecrow', 'hay barn', 'rain gauge', 'dovecote', 'milestone'][i], where: 'outside in the north field', metres: [4, 1, 4, 2, 4, 1.5][i], parts: block(1, 1) });
  assert.ok(minGap(decor) >= 7 && rows(decor) === 0, `in a field: a lot of room, and no row (${minGap(decor).toFixed(1)} m: ${decor.map((e) => `${X(e)},${e.pos[2]}`).join(' ')})`);
  assert.ok(decor.every((e) => e.pos[2] < -12 && !free(e)));
  { const xs = decor.map(X); assert.ok(Math.max(...xs) - Math.min(...xs) > 35, `they use the length of the field: ${xs.join(' ')}`); }
  assert.ok(decor.every((e) => e.pos[2] - WORLD.z0 >= 6 && X(e) - WORLD.x0 >= 6 && WORLD.x1 - X(e) >= 6), `none at the rim of his world: ${decor.map((e) => e.pos[2]).join(' ')}`);
  const east = add(decor, { name: 'weather vane', where: 'outside in the east part of the north field', metres: 1, parts: block(0.3, 2) });
  assert.ok(X(east) > 12, `a part of a field: ${X(east)}`);
  const home = [];
  for (const n of ['front bench', 'little fir tree']) add(home, { name: n, where: 'outside in front of my house', metres: 2, parts: block(1, 1, 0.5) });
  assert.ok(home.every((e) => Math.abs(X(e)) <= 9 && e.pos[2] <= 6.5 && e.pos[2] > 2), `in front of his own house: ${home.map((e) => `${X(e)},${e.pos[2]}`).join(' ')}`);
  ok('in a field things stand loose around its middle; "in front of my house" is his own front door');
}

// ---- what stood in a row gets a good place, once
{
  const decor = [];
  const names = [['night_sky_mechanical_room', 4], ['small wooden bench by the pond', 2.2], ['stone_sundial', 1.1], ['wooden arch with bronze bell', 4], ['small wooden shelter by the skating loop', 4]];
  for (const [name, m] of names) add(decor, { name, where: 'outside', metres: m, parts: block(1, 1, 0.6) });
  decor.forEach((e, i) => { e.pos = [TOWN_X + PLOT.x0 + 2, 0, 9 + i * 3.2]; e.label = 'outside on my land, beside the square'; e.spot = 'plot'; e.rotY = Math.PI; }); // as it was: a row at the edge
  const loop = add(decor, { name: 'skating loop', where: 'outside in the north field', metres: 4, parts: block(1, 0.2) });
  const kite = add(decor, { name: 'a simple paper kite with a tail', where: 'outside in the south field', metres: 1.3, parts: block(0.5, 1) });
  const kiteAt = [...kite.pos];
  const moved = arrangeOutside(decor, now, (e) => (/arch/.test(e.name) ? 'outside on the west side of my land' : /mechanical/.test(e.name) ? 'outside in the middle of my land' : null));
  const by = (re) => decor.find((e) => re.test(e.name));
  assert.equal(by(/bench by the pond/).spot, 'pond');
  assert.ok(by(/shelter/).spot === 'north' && gap(by(/shelter/), loop) <= 3.5, by(/shelter/).label);
  assert.deepEqual(plotPartAt(X(by(/mechanical/)), by(/mechanical/).pos[2]), [0, 0], 'his big dream stands in the middle of his land');
  assert.deepEqual(plotPartAt(X(by(/arch/)), by(/arch/).pos[2]), [-1, 0], 'the arch is the way in, by the square');
  assert.deepEqual(kite.pos, kiteAt, 'a thing that stood well stays where it is');
  assert.ok(moved.length >= 5 && !moved.some((m) => /kite|^skating loop/.test(m.name)), JSON.stringify(moved.map((m) => m.name)));
  { const loose = decor.filter((e) => !/shelter/.test(e.name)); assert.ok(minGap(loose) >= 5, `a lot of room between them: ${minGap(loose).toFixed(1)} m`); }
  assert.ok(minGap(decor) >= 1 && rows(decor) === 0, `${minGap(decor).toFixed(2)} m, ${rows(decor)} in a row: ${decor.map((e) => `${e.name} ${X(e)},${e.pos[2]}`).join(" | ")}`);
  assert.ok(decor.every((e) => !free(e)), 'nothing stands where nothing may stand');
  assert.deepEqual(arrangeOutside(decor, now + 1000), [], 'and a second time nothing moves');
  ok('what stood in a row has a good place now; what stood well stayed');
}

// ---- walls: air around a hanging thing
{
  const flat = (w, h) => [{ shape: 'box', size: [w, h, 0.05], pos: [0, 0, 0.025], rot: [0, 0, 0], color: '#553311' }];
  const decor = [];
  const a = add(decor, { name: 'first clock', wall: 'left', along: -3, height: 2.6, parts: flat(0.3, 0.3) });
  const b = add(decor, { name: 'second clock', wall: 'left', along: -3, height: 2.6, parts: flat(0.3, 0.3) }); // the same spot: taken
  const wgap = (p, q) => { const r = (e) => { const s = e.parts[0].size; return [e.pos[2] - (s[0] * e.scale) / 2, e.pos[2] + (s[0] * e.scale) / 2, e.pos[1] - (s[1] * e.scale) / 2, e.pos[1] + (s[1] * e.scale) / 2]; }; const [a0, a1, y0, y1] = r(p), [b0, b1, v0, v1] = r(q); return Math.hypot(Math.max(b0 - a1, a0 - b1, 0), Math.max(v0 - y1, y0 - v1, 0)); };
  assert.deepEqual([a.pos[2], a.pos[1]], [-3, 2.6], 'a free spot he names is his');
  assert.ok(wgap(a, b) >= 0.3 && wgap(a, b) < 1.2, `the next one hangs near it with air between, not pressed against it: ${wgap(a, b).toFixed(2)} m`);
  // a heap gets air, once
  const heap = [];
  for (let i = 0; i < 6; i++) { const e = add(heap, { name: ['brass dial', 'tin barometer', 'cuckoo face', 'tide plate', 'moon wheel', 'star chart'][i], wall: 'left', along: -3.9 + (i % 3) * 0.45, height: 2.3 + Math.floor(i / 3) * 0.45, parts: flat(0.22, 0.22) }); const w = e.parts[0].size[0] * e.scale + 0.05; e.pos = [-4.97, 2.3 + Math.floor(i / 3) * w, -3.9 + (i % 3) * w]; } // (as his clocks hung: 5 cm apart)
  const minW = (list) => Math.min(...list.flatMap((p, i) => list.slice(i + 1).map((q) => wgap(p, q))));
  assert.ok(minW(heap) < 0.2);
  const moved = arrangeWalls(heap, now);
  assert.ok(moved.length >= 3 && minW(heap) >= 0.25, `the heap hangs apart now: ${minW(heap).toFixed(2)} m (${moved.length} moved)`);
  assert.ok(heap.every((e) => e.kind === 'wall' && e.pos[1] > 0.3 && e.pos[1] < 4.8));
  assert.deepEqual(arrangeWalls(heap, now + 1000), [], 'and a second time nothing moves');
  ok('on a wall a new thing hangs with air around it, and a heap is spread once');
}

// ---- the move he picks, and the one-time change
{
  const s = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  const line = MOVES.find((m) => m.name === 'build_outside').line(s, now);
  assert.match(line, /where: "my land, north side", "by the pond" or "next to my <thing>"/);
  assert.ok(line.length < 240, `${line.length}: ${line}`);
  const c = CHANGES.find((x) => x.id === '2026-12-28 my things stand in good places');
  assert.ok(c);
  const st = { changes: CHANGES.filter((x) => x !== c).map((x) => x.id), decor: [] };
  for (let i = 0; i < 4; i++) { const e = add(st.decor, { name: ['garden arch', 'stone bird bath', 'tool shed', 'sun bench'][i], where: 'outside', metres: [3, 1, 4, 2][i], parts: block(1, 1, 0.6) }); e.pos = [TOWN_X + PLOT.x0 + 2, 0, 10 + i * 3]; }
  const notes = applyChanges(st, now);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /Bas and I gave my things better places\. Outside they stood in rows[\s\S]*From now on I can put a thing anywhere out there/);
  assert.ok(rows(st.decor) === 0 && minGap(st.decor) >= 5, `${minGap(st.decor).toFixed(1)} m`);
  assert.deepEqual(applyChanges(st, now), [], 'once');
  // what the first move left 3 to 5 m apart is set out once more, with a lot of room
  const c2 = CHANGES.find((x) => x.id === '2026-12-29 my things outside have room around them');
  const close = { changes: CHANGES.filter((x) => x !== c2).map((x) => x.id), decor: [] };
  for (let i = 0; i < 4; i++) { const e = add(close.decor, { name: ['wind harp', 'scarecrow', 'hay barn', 'rain gauge'][i], where: 'outside in the north field', metres: [2, 2, 4, 1][i], parts: block(1, 1, 0.6) }); e.pos = [TOWN_X + [16.5, 0.5, 11, 7.5][i], 0, [-30, -26, -33.5, -28][i]]; }
  const again = applyChanges(close, now);
  assert.match(again[0], /each thing out there has a lot of room around it, and none stands at the rim of my world/);
  assert.ok(minGap(close.decor) >= 7 && close.decor.every((e) => e.spot === 'north' && e.pos[2] - WORLD.z0 >= 6), `${minGap(close.decor).toFixed(1)} m`);
  assert.deepEqual(applyChanges(close, now), []);
  const quiet = { changes: CHANGES.filter((x) => x !== c).map((x) => x.id), decor: [] };
  assert.deepEqual(applyChanges(quiet, now), [], 'nothing to move: nothing is said');
  ok('his move names the new ways to say a place; the one-time change moves his things and tells him');
}
console.log('goodplaces: all good');
