// His street in 3D (web/town.js): the places Pip is seen at are free to stand on and can be walked to, and every place
// of his world has a spot in the street. (The drawing itself is checked by eye, in a real browser.)
// Run: node tests/town.mjs
import './_many.mjs';
import assert from 'node:assert/strict';
import { TOWN_X, TOWN_RANGE, TOWN_Z, TOWN_SPOTS, TOWN_FOR, ROUTES, POND, SQUARE, BOARD, WORLD_RANGE, groundAt, setLand, inTown, townBlocked, atTownDoor, buildProblem, buildPlace, WORLD, BUILDINGS, WALLS, wallBox, PATHS, rectOf, artSpot, PAINT_WALLS, paintTarget, PRINT_SLOTS } from '../web/town.js';
import { PLACES } from '../web/world.js';
import { PLOT } from '../web/town.js';
import { makeDecor, moveThing, updateDecor, storeAway, takeOut, outsideThings, sizeOf, setFurniture, setChest, MAX_OUTSIDE, isOutside, outsideChoice, outsideIn } from '../decor.js';
import { spotNote, misplaced, designate } from '../placement.js';
import { availableMoves } from '../moves.js';

const ok = (name) => console.log(`ok  ${name}`);
assert.ok(inTown(TOWN_X) && inTown(TOWN_X + TOWN_RANGE[0]) && !inTown(8.3) && !inTown(0), 'the street is far from his room');
for (const p of PLACES.filter((x) => x.key !== 'home')) assert.ok(TOWN_FOR[p.key] && TOWN_SPOTS[TOWN_FOR[p.key][0]], `${p.key} has a spot in the street`);
assert.deepEqual(Object.keys(TOWN_FOR).sort(), PLACES.filter((x) => x.key !== 'home').map((p) => p.key).sort());
ok('every place of his world has a spot in the street');

for (const [name, s] of Object.entries(TOWN_SPOTS)) assert.equal(townBlocked(TOWN_X + s.x, s.z, 0.2), false, `${name} is free to stand on`);
for (const to of ['sqN', 'step']) { // from his door to the square: nothing in the way
  const a = TOWN_SPOTS.door;
  const b = TOWN_SPOTS[to];
  for (let t = 0; t <= 1; t += 0.02) assert.equal(townBlocked(TOWN_X + a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 0.2), false, `the way to ${to} at ${Math.round(t * 100)}%`);
}
ok('where he stands is free, and the way from his door to the square is clear');

// every place has a way there from his door, corner by corner, with nothing in the way
for (const [place, [spot]] of Object.entries(TOWN_FOR)) {
  const path = ['door', ...(ROUTES[place] ?? []), spot];
  for (const n of path) assert.ok(TOWN_SPOTS[n], `${place}: ${n} is a spot`);
  for (let i = 0; i < path.length - 1; i++) {
    const a = TOWN_SPOTS[path[i]];
    const b = TOWN_SPOTS[path[i + 1]];
    for (let k = 0; k <= 1; k += 0.02) assert.equal(townBlocked(TOWN_X + a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, 0.2), false, `${place}: from ${path[i]} to ${path[i + 1]} at ${Math.round(k * 100)}%`);
  }
}
assert.equal(townBlocked(TOWN_X + POND.x, POND.z), true, 'nobody walks on the water');
assert.equal(groundAt(0, 1), 0);
assert.equal(groundAt(TOWN_SPOTS.pond.x, TOWN_SPOTS.pond.z), 0, 'the pond lies on flat ground');
for (let x = WORLD.x0; x <= WORLD.x1; x += 8) for (let z = WORLD.z0; z <= WORLD.z1; z += 8) assert.equal(groundAt(x, z), 0, 'the whole world is flat until he shapes it');
setLand([{ id: 'l1', kind: 'hill', x: -30, z: -20, r: 8, h: 3 }, { id: 'l2', kind: 'hole', x: 90, z: 10, r: 5, h: 1 }]);
assert.ok(groundAt(-30, -20) === 3 && groundAt(-26, -20) > 1 && groundAt(-26, -20) < 3 && groundAt(-21.9, -20) === 0, 'a hill he made: highest in the middle, flat again at its edge');
assert.ok(groundAt(90, 10) === -1 && groundAt(0, 1) === 0, 'and a hole goes down');
setLand([]);
assert.equal(groundAt(-30, -20), 0);
assert.ok(inTown(TOWN_X + WORLD_RANGE[0]) && inTown(TOWN_X + WORLD_RANGE[1]));
ok('a clear way to every place; the land is flat, and goes up and down where he shaped it');

