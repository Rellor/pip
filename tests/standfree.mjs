// A thing that has to make way goes to a place that is in nobody's way, a move that goes nowhere says so, and two
// things in his room never carry one name. (He moved his stool twice in one day; both times the game put it back on
// the spot where he stands to use his simulator, and then he had to ask Bas.)
// Run: node tests/standfree.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeDecor, moveThing, setFurniture, setChest, oneOfEach, accessProblem } from '../decor.js';
import { applyChanges, CHANGES } from '../changes.js';

const ok = (name) => console.log(`ok  ${name}`);
const box = (size, pos, color = '#7a5230') => ({ shape: 'box', size, pos, rot: [0, 0, 0], color });
const now = Date.parse('2026-12-19T12:00:00.000Z');
setFurniture({ piano: { gone: true } });
setChest(null);
const put = (decor, name, x, z, size = [0.5, 0.6, 0.5]) => {
  const r = makeDecor(decor, { name, parts: [box(size, [0, size[1] / 2, 0])], x, z, uses: [{ label: 'Use', text: 'I use it.' }] }, now, now);
  assert.ok(r.entry, `${name}: ${r.failed}`);
  r.entry.at = new Date(now - 3600_000).toISOString();
  r.entry.createdAt = '2026-12-01T10:00:00.000Z'; // (not today: the day's limit of new things is another test)
  decor.push(r.entry);
  return r.entry;
};
// His corner as it was: the simulator against the left wall, the stool right in front of it.
const room = () => {
  const decor = [];
  const sim = put(decor, 'night sky rule simulator', -4.7, -0.625, [0.4, 1, 0.8]);
  const stool = put(decor, 'workshop stool', 2, 2);
  stool.pos = [sim.stand[0] - 0.15, 0, sim.stand[1]]; // (the old game put it there: the nearest free place)
  return { decor, sim, stool };
};

// ---- the nearest free place is not the spot where he stands to use something else
{
  const { decor, sim, stool } = room();
  assert.match(accessProblem(decor, stool) ?? '', /stand to use night sky rule simulator/, 'the stool starts in the way');
  const was = [...stool.pos];
  const simWas = [...sim.pos];
  const r = moveThing(decor, null, { name: 'workshop stool', x: -4.5, z: -0.625 }, now, now); // "against the wall": where the simulator stands
  assert.ok(!r.failed, r.failed);
  assert.ok(Math.hypot(stool.pos[0] - was[0], stool.pos[2] - was[2]) > 0.3, `it really moved: ${was} -> ${stool.pos}`);
  assert.equal(accessProblem(decor, stool), null, 'and it is in nobody\'s way now');
  assert.ok(Math.hypot(stool.pos[0] + 4.5, stool.pos[2] + 0.625) <= 1.6, 'still close to where he asked');
  assert.ok(stool.pos[0] < -4.2, `against the wall, as he said: ${stool.pos}`);
  assert.deepEqual(sim.pos, simWas, 'the simulator did not move');
  ok('a thing that makes way does not land where he stands to use something else');
}

// ---- a new thing does not land on such a spot either
{
  const { decor, sim } = room();
  const r = makeDecor(decor, { name: 'little crate', parts: [box([0.4, 0.4, 0.4], [0, 0.2, 0])], x: sim.pos[0], z: sim.pos[2], uses: [{ label: 'Open', text: 'I open it.' }] }, now, now);
  assert.ok(r.entry, r.failed);
  assert.equal(accessProblem([...decor, r.entry], r.entry), null, `a new thing beside the simulator: ${r.entry.pos}`);
  ok('a new thing that cannot stand where he said goes beside it, not in front of it');
}

// ---- where he says exactly, it goes exactly (and he hears it when that is in the way)
{
  const { decor, sim, stool } = room();
  const r1 = moveThing(decor, null, { name: 'workshop stool', x: 2, z: 2 }, now, now);
  assert.ok(!r1.failed && Math.hypot(stool.pos[0] - 2, stool.pos[2] - 2) < 0.5 && !r1.warn, 'a free place is taken as asked');
  const r2 = moveThing(decor, null, { name: 'workshop stool', x: sim.stand[0], z: sim.stand[1] }, now, now);
  assert.ok(!r2.failed && accessProblem(decor, stool), 'he may still put it there himself: the game only tells him');
  ok('a free place he names is still his to choose');
}

// ---- a move that goes nowhere is not called a move
{
  const decor = [];
  const wide = put(decor, 'long workbench', 0, 0, [2.4, 0.9, 2.4]);
  const peg = put(decor, 'wooden peg', wide.pos[0] + 1.6, wide.pos[2]);
  const was = [...peg.pos];
  // every place within reach of the middle of the workbench is taken, except where the peg already stands
  for (const [i, [x, z]] of [[-1.7, 0], [0, 1.7], [0, -1.7], [1.7, 1.2], [1.7, -1.2], [-1.7, 1.2], [-1.7, -1.2], [1.2, 1.7], [-1.2, 1.7], [1.2, -1.7], [-1.2, -1.7]].entries()) put(decor, ['anvil', 'barrel', 'crate', 'drum', 'easel', 'fender', 'gong', 'harp', 'ingot', 'jug', 'kettle'][i], x, z, [0.9, 0.5, 0.9]);
  const r = moveThing(decor, null, { name: 'wooden peg', x: 0.9, z: 0 }, now, now);
  console.log(`    (${r.failed ? 'refused' : 'moved'}: ${r.failed ?? peg.pos})`);
  if (r.failed) {
    assert.match(r.failed, /did not move|does not fit|no free place/, r.failed);
    assert.deepEqual(peg.pos, was, 'it stands where it stood');
  } else assert.ok(Math.hypot(peg.pos[0] - was[0], peg.pos[2] - was[2]) > 0.05, `said it moved, and it did: ${was} -> ${peg.pos}`);
  ok('a thing is never "moved" to where it already stands');
}