assert.equal(townBlocked(TOWN_X, -3), true, 'inside his own house');
assert.equal(townBlocked(TOWN_X + 14, -4), true, 'inside the grocery store');
assert.equal(townBlocked(TOWN_X - 6, 42), true, 'inside the art workshop');
assert.equal(townBlocked(TOWN_X + 20.4, 42), true, 'inside the land workshop');
assert.equal(townBlocked(TOWN_X - 20, 3), false, 'open ground beside his house');
assert.equal(townBlocked(TOWN_X + WORLD_RANGE[1] + 1, 2), true, 'beyond the end of the world');
assert.equal(townBlocked(TOWN_X + 29, -4), true, 'inside the library');
{ const [g, l] = ['shop', 'library'].map((k) => rectOf(BUILDINGS.find((b) => b.key === k))); assert.ok(l[0] - g[1] < 0.5 && l[0] >= g[1], 'the grocery store and the library stand glued side by side'); }
assert.equal(townBlocked(TOWN_X, TOWN_Z[1] + 1), true);
assert.equal(townBlocked(TOWN_X + 3, 5), false, 'the ground before his door');
assert.equal(townBlocked(TOWN_X + (SQUARE.x0 + SQUARE.x1) / 2 + 9, (SQUARE.z0 + SQUARE.z1) / 2), false, 'the square is open');
assert.equal(townBlocked(TOWN_X + BOARD.x, BOARD.z), true, 'the notice board stands in the middle of it');
assert.ok(buildProblem(SQUARE.x0 + 4, SQUARE.x0 + 8, SQUARE.z0 + 4, SQUARE.z0 + 8), 'nothing is built on the square');
ok('buildings and the edges of the world cannot be walked through; the square stays open');

assert.ok(atTownDoor(TOWN_X, 0.6) && !atTownDoor(TOWN_X + 2, 0.6) && !atTownDoor(TOWN_X, 2));
assert.equal(townBlocked(TOWN_X, 0.6), false, 'the viewer can step up to his door (and so walk back into the hall)');
ok('his own door in the street is the way back in');

// ---- his plot: a field of his own across the street, for what he makes
setFurniture({});
setChest(null);
let t = Date.parse('2026-11-23T11:00:00Z');
const decor = [];
const cube = (w, h, d) => [{ shape: 'box', size: [w, h, d], pos: [0, h / 2, 0], rot: [0, 0, 0], color: '#aa7744' }];
const add = (d) => { const r = makeDecor(decor, d, (t += 60_000), t); if (r.entry) { decor.push(r.entry); for (const x of decor) { x.createdAt = new Date(t - 3 * 86_400_000).toISOString(); delete x.movedAt; delete x.changedAt; } } return r; };
const onPlot = (e) => { const [w, , d] = sizeOf(e); const x = e.pos[0] - TOWN_X; return e.kind === 'outside' && x - w / 2 >= PLOT.x0 && x + w / 2 <= PLOT.x1 && e.pos[2] - d / 2 >= PLOT.z0 && e.pos[2] + d / 2 <= PLOT.z1 && e.pos[1] === 0; };
const mill = add({ name: 'tall windmill', where: 'outside', parts: cube(2.5, 3.2, 2.5) }).entry;
assert.ok(onPlot(mill) && mill.scale === 1, `a big thing keeps its size out there: ${mill.label}`);
assert.match(mill.label, /outside on my land/);
assert.ok(mill.pos[0] - TOWN_X > PLOT.x0 + 4 && Math.abs(mill.pos[2] - (PLOT.z0 + PLOT.z1) / 2) < 10, `a middle-sized thing stands on his land with air around it, not at its edge (${mill.pos[0] - TOWN_X}, ${mill.pos[2]}; tests/goodplaces.mjs)`);
const bench = add({ name: 'garden bench', where: 'on my plot', parts: cube(2, 1, 0.8) }).entry;
assert.ok(onPlot(bench));
const gap = Math.max(Math.abs(bench.pos[0] - mill.pos[0]) - (2.5 + 2) / 2, Math.abs(bench.pos[2] - mill.pos[2]) - (2.5 + 0.8) / 2);
assert.ok(gap >= 0.55, `things stand apart (${gap} m)`);
assert.equal(misplaced({ decor }, mill), null);
assert.deepEqual(designate({ decor }, { name: 'stone arch', where: 'outside' }), {});
ok('a thing made for his plot stands on it, at its full size, apart from the others');

for (let i = 0; i < 40; i++) decor.push({ id: `room${i}`, name: `thing ${i}`, kind: 'floor', zone: 'floor', pos: [0, 0, 0], parts: cube(0.3, 0.3, 0.3), createdAt: new Date(t - 9 * 86_400_000).toISOString() });
assert.match(add({ name: 'one more vase', parts: cube(0.3, 0.4, 0.3) }).failed, /his room is full.*it can stand outside/);
assert.ok(add({ name: 'stone arch', where: 'outside', parts: cube(3, 3, 1) }).entry, 'a full room does not close the plot');
decor.splice(decor.findIndex((d) => d.id === 'room0'), 40);
ok('a full room is no end: the plot has room');

const horse = add({ name: 'wooden horse', parts: cube(1, 1.2, 0.5), x: 0, z: 3 }).entry;
assert.equal(horse.kind, 'floor');
assert.match(moveThing(decor, null, { name: 'wooden horse', where: 'outside' }, t, t).label, /outside on my land/);
assert.ok(onPlot(horse));
for (const x of decor) delete x.movedAt;
assert.match(moveThing(decor, null, { name: 'wooden horse', where: 'floor' }, t, t).label, /on the floor/);
assert.equal(horse.kind, 'floor');
assert.ok(Math.abs(horse.pos[0]) < 5 && Math.abs(horse.pos[2]) < 5, 'back in his room');
const grown = updateDecor(decor, { name: 'tall windmill', bigger: 1.3 }, t, t);
assert.ok(!grown.failed && onPlot(mill) && sizeOf(mill)[1] > 3.9, `out there a thing can grow: ${sizeOf(mill)}`);
const stored = [];
assert.equal(storeAway(decor, stored, 'garden bench').stored, 'garden bench');
assert.equal(takeOut(decor, stored, 'garden bench', null, t, t).entry.kind, 'outside', 'out of the chest it goes back to the plot');
ok('he can carry a thing out to his plot and back in, change it there, and store it');

const many = [];
for (let i = 0; i < MAX_OUTSIDE; i++) { const r = makeDecor(many, { name: `zorb${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`, where: 'outside', parts: cube(1, 2, 1) }, t, t + i); assert.ok(r.entry, `${i}: ${r.failed}`); many.push({ ...r.entry, createdAt: new Date(t - 5 * 86_400_000).toISOString() }); }
assert.ok(many.every(onPlot));
for (const a of many) for (const b of many) if (a !== b) assert.ok(Math.abs(a.pos[0] - b.pos[0]) >= 1.5 || Math.abs(a.pos[2] - b.pos[2]) >= 1.5, 'no two things overlap');
assert.match(makeDecor(many, { name: 'one too many', where: 'outside', parts: cube(1, 1, 1) }, t, t + 99).failed, new RegExp(`${MAX_OUTSIDE} things of mine outside`));
ok(`the plot holds ${MAX_OUTSIDE} things, none on top of another`);