// ---- one of each name in his room too
{
  const thing = (id, name, more = {}) => ({ id, name, kind: 'floor', zone: 'floor', pos: [0, 0, 0], rotY: 0, scale: 1, label: 'on the floor (x 0, z 0)', parts: [box([0.4, 0.5, 0.4], [0, 0.25, 0])], at: '2026-12-16T17:06:25.475Z', ...more });
  const decor = [thing('old', 'workshop_stool', { at: '2026-11-26T16:07:26.207Z', movedAt: '2026-12-19T11:48:00.000Z', pos: [-3.875, 0, -0.625] }), thing('new', 'workshop_stool'), thing('lamp', 'reading lamp', { pos: [3, 0, 3] }), thing('out', 'workshop stool', { kind: 'outside', pos: [250, 0, 10] }), { ...thing('pic', 'workshop_stool'), image: 'x.png', kind: 'wall' }];
  const stored = [];
  const said = oneOfEach(decor, stored, now);
  assert.deepEqual(decor.map((d) => d.id), ['new', 'lamp', 'out', 'pic'], 'the newer one stays (moving the old one does not make it newer); outside and pictures are another matter');
  assert.ok(stored.length === 1 && stored[0].id === 'old' && stored[0].storedAt, 'the old one is kept, in his chest');
  assert.match(said[0], /two things called workshop_stool in my room.*chest/);
  assert.deepEqual(oneOfEach(decor, stored, now), []);
  const full = Array.from({ length: 20 }, (_, i) => ({ id: `s${i}`, name: `s${i}` }));
  const two = [thing('a', 'peg'), thing('b', 'peg')];
  assert.deepEqual(oneOfEach(two, full, now), []);
  assert.equal(two.length, 2, 'a full chest: nothing is thrown away');
  ok('two things with one name: the older one goes into his chest');
}

// ---- Bas clears the space he asked for (the one-time change)
{
  const { decor, sim, stool } = room();
  stool.name = 'workshop_stool';
  const newer = put(decor, 'workshop_stool', 0, 0);
  const ID = '2026-12-19 the floor by the simulator is free';
  const live = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  const others = (id) => ({ ...structuredClone(live), changes: CHANGES.map((c) => c.id).filter((c) => c !== ID), decor: structuredClone(decor), stored: [], chest: null, asks: [{ id, item: 'Clear the space by the simulator', why: 'The workshop stool is blocking the floor.', since: '2026-12-19T11:56:17.692Z', status: 'open' }] });
  const only = (list) => list.filter((n) => /cleared the space by my simulator/.test(n));
  const s = others('a1');
  const notes = only(applyChanges(s, now));
  assert.equal(notes.length, 1, 'he hears what was done');
  assert.match(notes[0], /old workshop_stool .* is in my chest/);
  assert.ok(s.stored.some((d) => d.id === stool.id) && s.decor.some((d) => d.id === newer.id) && !s.decor.some((d) => d.id === stool.id), 'the old stool is in the chest, the newer one stands');
  assert.equal(s.decor.filter((d) => d.kind === 'floor' && accessProblem(s.decor, d)).length, 0, 'nothing stands in the way of the simulator');
  assert.deepEqual([s.asks[0].status, s.asks[0].given], ['done', ['the floor by the simulator is free']]);
  assert.deepEqual(only(applyChanges(s, now)), [], 'once');
  // one stool only: it is moved against the wall, not put away
  const t = others('a2');
  t.decor = t.decor.filter((d) => d.id !== newer.id);
  const said = only(applyChanges(t, now));
  assert.match(said[0] ?? '', /stands against the wall now/);
  assert.ok(t.decor.some((d) => d.id === stool.id) && !t.stored.length && t.asks[0].status === 'done');
  assert.equal(accessProblem(t.decor, t.decor.find((d) => d.id === stool.id)), null);
  // he cleared it himself already: the ask stays his
  const u = others('a3');
  u.decor.find((d) => d.id === stool.id).pos = [3, 0, 3];
  assert.deepEqual(only(applyChanges(u, now)), []);
  assert.equal(u.asks[0].status, 'open');
  // no such ask: nothing is touched
  const v = others('a4');
  v.asks = [];
  assert.deepEqual(only(applyChanges(v, now)), []);
  assert.equal(v.decor.length, decor.length);
  ok('the ask "Clear the space by the simulator" is really done, once');
  void sim;
}
console.log('standfree: all good');