{
  const note = spotNote({ decor }, { what: 'a big wooden windmill for my plot outside' });
  assert.match(note, /a place I pick myself[\s\S]*"outside by the pond"[\s\S]*bigger than a house[\s\S]*"metres"/);
  assert.ok(/by the library/.test(note) && /by the land workshop/.test(note), 'every place of his world is named: nothing is locked');
  assert.match(spotNote({ decor }, { what: 'a tower', where: 'outside by the green stone' }), /by the green stone[\s\S]*by the library[\s\S]*I said: "outside by the green stone"/);
  assert.equal(spotNote({ decor }, { what: 'a small painting of the pond' }).includes('a place I pick myself'), false, 'a thing about the pond is not a thing by the pond');
}
const live = { decor, energy: 8, fullness: 8, body: { creativity: 6, boredom: 3, curiosity: 4, coziness: 6 }, tools: [{ name: 'toolbox', kind: 'toolbox' }], log: [], projects: [], pantry: [], garden: { seeds: [], plots: [] } };
const line = availableMoves(live, { now: t, random: () => 0.5 }).find((m) => m.name === 'decorate')?.line ?? '';
assert.ok(line === '' || (line.length < 240 && /outside at a place I pick|stove|desk is full|lamp/.test(line)), line);
ok('the maker hears how big a thing can be out there');

// ---- He builds anywhere in his world: he names the place, and it stands there when it fits (web/town.js, decor.js)
{
  const part = (w, h, d) => { const k = 2 / Math.max(w, h, d); return [{ shape: 'box', size: [w * k, h * k, d * k], pos: [0, (h * k) / 2, 0], rot: [0, 0, 0], color: '#c96' }]; };
  const world = [];
  let n = 0;
  const build = (name, where, w, h, d, extra = {}) => { const r = makeDecor(world, { name, why: 'x', where, parts: part(w, h, d), metres: Math.max(w, h, d), ...extra }, t, t + n++); if (r.entry) world.push({ ...r.entry, createdAt: new Date(t - 5 * 86_400_000).toISOString() }); return r; };
  const at = (e) => [e.pos[0] - TOWN_X, e.pos[2]];
  const foot = (e) => { const [w, , d] = sizeOf(e); const [x, z] = at(e); return [x - w / 2, x + w / 2, z - d / 2, z + d / 2]; };

  const light = build('tall lighthouse', 'outside by the pond', 5, 16, 5).entry;
  assert.ok(light && light.kind === 'outside' && light.spot === 'pond' && /by the pond/.test(light.label));
  assert.deepEqual(sizeOf(light).map(Math.round), [5, 16, 5], 'as big as he said: higher than every house');
  assert.ok(Math.hypot(at(light)[0] - POND.x, at(light)[1] - POND.z) < 22 && ((at(light)[0] - POND.x) / POND.rx) ** 2 + ((at(light)[1] - POND.z) / POND.rz) ** 2 > 1, 'beside the water, not in it');
  const robot = build('giant robot', 'outside in the street in front of my house', 7, 12, 5).entry;
  assert.ok(robot && Math.abs(at(robot)[0]) < 26 && Math.abs(at(robot)[1]) < 17, `on the ground before his door: ${at(robot)}`);
  const whale = build('big whale', 'outside left of the pond', 8, 4, 5).entry;
  assert.ok(whale && at(whale)[0] < POND.x - POND.rx, 'left of the pond is left of it');
  const arch = build('garden arch', 'outside behind the pond', 4, 4, 1).entry;
  assert.ok(arch && at(arch)[1] < POND.z - POND.rz);
  ok('he names the place and it stands there: by the pond, before his door, on the side he says, bigger than a house');

  // on a hill he made it stands on the ground as it is
  setLand([{ id: 'l1', kind: 'hill', x: 8, z: -28, r: 12, h: 5 }]);
  const tower = build('stone tower', 'outside in the north field', 4, 10, 4).entry;
  assert.ok(tower && tower.pos[1] > 0.5 && tower.pos[1] <= groundAt(...at(tower)) + 0.001, `on the slope: ${tower.pos}`);
  setLand([]);
  ok('on a hill of his own: on the slope');

  // what does not fit is not placed, and he hears why and what would fit
  const castle = build('huge castle', 'outside by the grocery store', 20, 9, 16);
  assert.match(castle.failed, /does not fit by the grocery store[\s\S]*20 x 16 m[\s\S]*fits there[\s\S]*another place/);
  { const barns = []; const barn = (i) => { const r = makeDecor(barns, { name: `big barn ${'abc'[i]}`, why: 'x', where: 'outside', parts: part(20, 6, 18), metres: 20 }, t, t + 50 + i); if (r.entry) barns.push({ ...r.entry, createdAt: new Date(t - 5 * 86_400_000).toISOString() }); return r; }; assert.ok(barn(0).entry, 'his land holds a barn of 20 x 18 m'); assert.match(barn(1).failed, /no room on my land[\s\S]*another place outside/); }
  ok('too big for the place: he hears why, how big would fit, and where else');

  // nothing he builds stands in a house, in the water, on a walkway or on another thing of his
  const spots = ['outside by the pond', 'outside in the park', 'outside by the library', 'outside by the grocery store', 'outside in the west field', 'outside by the land workshop', 'outside in the north field', 'outside by the willow', 'outside in the south field', 'outside', 'outside right of the pond', 'outside by the green stone'];
  const fails = [];
  for (let i = 0; i < 24; i++) { const r = build(`q${String.fromCharCode(97 + i)}rk${String.fromCharCode(110 + (i % 12))}um`, spots[i % spots.length], 2 + (i % 4) * 2, 3 + (i % 5), 2 + (i % 3) * 2); if (r.failed) fails.push(`${spots[i % spots.length]}: ${r.failed}`); }
  if (process.env.SHOW) console.log(fails.join('\n'));
  assert.ok(world.length >= 20, `most of them found a place: ${world.length}`);
  for (const e of world) {
    const [x0, x1, z0, z1] = foot(e);
    assert.equal(buildProblem(x0 + 0.02, x1 - 0.02, z0 + 0.02, z1 - 0.02), null, `${e.name} at ${at(e)}`);
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], at(e)]) assert.equal(townBlocked(TOWN_X + x, z, 0), false, `${e.name}: a corner in something`);
    for (const o of world) if (o !== e) { const [a0, a1, b0, b1] = foot(o); assert.ok(x1 <= a0 + 0.01 || a1 <= x0 + 0.01 || z1 <= b0 + 0.01 || b1 <= z0 + 0.01, `${e.name} and ${o.name} overlap`); }
  }
  // the ways he walks stay free: every spot and every corner of every route
  for (const [k, sp] of Object.entries(TOWN_SPOTS)) for (const e of world) { const [x0, x1, z0, z1] = foot(e); assert.ok(!(sp.x > x0 - 0.9 && sp.x < x1 + 0.9 && sp.z > z0 - 0.9 && sp.z < z1 + 0.9), `${e.name} stands on ${k}`); }
  ok('nothing stands in a house, in the water, on a walkway or on another thing');

  // moving: to another place outside it keeps its size; a giant does not come into his room
  const moved = moveThing(world, null, { name: 'tall lighthouse', where: 'outside in the park' }, t, t + 200);
  assert.ok(!moved.failed && /in the meadow/.test(moved.label) && Math.round(sizeOf(world.find((e) => e.name === 'tall lighthouse'))[1]) === 16, JSON.stringify(moved).slice(0, 200));
  assert.match(moveThing(world, null, { name: 'tall lighthouse', where: 'floor' }, t, t + 201).failed, /too big for my room/);
  ok('a giant moves to another place outside at its own size, and does not fit in his room');

  // words: a place outside is a place outside, a thing in his room is not
  for (const w of ['outside', 'outside by the pond', 'by the pond', 'in the park', 'beside the square', 'by the land workshop', 'on my land', 'in the street']) assert.ok(isOutside(w), w);
  for (const w of ['floor', 'on the desk', 'wall_left', 'next to the street lamp', 'by the pond painting', 'floor_front', 'ceiling']) assert.ok(!isOutside(w), w);
  assert.equal(buildPlace('outside in the park by the willow').key, 'willow');
  assert.equal(buildPlace('outside'), null);
  assert.equal(outsideChoice('outside by the pond', 'outside'), 'outside by the pond');
  assert.equal(outsideChoice('outside', 'outside by the willow'), 'outside by the willow');
  assert.equal(outsideChoice(null, 'on the desk'), 'on the desk');
  assert.equal(outsideIn('a lighthouse outside by the pond'), 'outside by the pond');
  assert.equal(outsideIn('a small clay cup'), null);
  ok('the words he uses for places');
}

// ---- The world is a list: buildings are blocks, walls carry his drawings (web/town.js)
{
  const rects = [...BUILDINGS.map((b) => [b.name, ...rectOf(b)]), ...WALLS.map((w) => [w.name, ...wallBox(w)])];
  for (const [name, x0, x1, z0, z1] of rects) {
    assert.ok(x0 > WORLD.x0 + 2 && x1 < WORLD.x1 - 2 && z0 > WORLD.z0 + 2 && z1 < WORLD.z1 - 2, `${name} stands inside the world`);
    assert.equal(townBlocked(TOWN_X + (x0 + x1) / 2, (z0 + z1) / 2, 0), true, `${name} cannot be walked through`);
    assert.ok(buildProblem(x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1), `${name}: nothing can be built in it`);
    for (const [other, a0, a1, b0, b1] of rects) if (other !== name) assert.ok(x1 <= a0 || a1 <= x0 || z1 <= b0 || b1 <= z0, `${name} and ${other} overlap`);
  }
  assert.deepEqual(BUILDINGS.map((b) => b.key).sort(), [...new Set(BUILDINGS.map((b) => b.key))].sort(), 'every building has its own key');
  const home = BUILDINGS.find((b) => b.key === 'home');
  assert.ok(home && Math.abs(home.at[0] + home.look.door.x - home.size[0] / 2) < 0.01 && home.at[1] === 0, 'the door of his home is where the way in is');
  assert.ok(BUILDINGS.every((b) => b.look && b.size.length === 3 && b.size.every((v) => v > 1)));
  // a drawing always hangs on the same wall, at the same place, and the walls share the drawings
  const ids = Array.from({ length: 60 }, (_, i) => `artm${(i * 7919 + 13).toString(36)}${i}`);
  for (const id of ids) { const a = artSpot(id); assert.deepEqual(artSpot(id), a); assert.ok(a.u >= 0 && a.u <= 1 && Math.abs(a.tilt) <= 0.08 && Number.isInteger(a.n)); }
  ok('buildings are blocks that stand apart inside the world, and a painting is always at its own place on its wall');

  // the walls he can paint on: the art walls and the back walls of the houses; each has a spot to stand at and a free way to it
  assert.equal(PAINT_WALLS.length, WALLS.length + 3);
  assert.deepEqual([...new Set(PAINT_WALLS.map((w) => w.key))].length, PAINT_WALLS.length);
  for (const w of PAINT_WALLS) {
    const spot = TOWN_SPOTS[`paint_${w.key}`];
    assert.ok(spot && Math.hypot(spot.x - w.x, spot.z - w.z) < 2.2, `${w.name}: he stands in front of it`);
    const pts = ['door', ...(ROUTES[`paint_${w.key}`] ?? []), `paint_${w.key}`].map((k) => TOWN_SPOTS[k]);
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4); for (let k = 0; k <= n; k++) assert.equal(townBlocked(TOWN_X + a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n, 0.2), false, `${w.name}: the way there is blocked between corner ${i - 1} and ${i}`); }
    assert.ok(buildProblem(spot.x - 0.5, spot.x + 0.5, spot.z - 0.5, spot.z + 0.5), `${w.name}: nothing may be built where he stands to paint`);
  }
  for (const [said, key] of [['the wall beside my house', 'wall_1'], ['the wall by the flats', 'wall_3'], ['back of my house', 'back_home'], ['the long wall by the art workshop', 'wall_4'], ['the wall by the art workshop', 'wall_4'], ['the wall in the park', 'wall_2'], ['the wall by the internet café', 'wall_2'], ['the back wall of the grocery store', 'back_shop'], ['the back of the library', 'back_library'], ['the wall by the build workshop', 'wall_5']]) assert.equal(paintTarget(said, 1).key, key, said);
  assert.equal(new Set(Array.from({ length: 40 }, (_, i) => paintTarget('any wall', i * 7 + 1).key)).size, PAINT_WALLS.length, 'no wall named: it can be any of them');
  { const pts = ['door', ...ROUTES.workshop, 'workshop'].map((k) => TOWN_SPOTS[k]); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4); for (let k = 0; k <= n; k++) assert.equal(townBlocked(TOWN_X + a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n, 0.2), false, 'the way to the print workshop'); } }
  assert.equal(PRINT_SLOTS.length, 21);
  for (const [x, , z] of PRINT_SLOTS) assert.equal(townBlocked(TOWN_X + x, z, 0), true, 'the shelf of prints is solid');
  ok('he can paint on 8 walls: each has a place to stand and a free way to it, and he names it in his own words');
  // the art walls stand in the gaps between the buildings, each turned its own way, and no path is drawn to them
  assert.equal(new Set(WALLS.map((w) => w.turn)).size, WALLS.length, 'every wall is turned its own way');
  assert.ok(WALLS.every((w) => w.turn !== 0) && WALLS.some((w) => w.turn > 0) && WALLS.some((w) => w.turn < 0) && new Set(WALLS.map((w) => w.h)).size > 2);
  for (const w of WALLS) {
    const [x0, x1, z0, z1] = wallBox(w);
    const row = BUILDINGS.map(rectOf).filter(([, , b0, b1]) => z0 > b0 && z1 < b1); // the buildings it stands between
    assert.ok(row.some(([, bx1]) => bx1 <= x0 && x0 - bx1 < 6) && row.some(([bx0]) => bx0 >= x1 && bx0 - x1 < 6), `${w.name} stands between two buildings`);
    const spot = TOWN_SPOTS[`paint_${w.key}`];
    assert.ok(!PATHS.some(([ax, az, bx, bz]) => (ax === spot.x && az === spot.z) || (bx === spot.x && bz === spot.z)), `${w.name}: no path leads to it`);
    assert.equal(townBlocked(TOWN_X + w.at[0] + Math.cos((w.turn * Math.PI) / 180) * (w.len / 2 - 0.2), w.at[1] - Math.sin((w.turn * Math.PI) / 180) * (w.len / 2 - 0.2), 0), true, `${w.name} is solid to its end`);
  }
  ok('the art walls stand between the buildings, each turned its own way, with no path to them');

}

// ---- a big thing outside takes time to build (decor.js): the page shows the site until it is ready
{
  const { buildMinutes, BUILD_FROM_M } = await import('../decor.js');
  assert.deepEqual([buildMinutes(1), buildMinutes(BUILD_FROM_M), buildMinutes(10), buildMinutes(20), buildMinutes(60)], [0, 75, 250, 500, 600]);
  const site = [];
  const big = makeDecor(site, { name: 'tall lighthouse', why: 'x', where: 'outside', parts: [{ shape: 'box', size: [1, 2, 1], pos: [0, 1, 0], rot: [0, 0, 0], color: '#c96' }], metres: 12 }, t, t).entry;
  assert.ok(big.readyAt && Math.round((Date.parse(big.readyAt) - Date.parse(big.at)) / 60_000) === 300, 'a 12 m lighthouse takes five hours');
  const small = makeDecor(site, { name: 'garden stool', why: 'x', where: 'outside', parts: [{ shape: 'box', size: [0.5, 0.5, 0.5], pos: [0, 0.25, 0], rot: [0, 0, 0], color: '#c96' }] }, t, t + 1).entry;
  assert.equal(small.readyAt, undefined, 'a small thing simply stands there');
  ok('a big thing outside is a building site first: it has a time when it is ready');
}
