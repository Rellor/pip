import { reachProblem, handsOn, PIP, thingsFit } from './sizes.js';
import { cleanSong } from './songs.js';
import { storedUses } from './uses.js';
import { toolKind } from './tools.js';
import { behaviorProblem } from './behaviors.js';
import { settle } from './build.js';
import { FURNITURE, MOVABLE, furnRects, placeOf, worldPoint, worldRect, turn, pivotOf, frontWorld, ownSides, SIDE_VECTORS, sideOfVector } from './web/furniture.js';
import { TOWN_X, PLOT, WORLD, BUILD_MAX, BUILD_PLACES, buildPlace, buildProblem, worldWhere, worldPhrase, groundAt } from './web/town.js';
import { isToday } from './days.js';

// Pip's decorations.
// He designs objects from a few simple shapes. His design is plain data, never code, and everything is checked and
// limited here. He places things in named spots; this file works out the exact position, so nothing overlaps or
// ends up outside the room.

const SHAPES = { box: 3, roundbox: 3, sphere: 1, cylinder: 3, cone: 2, torus: 2, capsule: 2 }; // how many numbers each shape needs
// Biggest size by kind. Spots with less room (next to a wall, on a small table) have their own smaller `lim`.
const LIMITS = {
  floor: { w: 4.8, h: 3.2, d: 3.0 }, // a long table for many of him fits
  surface: { w: 1.0, h: 0.9, d: 1.0 }, // on top of furniture
  wall: { w: 2.0, h: 1.6, d: 0.4 }, // flat things on a wall
  outside: BUILD_MAX, // out in his world (web/town.js): it can be bigger than a house
};
// What kind of thing it is, from its name: "cozy brass reading lamp" is a lamp, "tiny wooden stand for my bird" a stand.
const KIND_SYNONYM = { light: 'lamp', lantern: 'lamp', candle: 'lamp', sconce: 'lamp', shelves: 'shelf', bookshelf: 'shelf', pedestal: 'stand', riser: 'stand', perch: 'stand' };
export function kindWord(name) {
  const words = String(name ?? '').toLowerCase().replace(/\([^)]*\)/g, '').split(/\s+(?:for|with|of|on|from|in)\s+/)[0].replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
  const w = words.at(-1) ?? '';
  return KIND_SYNONYM[w] ?? w.replace(/s$/, '');
}
export const MAX_SAME = 3; // of one kind of thing in his room (stands, shelves, boxes...)
export const MAX_LAMPS = 5;
// Does he already have enough of this kind of thing (three of a kind, a few more lamps)? null, or { kind, n, why }.
// Asked before anything is designed, and when he sets a goal or starts a project: a fourth shelf can never work.
export function enoughOf(decor, name) {
  const kind = kindWord(name);
  if (!kind) return null;
  const same = (decor ?? []).filter((x) => !x.image && !x.art && kindWord(x.name) === kind);
  if (same.length < (kind === 'lamp' ? MAX_LAMPS : MAX_SAME)) return null;
  return { kind, n: same.length, why: `I already have ${same.length} ${kind === 'lamp' ? 'lamps' : `things that are a ${kind}`} (${same.slice(0, 4).map((x) => x.name).join(', ')}). That is enough of those: I improve one of them (change_thing), move one where it is needed, or put one in my chest first` };
}
export const kindsWord = (kind) => (/(s|x|ch|sh)$/.test(kind) ? `${kind}es` : /f$/.test(kind) ? `${kind.slice(0, -1)}ves` : /[^aeiou]y$/.test(kind) ? `${kind.slice(0, -1)}ies` : `${kind}s`); // shelf: shelves, box: boxes
// Every kind of thing he has enough of: [{ kind, n }].
export function fullKinds(decor) {
  const count = new Map();
  for (const d of decor ?? []) { if (d.image || d.art) continue; const k = kindWord(d.name); if (k) count.set(k, (count.get(k) ?? 0) + 1); }
  return [...count].filter(([k, n]) => n >= (k === 'lamp' ? MAX_LAMPS : MAX_SAME)).map(([kind, n]) => ({ kind, n }));
}
// A sentence that is about making one more of a kind he has enough of ("Build a plain wooden shelf"): that kind, or null.
export function wantsOneMore(decor, text) {
  const t = String(text ?? '').toLowerCase();
  if (!/\b(build|make|craft|carve|construct|put together)\b/.test(t)) return null;
  return fullKinds(decor).find(({ kind }) => new RegExp(`\\b(${kind}|${kindsWord(kind)})\\b`).test(t)) ?? null;
}
export const MAX_PER_DAY = Number(process.env.PIP_MAKES_PER_DAY) || 12; // he decides how much he makes: this only stops a runaway day (the free model allows about 15 designs a day anyway)
export const MAX_OUTSIDE_PER_DAY = 4; // and one more out in his world: it has its own count, so three small things for his room never leave him unable to build outside
export const ROOM_PLENTY = Number(process.env.PIP_ROOM_ENOUGH) || 12; // with this many things his room has plenty: from here the game nudges him toward using and improving what he has
export const ROOM_FULL = Number(process.env.PIP_ROOM_ENOUGH) || 18; // and with this many it is full: what he makes from here on goes to his museum (museum.js)
// The things in his room (not the pictures on his walls, not what stands outside).
export const roomThings = (decor) => (decor ?? []).filter((d) => !d.image && !d.art && d.kind !== 'outside');
export const roomHasPlenty = (decor) => roomThings(decor).length >= ROOM_PLENTY;
export const roomIsFull = (decor) => roomThings(decor).length >= ROOM_FULL;
const MAX_PARTS = 40;
const MAX_DECOR = 30;
const STORAGE_WORDS = /shelf|shelves|closet|cabinet|wardrobe|drawer|dresser|rack|crate|storage|cupboard|bookcase|locker/i;
// Storage furniture makes room for more things.
export function capOf(decor) {
  return Math.min(60, MAX_DECOR + 6 * decor.filter((d) => !d.image && !d.art && STORAGE_WORDS.test(d.name)).length);
}
// ---- Outside (web/town.js): his plot across the street, and every other place of his world that is free. He picks the
// place himself ("outside by the pond"); the game only checks that it fits there.
export const MAX_OUTSIDE = Number(process.env.PIP_MAX_OUTSIDE) || 40;
// A big thing outside is not there at once: he builds it, and that takes time (the page shows the site growing, and him
// at work there). Minutes for a thing whose longest side is `metres`: 3 m takes over an hour, 20 m most of a day.
export const BUILD_FROM_M = 3;
export const buildMinutes = (metres) => (Number(metres) >= BUILD_FROM_M ? Math.round(Math.max(60, Math.min(600, Number(metres) * 25))) : 0);
const OUTSIDE_WORDS = /\b(outside|outdoors?|my plot|my land|my field|on the plot|across the street|in the street|my yard|the meadow)\b/i;
export const saysOutside = (text) => OUTSIDE_WORDS.test(String(text ?? '')); // in a sentence about what he makes
export const isOutside = (where) => saysOutside(where) || worldWhere(where); // as the place he picked: also "by the pond", "beside the square"
export const outsideThings = (decor) => decor.filter((d) => d.kind === 'outside');
const roomCount = (decor) => decor.filter((d) => d.kind !== 'outside').length; // what stands on his plot does not fill his room
const FULL = 'his room is full. He can put things in his chest, build storage (a shelf or a closet makes room for more), or ask for more space';

// Spots: [x, y, z] in the room. For wall spots y is the height of the middle of the object.
// "off" is where Pip stands relative to the spot, rotY turns the object to face into the room.
export const ZONES = {
  floor_under_window: { label: 'on the floor under the window', kind: 'floor', lim: { d: 1.2 }, rotY: 0, off: [0, 1.1], slots: [[-1.0, 0, -4.4], [1.0, 0, -4.4]] },
  floor_left_wall: { label: 'on the floor by the left wall', kind: 'floor', lim: { w: 1.1, d: 1.4 }, rotY: Math.PI / 2, off: [1.2, 0], slots: [[-4.5, 0, -2.9], [-4.5, 0, -1.4]] },
  floor_middle: { label: 'on the floor in the middle of the room', kind: 'floor', rotY: 0, off: [0, 1.1], slots: [[-1.8, 0, 0.4], [1.8, 0, 0.0], [0.2, 0, -1.2]] },
  floor_front: { label: 'on the floor near the front of the room', kind: 'floor', rotY: 0, off: [0, 1.1], slots: [[-2.6, 0, 3.2], [-0.6, 0, 3.8], [1.2, 0, 3.4]] },
  floor_right: { label: 'on the floor on the right side of the room', kind: 'floor', lim: { w: 1.1, d: 1.4 }, rotY: -Math.PI / 2, off: [-1.2, 0], slots: [[4.4, 0, -1.6], [4.4, 0, -0.2]] },
  floor: { label: 'on the floor', kind: 'floor', rotY: 0, off: [0, 1.1], slots: [], free: true }, // anywhere on the floor that has room
  surface: { label: 'on furniture', kind: 'surface', rotY: 0, off: [0, 1.1], slots: [], free: true },
  outside: { label: 'outside on my land', kind: 'outside', lim: {}, rotY: Math.PI, off: [0, -1.5], slots: [], free: true },
  wall_free: { label: 'on a wall', kind: 'wall', rotY: 0, side: null, slots: [], free: true },
  on_piano: { label: 'on top of the piano', kind: 'surface', lim: { w: 1.1, d: 0.8 }, rotY: 0, off: [0, 1.5], slots: [[-3.4, 1.4, -4.5], [-1.9, 1.4, -4.5]] },
  on_bookshelf: { label: 'on top of the bookshelf', kind: 'surface', lim: { w: 1.0, d: 0.55 }, rotY: 0, off: [0, 1.4], slots: [[2.0, 3.0, -4.65], [3.2, 3.0, -4.65]] },
  on_desk: { label: 'on the desk', kind: 'surface', lim: { w: 1.0, d: 1.3 }, rotY: Math.PI / 2, off: [1.5, 0], slots: [[-4.2, 0.85, 0.45], [-4.2, 0.85, 1.95]] },
  on_bed: { label: 'on the bed', kind: 'surface', lim: { w: 0.9, d: 0.9 }, rotY: 0, off: [-1.5, 0], slots: [[3.1, 0.7, 4.0], [3.9, 0.7, 3.4]] },
  wall_back: { label: 'on the back wall (left of the photo, above it, or above the bookshelf)', kind: 'wall', rotY: 0, side: 'back', slots: [[-4.2, 2.9, -4.97], [-2.2, 4.2, -4.97], [2.6, 3.9, -4.97]] },
  wall_desk: { label: 'on the photo wall above the desk', kind: 'wall', prints: true, rotY: Math.PI / 2, side: 'left', slots: [[-4.97, 2.35, 1.55], [-4.97, 2.35, 2.05], [-4.97, 2.35, 2.55], [-4.97, 2.35, 3.05], [-4.97, 2.85, 1.55], [-4.97, 2.85, 2.05], [-4.97, 2.85, 2.55], [-4.97, 2.85, 3.05]] }, // only for the small prints from his photo printer
  wall_left: { label: 'on the left wall', kind: 'wall', rotY: Math.PI / 2, side: 'left', slots: [[-4.97, 2.7, -3.0], [-4.97, 2.7, -2.0], [-4.97, 2.7, 3.7]] },
};

const num = (v, lo, hi, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};
const r3 = (n) => Math.round(n * 1000) / 1000;
const rid = () => Math.random().toString(36).slice(2, 4); // two more characters, so two things made in the same moment never share an id
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const triple = (v, lo, hi) => {
  const a = (Array.isArray(v) ? v : []).slice(0, 3).map((x) => num(x, lo, hi, 0));
  while (a.length < 3) a.push(0);
  return a;
};

// Turns whatever Pip wrote into a clean list of parts, or null when nothing usable is left.
export const MATS = ['wood', 'brick', 'stone', 'metal', 'roof', 'plaster'];
export function cleanParts(raw) {
  if (!Array.isArray(raw)) return null;
  const parts = [];
  for (const p of raw.slice(0, MAX_PARTS)) {
    if (!p || typeof p !== 'object' || typeof p.shape !== 'string' || !Object.hasOwn(SHAPES, p.shape)) continue;
    const need = SHAPES[p.shape];
    const k = Number.isFinite(Number(p.scale)) ? Math.min(4, Math.max(0.1, Number(p.scale))) : 1; // an optional scale grows or shrinks the whole shape
    const size = (Array.isArray(p.size) ? p.size : []).slice(0, need).map((v) => num(Number(v) * k, 0.02, 3.2, 0.1)); // up to 3.2 m: things are built at the room's size (scale.js)
    while (size.length < need) size.push(size[0] ?? 0.1); // a missing number copies the first one
    parts.push({
      shape: p.shape,
      size,
      pos: triple(p.pos, -3.5, 5),
      rot: triple(p.rot, -360, 360),
      color: typeof p.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.color) ? p.color : '#cccccc',
      glow: p.glow === true,
      ...(MATS.includes(p.mat) ? { mat: p.mat } : {}), // what it is made of (style.js): the page draws it like the houses of his village
    });
  }
  return parts.length ? parts : null;
}

// Half the size of a part in x, y, z (before it is turned).
function halfSize(p) {
  const [a, b, c] = p.size;
  switch (p.shape) {
    case 'box':
    case 'roundbox': return [a / 2, b / 2, c / 2];
    case 'sphere': return [a, a, a];
    case 'cylinder': return [Math.max(a, b), c / 2, Math.max(a, b)];
    case 'cone': return [a, b / 2, a];
    case 'torus': return [a + b, a + b, b];
    default: return [a, b / 2 + a, a]; // capsule
  }
}

// Half the size of a part along x, y and z as it really lies once it is turned (the page turns a part around x, then y,
// then z). Before, a turned part counted as its longest side in every direction: a 1 m rail lying flat counted as 1 m
// tall, so the game thought a bench reached down to where only that rail "was", and the bench hung in the air.
export function turnedHalf(p) {
  const e = halfSize(p);
  const rot = p.rot ?? [0, 0, 0];
  if (!rot.some((r) => r) || p.shape === 'sphere') return e;
  const [x, y, z] = rot.map((r) => (Number(r) * Math.PI) / 180);
  const [a, b, c, d, f, g] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  const R = [[c * f, -c * g, d], [a * g + b * f * d, a * f - b * g * d, -b * c], [b * g - a * f * d, b * f + a * g * d, a * c]];
  const [s0, s1, s2] = p.size;
  const round = (row, axis, half, r) => Math.abs(row[axis]) * half + r * Math.sqrt(Math.max(0, 1 - row[axis] ** 2)); // a round shape along one axis
  switch (p.shape) {
    case 'box':
    case 'roundbox': return R.map((row) => Math.abs(row[0]) * e[0] + Math.abs(row[1]) * e[1] + Math.abs(row[2]) * e[2]);
    case 'cylinder': return R.map((row) => round(row, 1, s2 / 2, Math.max(s0, s1)));
    case 'cone': return R.map((row) => round(row, 1, s1 / 2, s0));
    case 'torus': return R.map((row) => s0 * Math.sqrt(Math.max(0, 1 - row[2] ** 2)) + s1);
    default: return R.map((row) => Math.abs(row[1]) * (s1 / 2) + s0); // capsule
  }
}
// How far the lowest point of a thing is above (or below) where it stands, in its own measure. 0 when it stands right.
export const lowestOf = (parts) => Math.min(...(parts ?? []).filter((p) => Array.isArray(p?.pos) && Array.isArray(p?.size)).map((p) => p.pos[1] - turnedHalf(p)[1]));

// Moves the parts so the object sits on its surface (or hangs flat on a wall) and works out how much to shrink it.
function fit(parts, kind, lim = {}) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    const e = turnedHalf(p); // turned parts: as they really lie
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p.pos[i] - e[i]);
      max[i] = Math.max(max[i], p.pos[i] + e[i]);
    }
  }
  const [w, h, d] = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const L = { ...LIMITS[kind], ...lim };
  const grow = kind === 'outside' && Number(lim.metres) > 0 ? Number(lim.metres) / Math.max(w, h, d) : 1; // outside he says how big it is: its longest side in metres
  const scale = Math.min(grow, L.w / w, L.h / h, L.d / d);
  const cx = (min[0] + max[0]) / 2;
  const cy = kind === 'wall' ? (min[1] + max[1]) / 2 : min[1]; // wall things: middle at the spot; others: bottom on the surface
  const cz = kind === 'wall' ? min[2] : (min[2] + max[2]) / 2; // wall things: back against the wall
  for (const p of parts) p.pos = [r3(p.pos[0] - cx), r3(p.pos[1] - cy), r3(p.pos[2] - cz)];
  return Math.floor(scale * 1000) / 1000; // rounded down, so a limit is never exceeded by a hair
}

const usedSlots = (decor, zone) => new Set(decor.filter((d) => d.zone === zone).map((d) => d.slot));

export function freePlaces(decor) {
  return Object.entries(ZONES).filter(([, z]) => !z.prints).map(([zone, z]) => ({ zone, label: z.label, free: z.slots.length - usedSlots(decor, zone).size }));
}

// "on the piano", "piano" or "on_piano" all find the same spot.
function findZone(where) {
  const w = str(where, 80).toLowerCase().replace(/_/g, ' ');
  if (!w) return null;
  for (const [key, z] of Object.entries(ZONES)) if (w === key.replace(/_/g, ' ') || w === z.label) return key;
  const words = [
    ['piano', 'on_piano'], ['bookshelf', 'on_bookshelf'], ['shelf', 'on_bookshelf'], ['desk', 'on_desk'], ['computer', 'on_desk'], ['bed', 'on_bed'],
    ['photo wall', 'wall_desk'], ['printer', 'wall_desk'], ['left wall', 'wall_left'], ['back wall', 'wall_back'], ['wall', 'wall_back'], ['window', 'floor_under_window'],
    ['middle', 'floor_middle'], ['rug', 'floor_middle'], ['center', 'floor_middle'], ['centre', 'floor_middle'],
    ['front', 'floor_front'], ['right', 'floor_right'], ['corner', 'floor_left_wall'],
  ];
  return words.find(([k]) => w.includes(k))?.[1] ?? null;
}

// Puts a finished design into the room: his spot first, then another of the same kind, then anywhere with room.
// `spec` is { name, why, project, where, parts } with clean parts. Does not change `decor`.
function placeParts(decor, spec, atMs, now) {
  if (!isOutside(spec.where) && roomCount(decor) >= capOf(decor)) return { failed: `${FULL}. Or it can stand outside (where: "outside", or a place like "outside by the pond")` };
  const parts = spec.parts.map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...p.rot] })); // fit() moves things, so work on a copy
  const want = findZone(spec.where);
  const dest = placeWhere(decor, spec, parts, want, atMs, now);
  return dest;
}

// Pip's new object, made in one go, or the reason it did not work out. Does not change `decor`.
export function makeDecor(decor, details, atMs, now = Date.now()) {
  const d = details && typeof details === 'object' ? details : {};
  const name = str(d.name, 60);
  if (!name) return { failed: 'he did not give it a name' };
  const madeToday = decor.filter((x) => !x.image && isToday(x.createdAt, now));
  if (isOutside(d.where) ? madeToday.filter((x) => x.kind === 'outside').length >= MAX_OUTSIDE_PER_DAY : madeToday.filter((x) => x.kind !== 'outside').length >= MAX_PER_DAY) return { failed: isOutside(d.where) ? 'he has already built something outside today (enough for today)' : 'he has already made enough for today' };
  if (!isOutside(d.where) && roomCount(decor) >= capOf(decor)) return { failed: `${FULL}. Or it can stand outside (where: "outside", or a place like "outside by the pond")` };
  const enough = enoughOf(decor, name);
  if (enough) return { failed: enough.why, hinted: true };
  const parts = cleanParts(d.parts);
  if (!parts) return { failed: 'the shapes did not work out' };
  return placeParts(decor, { name, why: str(d.why, 200), project: str(d.project, 80), where: d.where, metres: d.metres, worldOpen: d.worldOpen, prefer: d.prefer, parts, song: cleanSong(d.song), uses: d.uses, tool: toolKind(d.tool), x: d.x, z: d.z, near_xz: d.near_xz, on: d.on, wall: d.wall, along: d.along, height: d.height, turn: d.turn, ceiling: d.ceiling, next_to: d.next_to, level: d.level, keep: d.keep === true }, atMs, now);
}

// ---- One of each outside. He built his "night_sky_mechanical_room" a second time and both stood side by side on his
// land; when he then changed "it", the change went to the old one. A thing built again under the same name is a new
// version of it: it takes the old one's place, and the old one goes into his chest (kept, not thrown away).
const sameName = (n) => String(n ?? '').toLowerCase().replace(/[_\-]+/g, ' ').replace(/^\s*(a|an|the|my)\s+/, '').replace(/\s+/g, ' ').trim();
export const twinOutside = (decor, name) => (sameName(name) ? (decor ?? []).find((x) => x.kind === 'outside' && !x.image && sameName(x.name) === sameName(name)) ?? null : null);
// Where a thing outside stands, as a place its new version can take: { x, z, label, rotY, spot }.
export const placeOfOutside = (o) => (o?.pos ? { x: r3(o.pos[0] - TOWN_X), z: o.pos[2], label: o.label, rotY: o.rotY ?? 0, spot: o.spot } : null);
// Puts right what already stands double: of things with the same name (outside, or in his room), the one he made or
// changed last stays and the others go into his chest. Two things with one name cannot be told apart: move_thing and
// change_thing always took the old one, so he could never reach the new one. Returns what was done, in his words.
export function oneOfEach(decor, stored, now = Date.now()) {
  const done = [];
  const touched = (o) => Date.parse(o.changedAt ?? o.at ?? o.createdAt ?? 0) || 0;
  const groups = new Map();
  for (const o of decor) {
    if (o.image || o.cover || !sameName(o.name)) continue;
    const key = `${o.kind === 'outside' ? 'out' : 'in'}:${sameName(o.name)}`;
    groups.set(key, [...(groups.get(key) ?? []), o]);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const keep = [...list].sort((a, b) => touched(b) - touched(a))[0];
    for (const o of list) {
      if (o === keep || stored.length >= MAX_STORED) continue;
      decor.splice(decor.indexOf(o), 1);
      stored.push({ ...o, storedAt: new Date(now).toISOString() });
      done.push(o.kind === 'outside' ? `I had two things called ${o.name} standing outside, so the older one is in my chest now and the one I worked on last stands` : `I had two things called ${o.name} in my room, so the older one is in my chest now and the one I made last stands (${keep.label ?? 'in my room'})`);
    }
  }
  return done;
}
export const oneOfEachOutside = oneOfEach;

// ---- The chest: things he does not want in the room right now are kept, not deleted.
export const MAX_STORED = 20;

export function storeAway(decor, stored, name, now = Date.now()) {
  const n = str(name, 60).toLowerCase();
  const mine = (x) => !x.image;
  let i = n ? decor.findIndex((x) => mine(x) && x.name.toLowerCase() === n) : -1;
  if (i < 0 && n) i = decor.findIndex((x) => mine(x) && (x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())));
  if (i < 0) return { failed: 'there is nothing with that name in his room' };
  if (stored.length >= MAX_STORED) return { failed: 'his chest is full' };
  const onIt = decor.filter((x) => x.base === decor[i].id || String(x.base ?? '').startsWith(`${decor[i].id}#`)); // what stands on it is taken off first (settleRoom finds each a new place)
  const [e] = decor.splice(i, 1);
  stored.push({ ...e, storedAt: new Date(now).toISOString() });
  return { stored: e.name, ...(onIt.length ? { tookOff: onIt.map((x) => x.name) } : {}) };
}

export function takeOut(decor, stored, name, where, atMs, now = Date.now()) {
  const n = str(name, 60).toLowerCase();
  let i = n ? stored.findIndex((x) => x.name.toLowerCase() === n) : -1;
  if (i < 0 && n) i = stored.findIndex((x) => x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase()));
  if (i < 0) return { failed: 'there is nothing with that name in his chest' };
  const e = stored[i];
  const r = placeParts(decor, { name: e.name, why: e.why, project: e.project, where: where || e.zone, parts: e.design ?? e.parts, song: e.song, uses: e.uses, tool: e.tool }, atMs, now); // cloth comes out in his own design, and is laid again
  if (r.entry) {
    r.entry.createdAt = e.createdAt; // it is still the thing he made back then
    stored.splice(i, 1);
  }
  return r;
}

// ---- Tools: they live in his inventory. He can stand one in his room, and take it back.
const PLAIN_TOOL = [{ shape: 'box', size: [0.22, 0.1, 0.16], pos: [0, 0.05, 0], color: '#c9a46a', rot: [0, 0, 0] }];
export function placeTool(decor, tools, name, where, atMs, now = Date.now()) {
  const n = str(name, 60).toLowerCase();
  const i = n ? tools.findIndex((x) => x.name.toLowerCase() === n || x.kind === n || x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())) : -1;
  if (i < 0) return { failed: 'there is no tool with that name in his inventory' };
  const t = tools[i];
  const parts = Array.isArray(t.parts) && t.parts.length ? t.parts : PLAIN_TOOL;
  const r = placeParts(decor, { name: t.name, why: t.why || '', project: '', where, parts, song: null, uses: [], tool: t.kind }, atMs, now);
  if (r.entry) tools.splice(i, 1);
  return r;
}

export function takeTool(decor, stored, tools, name, maxTools, now = Date.now()) {
  const n = str(name, 60).toLowerCase();
  if (!n) return { failed: 'he did not say which tool' };
  const match = (x) => x.tool && (x.name.toLowerCase() === n || x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase()) || x.tool === n);
  if (tools.length >= maxTools) return { failed: 'his inventory is full' };
  let from = decor;
  let i = decor.findIndex(match);
  if (i < 0) {
    from = stored;
    i = stored.findIndex(match);
  }
  if (i < 0) {
    const have = tools.find((t) => t.name.toLowerCase() === n || t.name.toLowerCase().includes(n) || n.includes(t.name.toLowerCase()) || t.kind === n);
    const names = [...decor, ...stored].filter((x) => x.tool).map((x) => x.name);
    return { failed: have ? `my ${have.name} is already in my inventory, so I can just use it` : `there is no tool with that name in his room or chest${names.length ? `. The tools there are: ${names.join(', ')}` : ''}` };
  }
  const [e] = from.splice(i, 1);
  tools.push({ id: `t${now.toString(36)}${tools.length}`, name: e.name, kind: e.tool, source: 'made', why: e.why || '', parts: e.parts ?? null, at: new Date(now).toISOString() });
  return { name: e.name, kind: e.tool };
}

// Pip takes something away. Returns the removed object, or null.
export function removeDecor(decor, name) {
  const n = str(name, 60).toLowerCase();
  if (!n) return null;
  const i = decor.findIndex((x) => x.name.toLowerCase() === n) >= 0 ? decor.findIndex((x) => x.name.toLowerCase() === n) : decor.findIndex((x) => x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase()));
  return i >= 0 ? decor.splice(i, 1)[0] : null;
}

// ---- Pictures from Bas. Pip decides if one goes on a wall or stands on a piece of furniture.
const PICTURE_MAX = { wall: [0.9, 0.7], surface: [0.45, 0.35] };
export const ART_MAX = { wall: [1.5, 1.2], surface: [0.5, 0.4] }; // Pip's own drawings may be bigger

export function placePicture(decor, pic, where, atMs, now = Date.now(), max = PICTURE_MAX, spot = null) {
  if (!pic || !pic.image) return { failed: 'he does not have that picture' };
  if (decor.some((x) => x.picture === pic.id)) return { failed: 'that picture is already up' };
  if (roomCount(decor) >= capOf(decor)) return { failed: FULL };
  const usable = Object.keys(ZONES).filter((k) => !ZONES[k].prints && (ZONES[k].kind === 'wall' || ZONES[k].kind === 'surface'));
  const want = findZone(where);
  const cap0 = str(pic.caption, 60);
  const entryOf = (h) => ({ id: `p${now.toString(36)}${decor.length}${rid()}`, name: cap0 && cap0.length <= 40 ? cap0 : 'a picture', why: '', project: '', scale: 1, parts: [], image: pic.image, picture: pic.id, ...h, at: new Date(atMs + 6000).toISOString(), createdAt: new Date(now).toISOString() });
  if (spot && (spot.wall || num2(spot.along) !== null || num2(spot.height) !== null)) { // he chose where
    const h = hangAt(decor, pic, sideOf(spot.wall) ?? (want ? ZONES[want].side : null) ?? 'back', num2(spot.along), num2(spot.height), max, now);
    return h.failed ? h : { entry: entryOf(h.place), warn: h.warn, moved: h.moved };
  }
  if (!want || ZONES[want].kind === 'wall') { // a wall: hang it where a person would
    const h = hangPicture(decor, pic, want ? ZONES[want].side : null, max, atMs, now);
    if (!h) return { failed: `there is no room left on the walls for it. ${oldestHint(decor, now)}` };
    const cap = str(pic.caption, 60);
    return { entry: { id: `p${now.toString(36)}${decor.length}${rid()}`, name: cap && cap.length <= 40 ? cap : 'a picture', why: '', project: '', scale: 1, parts: [], image: pic.image, picture: pic.id, ...h, at: new Date(atMs + 6000).toISOString(), createdAt: new Date(now).toISOString() } };
  }
  const first = want && usable.includes(want) ? want : null;
  const kind = first ? ZONES[first].kind : 'wall';
  const order = [...(first ? [first] : []), ...usable.filter((k) => k !== first && ZONES[k].kind === kind), ...usable.filter((k) => k !== first && ZONES[k].kind !== kind)];
  let zone = null;
  let slot = -1;
  for (const k of order) {
    const used = usedSlots(decor, k);
    const i = ZONES[k].slots.findIndex((_, n) => !used.has(n));
    if (i >= 0) {
      zone = k;
      slot = i;
      break;
    }
  }
  if (!zone) return { failed: 'there is no free spot left for it' };
  const Z = ZONES[zone];
  const [sx, sy, sz] = Z.slots[slot];
  const [maxW, maxH] = max[Z.kind];
  const aspect = pic.aspect > 0.2 && pic.aspect < 5 ? pic.aspect : 1.5;
  const w = Math.min(maxW, maxH * aspect);
  const h = w / aspect;
  const clampRoom = (v) => r3(Math.min(4.5, Math.max(-4.5, v)));
  const stand = Z.kind === 'wall' ? (Z.side === 'back' ? [sx, -3.7] : [-3.7, sz]) : [clampRoom(sx + Z.off[0]), clampRoom(sz + Z.off[1])];
  return {
    entry: {
      id: `p${now.toString(36)}${decor.length}${rid()}`,
      name: str(pic.caption, 60).length <= 40 && str(pic.caption, 60) ? str(pic.caption, 60) : 'a picture', // a long message is not a good name for a frame
      why: '',
      project: '',
      zone,
      slot,
      label: Z.label,
      kind: Z.kind,
      pos: [sx, Z.kind === 'surface' ? sy + h / 2 + 0.03 : sy, sz],
      rotY: Z.rotY,
      scale: 1,
      parts: [],
      image: pic.image,
      size: [r3(w), r3(h)],
      picture: pic.id,
      stand,
      at: new Date(atMs + 6000).toISOString(),
      createdAt: new Date(now).toISOString(),
    },
  };
}

// A small paper print from his photo printer. It goes on the photo wall above his desk (8 places), or a small spot he names.
export const PRINT_MAX = { wall: [0.42, 0.42], surface: [0.3, 0.3] };
export const MAX_PRINTS = 8;
export function printPhoto(decor, pic, where, atMs, now = Date.now()) {
  if (!pic || !pic.image) return { failed: 'I do not have that picture' };
  const key = `print:${pic.id}`;
  if (decor.some((x) => x.picture === key)) return { failed: 'I already printed that one and it is still up' };
  if (roomCount(decor) >= capOf(decor)) return { failed: FULL };
  const usable = Object.keys(ZONES).filter((k) => ZONES[k].kind === 'wall' || ZONES[k].kind === 'surface');
  const want = findZone(where);
  // By default a print goes on the photo wall. A spot he names comes first; when the wall is full and he named nothing, he takes one down first.
  const named = want && want !== 'wall_desk' && usable.includes(want) ? want : null;
  const order = named ? [named, 'wall_desk'] : ['wall_desk'];
  let zone = null;
  let slot = -1;
  for (const k of order) {
    const used = usedSlots(decor, k);
    const i = ZONES[k].slots.findIndex((_, n) => !used.has(n));
    if (i >= 0) {
      zone = k;
      slot = i;
      break;
    }
  }
  if (!zone) return { failed: 'my photo wall is full: I can take a print down first (take_down_picture with its id)' };
  const Z = ZONES[zone];
  const [sx, sy, sz] = Z.slots[slot];
  const [maxW, maxH] = PRINT_MAX[Z.kind];
  const aspect = pic.aspect > 0.2 && pic.aspect < 5 ? pic.aspect : 1.33;
  const w = Math.min(maxW, maxH * aspect);
  const h = w / aspect;
  const clampRoom = (v) => r3(Math.min(4.5, Math.max(-4.5, v)));
  const stand = Z.kind === 'wall' ? (Z.side === 'back' ? [sx, -3.7] : [-3.7, sz]) : [clampRoom(sx + Z.off[0]), clampRoom(sz + Z.off[1])];
  const cap = str(pic.caption, 60);
  return {
    entry: {
      id: `p${now.toString(36)}${decor.length}${rid()}`,
      name: cap && cap.length <= 40 ? cap : 'a small print',
      why: '',
      project: '',
      zone,
      slot,
      label: Z.label,
      kind: Z.kind,
      pos: [sx, Z.kind === 'surface' ? sy + h / 2 + 0.03 : sy, sz],
      rotY: Z.rotY,
      scale: 1,
      parts: [],
      image: pic.image,
      size: [r3(w), r3(h)],
      picture: key,
      print: true,
      stand,
      at: new Date(atMs + 6000).toISOString(),
      createdAt: new Date(now).toISOString(),
    },
  };
}

// Takes a picture down again (it stays in his album). Returns the removed frame or null.
// The pictures on his walls, oldest first, with how many days each has hung. Favourites he loves are left out.
export function wallPictures(decor, favorites = [], now = Date.now()) {
  const loved = (favorites ?? []).map((f) => String(f.what ?? '').toLowerCase()).filter(Boolean);
  return decor
    .filter((o) => o.kind === 'wall' && o.image && o.picture && o.zone !== 'wall_desk' && !loved.some((w) => String(o.name ?? '').toLowerCase().includes(w)))
    .map((o) => ({ id: o.picture, name: o.name, days: Math.max(0, (now - Date.parse(o.at ?? o.createdAt ?? now)) / 86_400_000) }))
    .sort((a, b) => b.days - a.days);
}
const ageText = (days) => (days < 1 ? 'less than a day' : `${Math.round(days)} day${Math.round(days) === 1 ? '' : 's'}`);
export function oldestHint(decor, now = Date.now(), favorites = []) {
  const old = wallPictures(decor, favorites, now).slice(0, 2);
  if (!old.length) return 'He can take something down first';
  const said = old.map((o) => `"${o.name}", which has hung for ${ageText(o.days)}`);
  return `The picture that has hung longest is ${said.join(', and the next is ')}. To make room I can take one down (it stays in my album), or I can make a smaller picture`;
}

export function removePicture(decor, id) {
  const i = decor.findIndex((x) => x.picture === id);
  return i >= 0 ? decor.splice(i, 1)[0] : null;
}

// Gives a thing he already made a song (or a new one). Returns { name } or { failed }.
export function composeSong(decor, name, rawSong) {
  const song = cleanSong(rawSong);
  if (!song) return { failed: 'the notes did not work out' };
  const n = str(name, 60).toLowerCase();
  const mine = (x) => !x.image;
  let e = n ? decor.find((x) => mine(x) && x.name.toLowerCase() === n) : null;
  if (!e && n) e = decor.find((x) => mine(x) && (x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())));
  if (!e) return { failed: 'there is nothing with that name in his room' };
  e.song = song;
  return { name: e.name, song };
}

// After something that holds things changed shape (new boards, a new top, grown to the side): what stood on it moves along
// onto its boards as they are now, so nothing floats where an old board was. He does not have to move them himself.
// Returns { moved: [names], fell: [names] } (fell: no longer fits on it; it stays where it was).
export function reseat(decor, e, levelsBefore = null, now = Date.now()) {
  const riders = decor.filter((o) => o.kind === 'surface' && o.pos && (o.base === e.id || String(o.base ?? '').startsWith(`${e.id}#`)));
  const out = { moved: [], fell: [] };
  if (!riders.length) return out;
  const levels = e.kind === 'wall' ? wallLevels(e) : floorLevels(e).length > 1 ? floorLevels(e) : null;
  const keys = levels ? levels.map((l, i) => `${e.id}#${i}`) : [e.id];
  const yOf = (i) => baseByKey(decor, keys[i])?.y ?? Infinity;
  for (const o of [...riders].sort((a, b) => Boolean(b.cover) - Boolean(a.cover))) { // the cloth first: the other things stand on it
    if (o.cover) { // cloth over it takes its new shape
      if (relayCover(decor, o, now)) { o.updatedAt = e.updatedAt ?? new Date(now).toISOString(); out.moved.push(o.name); } else out.fell.push(o.name);
      continue;
    }
    const was = String(o.base).includes('#') ? Number(String(o.base).split('#')[1]) : 0;
    const same = levelsBefore === keys.length && was < keys.length; // as many boards as before: the same board
    const order = keys.map((k, i) => i).sort((a, b) => (same ? (a === was ? -1 : b === was ? 1 : 0) : 0) || Math.abs(yOf(a) - o.pos[1]) - Math.abs(yOf(b) - o.pos[1]));
    let done = false;
    for (const i of order) {
      const base = baseByKey(decor, keys[i]);
      if (!base || !reachable(base)) continue;
      const r = placeOn(decor.filter((x) => x !== o), { ...o, keep: true, sameSize: true }, o.parts, base, { x: o.pos[0], z: o.pos[2] }, Date.parse(e.updatedAt ?? '') - 6000 || now, now, true);
      if (r.failed) continue;
      const n = r.entry;
      Object.assign(o, { pos: n.pos, base: n.base, label: n.label, scale: Math.min(o.scale || 1, n.scale || 1), rotY: n.rotY, stand: n.stand, updatedAt: e.updatedAt ?? new Date(now).toISOString() });
      out.moved.push(o.name);
      done = true;
      break;
    }
    if (!done) { // it does not fit on it any more: another top with room takes it, or the floor close by (never left floating)
      const parts = o.parts.map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...(p.rot ?? [0, 0, 0])] }));
      let r = null;
      for (const b of supportsInfo(decor).filter((x) => !x.full && !x.high && x.room > 0 && !String(x.key).startsWith(e.id) && !/^piano$/.test(x.label))) {
        const base = baseByKey(decor, b.key);
        r = base ? placeOn(decor.filter((x) => x !== o), { ...o, noAlt: true }, parts, base, null, now, now, true) : null;
        if (r && !r.failed) break;
        r = null;
      }
      if (!r) r = placeFloor(decor.filter((x) => x !== o), { ...o }, parts, null, [e.pos[0] + 0.8, e.pos[2] + 0.8], now, now, true);
      if (r && !r.failed) {
        const n = r.entry;
        Object.assign(o, { pos: n.pos, base: n.base ?? undefined, kind: n.kind, zone: n.zone, label: n.label, scale: n.scale, rotY: n.rotY, stand: n.stand, updatedAt: e.updatedAt ?? new Date(now).toISOString() });
        out.moved.push(o.name);
        (out.away ??= []).push(`${o.name} (now ${n.label.replace(/ \(.*\)$/, '')})`);
      } else out.fell.push(o.name);
    }
  }
  return out;
}
export const levelCountOf = (e) => (e.kind === 'wall' ? wallLevels(e).length : floorLevels(e).length > 1 ? floorLevels(e).length : 1);

// ---- Changing something he already made: new shapes (it keeps its place, uses and song), or a new reason.
export const MAX_UPDATES_PER_DAY = 6;

export function updateDecor(decor, details, atMs, now = Date.now()) {
  const d = details && typeof details === 'object' ? details : {};
  const n = str(d.name, 60).toLowerCase();
  const mine = (x) => !x.image && !x.art && x.zone;
  let e = n ? decor.find((x) => mine(x) && x.name.toLowerCase() === n) : null;
  if (!e && n) e = decor.find((x) => mine(x) && (x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())));
  if (!e) return { failed: 'there is nothing with that name in his room' };
  if (decor.filter((x) => x.changedAt && isToday(x.changedAt, now)).length >= MAX_UPDATES_PER_DAY) return { failed: 'he has already changed enough things today' };
  const built = settle(cleanParts(d.parts), { kind: e.kind }); // the builder makes it hold together (build.js)
  const parts = cleanParts(d.parts) ? built.parts : null;
  const boards = levelCountOf(e);
  const why = str(d.why, 200);
  const grow = Number(d.bigger ?? d.scale);
  const factor = !parts && Number.isFinite(grow) && grow > 0 ? Math.min(2, Math.max(0.5, grow)) : null; // "make it bigger" without drawing it again
  if (!parts && !why && !factor) return { failed: 'he did not say what to change' };
  let limited = false;
  let movedTo = null;
  if (parts || factor) {
    const Z = ZONES[e.zone];
    const before = { parts: e.parts, scale: e.scale };
    const next = parts ?? e.parts.map((p) => ({ ...p, size: p.size.map((v) => r3(v * factor)), pos: p.pos.map((v) => r3(v * factor)), rot: [...p.rot] }));
    if (e.cover) { // cloth: his new design is laid over what it covers again
      if (!parts) return { failed: `${e.name} is cloth: it is always as big as ${baseByKey(decor, e.cover)?.n ?? 'what it lies on'}. He can change how it looks (new parts) instead` };
      e.parts = next;
      e.design = next;
      relayCover(decor, e, now, true);
    } else if (e.kind === 'surface') { // it still has to fit on what it stands on (a stand grew to three times its lamp base once)
      const base = baseByKey(decor, baseKeyOf(e));
      const others = decor.filter((x) => x !== e);
      const spec = { ...e, scale: undefined };
      let r = base ? placeOn(others, { ...e, keep: true }, next, base, { x: e.pos[0], z: e.pos[2] }, atMs, now, true) : null; // where it stands it may stay as small as it was
      if ((!r || r.failed) && factor) return { failed: `${r?.failed ?? 'it stands on nothing'}. Bigger does not fit where it stands: he moves it to a bigger top first (move_thing), or leaves it this size` };
      if (!r || r.failed) r = base ? placeOn(others, spec, next, base, null, atMs, now, true) : null; // his new design is bigger than its top: the nearest top where it fits
      if (!r || r.failed) r = placeFloor(others, { ...spec }, next, null, [e.pos[0], e.pos[2]], atMs, now, true); // or the floor close by
      if (r.failed) { Object.assign(e, before); return { failed: r.failed }; }
      const n = r.entry;
      if (n.base !== e.base || n.kind !== e.kind) movedTo = n.label.replace(/ \(x .*\)$/, '');
      Object.assign(e, { pos: n.pos, base: n.base ?? undefined, kind: n.kind, zone: n.zone, label: n.label, scale: n.scale, rotY: n.rotY, stand: n.stand, parts: n.parts });
      limited = Boolean(factor) && factor > 1 && e.scale < 1;
    } else {
      e.scale = fit(next, Z.kind, e.kind === 'outside' && e.metres ? { metres: e.metres } : Z.lim);
      e.parts = next;
      limited = e.scale < 1 && (Boolean(factor) && factor > 1);
    }
    const hit = e.kind === 'floor' ? roomToGrow(decor, e) : null;
    if (hit) {
      Object.assign(e, before);
      return { failed: `there is not enough free floor around it (it would touch ${hit}). It needs a bigger spot` };
    }
  }
  if (why) e.why = why;
  e.updatedAt = new Date(atMs + 6000).toISOString(); // the page shows the change a few seconds into his step
  e.changedAt = e.updatedAt; // only real changes count toward the daily limit, not moves
  const seat = parts || factor ? reseat(decor, e, boards, now) : { moved: [], fell: [] };
  const warns = [movedTo ? `it no longer fitted where it stood, so it stands ${movedTo} now` : '', seat.fell.length ? `${seat.fell.join(', ')} no longer fit${seat.fell.length > 1 ? '' : 's'} on it; I find ${seat.fell.length > 1 ? 'them' : 'it'} a new place` : ''].filter(Boolean);
  return { name: e.name, entry: e, reshaped: Boolean(parts || factor), grew: factor, limited, label: ZONES[e.zone]?.label ?? e.label, fixes: parts ? built.fixes : [], reseated: seat.moved, ...(warns.length ? { warn: warns.join('; ') } : {}) };
}

// ---- Moving things. His chest is a piece of furniture he can move too (decor never overlaps it by much, but it is not checked).
export const CHEST_HOME = { x: -4.1, z: 3.9, rotY: 0 };
export const MAX_MOVES_PER_DAY = 20;
const CHEST_BOUNDS = { x: [-4.45, 4.45], z: [-4.4, 4.45] };
// Things stand square to the walls, never diagonal. Next to a wall they face into the room.
export function wallFacing(x, z) {
  // the same rule as when he moves something: next to a wall (within 1.6 m) it faces into the room from that wall
  const dist = { left: x + 5, right: 5 - x, back: z + 5, front: 5 - z };
  const [wall, d] = Object.entries(dist).sort((a, b) => a[1] - b[1])[0];
  return d <= 1.6 ? { left: Math.PI / 2, right: -Math.PI / 2, back: 0, front: Math.PI }[wall] : 0;
}
// Older saves have things at an angle: turn them square to the wall. Returns true when something changed.
export function squareUp(s, now = new Date().toISOString()) {
  let changed = false;
  for (const d of s.decor ?? []) {
    const z = ZONES[d.zone];
    if (z && z.kind !== 'wall' && !d.free && !d.image && Math.abs((d.rotY ?? 0) - z.rotY) > 0.01) {
      d.rotY = z.rotY;
      d.updatedAt = now;
      changed = true;
    }
  }
  if (s.chest && Math.abs((s.chest.rotY ?? 0) - wallFacing(s.chest.x, s.chest.z)) > 0.01) {
    s.chest.rotY = wallFacing(s.chest.x, s.chest.z);
    changed = true;
  }
  return changed;
}
const clampTo = ([lo, hi], v) => r3(Math.min(hi, Math.max(lo, v)));

// details: { name, where, dx, dz }. `chest` is state.chest (or null). Returns { name, entry } for a thing, { name, chest } for the chest, or { failed }.
// What stands on a thing he made goes along when it moves or turns: on its top, on every board of it, and the cloth over it.
// (Only things on the very top went along before: his reading light stayed floating in the air where the side table had stood.)
function carryRiders(decor, e, was, at) {
  const dRot = (e.rotY || 0) - (was.rotY || 0);
  const clampRoom = (v) => r3(Math.min(4.5, Math.max(-4.5, v)));
  for (const o of decor.filter((x) => x !== e && x.pos && (x.base === e.id || String(x.base ?? '').startsWith(`${e.id}#`)))) {
    const [px, pz] = turn([o.pos[0] - was.pos[0], o.pos[2] - was.pos[2]], dRot);
    o.pos = [r3(e.pos[0] + px), r3(o.pos[1] + e.pos[1] - was.pos[1]), r3(e.pos[2] + pz)];
    o.rotY = (o.rotY || 0) + dRot;
    if (Array.isArray(o.stand)) { const [sx, sz] = turn([o.stand[0] - was.pos[0], o.stand[1] - was.pos[2]], dRot); o.stand = [clampRoom(e.pos[0] + sx), clampRoom(e.pos[2] + sz)]; }
    if (!o.cover) o.label = `on ${baseByKey(decor, o.base)?.n ?? e.name} (x ${o.pos[0]}, z ${o.pos[2]})`;
    o.updatedAt = at;
  }
}
export function moveThing(decor, chest, details, atMs, now = Date.now()) {
  const r = moveThingRaw(decor, chest, details, atMs, now);
  if (r?.failed && !r.hinted && !/It would fit/.test(r.failed)) {
    const n = String(details?.name ?? '').toLowerCase().trim();
    const e = n && decor.find((x) => !x.image && x.kind && (x.name.toLowerCase() === n || x.name.toLowerCase().includes(n)));
    if (e && KIND_HINT[e.kind]) (r.hinted = true), r.failed = `${r.failed}. ${e.name} is a ${e.kind} thing. ${KIND_HINT[e.kind]} He asks himself where this kind of thing normally goes and why it did not fit, and tries a different way`;
  }
  return r;
}
function moveThingRaw(decor, chest, details, atMs, now = Date.now()) {
  let d = details && typeof details === 'object' ? details : {};
  if (/\bwall\b/i.test(String(d.next_to ?? '')) && !decor.some((x) => !x.image && x.name.toLowerCase() === String(d.next_to).toLowerCase().trim())) { // "next to the wall": against that wall (the nearest one when he did not say which)
    const named = /left|back|right|front/i.exec(String(d.next_to))?.[0]?.toLowerCase();
    const e0 = decor.find((x) => !x.image && x.name.toLowerCase() === str(d.name, 60).toLowerCase());
    const [px, pz] = e0?.pos ? [e0.pos[0], e0.pos[2]] : [0, 0];
    const sides = named ? [named] : Object.entries({ left: px + 5, right: 5 - px, back: pz + 5, front: 5 - pz }).sort((a, b) => a[1] - b[1]).map(([k]) => k);
    let r = null;
    for (const side of sides) { // the nearest wall first; when it has no room there, the next one
      r = moveThingRaw(decor, chest, { ...d, next_to: undefined, x: side === 'left' ? -4.5 : side === 'right' ? 4.5 : px, z: side === 'back' ? -4.5 : side === 'front' ? 4.5 : pz }, atMs, now);
      if (!r.failed) return r;
    }
    return r;
  }
  if (d.wall && !sideOf(d.wall) && decor.some((x) => !x.image && x.name.toLowerCase() === String(d.wall).toLowerCase().trim())) d = { ...d, on: d.wall, wall: undefined }; // "wall: my shelf" means on the shelf
  const n = str(d.name, 60).toLowerCase();
  if (!n) return { failed: 'he did not say what to move' };
  { // a wall thing moved "near the desk" (or next to something, or to an x and z): it hangs on the wall closest to that place
    const w0 = decor.find((x) => x.kind === 'wall' && x.name.toLowerCase() === n) ?? decor.find((x) => x.kind === 'wall' && (x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())));
    const word = String((!sideOf(d.wall) && d.wall) || d.next_to || (ZONES[findZone(d.where)]?.kind !== 'wall' && d.where) || '').toLowerCase().replace(/^(near|next to|by|beside|above|over|close to)\s+/, '').replace(/^(the|my)\s+/, '').trim();
    const xz = Number.isFinite(Number(d.x)) && Number.isFinite(Number(d.z)) && d.x !== '' && d.z !== '' && d.x !== null && d.z !== null ? [Number(d.x), Number(d.z)] : null;
    if (w0 && !d.on && (word || (xz && !sideOf(d.wall)))) {
      const key = word ? furnitureKey(word) : null;
      const thing = word && !key ? decor.find((x) => x !== w0 && !x.image && x.pos && (x.name.toLowerCase() === word || x.name.toLowerCase().includes(word))) : null;
      const r0 = key ? furnRects(furnNow, key)[0] : null;
      const at = r0 ? [(r0.x0 + r0.x1) / 2, (r0.z0 + r0.z1) / 2] : thing ? [thing.pos[0], thing.pos[2]] : xz;
      if (at) { // he can hang things on the left and the back wall: the closer one first, then the other
        const tries = [['left', at[1], Math.abs(at[0] + 5)], ['back', at[0], Math.abs(at[1] + 5)]].sort((a, b) => a[2] - b[2]);
        const nowFar = Math.hypot(w0.pos[0] - at[0], w0.pos[2] - at[1]);
        const side0 = w0.side ?? ZONES[w0.zone]?.side ?? (Math.abs(w0.pos[0] + 4.97) < 0.1 ? 'left' : 'back');
        let r = null;
        let asClose = false;
        for (const [side, along, wallFar] of tries) {
          if (side !== side0 && wallFar >= nowFar - 0.3) { asClose = true; continue; } // the other wall would be no closer
          for (const height of [num2(d.height) ?? w0.pos[1], 1.6, 1.3, 2.2]) { // its height first, then other heights he can reach
            r = moveThingRaw(decor, chest, { ...d, wall: side, along: r3(Math.min(4.4, Math.max(-4.4, along))), height, next_to: undefined, where: undefined, x: undefined, z: undefined }, atMs, now);
            if (!r.failed) return { ...r, warn: [r.warn, side !== tries[0][0] ? `the ${tries[0][0]} wall there was full, so it hangs on the ${side} wall near it` : null].filter(Boolean).join('; ') || undefined };
          }
        }
        return asClose ? { failed: `${w0.name} already hangs about as close to ${word || 'that place'} as my walls allow (the wall right there is full). It is fine where it is`, hinted: true } : r;
      }
    }
  }
  if (d.ceiling === true || /\b(ceiling|roof)\b/i.test(String(d.where ?? ''))) { // up to the ceiling (a lamp that should hang)
    const e = decor.find((x) => !x.image && x.name.toLowerCase() === n) ?? decor.find((x) => !x.image && (x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())));
    if (!e) return { failed: 'there is nothing with that name in his room' };
    if (decor.some((x) => x.base === e.id || String(x.base ?? '').startsWith(`${e.id}#`))) return { failed: 'there are still things standing on it. He takes them off first' };
    const r = placeCeiling(decor.filter((x) => x !== e), { ...e, x: num2(d.x) ?? e.pos?.[0], z: num2(d.z) ?? e.pos?.[2] }, e.parts.map((p) => ({ ...p, size: p.size.map((v) => v * (e.scale || 1)), pos: p.pos.map((v) => v * (e.scale || 1)), rot: [...p.rot] })), atMs, now);
    if (!r.entry) return r;
    Object.assign(e, { ...r.entry, id: e.id, at: e.at, createdAt: e.createdAt, uses: e.uses, base: undefined, movedAt: new Date(atMs + 6000).toISOString() });
    return { name: e.name, entry: e, label: e.label };
  }
  const dx = Math.min(2, Math.max(-2, Number(d.dx) || 0));
  const dz = Math.min(2, Math.max(-2, Number(d.dz) || 0));
  const want = findZone(d.where);
  const hasXZ0 = d.x !== undefined && d.z !== undefined && d.x !== null && d.z !== null && d.x !== '' && d.z !== '' && Number.isFinite(Number(d.x)) && Number.isFinite(Number(d.z));
  let hasXZ = hasXZ0;
  if (!want && !isOutside(d.where) && !dx && !dz && !hasXZ && !d.next_to && !d.on && !d.wall && num2(d.along) === null && num2(d.height) === null && turnRad(d.turn) === null) return { failed: 'he did not say where to move it' };
  if ((chest?.moves ?? []).filter((m) => isToday(m, now)).length + decor.filter((x) => x.movedAt && isToday(x.movedAt, now)).length >= MAX_MOVES_PER_DAY) return { failed: 'he has already moved enough things today' };
  const at = new Date(atMs + 6000).toISOString();
  const floorBlocked = (x, z, skip) => decor.some((o) => o !== skip && o.kind === 'floor' && !liesFlat(o) && Math.hypot(o.pos[0] - x, o.pos[2] - z) < 0.8);

  if (/chest/.test(n)) {
    const cur = chest ?? CHEST_HOME;
    let { x, z, rotY } = cur;
    if (d.next_to) {
      const t = nextToSpot(decor, { ...d, from: [cur.x, cur.z] }, null, 0.5 * 2, 0.3 * 2);
      if (t.failed) return t;
      let last = null;
      for (const [ax, az] of t.alts) {
        const r = moveThing(decor, chest, { name: 'chest', x: ax, z: az }, atMs, now);
        if (!r.failed) return r;
        last ??= r;
      }
      return { failed: `${last.failed}. Every side of ${d.next_to} is taken or too tight` };
    }
    if (hasXZ) {
      const f = faceAndSnap(0.5, 0.3, clampTo(CHEST_BOUNDS.x, Number(d.x)), clampTo(CHEST_BOUNDS.z, Number(d.z)));
      const hit = blocker(rectAt([0.5, 0.3], f.x, f.z, f.rotY), obstacles(decor, null, false));
      if (hit) return { failed: `the chest does not fit there (it would touch ${hit})` };
      ({ x, z, rotY } = f);
      const moves = [...(chest?.moves ?? []).filter((m) => isToday(m, now)), new Date(now).toISOString()];
      const off = Math.hypot(x - Number(d.x), z - Number(d.z));
      return { name: 'chest', chest: { x, z, rotY, at, moves }, warn: off > 0.5 ? `it stands at x ${x}, z ${z}, ${r3(off)} m from where I asked (it goes against a wall or inside the room)` : null };
    }
    if (want && ZONES[want].kind === 'floor') {
      const used = usedSlots(decor, want);
      const i = ZONES[want].slots.findIndex((_, k) => !used.has(k));
      if (i < 0) return { failed: 'there is no free place there for the chest' };
      [x, , z] = ZONES[want].slots[i];
    } else if (want) return { failed: 'the chest can only stand on the floor' };
    x = clampTo(CHEST_BOUNDS.x, x + dx);
    z = clampTo(CHEST_BOUNDS.z, z + dz);
    if (floorBlocked(x, z, null)) return { failed: 'something is already standing there' };
    rotY = wallFacing(x, z);
    const hit = blocker(rectAt([0.5, 0.3], x, z, rotY), obstacles(decor, null, false));
    if (hit) return { failed: `the chest does not fit there (it would touch ${hit})` };
    const moves = [...(chest?.moves ?? []).filter((m) => isToday(m, now)), new Date(now).toISOString()];
    return { name: 'chest', chest: { x, z, rotY, at, moves } };
  }

  const pic = decor.find((x) => x.image && x.kind === 'wall' && x.zone !== 'wall_desk' && x.pos && ([x.id, x.art, x.picture].some((i) => i && String(i).toLowerCase() === n) || x.name.toLowerCase() === n || x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())));
  if (pic && (d.wall || num2(d.along) !== null || num2(d.height) !== null)) { // a picture: where on the wall
    const h = hangAt(decor, { aspect: pic.size[0] / pic.size[1] }, sideOf(d.wall) ?? pic.side ?? 'back', num2(d.along) ?? (pic.side === 'left' ? pic.pos[2] : pic.pos[0]), num2(d.height) ?? pic.pos[1], { wall: [pic.size[0], pic.size[1]] }, now, pic);
    if (h.failed) return h;
    Object.assign(pic, { ...h.place, size: pic.size, movedAt: at, updatedAt: at });
    return { name: pic.name, entry: pic, label: pic.label, warn: h.warn };
  }
  const mine = (x) => !x.image && !x.art && x.zone;
  let e = decor.find((x) => mine(x) && x.name.toLowerCase() === n);
  const fk = e ? null : furnitureKey(n);
  const itself = fk && [fk, FURNITURE[fk].n, FURNITURE[fk].n.replace(/^the /, ''), `my ${fk}`].includes(n); // "bookshelf" is the bookshelf, not his "bookshelf_mechanical_planetarium"
  if (!e && !itself) e = decor.find((x) => mine(x) && (x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())));
  if (!e && furnitureKey(n) && turnRad(d.turn) !== null) return { failed: 'furniture stands square to the walls: only things he made on the floor can be turned' };
  if (!e && furnitureKey(n)) return moveFurniture(decor, furnNow, furnitureKey(n), d, atMs, now);
  if (!e) return { failed: 'there is nothing with that name in his room' };
  if (want && want !== 'outside' && e.kind !== 'outside' && ZONES[want].kind !== e.kind) return { failed: `it cannot go there: it is a ${e.kind} thing` }; // (out to his plot and back in is handled below)
  const keep = (r) => {
    Object.assign(e, { ...r.entry, id: e.id, createdAt: e.createdAt, at: e.at, uses: e.uses, song: e.song, tool: e.tool, project: e.project, why: e.why });
    e.movedAt = at;
    e.updatedAt = at;
    return { name: e.name, entry: e, label: e.label, ...(r.warn ? { warn: r.warn } : {}) };
  };
  const copy = () => e.parts.map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...p.rot] }));
  if (e.kind === 'floor' && d.wall && !sideOf(d.wall) && /right|front/i.test(String(d.wall))) { // a thing that stands against that side of the room
    const right = /right/i.test(String(d.wall));
    d = { ...d, wall: undefined, x: right ? 4.5 : num2(d.along) ?? e.pos[0], z: right ? num2(d.along) ?? e.pos[2] : 4.5 };
    hasXZ = true;
  }
  if (d.wall && !sideOf(d.wall)) return { failed: `"${str(d.wall, 20)}" is not a wall he can hang things on: only the back wall (with the window) and the left wall` };
  if (e.kind === 'wall' && !e.image && hasXZ && !d.wall && num2(d.along) === null && num2(d.height) === null) { // it was put on a wall but it stands on the floor: it is moved down
    if (decor.some((o) => String(o.base ?? '').startsWith(`${e.id}#`))) return { failed: 'things stand on it. He takes them off before he puts it on the floor' };
    const was = { kind: e.kind, zone: e.zone, side: e.side, pos: [...e.pos], rotY: e.rotY, stand: e.stand, label: e.label, slot: e.slot, scale: e.scale, parts: e.parts };
    e.kind = 'floor';
    e.zone = 'floor';
    const r = moveThingRaw(decor, chest, d, atMs, now);
    if (r.failed) {
      Object.assign(e, was);
      return r;
    }
    r.warn = r.warn ?? 'it was hanging on a wall, and now it stands on the floor';
    return r;
  }
  if (e.kind === 'wall' && (d.wall || num2(d.along) !== null || num2(d.height) !== null)) {
    const carried = decor.filter((o) => String(o.base ?? '').startsWith(`${e.id}#`));
    const otherWall = carried.length && sideOf(d.wall) && sideOf(d.wall) !== (e.side ?? ZONES[e.zone]?.side); // what stands on it is put back on its boards afterwards (reseat)
    const was = [...e.pos];
    const r = placeWall(decor.filter((o) => o !== e && !carried.includes(o)), e, copy(), sideOf(d.wall) ?? e.side ?? ZONES[e.zone]?.side ?? 'back', [num2(d.along) ?? (e.side === 'left' ? e.pos[2] : e.pos[0]), num2(d.height) ?? e.pos[1]], atMs, now, true);
    if (r.failed) return r;
    const out = keep(r);
    if (otherWall) { const seat = reseat(decor, e, levelCountOf(e), now); if (seat.away?.length) out.warn = [out.warn, `not everything fitted on it there: ${seat.away.join(', ')}`].filter(Boolean).join('; '); return out; }
    for (const o of carried) { // what stands on the shelf goes along
      o.pos = [r3(o.pos[0] + e.pos[0] - was[0]), r3(o.pos[1] + e.pos[1] - was[1]), r3(o.pos[2] + e.pos[2] - was[2])];
      o.stand = e.stand;
      o.updatedAt = e.updatedAt;
    }
    return out;
  }
  if (!d.on && (e.kind === 'outside' || isOutside(d.where))) { // a thing out there: next to another thing of his out there, or to a part of his land
    const buddy = d.next_to ? ownOutsideNamed(outsideThings(decor).filter((o) => o !== e), `next to ${d.next_to}`) : null;
    if (buddy) { const side = /\b(left|right|behind|in front)\b/i.exec(String(d.side ?? ''))?.[0]; d = { ...d, where: `outside next to my ${buddy.name}${side ? `, ${side} of it` : ''}` }; }
    else if (e.kind === 'outside' && d.where && !isOutside(d.where) && /\b(land|field|plot|yard)\b/i.test(String(d.where))) d = { ...d, where: `outside ${d.where}` };
  }
  if (isOutside(d.where) && !d.on) { // out to his plot across the street
    if (e.kind === 'wall' || e.cover) return { failed: `${e.name} belongs inside. Only things that stand by themselves can go out to the plot` };
    if (decor.some((o) => o.base === e.id || String(o.base ?? '').startsWith(`${e.id}#`))) return { failed: 'things stand on it. He takes them off first' };
    const r = placeOutside(decor.filter((o) => o !== e), { ...e, where: d.where, worldOpen: d.worldOpen, metres: Number(d.metres) > 0 ? d.metres : e.metres }, copy(), atMs, now, true);
    if (r.failed) return r;
    delete e.base;
    return keep(r);
  }
  if (e.kind === 'outside') { // back into his room (or to a spot he names)
    { const z = sizeOf(e); if (z && (z[0] > LIMITS.floor.w || z[1] > LIMITS.floor.h || z[2] > LIMITS.floor.w)) return { failed: `${e.name} is ${r3(z[0])} m wide and ${r3(z[1])} m high: too big for my room. It stays outside (I can move it to another place out there: move_thing {name, where: "outside by the pond"})`, hinted: true }; }
    const r = d.on ? placeOn(decor.filter((o) => o !== e), e, copy(), findBase(decor, d.on, d) ?? baseByKey(decor, 'desk'), null, atMs, now, true) : placeFloor(decor.filter((o) => o !== e), { ...e, zone: 'floor', kind: 'floor' }, copy(), hasXZ ? { x: Number(d.x), z: Number(d.z) } : null, hasXZ ? [Number(d.x), Number(d.z)] : [0, 3.6], atMs, now, true);
    return r.failed ? r : keep(r);
  }
  if (e.cover || (d.on && coverKind(e))) { // cloth is spread over the bed or a table: it has no spot of its own
    const host = d.on ? coverHost(decor, { ...e, on: d.on, where: undefined }) : null;
    if (!host) return { failed: `${e.name} is cloth: it lies spread over ${e.cover ? baseByKey(decor, e.cover)?.n ?? 'something' : 'the bed or a table'}, and has no spot of its own to move to. To lay it over something else he says {name, on: "bed"} or the name of a table he made. To put it away he uses his chest`, hinted: true };
    if (!e.cover && decor.some((o) => o.base === e.id || String(o.base ?? '').startsWith(`${e.id}#`))) return { failed: 'things stand on it. He takes them off first' };
    const r = placeCover(decor.filter((o) => o !== e), e, e.design ?? copy(), host, atMs, now, true);
    if (r.failed) return r;
    const out = keep(r);
    levelRiders(decor);
    return out;
  }
  if (d.on && e.kind !== 'surface' && !e.image) { // a small thing on the floor (or a wall) put ON something: it becomes a thing on top of it
    if (decor.some((o) => o.base === e.id || String(o.base ?? '').startsWith(`${e.id}#`))) return { failed: 'things stand on it. He takes them off first' };
    const base = findBase(decor, d.on, d);
    if (!base) return { failed: 'he cannot put it on that: the desk, piano, bed, a thing he made on the floor, or a shelf on the wall will do' };
    const r = placeOn(decor.filter((o) => o !== e), e, copy(), base, null, atMs, now, true);
    return r.failed ? r : keep(r);
  }
  if (e.kind === 'surface' && (d.on || hasXZ)) {
    const base = d.on ? findBase(decor, d.on, d) : baseByKey(decor, baseKeyOf(e));
    if (!base) return { failed: 'he cannot put it on that: the desk, piano, bed, a thing he made on the floor, or a shelf on the wall will do' };
    const r = placeOn(decor.filter((o) => o !== e), e, copy(), base, hasXZ ? { x: Number(d.x), z: Number(d.z) } : null, atMs, now, true);
    return r.failed ? r : keep(r);
  }
  if (e.kind === 'surface' && !d.on && !hasXZ && (d.wall || num2(d.along) !== null || num2(d.height) !== null)) return { failed: `${e.name} stands on something, it does not hang on the wall. To put it on a shelf he says {on: "the shelf's name"} (and level: top, middle, bottom or a number from the bottom), or x and z to move it on what it stands on` };
  if (d.next_to && e.kind === 'floor') {
    const [hw, hd] = footOf(e);
    const t = nextToSpot(decor, { ...d, from: [e.pos[0], e.pos[2]] }, null, hw * 2, hd * 2, e);
    if (t.failed) return t;
    let last = null;
    const askedSide = Boolean(String(d.side ?? '').trim()); // he named a side: it goes there or he is told why not, never quietly somewhere else
    for (const [ax, az] of askedSide ? t.alts.slice(0, 1) : t.alts) {
      const r = moveThing(decor, chest, { name: e.name, x: ax, z: az }, atMs, now);
      if (!r.failed) return r;
      last ??= r;
    }
    return { failed: askedSide ? `${last.failed}. There is no room on the ${String(d.side).trim()} side of ${d.next_to}. He can name another side, or leave the side out and the nearest free side is used` : `${last.failed}. Every side of ${d.next_to} is taken or too tight` };
  }
  if (d.next_to && e.kind !== 'floor') return { failed: 'it can only be put next to something if it stands on the floor' };
  const turnGiven = turnRad(d.turn) !== null;
  if (turnGiven && e.kind !== 'floor') return { failed: `${e.name} is not a thing that stands on the floor: only things standing on the floor can be turned` };
  if (e.kind === 'floor' && (hasXZ || dx || dz || turnGiven || (want && ZONES[want].kind === 'floor'))) {
    const target = hasXZ ? { x: Number(d.x), z: Number(d.z) } : dx || dz ? { x: e.pos[0] + dx, z: e.pos[2] + dz } : turnGiven ? { x: e.pos[0], z: e.pos[2] } : null;
    const anchor = target ? [target.x, target.z] : (ZONES[want].slots[0] ?? [0, 0, 0]).filter((_, i) => i !== 1);
    const parts = e.parts.map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...p.rot] }));
    const r = placeFloor(decor.filter((o) => o !== e), { ...e, parts, name: e.name, turn: turnGiven ? d.turn : e.turn }, parts, target, anchor, atMs, now, true);
    if (r.failed) return r;
    if (target && r.moved && Math.hypot(r.entry.pos[0] - e.pos[0], r.entry.pos[2] - e.pos[2]) < 0.05 && Math.hypot(e.pos[0] - target.x, e.pos[2] - target.z) > 0.5) { // "moved" to where it already stands: that is no move, and he should know
      return { failed: `${e.name} did not move: there is no room at x ${r3(target.x)}, z ${r3(target.z)}, and the nearest free place is where it already stands (x ${e.pos[0]}, z ${e.pos[2]}). I pick a free place farther away (my map shows where there is room), or I put it in my chest (remove_decoration)`, hinted: true, name: e.name };
    }
    const was = { pos: [...e.pos], rotY: e.rotY || 0 };
    Object.assign(e, { ...r.entry, id: e.id, createdAt: e.createdAt, at: e.at, uses: e.uses, song: e.song, tool: e.tool, project: e.project, why: e.why });
    carryRiders(decor, e, was, at); // what stands on it (its top, every board, the cloth over it) goes along, also when it turns
    e.movedAt = at;
    e.updatedAt = at;
    const offF = target ? Math.hypot(e.pos[0] - target.x, e.pos[2] - target.z) : 0;
    return { name: e.name, entry: e, label: e.label, warn: offF > 0.5 ? `it stands ${r3(offF)} m from where I asked (x ${r3(target.x)}, z ${r3(target.z)}), because there was no room exactly there` : null };
  }
  const clampRoom = (v) => r3(Math.min(4.5, Math.max(-4.5, v)));
  if (want && want === e.zone && !dx && !dz && !hasXZ) return { failed: 'it is already there' };
  if (want && want !== e.zone) {
    const used = usedSlots(decor, want);
    const i = ZONES[want].slots.findIndex((_, k) => !used.has(k));
    if (i < 0) return { failed: 'there is no free spot there' };
    const Z = ZONES[want];
    const parts = e.parts.map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...p.rot] }));
    e.scale = fit(parts, Z.kind, Z.lim);
    e.parts = parts;
    const [sx, sy, sz] = Z.slots[i];
    Object.assign(e, { zone: want, slot: i, label: Z.label, pos: [sx, sy, sz], rotY: Z.rotY, stand: Z.kind === 'wall' ? (Z.side === 'back' ? [sx, -3.7] : [-3.7, sz]) : [clampRoom(sx + Z.off[0]), clampRoom(sz + Z.off[1])] });
  }
  let changed = want && want !== e.zone;
  if ((dx || dz) && e.kind === 'floor') {
    changed = true;
    const nx = clampRoom(e.pos[0] + dx);
    const nz = clampRoom(e.pos[2] + dz);
    if (floorBlocked(nx, nz, e)) return { failed: 'something is already standing there' };
    e.pos = [nx, e.pos[1], nz];
    e.stand = [clampRoom(nx + (ZONES[e.zone]?.off?.[0] ?? 0)), clampRoom(nz + (ZONES[e.zone]?.off?.[1] ?? 1.1))];
  } else if (dx || dz) return { failed: 'only things on the floor can be moved a little' };
  if (!changed) return { failed: `${e.name} did not move: he did not say a place that works for it (a floor thing needs x and z, a wall thing wall, along and height, a thing on top of something on)` };
  e.movedAt = at;
  e.updatedAt = at;
  return { name: e.name, entry: e, label: e.label };
}

// ---- Building big things step by step: more parts are added to something he already made, a few wake-ups in a row.
export const MAX_TOTAL_PARTS = 160;

// How big a thing is now (width, height, depth), after it was scaled to fit its spot.
export function sizeOf(e) {
  if (!e?.parts?.length) return null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of e.parts) {
    const h = halfSize(p);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p.pos[i] - h[i]);
      max[i] = Math.max(max[i], p.pos[i] + h[i]);
    }
  }
  return [0, 1, 2].map((i) => r3((max[i] - min[i]) * (e.scale || 1)));
}

// How far a list of parts reaches sideways (x) and back to front (z), in the thing's own frame.
function reach(parts) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of parts) {
    let h = halfSize(p);
    if (p.rot.some((r) => r)) h = h.map(() => Math.max(...h));
    x0 = Math.min(x0, p.pos[0] - h[0]); x1 = Math.max(x1, p.pos[0] + h[0]);
    z0 = Math.min(z0, p.pos[2] - h[2]); z1 = Math.max(z1, p.pos[2] + h[2]);
  }
  return { x0, x1, z0, z1 };
}
const OPPOSITE = { left: 'right', right: 'left', front: 'back', back: 'front' };
// Put a new piece flush against one side of the old one (right/left as seen standing in front of it, front is its built front). Returns the moved parts.
function attachSide(oldParts, piece, side) {
  const o = reach(oldParts);
  const n = reach(piece);
  const midZ = (o.z0 + o.z1) / 2 - (n.z0 + n.z1) / 2;
  const midX = (o.x0 + o.x1) / 2 - (n.x0 + n.x1) / 2;
  const [dx, dz] = side === 'right' ? [o.x1 - n.x0, midZ] : side === 'left' ? [o.x0 - n.x1, midZ] : side === 'front' ? [midX, o.z1 - n.z0] : [midX, o.z0 - n.z1];
  return piece.map((p) => ({ ...p, pos: [r3(p.pos[0] + dx), p.pos[1], r3(p.pos[2] + dz)] }));
}

// extend_thing {name, parts}: more parts, measured like the thing itself.
// Upgrade: add "side" and the parts are their own little piece (built around its own middle, like a new thing) that is fitted onto that side of the old thing.
// Or "with": another thing of his is joined onto it as one (the other one stops standing alone).
export function extendThing(decor, details, atMs, now = Date.now()) {
  const d = details && typeof details === 'object' ? details : {};
  const n = str(d.name, 60).toLowerCase();
  const mine = (x) => !x.image && !x.art && x.zone;
  const find = (q) => (q ? decor.find((x) => mine(x) && x.name.toLowerCase() === q) ?? decor.find((x) => mine(x) && (x.name.toLowerCase().includes(q) || q.includes(x.name.toLowerCase()))) : null);
  const e = find(n);
  if (!e) return { failed: 'there is nothing with that name in his room' };
  if (decor.filter((x) => x.changedAt && isToday(x.changedAt, now)).length >= MAX_UPDATES_PER_DAY) return { failed: 'he has already changed enough things today' };
  const side = String(d.side ?? '').trim().toLowerCase();
  const other = d.with ? find(str(d.with, 60).toLowerCase()) : null;
  if (d.with && (!other || other === e)) return { failed: `there is no other thing called "${str(d.with, 60)}" in his room to join onto it` };
  if (other && decor.some((x) => x.base === other.id || String(x.base ?? '').startsWith(`${other.id}#`))) return { failed: `there are still things standing on ${other.name}. He takes them off first` };
  if ((side || other) && !(side in OPPOSITE)) return { failed: 'he says which side of it the new part goes on: "side": "left", "right", "front" or "back" (left and right as he sees it standing in front of it)' };
  if ((side || other) && (e.kind !== 'floor' || (other && other.kind !== 'floor'))) return { failed: 'only things that stand on the floor can be joined side by side' };
  let parts = null;
  if (other) {
    const sc = other.scale || 1;
    parts = other.parts.map((p) => ({ ...p, size: p.size.map((v) => r3(v * sc)), pos: p.pos.map((v) => r3(v * sc)) }));
  } else parts = cleanParts(d.parts);
  if (!parts) return { failed: 'the new shapes did not work out' };
  const boards = levelCountOf(e);
  let fixes = [];
  const room = MAX_TOTAL_PARTS - e.parts.length;
  if (room <= 0) return { failed: `it already has the most parts a thing can have (${MAX_TOTAL_PARTS})` };
  const Z = ZONES[e.zone];
  const before = { parts: e.parts, scale: e.scale, pos: e.pos, stand: e.stand };
  const rest = other ? decor.filter((x) => x !== other) : decor;
  const tryOn = (sd) => {
    let added = parts.slice(0, room);
    let all;
    let shift = [0, 0];
    if (sd) {
      added = attachSide(e.parts, added, sd);
      all = [...e.parts, ...added];
      const r = reach(all); // the whole thing is kept centered on its own middle, so its place in the room stays honest
      shift = [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];
      all = all.map((p) => ({ ...p, pos: [r3(p.pos[0] - shift[0]), p.pos[1], r3(p.pos[2] - shift[1])] }));
      added = added.map((p) => ({ ...p, pos: [r3(p.pos[0] - shift[0]), p.pos[1], r3(p.pos[2] - shift[1])] }));
    } else all = [...e.parts, ...added];
    const built = settle(all, { kind: e.kind, only: all.map((p, i) => i).filter((i) => i >= e.parts.length) }); // new parts snap onto the old ones
    all = built.parts;
    fixes = built.fixes;
    e.scale = fit(all, Z.kind, e.kind === 'outside' && e.metres ? { metres: e.metres } : Z.lim);
    e.parts = all;
    if (sd) { // the middle moved by `shift` in its own frame: its place in the room and the spot he stands at move along
      const c = Math.cos(e.rotY || 0);
      const sn = Math.sin(e.rotY || 0);
      const wx = (shift[0] * c + shift[1] * sn) * (e.scale || 1);
      const wz = (-shift[0] * sn + shift[1] * c) * (e.scale || 1);
      e.pos = [r3(before.pos[0] + wx), before.pos[1], r3(before.pos[2] + wz)];
      if (Array.isArray(e.stand)) e.stand = [r3(before.stand[0] + wx), r3(before.stand[1] + wz)];
    }
    return { added, hit: e.kind === 'floor' ? roomToGrow(rest, e) : null };
  };
  let used = side || null;
  let r = tryOn(used);
  if (r.hit && used) { // that side has no room: the opposite side is tried before he is told no
    Object.assign(e, before);
    const alt = OPPOSITE[used];
    const r2 = tryOn(alt);
    if (r2.hit) {
      Object.assign(e, before);
      return { failed: `there is not enough free floor on its ${used} or ${alt} side (it would touch ${r.hit}). He can move it somewhere with more room first, or choose "front" or "back"` };
    }
    used = alt;
    r = r2;
  }
  if (r.hit) {
    Object.assign(e, before);
    return { failed: `there is not enough free floor around it (it would touch ${r.hit}). It needs a bigger spot` };
  }
  if (other) {
    for (const u of other.uses || []) if (!(e.uses || []).some((x) => x.label === u.label)) (e.uses ||= []).push(u);
    decor.splice(decor.indexOf(other), 1);
  }
  e.updatedAt = new Date(atMs + 6000).toISOString();
  e.changedAt = e.updatedAt;
  const seat = reseat(decor, e, boards, now);
  return { name: e.name, entry: e, added: r.added.length, total: e.parts.length, side: used, joined: other?.name ?? null, fixes, reseated: seat.moved, ...(seat.fell.length ? { warn: `${seat.fell.join(', ')} no longer fit${seat.fell.length > 1 ? '' : 's'} on it; I find ${seat.fell.length > 1 ? 'them' : 'it'} a new place` } : {}) };
}

// ---- Free floor space: Pip puts things where he wants. They only have to fit: not into furniture, not into each other, not through a wall.
let furnNow = null;
let frontsNow = null; // fronts someone showed him
export const setFronts = (f) => { frontsNow = f ?? null; };
// Which way a thing faces in the room, as a side of the room.
export const facingOf = (key, rot) => sideOfVector(frontWorld(key, rot, frontsNow));
export const setFurniture = (f) => {
  furnNow = f ?? null;
};
// The furniture where it stands now (the rug is walked over, so it is not in the way).
// The door to the hall in the right wall of the bedroom must stay free.
const DOOR_RECT = { n: 'the door to the hall', x0: 3.7, x1: 5.05, z0: -0.45, z1: 1.25 };
export const fixedRects = (skipKey = null) => [...MOVABLE.filter((k) => k !== skipKey && !FURNITURE[k].flat).flatMap((k) => furnRects(furnNow, k).map((r) => ({ n: r.n, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 }))), DOOR_RECT];
const EDGE = 4.95;
export const GRID = 0.125; // spots are tidied to this step when there is room, so things line up
export const snapTo = (v) => Math.round(v / GRID) * GRID;
let chestNow = null;
export const setChest = (c) => {
  chestNow = c;
};

function halfFoot(parts, scale = 1) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of parts) {
    let e = halfSize(p);
    if (p.rot.some((r) => r)) e = e.map(() => Math.max(...e));
    x0 = Math.min(x0, p.pos[0] - e[0]); x1 = Math.max(x1, p.pos[0] + e[0]);
    z0 = Math.min(z0, p.pos[2] - e[2]); z1 = Math.max(z1, p.pos[2] + e[2]);
  }
  return [((x1 - x0) / 2) * scale, ((z1 - z0) / 2) * scale];
}
const footOf = (e) => (e.parts?.length ? halfFoot(e.parts, e.scale || 1) : [0.3, 0.3]);
// The box around a footprint that is turned by rotY. For quarter turns it is exact. For 45 degrees it is the box around the turned shape, a bit roomier, so it never hides a collision.
export function rectAt([hw, hd], x, z, rotY) {
  const c = Math.abs(Math.cos(rotY || 0));
  const s = Math.abs(Math.sin(rotY || 0));
  const [a, b] = [hw * c + hd * s, hw * s + hd * c];
  return { x0: x - a, x1: x + a, z0: z - b, z1: z + b };
}
// A thing he made on the floor can be turned in steps of 45 degrees: turn is how far its front turns toward the right wall (0 = as built, 90 = right wall, 180 = back wall).
export const turnRad = (v) => {
  const t = num2(v);
  if (t === null) return null;
  return ((((Math.round(t / 45) * 45) % 360) + 360) % 360) * Math.PI / 180;
};
// Where he stands to use each piece of furniture (in front of the desk, beside the bed...): nothing new may stand there.
export const useSpots = (skipKey = null) => MOVABLE.filter((k) => k !== skipKey && !FURNITURE[k].flat && FURNITURE[k].spot && !furnNow?.[k]?.gone).map((k) => {
  const [x, z] = worldPoint(k, placeOf(furnNow, k), FURNITURE[k].spot.p);
  return { n: `the spot where I stand to use ${FURNITURE[k].n}`, x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3 };
});
// A rug, a mat, a carpet: it lies flat on the floor. He walks over it and furniture stands on it, like the big rug in the
// middle of his room. (A rug he made used to be a wall nobody could pass: nothing could stand on it or near it.)
export const liesFlat = (o) => { if (!o || o.kind !== 'floor' || o.image || !o.parts?.length) return false; const z = sizeOf(o); return Boolean(z) && z[1] <= 0.12 && Math.max(z[0], z[2]) >= 0.4; };
export function obstacles(decor, skip = null, withChest = true, skipKey = null) {
  const list = [...fixedRects(skipKey), ...decor.filter((o) => o !== skip && o.kind === 'floor' && !o.image && o.pos && !liesFlat(o)).map((o) => ({ n: o.name, ...rectAt(footOf(o), o.pos[0], o.pos[2], o.rotY) }))];
  if (withChest) {
    const c = chestNow ?? CHEST_HOME;
    list.push({ n: 'the chest', ...rectAt([0.5, 0.3], c.x, c.z, c.rotY) });
  }
  return list;
}
export function blocker(r, obs, gap = 0.2) {
  if (r.x0 < -EDGE || r.x1 > EDGE || r.z0 < -EDGE || r.z1 > EDGE) return 'the wall';
  return obs.find((o) => r.x0 < o.x1 + gap && r.x1 + gap > o.x0 && r.z0 < o.z1 + gap && r.z1 + gap > o.z0)?.n ?? null;
}
// Next to a wall a thing turns to face into the room and stands flush against it. In the middle it faces the front.
function faceAndSnap(hw, hd, x, z) {
  const dist = { left: x + 5, right: 5 - x, back: z + 5, front: 5 - z };
  const [wall, d] = Object.entries(dist).sort((a, b) => a[1] - b[1])[0];
  const near = d <= 1.6;
  const rotY = near ? { left: Math.PI / 2, right: -Math.PI / 2, back: 0, front: Math.PI }[wall] : 0;
  const r = rectAt([hw, hd], x, z, rotY);
  const gap = { left: r.x0 + 5, right: 5 - r.x1, back: r.z0 + 5, front: 5 - r.z1 }[wall];
  if (near && gap > 0 && gap <= 0.6) {
    const s = gap - 0.06;
    if (wall === 'left') x -= s;
    if (wall === 'right') x += s;
    if (wall === 'back') z -= s;
    if (wall === 'front') z += s;
  }
  return { rotY, x: r3(x), z: r3(z) };
}
// Is there room for e as it is now (after it got bigger)?
function roomToGrow(decor, e) {
  if (e.kind === 'floor') {
    const [hw, hd] = footOf(e);
    return blocker(rectAt([hw, hd], e.pos[0], e.pos[2], e.rotY), obstacles(decor, e));
  }
  if (!e.free) return null;
  if (e.kind === 'wall') {
    const [hw, hh] = halfWall(e.parts, e.scale || 1);
    const a = e.side === 'back' ? e.pos[0] : e.pos[2];
    return wallBlocker({ a0: a - hw, a1: a + hw, y0: e.pos[1] - hh, y1: e.pos[1] + hh }, wallObstacles(decor, e.side, e));
  }
  if (e.kind === 'surface') {
    const base = baseByKey(decor, e.base);
    if (!base) return null;
    const r = rectAt(footOf(e), e.pos[0], e.pos[2], e.rotY);
    if (r.x0 < base.x0 || r.x1 > base.x1 || r.z0 < base.z0 || r.z1 > base.z1) return `the edge of ${base.n}`;
    return surfaceOthers(decor, base.key, e).find((o) => r.x0 < o.x1 + 0.05 && r.x1 + 0.05 > o.x0 && r.z0 < o.z1 + 0.05 && r.z1 + 0.05 > o.z0)?.n ?? null;
  }
  return null;
}
function spotLabel(x, z) {
  const side = { 'the left wall': x + 5, 'the right wall': 5 - x, 'the back wall': z + 5, 'the front wall': 5 - z };
  const [name, d] = Object.entries(side).sort((a, b) => a[1] - b[1])[0];
  return d <= 1.6 ? `on the floor by ${name} (x ${r3(x)}, z ${r3(z)})` : `on the floor (x ${r3(x)}, z ${r3(z)})`;
}

// The nearest places (at most 3, not too close to each other) where a try function finds room, as words: "at x 1.5, z 0.5 (1.9 m away)".
function fitSpots(tryFn, x, z) {
  const grid = [];
  for (let gx = -4.75; gx <= 4.76; gx += 0.25) for (let gz = -4.75; gz <= 4.76; gz += 0.25) grid.push([gx, gz, Math.hypot(gx - x, gz - z)]);
  grid.sort((a, b) => a[2] - b[2]);
  const out = [];
  for (const [gx, gz, dist] of grid) {
    if (out.length >= 3) break;
    if (out.some((o) => Math.hypot(o.x - gx, o.z - gz) < 1)) continue;
    const f = tryFn(gx, gz);
    if (f) out.push({ x: f.x ?? gx, z: f.z ?? gz, d: dist });
  }
  return out.map((o) => `at x ${r3(o.x)}, z ${r3(o.z)} (${r3(Math.hypot(o.x - x, o.z - z))} m away)`);
}

// Finds a place on the floor: exactly where he said, else the nearest free place (within 1.5 m when he named a spot, anywhere when he did not).
function placeFloor(decor, spec, parts, want, anchor, atMs, now, moving = false) {
  const scale = fit(parts, 'floor', {});
  const [hw, hd] = halfFoot(parts, scale);
  const rug = liesFlat({ kind: 'floor', parts, scale });
  const solid = obstacles(decor, null, true);
  const rugs = [...MOVABLE.filter((k) => FURNITURE[k].flat && !furnNow?.[k]?.gone).flatMap((k) => furnRects(furnNow, k).map((r) => ({ n: r.n, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 }))), ...decor.filter((o) => o.pos && liesFlat(o)).map((o) => ({ n: o.name, ...rectAt(footOf(o), o.pos[0], o.pos[2], o.rotY) }))];
  // A rug: not on another rug, and its middle on free floor (its edge may lie under a bed or between table legs). Anything else: not in anything solid, and never where he stands to use the desk, the bed...
  const obs = rug ? [...rugs.map((r) => ({ ...r, x0: r.x0 + 0.1, x1: r.x1 - 0.1, z0: r.z0 + 0.1, z1: r.z1 - 0.1 })), ...solid.map((o) => ({ ...o, x0: o.x0 + hw + 0.2, x1: o.x1 - hw - 0.2, z0: o.z0 + hd + 0.2, z1: o.z1 - hd - 0.2 })).map((o) => (o.x0 < o.x1 && o.z0 < o.z1 ? o : null)).filter(Boolean)] : [...solid, ...useSpots()];
  const turned = turnRad(spec.turn); // he said how it is turned: it stands that way, not flush against a wall
  const tryRaw = (x, z) => {
    if (turned !== null || rug) { // a rug lies where it is put (it is not pushed flush against a wall like a cupboard)
      const rot = turned ?? 0;
      const r0 = rectAt([hw, hd], 0, 0, rot);
      const f = { rotY: rot, x: r3(Math.min(EDGE - r0.x1, Math.max(-EDGE - r0.x0, x))), z: r3(Math.min(EDGE - r0.z1, Math.max(-EDGE - r0.z0, z))) };
      return blocker(rectAt([hw, hd], f.x, f.z, rot), obs) ? null : f;
    }
    const f = faceAndSnap(hw, hd, Math.min(EDGE, Math.max(-EDGE, x)), Math.min(EDGE, Math.max(-EDGE, z)));
    return blocker(rectAt([hw, hd], f.x, f.z, f.rotY), obs) ? null : f;
  };
  const tryAt = (x, z) => tryRaw(snapTo(x), snapTo(z)) ?? tryRaw(x, z); // the tidy spot first, exactly where he said if that does not fit
  const [tx, tz] = want ? [want.x, want.z] : anchor;
  let found = tryAt(tx, tz);
  let moved = false;
  if (!found) {
    const grid = [];
    for (let gx = -4.9; gx <= 4.91; gx += 0.25) for (let gz = -4.9; gz <= 4.91; gz += 0.25) grid.push([gx, gz, Math.hypot(gx - tx, gz - tz)]);
    grid.sort((a, b) => a[2] - b[2]);
    // First a place that is really better: not on the spot where he stands to use something else, and (for a thing he
    // moves) not the place where it already stands. Only when there is none of those, any free place.
    const stands = rug ? [] : decor.filter((o) => !o.image && Array.isArray(o.stand)).map((o) => o.stand);
    const inWay = (f) => { const r = rectAt([hw, hd], f.x, f.z, f.rotY); return stands.some(([px, pz]) => px > r.x0 - 0.2 && px < r.x1 + 0.2 && pz > r.z0 - 0.2 && pz < r.z1 + 0.2); };
    const same = (f) => moving && Array.isArray(spec.pos) && Math.hypot(f.x - spec.pos[0], f.z - spec.pos[2]) < 0.05;
    for (const strict of [true, false]) {
      for (const [gx, gz, dist] of grid) {
        if (want && dist > 1.5) break;
        const f = tryAt(gx, gz);
        if (!f || (strict && (inWay(f) || same(f)))) continue;
        found = f;
        moved = true;
        break;
      }
      if (found) break;
    }
  }
  if (!found && want) {
    const spots = fitSpots((gx, gz) => tryAt(gx, gz), tx, tz); // where it would fit, nearest first
    if (spots.length) {
      const f = faceAndSnap(hw, hd, Math.min(EDGE, Math.max(-EDGE, tx)), Math.min(EDGE, Math.max(-EDGE, tz)));
      const hit = blocker(rectAt([hw, hd], f.x, f.z, f.rotY), obs);
      return { failed: `it does not fit there: it is about ${r3(hw * 2)} x ${r3(hd * 2)} m and would touch ${hit}. It would fit ${spots.join(' or ')}. He picks one of those, or asks someone for help with ask_for` };
    }
  }
  if (!found) {
    const f = faceAndSnap(hw, hd, Math.min(EDGE, Math.max(-EDGE, tx)), Math.min(EDGE, Math.max(-EDGE, tz)));
    const hit = want ? blocker(rectAt([hw, hd], f.x, f.z, f.rotY), obs) : null;
    return { failed: want ? `it does not fit there: it is about ${r3(hw * 2)} x ${r3(hd * 2)} m and would touch ${hit}, and there is no free place close by` : `there is no free floor space for something about ${r3(hw * 2)} x ${r3(hd * 2)} m. He can put things in his chest, make something smaller, build storage, or ask for more space` };
  }
  const front = Math.abs(Math.sin(found.rotY)) > 0.7 ? hw : hd; // half depth along the way it faces
  const sx = Math.sin(found.rotY);
  const sz = Math.cos(found.rotY);
  const clampRoom = (v) => r3(Math.min(4.5, Math.max(-4.5, v)));
  return {
    moved,
    entry: {
      id: `d${now.toString(36)}${decor.length}${rid()}`,
      name: spec.name,
      why: spec.why,
      project: spec.project,
      song: spec.song ?? null,
      uses: moving ? spec.uses : storedUses(spec.uses),
      tool: spec.tool ?? null,
      zone: 'floor',
      slot: null,
      free: true,
      label: spotLabel(found.x, found.z),
      kind: 'floor',
      pos: [found.x, 0, found.z],
      rotY: found.rotY,
      turn: turned !== null ? Math.round((turned * 180) / Math.PI) : undefined,
      scale,
      parts,
      stand: [clampRoom(found.x + sx * (front + 0.9)), clampRoom(found.z + sz * (front + 0.9))],
      at: new Date(atMs + 6000).toISOString(),
      createdAt: new Date(now).toISOString(),
    },
  };
}

// A picture of the room in text, so he can see what stands where. Every character is half a metre.
export function roomMap(decor) {
  const symbols = { 'the piano': 'P', 'the piano stool': 'o', 'the bookshelf': 'B', 'the desk and screen': 'D', 'the bed': 'E', 'the plant': 'L', 'the chest': 'C', 'the door to the hall': 'Z' };
  const mine = decor.filter((o) => o.kind === 'floor' && !o.image && o.pos && !liesFlat(o)); // the same list as obstacles(): a rug is floor to walk on
  const marks = '123456789abcdefghijklmnopqrstuvwxyz';
  const obs = obstacles(decor, null, true);
  const nFixed = fixedRects().length;
  const legend = [];
  mine.forEach((o, i) => {
    const sym = marks[i] ?? '#';
    symbols[o.name + '#' + i] = sym;
    legend.push(`${sym} = ${o.name}`);
  });
  const named = obs.map((o, i) => ({ ...o, sym: i < nFixed ? symbols[o.n] : o.n === 'the chest' ? 'C' : symbols[`${o.n}#${i - nFixed}`] ?? '#' }));
  const rows = [];
  for (let z = -4.75; z < 5; z += 0.5) {
    let row = '';
    for (let x = -4.75; x < 5; x += 0.5) row += named.find((o) => x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1)?.sym ?? '.';
    rows.push(row);
  }
  return { rows, legend };
}


// Things on the walls that look wrong: pictures closer than 25 cm to each other, or right above a shelf or desk.
export function wallNotes(decor) {
  const out = [];
  for (const side of ['back', 'left']) {
    const obs = wallObstacles(decor, side);
    const pics = obs.filter((o) => o.hung);
    for (let i = 0; i < pics.length; i++) {
      for (let j = i + 1; j < pics.length; j++) {
        const p = pics[i];
        const q = pics[j];
        const gx = Math.max(q.a0 - p.a1, p.a0 - q.a1);
        const gy = Math.max(q.y0 - p.y1, p.y0 - q.y1);
        if (gx < PIC_GAP && gy < PIC_GAP) out.push(`${p.n} and ${q.n} hang very close together (${r3(Math.max(gx, gy))} m)`);
      }
      const near = tightAbove({ a0: pics[i].a0, a1: pics[i].a1, y0: pics[i].y0, y1: pics[i].y1 }, obs.filter((o) => o.clear));
      if (near) out.push(`${pics[i].n} hangs close above ${near}`);
    }
  }
  return out;
}

// Where there is room beside each big thing (a strip 0.8 m wide), so he can see the space and not guess.
export function freeSides(decor) {
  const things = [
    ...MOVABLE.filter((k) => !FURNITURE[k].flat && furnRects(furnNow, k).length).map((k) => { const rs = furnRects(furnNow, k); return { n: FURNITURE[k].n, key: k, facing: facingOf(k, placeOf(furnNow, k).rot), shown: !!frontsNow?.[k], x0: Math.min(...rs.map((r) => r.x0)), x1: Math.max(...rs.map((r) => r.x1)), z0: Math.min(...rs.map((r) => r.z0)), z1: Math.max(...rs.map((r) => r.z1)) }; }),
    ...decor.filter((o) => o.kind === 'floor' && !o.image && o.pos).map((o) => ({ n: o.name, facing: facingOf(o.id, o.rotY), shown: !!frontsNow?.[o.id], ...rectAt(footOf(o), o.pos[0], o.pos[2], o.rotY) })),
  ];
  return things.map((t) => {
    const obs = obstacles(decor, null, true, t.key ?? null).filter((o) => o.n !== t.n);
    const strips = { left: [t.x0 - 0.8, t.x0, t.z0, t.z1], right: [t.x1, t.x1 + 0.8, t.z0, t.z1], back: [t.x0, t.x1, t.z0 - 0.8, t.z0], front: [t.x0, t.x1, t.z1, t.z1 + 0.8] };
    const free = [];
    const tight = [];
    for (const [side, [x0, x1, z0, z1]] of Object.entries(strips)) {
      if ((side === 'left' && x0 < -4.95) || (side === 'right' && x1 > 4.95) || (side === 'back' && z0 < -4.95) || (side === 'front' && z1 > 4.95)) tight.push(`${side}: wall`);
      else {
        const b = obs.find((o) => x0 < o.x1 && x1 > o.x0 && z0 < o.z1 && z1 > o.z0);
        if (b) tight.push(`${side}: ${b.n.replace(/^the /, '')}`);
        else free.push(side);
      }
    }
    return `${t.n.replace(/^the /, '')} ${r3(t.x1 - t.x0)}x${r3(t.z1 - t.z0)} at ${r3((t.x0 + t.x1) / 2)},${r3((t.z0 + t.z1) / 2)}, front faces ${t.facing}${t.shown ? ' (shown to me)' : ''}: free ${free.join('/') || 'nowhere'}${tight.length ? `; blocked ${tight.join(', ')}` : ''}`;
  });
}
// How full his room is.
// How much of the floor is really free to walk on and put things on: what is left when everything has half a metre of walking room around it.
export function spaceLeft(decor) {
  const obs = obstacles(decor, null, true);
  let free = 0;
  let total = 0;
  for (let x = -4.9; x < 4.95; x += 0.25) for (let z = -4.9; z < 4.95; z += 0.25) {
    total++;
    if (!obs.some((o) => x > o.x0 - 0.5 && x < o.x1 + 0.5 && z > o.z0 - 0.5 && z < o.z1 + 0.5)) free++;
  }
  return Math.round((100 * free) / total);
}

// Things stand where they can still be used. Returns why a floor thing that was just put down is in a bad place, or null.
// 1) it covers the spot where Pip stands to use something else. 2) it stands in front of the window, where the window stool should be reachable.
export function accessProblem(decor, e) {
  if (!e || e.kind !== 'floor' || !e.pos || e.image || liesFlat(e)) return null; // a rug is never in the way: he stands on it
  const [hw, hd] = footOf(e);
  const r = rectAt([hw, hd], e.pos[0], e.pos[2], e.rotY);
  const hit = (px, pz, m = 0.2) => px > r.x0 - m && px < r.x1 + m && pz > r.z0 - m && pz < r.z1 + m;
  for (const o of decor) {
    if (o === e || o.image || !Array.isArray(o.stand)) continue;
    if (hit(o.stand[0], o.stand[1])) return `it stands where I stand to use ${o.name}, so I cannot reach ${o.name} any more. I move ${o.name} (move_thing) so it can still be used, or put this somewhere else`;
  }
  const spot = useSpots().find((u) => r.x0 < u.x1 && r.x1 > u.x0 && r.z0 < u.z1 && r.z1 > u.z0);
  if (spot) return `it stands on ${spot.n.replace(/^the spot where I stand/, 'the spot where I stand')}, so I cannot use it well. I move it somewhere that is not in the way (move_thing)`;
  const isStep = /\b(stool|step|steps|ladder|platform|podium)\b/i.test(e.name);
  const win = { x0: -0.9, x1: 1.5, z0: -5, z1: -3.7 }; // the floor in front of the window
  const over = r.x1 > win.x0 && r.x0 < win.x1 && r.z1 > win.z0 && r.z0 < win.z1;
  if (!isStep && over) {
    const stool = decor.find((o) => o !== e && /\b(stool|step|steps|ladder|platform|podium)\b/i.test(o.name) && /window|sky|outside|stars/i.test(`${o.name} ${o.why ?? ''}`));
    return stool ? `it stands in front of the window, in the way of ${stool.name} that I use to look out. I move ${stool.name} next to it (move_thing next_to) first, so I can still reach the window` : 'it stands in front of the window, where I look out. If I want it there I keep room beside it to stand';
  }
  return null;
}

export function crowding(decor) {
  const cap = capOf(decor);
  const used = obstacles(decor, null, true).slice(fixedRects().length).reduce((a, o) => a + (o.x1 - o.x0) * (o.z1 - o.z0), 0);
  const fixed = fixedRects().reduce((a, o) => a + (o.x1 - o.x0) * (o.z1 - o.z0), 0);
  const free = Math.max(0, 1 - used / (9.9 * 9.9 - fixed));
  return { count: decor.length, cap, free: Math.round(free * 100) };
}

// ---- Walls and furniture tops: free too.
const WALL_FIXED = {
  back: [
    { n: 'the window', a0: -1.05, a1: 1.65, y0: 1.6, y1: 4.2 },
    { n: 'the framed photo', a0: -3.1, a1: -1.3, y0: 2.1, y1: 3.4 },
  ],
  left: [{ n: 'the photo wall above the desk', a0: 1.3, a1: 3.3, y0: 2.1, y1: 3.1 }, { n: 'the window in the left wall (with its curtains)', a0: -1.35, a1: 1.35, y0: 1.6, y1: 4.3 }], // where his prints go, and the side window
};
const WALL_TOP = 4.8;
const WALL_AIR = 0.35; // the free wall a hanging thing likes around it
const FURN_CLEAR = 0.5; // room above a shelf, a desk, a piano: things stand on it
// Hung so close above something that things stand on that they would be in the way: the name of it, or null.
const tightAbove = (r, obs) => obs.find((o) => o.clear && r.a0 < o.a1 + 0.1 && r.a1 + 0.1 > o.a0 && r.y0 < o.y1 + o.clear && r.y1 > o.y0)?.n ?? null;
function halfWall(parts, scale = 1) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of parts) {
    let e = halfSize(p);
    if (p.rot.some((r) => r)) e = e.map(() => Math.max(...e));
    x0 = Math.min(x0, p.pos[0] - e[0]); x1 = Math.max(x1, p.pos[0] + e[0]);
    y0 = Math.min(y0, p.pos[1] - e[1]); y1 = Math.max(y1, p.pos[1] + e[1]);
  }
  return [((x1 - x0) / 2) * scale, ((y1 - y0) / 2) * scale];
}
function wallObstacles(decor, side, skip = null) {
  const list = [...(WALL_FIXED[side] ?? [])].filter((o) => !(o.n === 'the framed photo' && (furnNow?.piano?.x ?? -2.6) > 5.3)); // the photo went with the piano
  for (const k of MOVABLE) { // furniture standing against this wall
    if (FURNITURE[k].flat) continue;
    for (const r of furnRects(furnNow, k)) {
      if (side === 'back' && r.z0 <= -4.7) list.push({ n: r.n, a0: r.x0, a1: r.x1, y0: 0, y1: r.h, furn: true, clear: FURN_CLEAR });
      if (side === 'left' && r.x0 <= -4.7) list.push({ n: r.n, a0: r.z0, a1: r.z1, y0: 0, y1: r.h, furn: true, clear: FURN_CLEAR });
    }
  }
  for (const o of decor) {
    if (o === skip || !o.pos) continue;
    if (o.kind === 'wall') {
      const s = o.side ?? ZONES[o.zone]?.side;
      if (s !== side) continue;
      const [hw, hh] = o.parts?.length ? halfWall(o.parts, o.scale || 1) : o.image ? [(o.size?.[0] ?? 1) / 2, (o.size?.[1] ?? 0.8) / 2] : [0.3, 0.3];
      const a = side === 'back' ? o.pos[0] : o.pos[2];
      list.push({ n: o.name, a0: a - hw, a1: a + hw, y0: o.pos[1] - hh, y1: o.pos[1] + hh, hung: !!o.image && o.zone !== 'wall_desk', clear: !o.image && STORAGE_WORDS.test(o.name) ? FURN_CLEAR : 0 });
    } else if (o.kind === 'floor' && !o.image) {
      const r = rectAt(footOf(o), o.pos[0], o.pos[2], o.rotY);
      const h = sizeOf(o)?.[1] ?? 1;
      if (side === 'back' && r.z0 <= -4.7) list.push({ n: o.name, a0: r.x0, a1: r.x1, y0: 0, y1: h, clear: STORAGE_WORDS.test(o.name) ? FURN_CLEAR : 0 });
      if (side === 'left' && r.x0 <= -4.7) list.push({ n: o.name, a0: r.z0, a1: r.z1, y0: 0, y1: h, clear: STORAGE_WORDS.test(o.name) ? FURN_CLEAR : 0 });
    }
  }
  return list;
}
function wallBlocker(r, obs, gap = 0.1) {
  if (r.a0 < -4.9 || r.a1 > 4.9 || r.y0 < 0.2 || r.y1 > WALL_TOP) return 'the edge of the wall';
  return obs.find((o) => r.a0 < o.a1 + gap && r.a1 + gap > o.a0 && r.y0 < o.y1 + gap && r.y1 + gap > o.y0)?.n ?? null;
}
// How much free wall there is: the biggest picture-shaped place (5 wide to 4 high) on each wall, in metres.
export function wallRoom(decor) {
  const out = {};
  for (const side of ['back', 'left']) {
    const obs = wallObstacles(decor, side);
    out[side] = null;
    for (let w = LIMITS.wall.w; w >= 0.39 && !out[side]; w -= 0.2) {
      const hw = w / 2, hh = (w * 0.8) / 2;
      for (let a = -4.9 + hw; a <= 4.9 - hw + 0.001 && !out[side]; a += 0.25) for (let y = 0.3 + hh; y <= WALL_TOP - hh; y += 0.25) if (!wallBlocker({ a0: a - hw, a1: a + hw, y0: y - hh, y1: y + hh }, obs)) { out[side] = { w: r3(w), h: r3(w * 0.8) }; break; }
    }
  }
  return out;
}
// A new thing for a wall. Where he said first; then anywhere on that wall; then on the other wall; and when the walls have
// no place that big, it is hung a bit smaller (not below 60%) instead of not at all. Only then it fails, and he hears how
// much room there is. (His walls fill up: a big map failed six times in a row before this.)
function hangOnWall(decor, spec, parts, side, want, atMs, now) {
  const copy = (k = 1) => parts.map((p) => ({ ...p, size: p.size.map((v) => r3(v * k)), pos: p.pos.map((v) => r3(v * k)), rot: [...p.rot] }));
  const other = side === 'back' ? 'left' : 'back';
  const first = placeWall(decor, spec, copy(), side, want, atMs, now);
  if (!first.failed || !/no free place on the/.test(first.failed)) return first;
  for (const [sd, k] of [...(want ? [[side, 1]] : []), [other, 1], [side, 0.85], [other, 0.85], [side, 0.72], [other, 0.72], [side, MIN_SHRINK], [other, MIN_SHRINK]]) {
    const r = placeWall(decor, spec, copy(k), sd, null, atMs, now);
    if (r.failed) continue;
    const [w, h] = sizeOf(r.entry) ?? [0, 0];
    return { ...r, hint: `${sd !== side ? `there was no room on the ${side} wall, so it hangs on the ${sd} wall` : want ? 'there was no room at that spot, so it hangs a bit further along the wall' : 'my walls are getting full'}${k < 1 ? `, and smaller than I designed it (${r3(w)} m wide, ${r3(h)} m high): that is the room there was` : ''}` };
  }
  const room = wallRoom(decor);
  const best = [room.back, room.left].filter(Boolean).sort((a, b) => b.w - a.w)[0];
  return { failed: `${first.failed.replace(/\. He can use the other wall, make it smaller, or take something down$/, '')}, and not on the other wall either. ${best ? `The biggest free place on my walls is about ${best.w} x ${best.h} m` : 'My walls are full'}. I make it much smaller, take something down first (remove_decoration), or paint it big on a wall outside instead (paint_wall)`, hinted: true };
}
function placeWall(decor, spec, parts, side, want, atMs, now, moving = false) {
  const scale = spec.keepScale && Number(spec.scale) > 0 ? spec.scale : fit(parts, 'wall', {});
  if (scale < 0.55) return { failed: `${spec.name} is too big and deep for a wall: it would have to shrink to ${Math.round(scale * 100)}% to hang there. Walls hold flat things. He makes it flatter or smaller, or puts it on the floor` };
  const [hw, hh] = halfWall(parts, scale);
  const obs = wallObstacles(decor, side);
  const [ta, th] = want ?? [side === 'back' ? 0 : 0, 2.6];
  const ok = (a, y) => !wallBlocker({ a0: a - hw, a1: a + hw, y0: y - hh, y1: y + hh }, obs);
  const airFirst = Boolean(spec.air); // (tidying: a place that is free but pressed against its neighbours is not good enough)
  let found = ok(ta, th) && !airFirst ? [ta, th] : null;
  let moved = false;
  if (!found) {
    // The nearest free place, with some air around it: not pressed against what hangs there already. (Before: the
    // nearest free place and nothing else, so his clocks hung in one tight heap in a corner.) When the game picks the
    // place itself, eye height counts more than the middle of the wall, so his things spread along it.
    const crowd = (a, y) => { let c = 0; for (const o of obs) { const g = Math.hypot(Math.max(o.a0 - (a + hw), a - hw - o.a1, 0), Math.max(o.y0 - (y + hh), y - hh - o.y1, 0)); if (g < WALL_AIR) c += (WALL_AIR - g) * 3; } return c; };
    const small = Math.max(hw, hh) * 2 < 0.9;
    let bestCost = Infinity;
    for (let a = -4.9; a <= 4.91; a += 0.25) for (let y = 0.3; y <= WALL_TOP; y += 0.25) {
      const dist = Math.hypot(a - ta, y - th);
      if ((want && dist > (airFirst ? 3.2 : 1.5)) || !ok(a, y)) continue;
      const cost = small ? (want ? dist * (airFirst ? 0.5 : 1) : Math.abs(a - ta) * 0.25 + Math.abs(y - th) * 0.8) + crowd(a, y) : dist; // (a big poster hangs as close as it fits, as before: air would cost his walls the room for the next one)
      if (cost < bestCost - 1e-9) { bestCost = cost; found = [a, y]; moved = true; }
    }
  }
  if (!found) return { failed: `there is no free place on the ${side} wall for something about ${r3(hw * 2)} x ${r3(hh * 2)} m. He can use the other wall, make it smaller, or take something down` };
  const [a, y] = found.map(r3);
  return {
    moved,
    entry: {
      id: `d${now.toString(36)}${decor.length}${rid()}`,
      name: spec.name,
      why: spec.why,
      project: spec.project,
      song: spec.song ?? null,
      uses: moving ? spec.uses : storedUses(spec.uses),
      tool: spec.tool ?? null,
      zone: 'wall_free',
      slot: null,
      free: true,
      side,
      label: `on the ${side} wall (${side === 'back' ? 'x' : 'z'} ${a}, height ${y})`,
      kind: 'wall',
      pos: side === 'back' ? [a, y, -4.97] : [-4.97, y, a],
      rotY: side === 'back' ? 0 : Math.PI / 2,
      scale,
      parts,
      stand: side === 'back' ? [Math.min(4.5, Math.max(-4.5, a)), -3.7] : [-3.7, Math.min(4.5, Math.max(-4.5, a))],
      at: new Date(atMs + 6000).toISOString(),
      createdAt: new Date(now).toISOString(),
    },
  };
}

// The top of a piece of furniture, where it stands now.
function surfaceOf(key) {
  const f = FURNITURE[key];
  if (!f.top || furnNow?.[key]?.gone) return null; // furniture that was taken out (the piano) is no place to put things
  const pl = placeOf(furnNow, key);
  const r = worldRect(key, pl, { n: f.n, x: f.top.x, z: f.top.z, h: 0 });
  const [ox, oz] = turn(f.top.off, pl.rot);
  return { n: f.n, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: f.top.y, rotY: f.top.face + pl.rot, off: [ox, oz] };
}
const ZONE_BASE = { on_desk: 'desk', on_piano: 'piano', on_bookshelf: 'bookshelf', on_bed: 'bed' };
const baseKeyOf = (o) => o.base ?? ZONE_BASE[o.zone];

// What he can put things on: the furniture, or a thing he made on the floor (a shelf, a closet, a table).
// Things he makes for a purpose have to work for it. Something to put things on (a shelf, a table, a stand) needs a flat top things can stand on.
const SUPPORT_WORDS = /\b(shelf|shelves|bookshelf|bookshelves|bookcase|shelving|cabinet|cupboard|cubby|cubbies|rack|table|stand|ledge|counter|platform|bench|desk|dresser|mantel|pedestal|display|nightstand|workbench|sideboard|hutch)\b/i;
export const holdsThings = (o) => !o.image && !o.art && o.kind !== 'surface' && (SUPPORT_WORDS.test(o.name ?? '') || /\b(put|place|hold|display|keep|stand)\b[^.]{0,40}\bon (it|top)\b/i.test(o.why ?? ''));
// The boards of something on the wall (a shelf): every flat part is a level things can stand on, from the lowest up.
function wallLevels(o) {
  const sc = o.scale || 1;
  const flat = (o.parts ?? []).filter((p) => ['box', 'roundbox'].includes(p.shape) && p.size[1] <= 0.12 && p.size[0] >= 0.25 && p.size[2] >= 0.1);
  let boards = flat;
  if (!flat.length && holdsThings(o)) { // no thin board, but it is meant to hold things: its highest wide part is the top
    const wide = (o.parts ?? []).filter((p) => ['box', 'roundbox'].includes(p.shape) && p.size[0] >= 0.25 && p.size[2] >= 0.12);
    const top = Math.max(...wide.map((p) => p.pos[1] + p.size[1] / 2));
    boards = wide.filter((p) => p.pos[1] + p.size[1] / 2 >= top - 0.01).slice(0, 1);
  }
  return boards
    .map((p) => {
      const [dx, dz] = turn([p.pos[0] * sc, p.pos[2] * sc], o.rotY || 0);
      return { ...rectAt([(p.size[0] / 2) * sc, (p.size[2] / 2) * sc], o.pos[0] + dx, o.pos[2] + dz, o.rotY || 0), y: r3(o.pos[1] + (p.pos[1] + p.size[1] / 2) * sc), thick: p.size[1] * sc };
    })
    .sort((a, b) => a.y - b.y)
    .filter((l, i, all) => i === 0 || l.y - all[i - 1].y > 0.08) // two boards at one height are one level
    .map((l, i, all) => ({ ...l, clear: i < all.length - 1 ? r3(all[i + 1].y - all[i + 1].thick - l.y) : 0.6 })); // free height up to the board above
}
// Every board of a bookshelf, cabinet or rack on the floor is a level too (only the top counted before).
const floorLevels = (o) => (o.kind === 'floor' && holdsThings(o) ? wallLevels(o).filter((l) => l.clear >= 0.08) : []);
// null when a thing works for what it is meant for, otherwise what is missing.
export function purposeProblem(o) {
  const b = behaviorProblem(o) ?? reachProblem(o, sizeOf);
  if (b) return b;
  if (!holdsThings(o) || !o.pos) return null;
  if (o.kind === 'wall') return wallLevels(o).length ? null : `${o.name} is meant to hold things, but it has no flat board or top wide enough for things to stand on (it needs a part at least 0.25 wide and 0.12 deep)`;
  const [w, , d] = sizeOf(o) ?? [0, 0, 0];
  return w * d >= 0.12 ? null : `${o.name} is meant to hold things, but its top is too small (${w} x ${d} m) for things to stand on`;
}
// What works, said so he knows how to use it.
export function purposeHint(o) {
  if (!holdsThings(o) || purposeProblem(o)) return null;
  const n = o.kind === 'wall' ? wallLevels(o).length : 1;
  return `it works: things can stand on it. I put one there with move_thing {name, on: "${o.name}"${n > 1 ? ', level: "top" or "bottom"' : ''}}`;
}
function baseByKey(decor, key) {
  const b = baseRaw(decor, key);
  const cloth = b ? decor.find((o) => o.cover === String(key).split('#')[0] && o.pos && Number.isFinite(o.coverTop) && Math.abs(o.pos[1] - b.y) < 0.08) : null; // a blanket or tablecloth lies on it: things stand on the cloth
  return cloth ? { ...b, y: Math.max(b.y, cloth.coverTop) } : b;
}
function baseRaw(decor, key) {
  if (FURNITURE[key]) return surfaceOf(key) ? { key, ...surfaceOf(key) } : null;
  const [wid, lv] = String(key).split('#');
  if (lv !== undefined) {
    const w = decor.find((x) => x.id === wid && (x.kind === 'wall' || x.kind === 'floor') && x.pos);
    const L = w ? (w.kind === 'floor' ? floorLevels(w) : wallLevels(w))[Number(lv)] : null;
    return L ? { key, n: `${w.name} (level ${Number(lv) + 1})`, ...L, rotY: w.rotY || 0, stand: w.stand, from: w.pos, hung: w.kind === 'wall' } : null;
  }
  const o = decor.find((x) => x.id === key && x.kind === 'floor' && x.pos);
  if (!o) return null;
  const r = rectAt(footOf(o), o.pos[0], o.pos[2], o.rotY);
  return { key: o.id, n: o.name, ...r, y: sizeOf(o)?.[1] ?? 1, rotY: o.rotY || 0, stand: o.stand, from: o.pos };
}
// Everything he can put things on (furniture tops, his shelves, tables and stands): how many things stand there and about how many more small things fit.
export function supportsInfo(decor) {
  const bases = [];
  for (const k of ['desk', 'bookshelf']) { const b = baseByKey(decor, k); if (b) bases.push({ label: FURNITURE[k].n.replace(/^the /, ''), ...b }); }
  const pianoTop = baseByKey(decor, 'piano');
  if (pianoTop) bases.push({ label: 'piano', ...pianoTop });
  for (const o of decor) {
    if (o.image || o.art || !o.pos) continue;
    if (o.kind === 'wall' && !o.image) { const L = wallLevels(o); L.forEach((lv, i) => bases.push({ label: `${o.name}${L.length > 1 ? ` (level ${i + 1})` : ''}`, key: `${o.id}#${i}`, ...lv, hung: true })); }
    else if (o.kind === 'floor' && holdsThings(o) && !purposeProblem(o)) {
      const FL = floorLevels(o);
      if (FL.length > 1) FL.forEach((lv, i) => bases.push({ label: `${o.name} (level ${i + 1})`, ...baseByKey(decor, `${o.id}#${i}`) }));
      else { const b = baseByKey(decor, o.id); if (b) bases.push({ label: o.name, ...b }); }
    }
  }
  return bases.filter((b) => b.key && Number.isFinite(b.x0)).map((b) => {
    const on = decor.filter((o) => o.kind === 'surface' && o.pos && !o.cover && baseKeyOf(o) === b.key);
    const area = (b.x1 - b.x0) * (b.z1 - b.z0);
    const used = on.reduce((t, o) => { const r = rectAt(footOf(o), o.pos[0], o.pos[2], o.rotY); return t + (r.x1 - r.x0) * (r.z1 - r.z0); }, 0);
    return { key: b.key, label: b.label, cx: r3((b.x0 + b.x1) / 2), cz: r3((b.z0 + b.z1) / 2), on: on.map((o) => o.name), ...(b.key === 'desk' ? { fixed: DESK_ITEMS } : {}), room: !reachable(b) ? 0 : Math.max(0, Math.min(maxOn(b) - on.length, Math.floor((area - used * 1.4) / 0.05))), full: on.length >= maxOn(b), high: !reachable(b) };
  });
}
// Is there a top with room where this thing would really fit (its size, the height above the board)? For hints only: changes nothing.
export function fitsOnATop(decor, e, now = Date.now()) {
  const parts = (e.parts ?? []).map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...(p.rot ?? [0, 0, 0])] }));
  if (!parts.length) return false;
  for (const b of supportsInfo(decor).filter((x) => !x.full && !x.high && x.room > 0 && !/^piano$/.test(x.label) && x.key !== e.base)) {
    const base = baseByKey(decor, b.key);
    if (base && !placeOn(decor.filter((o) => o !== e), { ...e, noAlt: true }, parts, base, null, now, now, true).failed) return true;
  }
  return false;
}
// Small things that stand loose on the floor (not furniture he can sit in or use).
export const looseSmall = (decor) => decor.filter((o) => o.kind === 'floor' && !o.image && o.pos && (() => { const s = sizeOf(o); return s && s[0] <= 0.5 && s[2] <= 0.5 && s[1] <= 0.6; })()).map((o) => o.name);

function findBase(decor, on, pick = {}) {
  const w = str(on, 60).toLowerCase().replace(/_/g, ' ').replace(/^(on |the )+/, '').trim();
  if (!w) return null;
  const sh = decor.find((x) => x.kind === 'wall' && !x.image && x.pos && wallLevels(x).length && (x.name.toLowerCase() === w || x.name.toLowerCase().includes(w) || w.includes(x.name.toLowerCase())));
  if (sh) {
    const L = wallLevels(sh);
    const txt = String(pick.level ?? '').toLowerCase();
    const h = num2(pick.height);
    const i = Number.isInteger(Number(txt)) && txt !== '' ? Math.min(L.length, Math.max(1, Number(txt))) - 1 : /bottom|lower|low/.test(txt) ? 0 : /middle/.test(txt) ? Math.floor((L.length - 1) / 2) : /top|upper|high/.test(txt) ? L.length - 1 : h !== null ? L.reduce((b, l, k) => (Math.abs(l.y - h) < Math.abs(L[b].y - h) ? k : b), 0) : L.length - 1;
    return baseByKey(decor, `${sh.id}#${i}`);
  }
  const furnWord = /^(my )?(desk|computer|computer desk|piano|book ?shelf|bookcase|bed)$/.test(w); // "the desk" is the desk, not his "ceramic desk lamp base"
  const mine = decor.find((x) => x.kind === 'floor' && !x.image && x.pos && x.name.toLowerCase() === w) ?? (furnWord ? null : decor.find((x) => x.kind === 'floor' && !x.image && x.pos && holdsThings(x) && (x.name.toLowerCase().includes(w) || w.includes(x.name.toLowerCase()))));
  const FL = mine ? floorLevels(mine) : [];
  if (FL.length > 1) {
    const txt = String(pick.level ?? '').toLowerCase();
    const h = num2(pick.height);
    const asked = Number.isInteger(Number(txt)) && txt !== '' ? Math.min(FL.length, Math.max(1, Number(txt))) - 1 : /bottom|lower|low/.test(txt) ? 0 : /middle/.test(txt) ? Math.floor((FL.length - 1) / 2) : /top|upper|high/.test(txt) ? FL.length - 1 : h !== null ? FL.reduce((b, l, k) => (Math.abs(l.y - h) < Math.abs(FL[b].y - h) ? k : b), 0) : null;
    if (asked !== null) return baseByKey(decor, `${mine.id}#${asked}`);
    // the most comfortable height first (around his chest), then the boards above and below
    const open = FL.map((l, i) => i).sort((a, b) => Math.abs(FL[a].y - 0.9) - Math.abs(FL[b].y - 0.9)).find((i) => { const b = baseByKey(decor, `${mine.id}#${i}`); return b && reachable(b) && surfaceOthers(decor, b.key, null).length < maxOn(b); });
    return baseByKey(decor, `${mine.id}#${open ?? 0}`);
  }
  if (mine) return baseByKey(decor, mine.id);
  const k = /desk|computer|table/.test(w) ? 'desk' : /piano/.test(w) ? 'piano' : /book/.test(w) ? 'bookshelf' : /bed/.test(w) ? 'bed' : null;
  return k ? baseByKey(decor, k) : null;
}
const surfaceOthers = (decor, key, skip) => decor.filter((o) => o !== skip && o.kind === 'surface' && o.pos && !o.cover && baseKeyOf(o) === key).map((o) => ({ n: o.name, ...rectAt(footOf(o), o.pos[0], o.pos[2], o.rotY) }));

// How many things fit on a surface before it is cluttered: the desk keeps room for his computer; his own shelves and
// tables by their size. And it must be within reach: he cannot put things on top of the 3 m bookshelf.
// The desk already has his computer, keyboard, a mug and the photo printer on it: room for 2 more of his things.
export const DESK_ITEMS = ['my computer', 'my keyboard', 'a mug', 'my photo printer'];
// Where those stand (as drawn in web/props.js and web/main.js), in the room's own coordinates before the desk is moved.
// Nothing he puts on the desk may stand on them.
const DESK_GEAR = [
  { n: 'my computer', x: [-4.78, -4.42], z: [0.6, 1.8] },
  { n: 'my keyboard', x: [-4.2, -3.8], z: [0.76, 1.64] },
  { n: 'my mouse', x: [-4.02, -3.88], z: [1.72, 1.88] },
  { n: 'a mug', x: [-3.92, -3.78], z: [1.93, 2.1] },
  { n: 'my photo printer', x: [-3.99, -3.7], z: [0.33, 0.67] },
];
export const deskGear = () => (furnNow?.desk?.gone ? [] : DESK_GEAR.map((r) => worldRect('desk', placeOf(furnNow, 'desk'), r)));
// His things on the desk that stand on his computer, keyboard, mouse, mug or printer: [{ name, on }].
export function onDeskGear(decor) {
  const gear = deskGear();
  return (decor ?? []).filter((o) => o.kind === 'surface' && o.pos && baseKeyOf(o) === 'desk').map((o) => {
    const r = rectAt(footOf(o), o.pos[0], o.pos[2], o.rotY);
    const g = gear.find((x) => r.x0 < x.x1 && r.x1 > x.x0 && r.z0 < x.z1 && r.z1 > x.z0);
    return g ? { name: o.name, on: g.n } : null;
  }).filter(Boolean);
}
export const maxOn = (base) => (base.key === 'desk' ? 2 : thingsFit((base.x1 - base.x0) * (base.z1 - base.z0))); // the same count he is told (sizes.js)
// Hanging things are not held to his height the same way: he stretches up for a shelf on the wall (up to 2.2 m).
export const WALL_SHELF_TOP = 2.0;
export const reachable = (base) => (base.y ?? 0) <= (base.hung ? 2.2 : PIP.reachUp);
// The parts of a shelf or table that rise up from a board (its sides, posts, a back rail): nothing can stand inside them.
function holderWalls(decor, base) {
  const id = String(base.key ?? '').split('#')[0];
  const o = decor.find((x) => x.id === id && x.parts && x.pos);
  if (!o) return [];
  const sc = o.scale || 1;
  return o.parts.flatMap((p) => {
    const [hx, hy, hz] = halfSize(p).map((v) => v * sc);
    const y0 = o.pos[1] + p.pos[1] * sc - hy;
    const y1 = o.pos[1] + p.pos[1] * sc + hy;
    if (!(y0 <= base.y + 0.02 && y1 > base.y + 0.03)) return [];
    const [dx, dz] = turn([p.pos[0] * sc, p.pos[2] * sc], o.rotY || 0);
    return [{ n: `the side of ${o.name}`, ...rectAt([hx, hz], o.pos[0] + dx, o.pos[2] + dz, o.rotY || 0) }];
  });
}
// ---- Cloth that lies ON something and takes its shape: a blanket covers the bed, a tablecloth covers a table.
// (He designed a blanket of 1.9 x 2.6 m for his bed, and the game shrank it to a doormat because it treated it like a vase.
// Research on rooms built by language models and on games like The Sims says the same thing: cloth belongs to what it
// lies on, so the game fits it to that, and the design only says what it looks like.)
const BED_COVER = /\b(blanket|quilt|duvet|bed ?spread|bed ?cover|comforter|coverlet|throw|plaid|bed ?sheet)s?$/i;
const TABLE_COVER = /\b(table ?cloth|table ?cover|table ?runner|runner|doily|place ?mat)s?$/i;
const TABLE_LIKE = /\b(table|desk|bench|counter|sideboard|dresser|nightstand|stand|cabinet|workbench)\b/i;
const coverHead = (name) => String(name ?? '').toLowerCase().replace(/\s+(for|on|of|with|in|over|to|from)\s+.*$/, '').trim();
// 'bed' for a blanket, 'table' for a tablecloth, null for everything else ("blanket box" and "throw pillow" are not cloth to spread).
export const coverKind = (spec) => { const h = coverHead(spec?.name); return BED_COVER.test(h) ? 'bed' : TABLE_COVER.test(h) ? 'table' : null; };
// The flat top of a thing he made, in its own frame: { W, D, cx, cz, y } (W along its own x, D along its own z).
function ownTop(o) {
  const sc = o.scale || 1;
  const flat = (o.parts ?? []).filter((p) => ['box', 'roundbox'].includes(p.shape) && !p.rot.some((r) => r) && p.size[0] >= 0.25 && p.size[2] >= 0.12);
  const high = flat.length ? Math.max(...flat.map((p) => p.pos[1] + p.size[1] / 2)) : null;
  const p = flat.filter((q) => q.pos[1] + q.size[1] / 2 >= high - 0.01).sort((a, b) => b.size[0] * b.size[2] - a.size[0] * a.size[2])[0];
  const full = sizeOf(o);
  if (!p || (p.pos[1] + p.size[1] / 2) * sc < full[1] - 0.05) { const [hw, hd] = footOf(o); return { W: hw * 2, D: hd * 2, cx: o.pos[0], cz: o.pos[2], y: r3(o.pos[1] + full[1]) }; } // something rises above its flat part: the box around it
  const [dx, dz] = turn([p.pos[0] * sc, p.pos[2] * sc], o.rotY || 0);
  return { W: p.size[0] * sc, D: p.size[2] * sc, cx: o.pos[0] + dx, cz: o.pos[2] + dz, y: r3(o.pos[1] + (p.pos[1] + p.size[1] / 2) * sc) };
}
// What a cover lies on, by its key: the bed, or a table (or a stand, a bench...) he made.
function coverHostByKey(decor, key) {
  if (FURNITURE[key]?.cover && !furnNow?.[key]?.gone) {
    const f = FURNITURE[key];
    const pl = placeOf(furnNow, key);
    const r = worldRect(key, pl, { n: f.n, x: f.cover.x, z: f.cover.z, h: 0 });
    const quarter = Math.abs(Math.sin(pl.rot)) > 0.7;
    const [ox, oz] = turn(f.top.off, pl.rot);
    return { key, n: f.n, W: quarter ? r.z1 - r.z0 : r.x1 - r.x0, D: quarter ? r.x1 - r.x0 : r.z1 - r.z0, cx: (r.x0 + r.x1) / 2, cz: (r.z0 + r.z1) / 2, y: f.cover.y, rotY: pl.rot, thick: f.cover.thick, drop: f.cover.drop, sides: f.cover.sides, over: 0, stand: [(r.x0 + r.x1) / 2 + ox, (r.z0 + r.z1) / 2 + oz] };
  }
  const o = decor.find((x) => x.id === key && x.kind === 'floor' && !x.image && x.pos && x.parts);
  if (!o) return null;
  const t = ownTop(o);
  return { key: o.id, n: o.name, ...t, rotY: o.rotY || 0, thick: [0.015, 0.03], drop: Math.min(0.12, t.y * 0.3), sides: ['x', 'z'], over: 0.04, stand: o.stand ?? [o.pos[0], o.pos[2] + 1] };
}
// For the game around it (placement.js): what a cover with this name would lie on, as { key, name, W, D }, or null.
export const coverTarget = (decor, spec) => { const h = coverHost(decor, spec); return h ? { key: h.key, name: h.n, W: r3(h.W), D: r3(h.D) } : null; };
// The biggest free space on a top, for a thing standing the way the top faces: { w, d, h } in metres, or null when nothing fits.
export function freeSpaceOn(decor, key) {
  const base = baseByKey(decor, key);
  if (!base || !reachable(base)) return null;
  const others = [...surfaceOthers(decor, base.key, null), ...(base.key === 'desk' ? deskGear() : []), ...holderWalls(decor, base)];
  const quarter = Math.abs(Math.sin(base.rotY || 0)) > 0.7;
  const fits = (w, d) => {
    const [ax, az] = quarter ? [d / 2, w / 2] : [w / 2, d / 2];
    for (let x = base.x0 + ax; x <= base.x1 - ax + 0.001; x += 0.05) for (let z = base.z0 + az; z <= base.z1 - az + 0.001; z += 0.05) if (!others.some((o) => x - ax < o.x1 + 0.05 && x + ax + 0.05 > o.x0 && z - az < o.z1 + 0.05 && z + az + 0.05 > o.z0)) return true;
    return false;
  };
  const [lw, ld] = quarter ? [base.z1 - base.z0, base.x1 - base.x0] : [base.x1 - base.x0, base.z1 - base.z0];
  let sq = 0;
  for (let v = Math.min(lw, ld, 1) - 0.04; v >= 0.1; v -= 0.05) if (fits(v, v)) { sq = v; break; }
  if (!sq) return null;
  let w = sq;
  let d = sq;
  while (w + 0.05 <= Math.min(1, lw - 0.04) && fits(w + 0.05, d)) w += 0.05;
  while (d + 0.05 <= Math.min(1, ld - 0.04) && fits(w, d + 0.05)) d += 0.05;
  return { w: r3(w), d: r3(d), h: r3(Math.min(LIMITS.surface.h, base.clear ? base.clear - 0.02 : LIMITS.surface.h)) };
}
// What this cover would lie on, or null when it is no cover or he chose another kind of place (a blanket hung on the wall is a wall thing).
function coverHost(decor, spec) {
  const kind = coverKind(spec);
  if (!kind) return null;
  if (spec.wall || spec.ceiling === true || spec.next_to || num2(spec.x) !== null || num2(spec.z) !== null || num2(spec.along) !== null || num2(spec.height) !== null) return null;
  if (!spec.on && /\b(floor|wall|ceiling)\b/i.test(String(spec.where ?? ''))) return null;
  const named = String(spec.on ?? spec.where ?? '').toLowerCase().replace(/_/g, ' ').replace(/^(on |over |the |my )+/, '').trim();
  const tables = decor.filter((o) => o.id !== spec.id && o.kind === 'floor' && !o.image && o.pos && o.parts && holdsThings(o) && !purposeProblem(o) && TABLE_LIKE.test(o.name));
  const t = named ? tables.find((o) => o.name.toLowerCase() === named) ?? tables.find((o) => o.name.toLowerCase().includes(named) || named.includes(o.name.toLowerCase())) : null;
  if (t) return coverHostByKey(decor, t.id);
  if (kind === 'bed' || /\bbed\b/.test(named)) return coverHostByKey(decor, 'bed');
  const free = tables.find((o) => !decor.some((c) => c.cover === o.id && c.id !== spec.id));
  return free ? coverHostByKey(decor, free.id) : null;
}
// One part made wider, deeper and thinner by different amounts (cloth is stretched to what it lies on).
function stretchPart(p, sx, sy, sz) {
  const turned = Math.abs(Math.round((p.rot?.[1] ?? 0) / 90)) % 2 === 1; // a quarter turn: its own x lies along z
  const [ax, az] = turned ? [sz, sx] : [sx, sz];
  const m = Math.min(ax, az);
  const s = p.size;
  const size = p.shape === 'sphere' ? [s[0] * Math.min(m, Math.max(sy, 0.5))]
    : p.shape === 'cylinder' ? [s[0] * m, s[1] * m, s[2] * sy]
    : p.shape === 'cone' || p.shape === 'capsule' ? [s[0] * m, s[1] * sy]
    : p.shape === 'torus' ? [s[0] * m, s[1] * Math.min(m, Math.max(sy, 0.5))]
    : [s[0] * ax, s[1] * sy, s[2] * az];
  return { ...p, size: size.map((v) => Math.max(0.01, r3(v))), pos: [r3(p.pos[0] * sx), r3(p.pos[1] * sy), r3(p.pos[2] * sz)], rot: [...p.rot] };
}
// His design spread over the host: as wide and long as the top (a narrow runner stays narrow), thin, with the edges hanging down.
// Returns { parts, top } (top: how thick it lies, so things can stand on it).
export function coverFit(rawParts, host, kind, narrow = false) {
  let parts = rawParts.filter((p) => !p.auto).map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...(p.rot ?? [0, 0, 0])] }));
  const dims = () => { const r = reach(parts); const ys = parts.map((p) => [p.pos[1] - halfSize(p)[1], p.pos[1] + halfSize(p)[1]]); return { w: r.x1 - r.x0, d: r.z1 - r.z0, cx: (r.x0 + r.x1) / 2, cz: (r.z0 + r.z1) / 2, y0: Math.min(...ys.map((y) => y[0])), h: Math.max(...ys.map((y) => y[1])) - Math.min(...ys.map((y) => y[0])) }; };
  let b = dims();
  if ((b.w > b.d * 1.1 && host.D > host.W * 1.1) || (b.d > b.w * 1.1 && host.W > host.D * 1.1)) { // its long side goes along the long side of what it covers
    parts = parts.map((p) => ({ ...p, pos: [p.pos[2], p.pos[1], -p.pos[0]], size: ['box', 'roundbox'].includes(p.shape) ? [p.size[2], p.size[1], p.size[0]] : p.size, rot: ['box', 'roundbox'].includes(p.shape) ? p.rot : [p.rot[0], p.rot[1] + 90, p.rot[2]] }));
    b = dims();
  }
  for (const p of parts) p.pos = [p.pos[0] - b.cx, p.pos[1] - b.y0, p.pos[2] - b.cz];
  const whole = (mine, theirs) => !narrow || mine >= theirs * 0.6; // a blanket covers the bed, a tablecloth the table; a runner or a place mat that is narrow by design stays narrow
  const fullW = whole(b.w, host.W);
  const fullD = whole(b.d, host.D);
  const tw = fullW ? host.W + 2 * host.over : Math.min(host.W, Math.max(b.w, host.W * 0.25));
  const td = fullD ? host.D + 2 * host.over : Math.min(host.D, Math.max(b.d, host.D * 0.25));
  const th = Math.min(host.thick[1], Math.max(host.thick[0], b.h));
  parts = parts.map((p) => stretchPart(p, tw / Math.max(0.01, b.w), th / Math.max(0.01, b.h), td / Math.max(0.01, b.d)));
  parts = parts.map((p) => ({ ...p, shape: p.shape === 'box' ? 'roundbox' : p.shape, soft: true })); // cloth: soft edges, no shine (the page draws it so)
  const main = [...parts].sort((p, q) => halfSize(q).reduce((a, v) => a * v, 1) - halfSize(p).reduce((a, v) => a * v, 1))[0];
  const shade = (hex, k) => `#${[1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;
  const accent = parts.find((p) => p.color !== main.color)?.color ?? shade(main.color, 0.8);
  const hang = (size, pos, color = main.color) => ({ shape: 'roundbox', size: size.map(r3), pos: pos.map(r3), rot: [0, 0, 0], color, glow: false, soft: true, auto: 'drape' });
  if (host.drop > 0.02) { // the cloth hangs down over the edges, with a hem (made by the game, in his colours)
    const t = Math.min(0.05, host.drop * 0.4);
    const y = th - 0.004 - host.drop / 2;
    const hem = Math.min(0.04, host.drop * 0.25);
    const yHem = th - 0.004 - host.drop + hem / 2;
    if (fullW && host.sides.includes('x')) for (const sgn of [-1, 1]) parts.push(hang([t, host.drop, td - 0.01], [sgn * (tw / 2 - t / 2 + 0.006), y, 0]), hang([t + 0.008, hem, td - 0.006], [sgn * (tw / 2 - t / 2 + 0.006), yHem, 0], accent));
    if (fullD && host.sides.includes('z')) for (const sgn of [-1, 1]) parts.push(hang([tw - 0.01, host.drop, t], [0, y, sgn * (td / 2 - t / 2 + 0.006)]), hang([tw - 0.006, hem, t + 0.008], [0, yHem, sgn * (td / 2 - t / 2 + 0.006)], accent));
  }
  return { parts, top: r3(th) };
}
// Lay a cover over what it belongs on. Like placeOn, for cloth.
function placeCover(decor, spec, rawParts, host, atMs, now, moving = false) {
  const other = decor.find((o) => o.id !== spec.id && o.cover === host.key && o.pos);
  if (other) return { failed: `${other.name} already lies over ${host.n}. I change that one (change_thing), or put it in my chest first`, hinted: true };
  const design = rawParts.filter((p) => !p.auto).map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...(p.rot ?? [0, 0, 0])] })); // his own design is kept as he made it: every time it is laid, it is laid from this
  const { parts, top } = coverFit(design, host, coverKind(spec), /\b(runner|doily|place ?mat)s?$/i.test(coverHead(spec.name)));
  const clampRoom = (v) => r3(Math.min(4.5, Math.max(-4.5, v)));
  return {
    entry: {
      id: `d${now.toString(36)}${decor.length}${rid()}`, name: spec.name, why: spec.why, project: spec.project, song: spec.song ?? null,
      uses: moving ? spec.uses : storedUses(spec.uses), tool: spec.tool ?? null, zone: 'surface', slot: null, free: true,
      base: host.key, cover: host.key, coverTop: r3(host.y + top), design, label: `spread over ${host.n}`, kind: 'surface',
      pos: [r3(host.cx), r3(host.y), r3(host.cz)], rotY: host.rotY, scale: 1, parts,
      stand: [clampRoom(host.stand[0]), clampRoom(host.stand[1])], at: new Date(atMs + 6000).toISOString(), createdAt: new Date(now).toISOString(),
    },
  };
}
// A cover that lies somewhere already is laid again (what it lies on moved, turned or changed shape; or he changed the cover).
// Returns 'same' when it already lies right (nothing is touched), 'laid' when it was laid again, false when there is nothing to lie on.
function relayCover(decor, o, now = Date.now(), force = false) {
  const host = coverHostByKey(decor, o.cover);
  if (!host) return false;
  const r = placeCover(decor.filter((x) => x !== o), { ...o }, o.design ?? o.parts, host, now, now, true);
  if (r.failed) return false;
  const [a, b] = [sizeOf(o), sizeOf(r.entry)];
  const near = (p, q, tol) => p.every((v, i) => Math.abs(v - q[i]) <= tol);
  if (!force && o.parts.some((p) => p.auto) === r.entry.parts.some((p) => p.auto) && near(o.pos, r.entry.pos, 0.005) && near(a, b, 0.012) && Math.abs((o.rotY || 0) - (r.entry.rotY || 0)) < 0.001 && Number.isFinite(o.coverTop)) return 'same';
  Object.assign(o, { pos: r.entry.pos, rotY: r.entry.rotY, scale: 1, parts: r.entry.parts, design: r.entry.design, coverTop: r.entry.coverTop, label: r.entry.label, stand: r.entry.stand, base: host.key });
  return 'laid';
}
// A thing is never shrunk to a toy to squeeze it onto a top: below this it is "too big for that" and goes somewhere it fits.
export const MIN_SHRINK = 0.6;
function placeOn(decor, spec, parts, base, want, atMs, now, moving = false) {
  const already = surfaceOthers(decor, base.key, null).length;
  const mx = (base.x0 + base.x1) / 2;
  const mz = (base.z0 + base.z1) / 2;
  const alts = spec.noAlt ? [] : supportsInfo(decor).filter((b) => b.key !== base.key && !b.full && !b.high && b.room > 0 && !/^piano$/.test(b.label)).sort((a, b) => Math.hypot(a.cx - mx, a.cz - mz) - Math.hypot(b.cx - mx, b.cz - mz));
  const elsewhere = (why) => { // the nearest other top with room where it does fit (like anyone would), and he is told where it went
    for (const b of alts) {
      const alt = baseByKey(decor, b.key);
      const r = alt ? placeOn(decor, { ...spec, noAlt: true }, parts, alt, null, atMs, now, moving) : null;
      if (r && !r.failed) return { ...r, moved: true, warn: `${why}, so it stands on ${b.label.replace(/^the /, '')} instead` };
    }
    return null;
  };
  // Out of his reach (the top of the 3 m bookshelf). A thing he just made is not thrown away for that: it goes on the
  // nearest top he can reach, and he is told where it went. (He built a planetarium "for the bookshelf" three times in
  // one day, and three times it was refused.) Moving a thing up there is still a plain no: nothing is lost then.
  if (!reachable(base)) {
    const tooHigh = `the top of ${base.n} is ${r3(base.y)} m high, and I can only reach up to ${base.hung ? 2.2 : PIP.reachUp} m`;
    const r = moving ? null : elsewhere(tooHigh);
    if (r) return r;
    return { failed: `${tooHigh}. I put it somewhere lower, or build a shelf or table within reach`, hinted: true, tooHigh: !moving };
  }
  if (!spec.keep && already >= maxOn(base)) {
    const r = elsewhere(`${base.n.replace(/^the /, 'my ')} was full (${already} things)`);
    if (r) return r;
    const [hw0, hd0] = halfFoot(parts, 1);
    return { failed: alts.length ? `${base.n} is full (${already} things), and the other tops with room are too small for something about ${r3(hw0 * 2)} x ${r3(hd0 * 2)} m. I make it smaller, or first build a bigger table or a deeper shelf (decorate), or put something in my chest` : `${base.n} is full: ${already} things stand on it already, and nothing else has room. I build something to keep my things on (a shelf within reach, a bigger table or a stand, with decorate) or put something in my chest`, hinted: true };
  }
  // The top in the thing's own frame (a thing stands the way its top faces): it may be as wide and as deep as the top, less a finger.
  const quarter = Math.abs(Math.sin(base.rotY || 0)) > 0.7;
  const [lw, ld] = quarter ? [base.z1 - base.z0, base.x1 - base.x0] : [base.x1 - base.x0, base.z1 - base.z0];
  let scale = fit(parts, 'surface', { w: Math.max(0.12, lw - 0.04), d: Math.max(0.12, ld - 0.04) });
  const tall = Math.max(0.01, ...parts.map((p) => (p.pos?.[1] ?? 0) + halfSize(p)[1]));
  const under = Boolean(base.clear) && tall * scale > base.clear - 0.02; // it has to fit under the board above
  if (under) scale = (base.clear - 0.02) / tall;
  if (spec.sameSize && spec.scale) scale = Math.min(scale, spec.scale); // put back where it stood: it stays the size it was
  const least = moving && spec.scale ? Math.min(MIN_SHRINK, spec.scale) : MIN_SHRINK;
  if (scale < least - 0.001) {
    const [hw0, hd0] = halfFoot(parts, 1);
    const why = under ? `it is ${r3(tall)} m high and there is only ${r3(base.clear)} m under the board above` : `it is about ${r3(hw0 * 2)} x ${r3(hd0 * 2)} m and that top is ${r3(lw)} x ${r3(ld)} m`;
    const r = spec.keep ? null : elsewhere(`${spec.name} is too big for ${base.n} (${why})`);
    if (r) return r;
    return { failed: `${spec.name} is too big for ${base.n}: ${why}. I put it on a bigger top, build a bigger table or a deeper shelf for it (decorate), or let it stand on the floor`, hinted: true, tooBig: true };
  }
  scale = Math.floor(scale * 1000) / 1000;
  const [hw, hd] = halfFoot(parts, scale);
  const others = [...surfaceOthers(decor, base.key, null), ...(base.key === 'desk' ? deskGear() : []), ...holderWalls(decor, base)]; // on the desk: not on his computer, keyboard, mouse, mug or printer; on a shelf: not in its side walls
  const fitsAt = (x, z) => {
    const r = rectAt([hw, hd], x, z, base.rotY);
    return r.x0 >= base.x0 - 0.001 && r.x1 <= base.x1 + 0.001 && r.z0 >= base.z0 - 0.001 && r.z1 <= base.z1 + 0.001 && !others.some((o) => r.x0 < o.x1 + 0.05 && r.x1 + 0.05 > o.x0 && r.z0 < o.z1 + 0.05 && r.z1 + 0.05 > o.z0);
  };
  const cx = mx;
  const cz = mz;
  const [tx, tz] = want ? [want.x, want.z] : [cx, cz];
  let found = fitsAt(tx, tz) ? [tx, tz] : null;
  let moved = false;
  if (!found) {
    const grid = [];
    for (let x = base.x0; x <= base.x1 + 0.001; x += 0.05) for (let z = base.z0; z <= base.z1 + 0.001; z += 0.05) grid.push([x, z, Math.hypot(x - tx, z - tz)]);
    grid.push([cx, cz, Math.hypot(cx - tx, cz - tz)]);
    grid.sort((p, q) => p[2] - q[2]);
    for (const [x, z] of grid) {
      if (fitsAt(x, z)) {
        found = [x, z];
        moved = true;
        break;
      }
    }
  }
  if (!found) {
    const r = spec.keep ? null : elsewhere(`there was no room left on ${base.n}`);
    if (r) return r;
    return { failed: `there is no room left on ${base.n} for something about ${r3(hw * 2)} x ${r3(hd * 2)} m. He can use another surface, make it smaller, or build a shelf` };
  }
  const [x, z] = found.map(r3);
  const stand = base.stand ? [r3(x + (base.stand[0] - base.from[0])), r3(z + (base.stand[1] - base.from[2]))] : [r3(x + base.off[0]), r3(z + base.off[1])];
  const clampRoom = (v) => r3(Math.min(4.5, Math.max(-4.5, v)));
  return {
    moved,
    entry: {
      id: `d${now.toString(36)}${decor.length}${rid()}`,
      name: spec.name,
      why: spec.why,
      project: spec.project,
      song: spec.song ?? null,
      uses: moving ? spec.uses : storedUses(spec.uses),
      tool: spec.tool ?? null,
      zone: 'surface',
      slot: null,
      free: true,
      base: base.key,
      label: `on ${base.n} (x ${x}, z ${z})`,
      kind: 'surface',
      pos: [x, base.y, z],
      rotY: base.rotY,
      scale,
      parts,
      stand: [clampRoom(stand[0]), clampRoom(stand[1])],
      at: new Date(atMs + 6000).toISOString(),
      createdAt: new Date(now).toISOString(),
    },
  };
}

const num2 = (v) => (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const sideOf = (s) => (/left/i.test(String(s)) ? 'left' : /back|window|north/i.test(String(s)) ? 'back' : null);
// Where does it go: a wall, the top of something, or the floor. Whatever he gave: coordinates, a name, or nothing (then the nearest free place).
// What kind of thing stands where. Added to a failed placement so he can work out what would work.
const KIND_HINT = {
  floor: 'A floor thing stands on the floor (a stool, a chair, a table, a rug). To put it near the window he puts it on the floor in front of it, with zone floor_under_window or next_to, and not on the wall.',
  wall: 'A wall thing hangs on a wall (the back wall or the left wall) at a height, with wall, along and height.',
  surface: 'A surface thing stands on something: the desk, the piano, a shelf, a table. He says on: "its name".',
};
function placeWhere(decor, spec, parts, want, atMs, now) {
  const r = placeWhereRaw(decor, spec, parts, want, atMs, now);
  if (r?.failed && !r.hinted && !/It would fit/.test(r.failed)) {
    const kind = want && ZONES[want] ? ZONES[want].kind : spec.on ? 'surface' : spec.wall ? 'wall' : 'floor';
    r.hinted = true;
    r.failed = `${r.failed}. This is a ${kind} thing. ${KIND_HINT[kind]} He asks himself where this kind of thing normally goes and why it did not fit, and tries a different way`;
  }
  return r;
}
// ---- The ceiling (5 m up): a lamp, a mobile, a chime hangs with its top against it, above a spot on the floor.
export const CEILING = 5.0;
function placeCeiling(decor, spec, parts, atMs, now) {
  const scale = fit(parts, 'floor', { w: 2, d: 2, h: 2.4 });
  const top = Math.max(...parts.map((p) => p.pos[1] + halfSize(p)[1]));
  const x = r3(Math.min(4.4, Math.max(-4.4, num2(spec.x) ?? 0)));
  const z = r3(Math.min(4.4, Math.max(-4.4, num2(spec.z) ?? 0.8)));
  const near = decor.find((o) => o.kind === 'ceiling' && o.pos && Math.hypot(o.pos[0] - x, o.pos[2] - z) < 0.8);
  if (near) return { failed: `${near.name} already hangs there. I hang it a bit further away (another x and z)`, hinted: true };
  return {
    entry: {
      id: `d${now.toString(36)}${decor.length}${rid()}`, name: spec.name, why: spec.why, project: spec.project, song: spec.song ?? null,
      uses: storedUses(spec.uses), tool: spec.tool ?? null, zone: 'ceiling', slot: null, free: true, kind: 'ceiling',
      label: `hanging from the ceiling (x ${x}, z ${z})`, pos: [x, r3(CEILING - top * scale), z], rotY: 0, scale, parts,
      stand: [x, z], at: new Date(atMs + 6000).toISOString(), createdAt: new Date(now).toISOString(),
    },
  };
}
// He chose a place outside when he picked the move ("outside by the pond"), and the maker's design may name one too:
// the one that names a real place wins, and his own choice comes first. Returns the where to use (or the maker's own).
export function outsideChoice(brainWhere, where) {
  if (!isOutside(brainWhere)) return where;
  return isOutside(where) && buildPlace(where) && !buildPlace(brainWhere) ? where : brainWhere;
}
// What he said he makes: "a lighthouse outside by the pond" -> "outside by the pond" (null when it is for his room).
export const outsideIn = (what) => (saysOutside(what) ? `outside ${worldPhrase(what) ?? ''}`.trim() : null);
// The places outside he can pick from, in his words (only the ones he knows the way to, when `open` says which).
export const outsidePlaces = (open = null) => BUILD_PLACES.filter((p) => !p.needs || !open || open.includes(p.needs)).map((p) => p.name);
const SIDE = [[/\bleft\b/i, [-1, 0]], [/\bright\b/i, [1, 0]], [/\b(behind|back of|north)\b/i, [0, -1]], [/\b(in front|front of|south)\b/i, [0, 1]]];
// ---- Where on a place. (Before: every thing went to the nearest free spot to ONE fixed point of the place, so his
// things stood in a row at the edge of his land, shoulder to shoulder, and the rest of it stayed empty.)
// A part of an open place, in his words: "the north side of my land", "the south-east corner", "the middle".
// Returns [x, z] with -1, 0 or 1 each (west/east, north/south), or null when he named no part.
// On his own land "front" is the side by the square (west) and "back" the far side (east).
export function partOf(text, own = false) {
  const t = String(text ?? '').toLowerCase();
  let x = /\b(west|left)\b/.test(t) ? -1 : /\b(east|right)\b/.test(t) ? 1 : 0;
  let z = /\bnorth\b/.test(t) ? -1 : /\bsouth\b/.test(t) ? 1 : 0;
  if (own) { if (!x && /\bfront\b/.test(t)) x = -1; if (!x && /\b(back|far (side|end)|behind)\b/.test(t)) x = 1; }
  else { if (!z && /\b(back|behind|far (side|end))\b/.test(t)) z = -1; if (!z && /\bfront\b/.test(t)) z = 1; }
  if (!x && !z && !/\b(middle|centre|center|heart)\b/.test(t)) return null;
  return [x, z];
}
export const partName = ([x, z]) => (!x && !z ? 'the middle' : x && z ? `the ${z < 0 ? 'north' : 'south'}-${x < 0 ? 'west' : 'east'} corner` : `the ${z < 0 ? 'north' : z > 0 ? 'south' : x < 0 ? 'west' : 'east'} side`);
const PLOT_W = PLOT.x1 - PLOT.x0, PLOT_D = PLOT.z1 - PLOT.z0;
// The part of his land a thing stands on ([x, z] as above).
export const plotPartAt = (x, z) => [x < PLOT.x0 + PLOT_W / 3 ? -1 : x > PLOT.x1 - PLOT_W / 3 ? 1 : 0, z < PLOT.z0 + PLOT_D / 3 ? -1 : z > PLOT.z1 - PLOT_D / 3 ? 1 : 0];
const onPlot = (o) => o.pos && o.pos[0] - TOWN_X > PLOT.x0 && o.pos[0] - TOWN_X < PLOT.x1 && o.pos[2] > PLOT.z0 && o.pos[2] < PLOT.z1;
// What stands where on his land, and which parts are empty: one or two sentences for him (so he can pick a part).
export function landNote(decor) {
  const mine = outsideThings(decor ?? []).filter(onPlot);
  const count = new Map();
  for (const o of mine) { const k = partName(plotPartAt(o.pos[0] - TOWN_X, o.pos[2])); count.set(k, (count.get(k) ?? 0) + 1); }
  const all = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(partName);
  const empty = all.filter((k) => !count.has(k));
  const short = (k) => k.replace(/^the /, '');
  return `My land is ${PLOT_W} x ${PLOT_D} m. I can name a part of it: the middle, the north, south, east or west side, or a corner (like "outside on the north-east corner of my land"). West is the side by the square. ${mine.length ? `Now ${mine.length} thing${mine.length === 1 ? '' : 's'} of mine stand${mine.length === 1 ? 's' : ''} on it (${[...count].map(([k, n]) => `${n} on ${k}`).join(', ').replace(/on the middle/g, 'in the middle')})${empty.length ? `; still empty: ${empty.slice(0, 5).map(short).join(', ')}` : ''}.` : 'Nothing stands on it yet.'}`;
}
// How much free ground two things want between them out in his world: a lot. (Bas, when they stood 3 to 5 m apart:
// "it's cluttered now still. Why all these things so close together". His world is 144 x 102 m and nearly empty.)
// By his own front door there is only a strip of grass: there a few metres is enough.
const airGap = (a, b, tight = false) => (tight ? Math.min(6, Math.max(1.5, 0.6 * (a + b))) : Math.min(16, Math.max(8, 2 * Math.max(a, b))));
// How far an open place reaches from its middle, east-west and north-south: things spread over all of it.
const OPEN_REACH = { north: [45, 9], south: [40, 7], west: [7, 28], east: [6, 28], park: [14, 14], street: [7, 2.5] };
// The rim of his world is no place for a thing: what it costs to stand within 8 m of it.
const rimCost = (x, z) => Math.max(0, 8 - Math.min(x - WORLD.x0, WORLD.x1 - x, z - WORLD.z0, WORLD.z1 - z)) * 2;
const SEAT_OUT = /\b(bench|chair|seat|stool|sofa|couch|swing|hammock|deck ?chair)\b/i;
const plainName = (t) => String(t ?? '').toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
const headOf = (name) => plainName(name).split(/\s(?:by|for|with|of|in|on|at|next|near|beside|from|under|over)\s/)[0]; // "small wooden bench by the pond" -> "small wooden bench"
// A thing of his out there that these words name ("next to my skating loop", "by the observatory"), or null.
export function ownOutsideNamed(mine, text) {
  const t = plainName(text);
  if (!t) return null;
  const have = mine.filter((o) => o.pos);
  const full = have.filter((o) => plainName(o.name).length > 3 && t.includes(plainName(o.name))).sort((a, b) => b.name.length - a.name.length)[0];
  if (full) return full;
  const m = /\b(?:next to|beside|by|near|at|for|behind|in front of|left of|right of|around|beneath|under)\s+(?:the |my |his )?([a-z][a-z ]{2,50})/.exec(t);
  if (!m) return null;
  const said = m[1].split(' ');
  const hits = have.filter((o) => { const w = headOf(o.name).split(' ').filter((x) => x.length > 3); return w.length && said.includes(w.at(-1)); });
  return hits.length === 1 ? hits[0] : null;
}
// What the name of a new thing says about its place: "a shelter by the skating loop", "a bench by the pond".
const nameClue = (name) => /\b(?:next to|beside|by|near|at|for|behind|in front of|around)\s+(?:the |my |his )?[a-z][a-z ]{2,50}$/i.exec(plainName(name))?.[0] ?? '';
// A place outside. A plain "outside" is his own land: the game finds a free place with air around it, small things
// near the square (where everyone sees them) and big ones further back, so they do not hide each other. He can name a
// part of his land, a place of his world (and a side or a part of it), or one of his own things to stand next to. The
// thing goes as close to what he said as it fits, on the ground as it is there (on a hill he made it stands on the
// slope), and never shoulder to shoulder in a row. When it does not fit he hears why, and what would.
function placeOutside(decor, spec, parts, atMs, now, moving = false) {
  const mine = outsideThings(decor);
  if (mine.length >= MAX_OUTSIDE) return { failed: `there are ${mine.length} things of mine outside, and that is enough. I take one back inside or put one in my chest first`, hinted: true };
  const metres = Number(spec.metres) > 0 ? Math.min(Math.max(BUILD_MAX.w, BUILD_MAX.h), Math.max(0.3, Number(spec.metres))) : null; // how big he wants it: its longest side
  const scale = spec.keepScale && Number(spec.scale) > 0 ? spec.scale : fit(parts, 'outside', metres ? { metres } : {});
  const [hw, hd] = halfFoot(parts, scale);
  let words = String(spec.where ?? '');
  let spot = buildPlace(words);
  // He named no real place ("outside", "on my field"), and the name of the new thing does: "a bench by the pond" goes to the pond.
  const plain = !moving && (!spot || spot.key === 'plot') && !partOf(spot ? words.replace(spot.words, '') : words, true) && !ownOutsideNamed(mine, words);
  const clue = plain ? nameClue(spec.name) : '';
  let buddy = ownOutsideNamed(mine, words) ?? (clue ? ownOutsideNamed(mine, clue) : null);
  if (!buddy && clue && buildPlace(clue) && worldWhere(clue)) { words = `outside ${clue}`; spot = buildPlace(clue); }
  if (buddy) spot = BUILD_PLACES.find((p) => p.key === buddy.spot) ?? null;
  if (spot?.needs && Array.isArray(spec.worldOpen) && !spec.worldOpen.includes(spot.needs)) return { failed: `I do not know the way to that place yet (${spot.name}). I pick a place I know: ${outsidePlaces(spec.worldOpen).join(', ')}`, hinted: true };
  const others = mine.filter((o) => o.pos).map((o) => ({ ...rectAt(footOf(o), o.pos[0] - TOWN_X, o.pos[2], o.rotY), name: o.name, id: o.id }));
  const inWay = (x, z, a = hw, b = hd) => buildProblem(x - a, x + a, z - b, z + b) ?? (() => { const o = others.find((r) => x - a < r.x1 + 0.6 && x + a + 0.6 > r.x0 && z - b < r.z1 + 0.6 && z + b + 0.6 > r.z0); return o ? `my ${o.name} stands there` : null; })();
  const entry = (x, z, label, rotY) => ({
    id: `d${now.toString(36)}${decor.length}${rid()}`, name: spec.name, why: spec.why, project: spec.project, song: spec.song ?? null,
    uses: moving ? spec.uses : storedUses(spec.uses), tool: spec.tool ?? null, zone: 'outside', slot: null, free: true, kind: 'outside', spot: spot?.key ?? 'plot', ...(metres ? { metres } : {}),
    label, pos: [r3(TOWN_X + x), r3(Math.min(...[[0, 0], [-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]].map(([a, b]) => groundAt(x + a, z + b)))), r3(z)], rotY, scale, parts,
    stand: [0.3, -3.9], // he looks out of his window toward it
    at: new Date(atMs + 6000).toISOString(), createdAt: new Date(now).toISOString(),
    ...(!moving && buildMinutes(metres) ? { readyAt: new Date(atMs + 6000 + buildMinutes(metres) * 60_000).toISOString() } : {}), // big: it stands only after he built it
  });
  const pref = spec.prefer && Number.isFinite(spec.prefer.x) && Number.isFinite(spec.prefer.z) ? spec.prefer : null; // a new version of a thing that stood there: the same place when it fits
  if (pref && !inWay(pref.x, pref.z)) return { entry: { ...entry(pref.x, pref.z, pref.label ?? 'outside on my land, beside the square', pref.rotY ?? 0), ...(pref.spot ? { spot: pref.spot } : {}) } };
  // Air around it: how much a place costs because other things of his stand close, or in one line with it.
  const own = Math.max(hw, hd) * 2;
  const gapTo = (x, z, r) => Math.hypot(Math.max(r.x0 - (x + hw), x - hw - r.x1, 0), Math.max(r.z0 - (z + hd), z - hd - r.z1, 0));
  const seed = [...String(spec.name ?? '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  const jitter = (x, z) => (((Math.round(x * 2) * 73 + Math.round(z * 2) * 151 + seed) * 2654435761) % 1000 + 1000) % 1000 / 1000; // (always the same for the same thing and place)
  const tight = spot?.key === 'street';
  const airy = (x, z, skip = null) => {
    let c = jitter(x, z) * 1.2 + rimCost(x, z);
    for (const r of others) {
      if (r === skip) continue;
      const g = gapTo(x, z, r);
      const want = airGap(own, Math.max(r.x1 - r.x0, r.z1 - r.z0), tight);
      if (g < want) c += (want - g) * 3;
      if (g < 14) c += Math.max(0, 1 - Math.min(Math.abs((r.x0 + r.x1) / 2 - x), Math.abs((r.z0 + r.z1) / 2 - z)) / 2) * 2; // in one line with it
    }
    return c;
  };
  const best = (cands, cost) => { let hit = null; for (const [x, z] of cands) { if (inWay(x, z)) continue; const c = cost(x, z); if (!hit || c < hit[2]) hit = [x, z, c]; } return hit; };
  const round = (tx, tz, far, step = 0.5) => { const out = []; for (let dx = -far; dx <= far; dx += step) for (let dz = -far; dz <= far; dz += step) if (Math.hypot(dx, dz) <= far) out.push([tx + dx, tz + dz]); return out; };
  const sizeWords = `about ${Math.round(hw * 20) / 10} x ${Math.round(hd * 20) / 10} m`;
  if (buddy) { // next to a thing of his own: close to it, on the side he said (or where there is room), not against it
    const r = others.find((o) => o.id === buddy.id);
    const [bx, bz] = [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];
    const side = SIDE.find(([re]) => re.test(words.replace(new RegExp(plainName(buddy.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '')))?.[1] ?? null;
    const free = best(round(bx, bz, Math.max(r.x1 - r.x0, r.z1 - r.z0) / 2 + own / 2 + 4), (x, z) => { const g = gapTo(x, z, r); const d = Math.hypot(x - bx, z - bz) || 1; return Math.abs(g - 1.2) * 2 + airy(x, z, r) * 0.15 - (side ? ((x - bx) * side[0] + (z - bz) * side[1]) / d * 2.5 : 0); });
    if (!free) return { failed: `there is no free ground next to my ${buddy.name} for something ${sizeWords}. I pick another place (${outsidePlaces(spec.worldOpen).slice(0, 5).join(', ')}), or make it smaller`, hinted: true };
    return { entry: { ...entry(free[0], free[1], `outside, next to my ${buddy.name}`, buddy.rotY ?? 0), spot: buddy.spot ?? 'plot' } };
  }
  if (!spot || spot.key === 'plot') {
    const part = partOf(spot ? words.replace(spot.words, '') : words, true);
    const cands = [];
    for (let x = PLOT.x0 + hw + 0.6; x <= PLOT.x1 - hw - 0.6; x += 1) for (let z = PLOT.z0 + hd + 0.8; z <= PLOT.z1 - hd - 0.6; z += 1) cands.push([x, z]);
    // no part named: small things near the square, big ones further back, around the middle line of his land
    const [tx, tz] = part ? [PLOT.x0 + PLOT_W * (0.5 + part[0] * 0.33), PLOT.z0 + PLOT_D * (0.5 + part[1] * 0.33)] : [PLOT.x0 + PLOT_W * (own < 1.6 ? 0.22 : own < 3.5 ? 0.45 : 0.68), (PLOT.z0 + PLOT.z1) / 2];
    // (with no part named only how deep it stands counts, and a little that it is not right at the edge: the rest is air)
    const costHere = (x, z) => (part ? Math.hypot(x - tx, z - tz) * 0.7 : Math.abs(x - tx) * 0.35 + Math.max(0, Math.abs(z - tz) - PLOT_D * 0.3) * 0.6) + airy(x, z);
    const free = (part ? best(cands.filter(([x, z]) => { const q = plotPartAt(x, z); return q[0] === part[0] && q[1] === part[1]; }), costHere) : null) ?? best(cands, costHere); // the part he named, as long as anything fits there
    if (!free) return { failed: `there is no room on my land for something ${sizeWords} (my land is ${PLOT_W} x ${r3(PLOT_D)} m). I pick another place outside (${outsidePlaces(spec.worldOpen).slice(1, 6).join(', ')}), or make it smaller`, hinted: true };
    return { entry: { ...entry(free[0], free[1], `outside on my land, ${part ? partName(plotPartAt(free[0], free[1])) : 'beside the square'}`, Math.PI), spot: 'plot' } };
  }
  // the place he named: beside it when it is something that stands there (the pond, the library), on the side he said;
  // on open ground (a field, the meadow, the street) around its middle, or in the part of it he said
  const rest = words.replace(spot.words, '');
  const open = !spot.half[0];
  const [rx, rz] = OPEN_REACH[spot.key] ?? [12, 12];
  let tx, tz;
  if (open) {
    const part = partOf(rest);
    // no part named: around the middle, each thing a little off it in its own way (always the same for the same thing), so a long field does not get one long row
    const off = part || spot.key === 'street' ? [0, 0] : [(jitter(1, 2) * 2 - 1) * (rx > rz ? 0.15 : 0.6) * rx, (jitter(3, 5) * 2 - 1) * (rz > rx ? 0.15 : 0.6) * rz];
    tx = spot.at[0] + (part?.[0] ?? 0) * rx * 0.6 + off[0];
    tz = spot.at[1] + (spot.key === 'street' ? 0 : (part?.[1] ?? 0) * rz * 0.6) + off[1];
  }
  else {
    const side = SIDE.find(([re]) => re.test(rest))?.[1] ?? spot.side ?? [0, 1];
    tx = spot.at[0] + side[0] * (spot.half[0] + hw + 1);
    tz = spot.at[1] + side[1] * (spot.half[1] + hd + 1);
  }
  // open ground: anywhere in the place, the middle a little rather than its ends; beside something: near that side of it
  const all = open ? (() => { const out = []; const step = Math.max(rx, rz) > 15 ? 1 : 0.5; for (let dx = -rx; dx <= rx; dx += step) for (let dz = -rz; dz <= rz; dz += step) out.push([spot.at[0] + dx, spot.at[1] + dz]); return out; })() : round(tx, tz, 16);
  const cost = (x, z) => (open ? Math.hypot((x - tx) / rx, (z - tz) / rz) * (spot.key === 'street' ? 2 : 4) : Math.hypot(x - tx, z - tz) * 0.5) + airy(x, z);
  // ("in front of my house" is the grass by his own front door: only what is too big for it goes further along the street)
  const free = best(all, cost) ?? (open ? best(round(tx, tz, 18), cost) : null);
  if (!free) {
    const near = (a, b, far) => round(tx, tz, far).some(([x, z]) => !inWay(x, z, a, b));
    const k = [0.75, 0.55, 0.4, 0.28, 0.18].find((f) => near(hw * f, hd * f, 8));
    const why = inWay(tx, tz) ?? 'there is not enough free ground';
    return { failed: `it does not fit ${spot.name}: it is ${sizeWords}, and ${why}. ${k ? `Something up to about ${Math.floor(Math.max(hw, hd) * 2 * k * 2) / 2} m wide fits there` : 'Nothing fits there'}. I pick another place (${outsidePlaces(spec.worldOpen).filter((n) => n !== spot.name).slice(0, 5).join(', ')}), or make it smaller`, hinted: true };
  }
  // a seat by something to look at (the pond, the willow, the green stone, the square) is turned to face it
  let rotY = spot.key === 'lina' ? Math.PI : 0;
  if (SEAT_OUT.test(String(spec.name ?? '')) && ['pond', 'willow', 'stone', 'square'].includes(spot.key)) {
    const [dx, dz] = [spot.at[0] - free[0], spot.at[1] - free[1]];
    const turned = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? Math.PI / 2 : -Math.PI / 2) : dz > 0 ? 0 : Math.PI;
    if (Math.abs(Math.sin(turned)) < 0.5 || !inWay(free[0], free[1], hd, hw)) rotY = turned; // (a quarter turn swaps its sides: only when it still fits)
  }
  return { entry: entry(free[0], free[1], `outside, ${spot.name}`, rotY) };
}
// The things on his walls that hang in a tight heap get air: each goes to the nearest place on its wall with free wall
// around it (the other wall when its own has none). A shelf that carries things stays. Returns [{ name, from, to }].
export function arrangeWalls(decor, now = Date.now()) {
  const moved = [];
  const sideOfThing = (o) => o.side ?? ZONES[o.zone]?.side;
  const carries = (o) => decor.some((x) => x.base === o.id || String(x.base ?? '').startsWith(`${o.id}#`));
  for (const side of ['left', 'back']) {
    const things = decor.filter((o) => o.kind === 'wall' && !o.image && o.parts?.length && o.pos && sideOfThing(o) === side);
    const rect = (o) => { const [hw, hh] = halfWall(o.parts, o.scale || 1); const a = side === 'back' ? o.pos[0] : o.pos[2]; return { a0: a - hw, a1: a + hw, y0: o.pos[1] - hh, y1: o.pos[1] + hh }; };
    const gap = (p, q) => Math.hypot(Math.max(q.a0 - p.a1, p.a0 - q.a1, 0), Math.max(q.y0 - p.y1, p.y0 - q.y1, 0));
    const tight = things.filter((o) => things.some((x) => x !== o && gap(rect(o), rect(x)) < 0.2));
    if (tight.length < 3) continue; // two things side by side is no heap
    const area = (o) => { const r = rect(o); return (r.a1 - r.a0) * (r.y1 - r.y0); };
    const loose = tight.filter((o) => !carries(o)).sort((a, b) => area(b) - area(a));
    const kept = decor.filter((o) => !loose.includes(o));
    for (const e of loose) {
      const copy = () => e.parts.map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...p.rot] }));
      const spec = { ...e, air: true, keepScale: true };
      let r = placeWall(kept, spec, copy(), side, [side === 'back' ? e.pos[0] : e.pos[2], e.pos[1]], now, now, true);
      if (r.failed) r = placeWall(kept, spec, copy(), side === 'back' ? 'left' : 'back', null, now, now, true);
      if (!r.failed && Math.hypot(r.entry.pos[0] - e.pos[0], r.entry.pos[1] - e.pos[1], r.entry.pos[2] - e.pos[2]) > 0.1) {
        moved.push({ name: e.name, from: e.label, to: r.entry.label });
        Object.assign(e, { pos: r.entry.pos, label: r.entry.label, side: r.entry.side, rotY: r.entry.rotY, stand: r.entry.stand, zone: r.entry.zone, movedAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString() });
      }
      kept.push(e);
    }
  }
  return moved;
}
// All his things outside, put in good places in one go (Bas asked for it once: they stood in rows at one edge).
// Each keeps the place of his world he chose (his land, a field, the pond), and there it gets a free spot with air around
// it. A thing whose name says where it belongs goes there ("a bench by the pond", "a shelter by the skating loop").
// `special(e)` may give a where for one thing. Returns [{ name, from, to }] for what moved.
export function arrangeOutside(decor, now = Date.now(), special = () => null) {
  const mine = outsideThings(decor).filter((o) => o.pos && o.parts?.length && !o.image);
  const size = (o) => Math.max(...footOf(o)) * 2;
  const rectOfThing = (o) => rectAt(footOf(o), o.pos[0] - TOWN_X, o.pos[2], o.rotY);
  const gapOf = (a, b) => { const p = rectOfThing(a), q = rectOfThing(b); return Math.hypot(Math.max(q.x0 - p.x1, p.x0 - q.x1, 0), Math.max(q.z0 - p.z1, p.z0 - q.z1, 0)); };
  const buildProblemOf = (o) => { const r = rectOfThing(o); return buildProblem(r.x0, r.x1, r.z0, r.z1); };
  const buddyOf = (o) => { const c = nameClue(o.name); return c ? ownOutsideNamed(mine.filter((x) => x !== o), c) : null; };
  // big things first (the small ones find their place around them), and a thing that belongs to another one after it
  const order = [...mine].sort((a, b) => size(b) - size(a));
  for (const o of [...order]) { const b = buddyOf(o); if (b && order.indexOf(b) > order.indexOf(o)) { order.splice(order.indexOf(o), 1); order.splice(order.indexOf(b) + 1, 0, o); } }
  // Which places need it: one where things stand too close, in a row, or where something must not stand. The others stay as they are.
  const elsewhere = (e) => { const b = buddyOf(e); const c = nameClue(e.name); return Boolean((b && gapOf(e, b) > 4) || (!b && c && buildPlace(c) && worldWhere(c) && buildPlace(c).key !== e.spot)); };
  const untidy = new Set();
  for (const e of mine) {
    const crowded = mine.some((o) => o !== e && buddyOf(e) !== o && buddyOf(o) !== e && gapOf(e, o) < airGap(size(e), size(o), e.spot === 'street') * 0.6); // (what belongs together may stand together)
    const atRim = rimCost(e.pos[0] - TOWN_X, e.pos[2]) > 5; // within a few metres of where his world ends
    const inRow = mine.filter((o) => o !== e && o.spot === e.spot && (Math.abs(o.pos[0] - e.pos[0]) < 1.2 || Math.abs(o.pos[2] - e.pos[2]) < 1.2) && gapOf(e, o) < 12).length >= 2;
    if (crowded || inRow || atRim || special(e) || buildProblemOf(e) || (e.spot === 'street' && Math.abs(e.pos[0] - TOWN_X) > 8)) untidy.add(e.spot ?? 'plot');
  }
  const rest = decor.filter((o) => !mine.includes(o));
  const placed = [];
  const moved = [];
  for (const e of order) {
    const clue = nameClue(e.name);
    const buddy = buddyOf(e);
    const here = BUILD_PLACES.find((p) => p.key === e.spot);
    const sp = special(e);
    if (!sp && !untidy.has(e.spot ?? 'plot') && !elsewhere(e)) { placed.push(e); continue; } // it stands well where it is
    const where = sp ?? (buddy && placed.includes(buddy) ? `outside next to my ${buddy.name}` : clue && buildPlace(clue) && worldWhere(clue) ? `outside ${clue}` : here && here.key !== 'plot' ? `outside ${here.name}` : 'outside');
    const copy = e.parts.map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...p.rot] }));
    let r = placeOutside([...rest, ...placed], { ...e, where, prefer: null, keepScale: true }, copy, now, now, true);
    if (r.failed && where !== 'outside') r = placeOutside([...rest, ...placed], { ...e, where: 'outside', prefer: null, keepScale: true }, copy, now, now, true);
    if (!r.failed && Math.hypot(r.entry.pos[0] - e.pos[0], r.entry.pos[2] - e.pos[2]) > 0.3) {
      moved.push({ name: e.name, from: e.label, to: r.entry.label });
      Object.assign(e, { pos: r.entry.pos, label: r.entry.label, ...(r.entry.spot !== e.spot ? { rotY: r.entry.rotY } : {}), spot: r.entry.spot, movedAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString() });
    }
    placed.push(e);
  }
  return moved;
}
function placeWhereRaw(decor, spec, parts, want, atMs, now) {
  if (want === 'outside' || isOutside(spec.where)) return placeOutside(decor, spec, parts, atMs, now); // before the room's own words: "outside in front of the library" is not the front of his room
  if (spec.ceiling === true || /\b(ceiling|roof)\b/i.test(String(spec.where ?? ''))) return placeCeiling(decor, spec, parts, atMs, now);
  const cloth = !want || ZONES[want]?.kind === 'surface' ? coverHost(decor, spec) : null; // a blanket is spread over the bed, a tablecloth over a table: fitted to it
  if (cloth) return placeCover(decor, spec, parts, cloth, atMs, now);
  // "next to" something on the floor: the nearest free side of it
  if (spec.next_to && num2(spec.x) === null && !spec.on && !spec.wall) {
    const [hw, hd] = halfFoot(parts, 1);
    const t = nextToSpot(decor, spec, null, hw * 2, hd * 2);
    if (!t.failed) {
      let last = null;
      for (const [ax, az] of t.alts) {
        const r = placeWhereRaw(decor, { ...spec, next_to: undefined, x: ax, z: az }, parts.map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...p.rot] })), null, atMs, now);
        if (r?.entry) return r;
        last ??= r;
      }
      if (last) return last;
    }
  }
  // A thing that stands on the floor does not hang on a wall: "by the window" means on the floor in front of it.
  if (want && ZONES[want]?.kind === 'floor' && sideOf(spec.wall) && num2(spec.x) === null && num2(spec.z) === null) {
    spec = { ...spec, wall: undefined, along: undefined, height: undefined };
  }
  // Something he works at with his hands (a stove, a table, a planter) cannot hang high on a wall: it stands on the floor
  // against that wall instead, within arm's length. (His first stove hung at 2.9 m, where he could never bake.)
  const wantsWall = sideOf(spec.wall) || (want && ZONES[want]?.kind === 'wall' && !ZONES[want].prints) || num2(spec.height) !== null;
  if (handsOn(spec) && wantsWall) {
    const side = sideOf(spec.wall) ?? (want && ZONES[want]?.side === 'left' ? 'left' : 'back');
    const along = num2(spec.along) ?? 0;
    spec = { ...spec, wall: undefined, along: undefined, height: undefined, x: side === 'back' ? along : -4.4, z: side === 'back' ? -4.4 : along };
    want = null;
  }
  if (spec.wall && !sideOf(spec.wall) && decor.some((d) => !d.image && d.name.toLowerCase() === String(spec.wall).toLowerCase().trim())) {
    spec = { ...spec, on: spec.wall, wall: undefined, along: undefined, height: undefined }; // "wall: my shelf" means on the shelf
  }
  if (spec.wall && !sideOf(spec.wall)) {
    // There is no wall to hang things on at the right or the front of the room. What he means is a thing that stands against that side: on the floor.
    if (/right|front/i.test(String(spec.wall))) {
      const right = /right/i.test(String(spec.wall));
      spec = { ...spec, wall: undefined, along: undefined, height: undefined, x: right ? 4.5 : num2(spec.along) ?? 0, z: right ? num2(spec.along) ?? 0 : 4.5 };
    } else return { failed: `"${str(spec.wall, 20)}" is not a wall he can hang things on: only the back wall (with the window) and the left wall` };
  }
  const x = num2(spec.x);
  const z = num2(spec.z);
  const wallSide = sideOf(spec.wall) ?? (want && ZONES[want].kind === 'wall' && !ZONES[want].prints ? (ZONES[want].side === 'left' ? 'left' : 'back') : null);
  if (wallSide || num2(spec.along) !== null || num2(spec.height) !== null) {
    const side = wallSide ?? 'back';
    const slot = want && ZONES[want].kind === 'wall' ? ZONES[want].slots[0] : null;
    const along = num2(spec.along) ?? (slot ? (side === 'back' ? slot[0] : slot[2]) : null);
    let height = num2(spec.height) ?? (slot ? slot[1] : null);
    if (holdsThings(spec)) height = Math.min(height ?? 1.7, WALL_SHELF_TOP); // a shelf hangs at a normal shelf height (he stretches for it), not up near the ceiling
    return hangOnWall(decor, spec, parts, side, along !== null || height !== null ? [along ?? 0, height ?? 2.6] : null, atMs, now);
  }
  const onWhat = spec.on || (want && ZONES[want].kind === 'surface' ? Object.entries(ZONE_BASE).find(([k]) => k === want)?.[1] ?? 'desk' : '');
  if (onWhat) {
    const base = findBase(decor, onWhat, spec);
    if (!base) return { failed: `he cannot put anything on "${str(onWhat, 40)}": the desk, piano, bed, a thing he made on the floor, or a shelf on the wall (a wall thing with flat boards) will do` };
    const r = placeOn(decor, spec, parts, base, x !== null && z !== null ? { x, z } : null, atMs, now);
    if (r.failed && (r.tooBig || r.tooHigh)) { // too big for every top, or the top is out of his reach: it stands on the floor next to it (never shrunk to a toy, never lost)
      const f = placeFloor(decor, { ...spec, on: undefined }, parts, null, [(base.x0 + base.x1) / 2, (base.z0 + base.z1) / 2], atMs, now);
      if (f.entry) return { ...f, warn: `${r.failed.split('. I put it')[0]}, so it stands on the floor near it. ${r.tooHigh ? 'For a top it needs one within my reach: the desk, or a shelf or table I build' : 'For a top it has to be smaller, or the top bigger'}` };
    }
    return r;
  }
  const anchor = x !== null && z !== null ? [x, z] : want && ZONES[want].kind === 'floor' && ZONES[want].slots[0] ? [ZONES[want].slots[0][0], ZONES[want].slots[0][2]] : Array.isArray(spec.near_xz) ? spec.near_xz.map(Number) : [0, 0]; // near_xz: the good spot the game found (placement.js)
  return placeFloor(decor, spec, parts, x !== null && z !== null ? { x, z } : null, anchor, atMs, now);
}


// ---- Hanging pictures like a person would: in a row at eye height, next to the ones already there, or centered above a piece of furniture.
const HANG_Y = 2.7;
const HANG_GAP = 0.3;
const PIC_GAP = 0.25; // pictures never hang closer to each other than this
function hangSpot(decor, side, hw, hh) {
  const obs = wallObstacles(decor, side);
  const ok = (a, y) => { const r = { a0: a - hw, a1: a + hw, y0: y - hh, y1: y + hh }; return !wallBlocker(r, obs, 0.15) && !tightAbove(r, obs); };
  const hung = obs.filter((o) => o.hung).sort((p, q) => p.a0 - q.a0);
  const cands = [];
  if (hung.length) {
    const row = hung.map((o) => (o.y0 + o.y1) / 2).sort((p, q) => p - q)[Math.floor(hung.length / 2)]; // the row they hang in
    const mid = (hung[0].a0 + hung[hung.length - 1].a1) / 2;
    const near = [];
    for (const o of hung) near.push([o.a1 + HANG_GAP + hw, row], [o.a0 - HANG_GAP - hw, row]);
    near.sort((p, q) => Math.abs(p[0] - mid) - Math.abs(q[0] - mid));
    cands.push(...near);
  }
  for (const o of obs.filter((x) => x.furn)) cands.push([(o.a0 + o.a1) / 2, Math.max(HANG_Y, o.y1 + FURN_CLEAR + 0.1 + hh)]); // above the desk, the bed, the bookshelf
  for (let k = 0; k <= 38; k++) cands.push([k % 2 ? -Math.ceil(k / 2) * 0.25 : (k / 2) * 0.25, HANG_Y]); // otherwise around the middle of the wall
  const c = cands.find(([a, y]) => ok(a, y));
  return c ? [r3(c[0]), r3(c[1])] : null;
}
const wallCount = (decor, side) => decor.filter((o) => o.kind === 'wall' && o.image && (o.side ?? ZONES[o.zone]?.side) === side && o.zone !== 'wall_desk').length;
export function hangPicture(decor, pic, side, max, atMs, now = Date.now(), skip = null) {
  const aspect = pic.aspect > 0.2 && pic.aspect < 5 ? pic.aspect : 1.5;
  const [maxW, maxH] = max.wall;
  const w = Math.min(maxW, maxH * aspect);
  const h = w / aspect;
  const rest = decor.filter((o) => o !== skip);
  const sides = side ? [side, side === 'back' ? 'left' : 'back'] : ['back', 'left'].sort((p, q) => wallCount(rest, p) - wallCount(rest, q));
  for (const sd of sides) {
    const spot = hangSpot(rest, sd, w / 2, h / 2);
    if (!spot) continue;
    const [a, y] = spot;
    return {
      zone: 'wall_free', slot: null, free: true, side: sd, kind: 'wall',
      label: `on the ${sd} wall (${sd === 'back' ? 'x' : 'z'} ${a}, height ${y})`,
      pos: sd === 'back' ? [a, y, -4.97] : [-4.97, y, a],
      rotY: sd === 'back' ? 0 : Math.PI / 2,
      size: [r3(w), r3(h)],
      stand: sd === 'back' ? [Math.min(4.5, Math.max(-4.5, a)), -3.7] : [-3.7, Math.min(4.5, Math.max(-4.5, a))],
    };
  }
  return null;
}

// He chose where: honoured, unless it touches something. Close above a shelf or desk is allowed, but he is told.
export function hangAt(decor, pic, side, along, height, max, now = Date.now(), skip = null) {
  const aspect = pic.aspect > 0.2 && pic.aspect < 5 ? pic.aspect : 1.5;
  const [maxW, maxH] = max.wall;
  const w = Math.min(maxW, maxH * aspect);
  const h = w / aspect;
  const sd = side === 'left' || side === 'back' ? side : 'back';
  const obs = wallObstacles(decor.filter((o) => o !== skip), sd);
  const hw = w / 2;
  const hh = h / 2;
  const ta = Math.min(4.9 - hw, Math.max(-4.9 + hw, along ?? 0));
  const th = Math.min(WALL_TOP - hh, Math.max(0.3 + hh, height ?? HANG_Y));
  const hit = (a, y) => obs.find((o) => a - hw < o.a1 + (o.hung ? PIC_GAP : 0.05) && a + hw + (o.hung ? PIC_GAP : 0.05) > o.a0 && y - hh < o.y1 + (o.hung ? PIC_GAP : 0.05) && y + hh + (o.hung ? PIC_GAP : 0.05) > o.y0);
  const free = (a, y) => !wallBlocker({ a0: a - hw, a1: a + hw, y0: y - hh, y1: y + hh }, obs, 0.05) && !hit(a, y);
  let found = free(ta, th) ? [ta, th] : null;
  if (!found) {
    const grid = [];
    for (let a = -4.9 + hw; a <= 4.91 - hw; a += 0.1) for (let y = 0.3 + hh; y <= WALL_TOP - hh; y += 0.1) grid.push([a, y, Math.hypot(a - ta, y - th)]);
    grid.sort((p, q) => p[2] - q[2]);
    found = grid.find(([a, y, dist]) => dist <= 1.2 && free(a, y))?.slice(0, 2) ?? null;
  }
  let far = null;
  if (!found) { // nothing near: the nearest free place anywhere on that wall
    const wanted = wallBlocker({ a0: ta - hw, a1: ta + hw, y0: th - hh, y1: th + hh }, obs, 0.05) ?? 'something';
    const grid = [];
    for (let a = -4.9 + hw; a <= 4.91 - hw; a += 0.1) for (let y = 0.3 + hh; y <= WALL_TOP - hh; y += 0.1) grid.push([a, y, Math.hypot(a - ta, y - th)]);
    grid.sort((p, q) => p[2] - q[2]);
    const g = grid.find(([a, y]) => free(a, y));
    if (!g) return { failed: `there is no free place on the ${sd} wall for something ${r3(w)} x ${r3(h)} m (it would touch ${wanted}). He can use the other wall or make it smaller` };
    found = [g[0], g[1]];
    far = `it did not fit where he asked (it would touch ${wanted}), so it hangs at the nearest free place`;
  }
  const [a, y] = found.map(r3);
  const near = tightAbove({ a0: a - hw, a1: a + hw, y0: y - hh, y1: y + hh }, obs);
  return {
    warn: far ?? (near ? `it hangs close above ${near}: things standing on it would be in front of it` : null),
    moved: Math.hypot(a - ta, y - th) > 0.05,
    place: {
      zone: 'wall_free', slot: null, free: true, side: sd, kind: 'wall',
      label: `on the ${sd} wall (${sd === 'back' ? 'x' : 'z'} ${a}, height ${y})`,
      pos: sd === 'back' ? [a, y, -4.97] : [-4.97, y, a],
      rotY: sd === 'back' ? 0 : Math.PI / 2,
      size: [r3(w), r3(h)],
      stand: sd === 'back' ? [Math.min(4.5, Math.max(-4.5, a)), -3.7] : [-3.7, Math.min(4.5, Math.max(-4.5, a))],
    },
  };
}

// Pictures that were put up one by one in slots hang at all kinds of heights. Hang them again, once, in order.
export function rehangPictures(s, now = new Date().toISOString()) {
  if (s.hungV === 2) return false;
  const pics = (s.decor ?? []).filter((o) => o.kind === 'wall' && o.image && o.zone !== 'wall_desk').sort((p, q) => String(p.createdAt).localeCompare(String(q.createdAt)));
  const rest = (s.decor ?? []).filter((o) => !pics.includes(o));
  const done = [];
  for (const o of pics) {
    const max = o.art ? ART_MAX : PICTURE_MAX;
    const h = hangPicture([...rest, ...done], { aspect: (o.size?.[0] ?? 1.5) / (o.size?.[1] ?? 1) }, o.side ?? ZONES[o.zone]?.side ?? null, max, 0, Date.now());
    if (h) Object.assign(o, { ...h, size: o.size, updatedAt: now });
    done.push(o);
  }
  s.hungV = 2;
  return true;
}

// ---- Moving the furniture. The piece keeps its back against a wall when it is put next to one. Things standing on it go along.
const FURN_WORDS = { piano: /piano|stool/, bookshelf: /book ?shelf|bookcase/, desk: /desk|computer/, bed: /\bbed\b/, plant: /plant/, rug: /\brug\b|carpet/ };
export const furnitureKey = (name) => MOVABLE.find((k) => FURN_WORDS[k].test(String(name).toLowerCase())) ?? null;
const DIRS = { left: [-1, 0], right: [1, 0], back: [0, -1], front: [0, 1] };
const QUARTERS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

// "next to X": X is a piece of furniture or a thing he made on the floor. Returns the center for something w wide and h deep.
function nextToSpot(decor, d, skipKey, w, h, skipEntry = null) {
  const name = str(d.next_to, 60).toLowerCase();
  let a = null;
  let face = [0, 1]; // the way the front of the thing it goes next to points
  const fk = furnitureKey(name);
  if (fk && fk !== skipKey && !FURNITURE[fk].flat) face = frontWorld(fk, placeOf(furnNow, fk).rot, frontsNow);
  if (fk && fk !== skipKey && !FURNITURE[fk].flat) a = furnRects(furnNow, fk).reduce((u, r) => ({ x0: Math.min(u.x0, r.x0), x1: Math.max(u.x1, r.x1), z0: Math.min(u.z0, r.z0), z1: Math.max(u.z1, r.z1) }), { x0: 9, x1: -9, z0: 9, z1: -9 });
  else {
    const o = decor.find((x) => x !== skipEntry && x.kind === 'floor' && !x.image && !x.art && x.pos && (x.name.toLowerCase() === name || x.name.toLowerCase().includes(name) || name.includes(x.name.toLowerCase())));
    if (o) {
      a = rectAt(footOf(o), o.pos[0], o.pos[2], o.rotY);
      face = frontWorld(o.id, o.rotY, frontsNow);
    }
  }
  if (!a) return { failed: `there is nothing standing on the floor called "${name}" to put it next to (furniture or things he made on the floor)` };
  const gap = 0.27; // a little more than the room the game keeps between things, so "next to" really fits
  // A thing that is deeper than the one it goes next to would stick through the wall behind it: it is pushed back into the room, still beside it.
  const inX = (v) => Math.min(EDGE - w / 2, Math.max(-EDGE + w / 2, v));
  const inZ = (v) => Math.min(EDGE - h / 2, Math.max(-EDGE + h / 2, v));
  const spots = {
    left: [a.x0 - gap - w / 2, inZ((a.z0 + a.z1) / 2)],
    right: [a.x1 + gap + w / 2, inZ((a.z0 + a.z1) / 2)],
    back: [inX((a.x0 + a.x1) / 2), a.z0 - gap - h / 2],
    front: [inX((a.x0 + a.x1) / 2), a.z1 + gap + h / 2],
  };
  // side: a side of the thing itself (its front, back, left or right, as if it were a person looking the way its front points), or of the room (toward the left wall...).
  const word = String(d.side ?? '').toLowerCase();
  const sides = ownSides(face);
  const roomWord = /wall|room|window/.test(word) ? (/left/.test(word) ? 'left' : /right/.test(word) ? 'right' : /back|window/.test(word) ? 'back' : 'front') : null;
  const own = ['front', 'back', 'left', 'right'].find((k) => new RegExp(`\\b${k}\\b`).test(word));
  const side = roomWord ?? (own ? sides[own] : null);
  const ownName = (k) => Object.entries(sides).find(([, v]) => v === k)?.[0] ?? k;
  const from = d.from ?? [0, 0];
  const order = side ? [side] : Object.keys(spots).sort((p, q) => Math.hypot(spots[p][0] - from[0], spots[p][1] - from[1]) - Math.hypot(spots[q][0] - from[0], spots[q][1] - from[1]));
  const all = [...order, ...Object.keys(spots).filter((k) => !order.includes(k)).sort((p, q) => Math.hypot(spots[p][0] - from[0], spots[p][1] - from[1]) - Math.hypot(spots[q][0] - from[0], spots[q][1] - from[1]))];
  return { x: r3(spots[order[0]][0]), z: r3(spots[order[0]][1]), alts: all.map((k) => [r3(spots[k][0]), r3(spots[k][1]), k, ownName(k)]) };
}

const f0rects = (key, place) => {
  const rs = FURNITURE[key].rects.map((r) => worldRect(key, place, r));
  return { x0: Math.min(...rs.map((r) => r.x0)), x1: Math.max(...rs.map((r) => r.x1)), z0: Math.min(...rs.map((r) => r.z0)), z1: Math.max(...rs.map((r) => r.z1)) };
};

export function moveFurniture(decor, furn, key, details, atMs, now = Date.now()) {
  const d = details && typeof details === 'object' ? details : {};
  const cur = placeOf(furn, key);
  let nx = null;
  let nz = null;
  if (d.next_to) {
    const me = f0rects(key, cur);
    const t = nextToSpot(decor, { ...d, from: [cur.x, cur.z] }, key, me.x1 - me.x0, me.z1 - me.z0);
    if (t.failed) return t;
    const off = [(me.x0 + me.x1) / 2 - cur.x, (me.z0 + me.z1) / 2 - cur.z]; // place is the pivot, not the center
    let last = null;
    const askedSide = Boolean(String(d.side ?? '').trim()); // he named a side: it goes there or he is told why not, never quietly somewhere else
    for (const [ax, az, k, own] of askedSide ? t.alts.slice(0, 1) : t.alts) {
      const r = moveFurniture(decor, furn, key, { x: ax - off[0], z: az - off[1] }, atMs, now);
      if (!r.failed) return { ...r, label: `${r.label} (on the ${own} of ${furnitureKey(d.next_to) ? FURNITURE[furnitureKey(d.next_to)].n : d.next_to}, toward the ${k} of the room)` };
      last ??= r;
    }
    return { failed: askedSide ? `${last.failed}. There is no room on the ${String(d.side).trim()} side of ${d.next_to}. He can name another side, or leave the side out and the nearest free side is used` : `${last.failed}. Every side of ${d.next_to} is taken or too tight` };
  }
  const x = num2(d.x) ?? nx ?? cur.x + (Math.min(2, Math.max(-2, Number(d.dx) || 0)));
  const z = num2(d.z) ?? nz ?? cur.z + (Math.min(2, Math.max(-2, Number(d.dz) || 0)));
  if (num2(d.x) === null && num2(d.z) === null && nx === null && !d.dx && !d.dz) return { failed: 'he did not say where to move it' };
  const moves = (furn?.moves ?? []).filter((m) => isToday(m, now));
  const recent = moves.length + decor.filter((o) => o.movedAt && isToday(o.movedAt, now)).length + (chestNow?.moves ?? []).filter((m) => isToday(m, now)).length;
  if (recent >= MAX_MOVES_PER_DAY) return { failed: 'he has already moved enough things today' };
  const f = FURNITURE[key];
  const obs = obstacles(decor, null, true, key);
  const rectsAt = (place) => f.rects.map((r) => worldRect(key, place, r));
  const union = (rs) => ({ x0: Math.min(...rs.map((r) => r.x0)), x1: Math.max(...rs.map((r) => r.x1)), z0: Math.min(...rs.map((r) => r.z0)), z1: Math.max(...rs.map((r) => r.z1)) });
  const settle = (px, pz) => {
    let place = { x: Math.min(EDGE, Math.max(-EDGE, px)), z: Math.min(EDGE, Math.max(-EDGE, pz)), rot: cur.rot };
    if (f.flat) return place;
    let u = union(rectsAt(place));
    const gaps = { left: u.x0 + 5, right: 5 - u.x1, back: u.z0 + 5, front: 5 - u.z1 };
    const [wall, gap] = Object.entries(gaps).sort((a, b) => a[1] - b[1])[0];
    if (gap <= 0.9) { // next to a wall: back to the wall, flush
      const want = DIRS[wall];
      place.rot = QUARTERS.find((q) => { const [a, b] = turn(f.back, q); return Math.abs(a - want[0]) < 0.01 && Math.abs(b - want[1]) < 0.01; }) ?? cur.rot;
      u = union(rectsAt(place));
      const g2 = { left: u.x0 + 5, right: 5 - u.x1, back: u.z0 + 5, front: 5 - u.z1 }[wall];
      if (g2 > 0.06) {
        const s = g2 - 0.06; // stay inside the 0.05 the game keeps free along the wall
        if (wall === 'left') place.x -= s;
        if (wall === 'right') place.x += s;
        if (wall === 'back') place.z -= s;
        if (wall === 'front') place.z += s;
      }
    }
    return { x: r3(place.x), z: r3(place.z), rot: place.rot };
  };
  const hits = (place) => (f.flat ? null : rectsAt(place).map((r) => blocker(r, obs)).find(Boolean) ?? null);
  let place = settle(snapTo(x), snapTo(z)); // the tidy spot first
  let hit = hits(place);
  if (hit) {
    place = settle(x, z);
    hit = hits(place);
  }
  let moved = false;
  if (hit) {
    const grid = [];
    for (let gx = -4.9; gx <= 4.91; gx += 0.25) for (let gz = -4.9; gz <= 4.91; gz += 0.25) grid.push([gx, gz, Math.hypot(gx - x, gz - z)]);
    grid.sort((a, b) => a[2] - b[2]);
    for (const [gx, gz, dist] of grid) {
      if (dist > 1.2) break;
      const p = settle(gx, gz);
      if (!hits(p)) {
        place = p;
        hit = null;
        moved = true;
        break;
      }
    }
  }
  if (hit) {
    const spots = fitSpots((gx, gz) => { const p = settle(gx, gz); return hits(p) ? null : p; }, x, z);
    return { failed: `${f.n} does not fit there (it would touch ${hit}), and there is no free place close by.${spots.length ? ` It would fit ${spots.join(' or ')}. He picks one of those, or asks someone for help with ask_for` : ' There is no free place for it anywhere. He can make room by putting something in his chest, or ask for help with ask_for'}` };
  }
  // things on top go along
  const at = new Date(atMs + 6000).toISOString();
  const remap = ([px, pz]) => {
    const [lx, lz] = turn([px - cur.x, pz - cur.z], -cur.rot);
    const [ox, oz] = pivotOf(key);
    return worldPoint(key, place, [lx + ox, lz + oz]);
  };
  for (const o of decor) {
    if (o.kind !== 'surface' || baseKeyOf(o) !== key) continue;
    const [nx, nz] = remap([o.pos[0], o.pos[2]]);
    const [sx, sz] = remap(o.stand);
    o.pos = [nx, o.pos[1], nz];
    o.stand = [sx, sz];
    o.rotY = (o.rotY || 0) + place.rot - cur.rot;
    o.label = `on ${f.n} (x ${nx}, z ${nz})`;
    o.updatedAt = at;
  }
  const off = Math.hypot(place.x - x, place.z - z);
  const warn = !d.next_to && off > 0.5 ? `it stands at x ${place.x}, z ${place.z}, ${r3(off)} m from where I asked, because ${moved ? 'there was no room exactly there' : 'a piece next to a wall goes flush against it'}` : null;
  return { name: f.n.replace(/^the /, ''), warn, label: `at x ${place.x}, z ${place.z}`, furniture: { key, place: { ...place, at, from: { x: cur.x, z: cur.z, rot: cur.rot } }, moves: [...moves, new Date(now).toISOString()] }, moved };
}

// ---- The room is checked like a room with gravity: everything that stands on something really stands on it.
// Whatever went wrong before (a table that moved without its things, a thing that grew bigger than what it stands on,
// something put on a thing that is no table), nothing is left floating. Research on rooms built by language models says the
// same: the model names what belongs where, and code snaps every thing to its support and repairs what does not fit.
const isHolder = (decor, key) => {
  if (FURNITURE[key]) return true;
  const o = decor.find((x) => x.id === String(key ?? '').split('#')[0]);
  return Boolean(o && o.pos && (o.kind === 'wall' ? wallLevels(o).length : o.kind === 'floor' && holdsThings(o) && !purposeProblem(o)));
};
// Things stand at the height of their top (cloth came or went under them, a board moved): only heights change here.
function levelRiders(decor, at = new Date().toISOString()) {
  for (const o of decor) {
    if (o.kind !== 'surface' || !o.pos || o.cover) continue;
    const base = baseByKey(decor, baseKeyOf(o));
    if (base && Math.abs(o.pos[1] - base.y) > 0.004 && Math.abs(o.pos[1] - base.y) < 0.15) { o.pos = [o.pos[0], r3(base.y), o.pos[2]]; o.updatedAt = at; }
  }
}
// Puts right whatever floats or stands on something that cannot hold it. Returns what was put right, in his words (often nothing).
export function settleRoom(decor, now = Date.now()) {
  const fixed = [];
  const at = new Date(now).toISOString();
  for (const o of decor) { // gravity for the thing itself: its lowest point is where it stands (on the floor, on a top, on the ground outside)
    if (!['floor', 'surface', 'outside'].includes(o.kind) || o.image || o.cover || !o.parts?.length) continue;
    const low = lowestOf(o.parts);
    if (!Number.isFinite(low) || Math.abs(low) * (o.scale || 1) < 0.02) continue;
    o.parts = o.parts.map((p) => ({ ...p, pos: [p.pos[0], r3(p.pos[1] - low), p.pos[2]] }));
    o.updatedAt = at;
    if (low > 0) fixed.push(`${o.name} hung ${Math.round(low * (o.scale || 1) * 100) / 100} m in the air, so it stands on the ${o.kind === 'surface' ? 'top' : 'ground'} now`);
  }
  for (const o of decor) { if (liesFlat(o)) o.flat = true; else if (o.flat) delete o.flat; } // for the page: he walks over a rug he made
  for (const o of decor.filter((x) => x.cover && x.pos)) { // cloth first: things stand on it
    const laid = relayCover(decor, o, now);
    if (laid === 'laid') { o.updatedAt = at; fixed.push(`${o.name} lies neatly over ${baseByKey(decor, o.cover)?.n ?? 'it'} again`); }
    if (laid) continue;
    delete o.cover; // what it lay on is gone: it is a loose thing now, and is put somewhere below
    delete o.coverTop;
    o.parts = o.parts.filter((p) => !p.auto);
    delete o.design;
  }
  for (const o of decor.filter((x) => x.kind === 'surface' && x.pos && x.parts?.length && !x.image && !x.cover)) {
    const key = baseKeyOf(o);
    const base = key && isHolder(decor, key) ? baseByKey(decor, key) : null;
    const r = rectAt(footOf(o), o.pos[0], o.pos[2], o.rotY);
    const inside = base && r.x0 >= base.x0 - 0.04 && r.x1 <= base.x1 + 0.04 && r.z0 >= base.z0 - 0.04 && r.z1 <= base.z1 + 0.04;
    if (inside && Math.abs(o.pos[1] - base.y) < 0.012) continue; // it stands where it should
    if (inside && Math.abs(o.pos[1] - base.y) < 0.15) { o.pos = [o.pos[0], r3(base.y), o.pos[2]]; o.updatedAt = at; continue; } // only its height was a little off
    const copy = () => o.parts.map((p) => ({ ...p, size: [...p.size], pos: [...p.pos], rot: [...(p.rot ?? [0, 0, 0])] }));
    const others = decor.filter((x) => x !== o);
    const from = base ? [(base.x0 + base.x1) / 2, (base.z0 + base.z1) / 2] : [o.pos[0], o.pos[2]];
    let got = base ? placeOn(others, { ...o, keep: true, sameSize: true, noAlt: true }, copy(), base, { x: o.pos[0], z: o.pos[2] }, now, now, true) : null;
    let how = got && !got.failed ? 'back' : null;
    if (!how) { // the nearest other top with room where it fits
      const tops = supportsInfo(others).filter((b) => b.key !== base?.key && !b.full && !b.high && b.room > 0 && !/^piano$/.test(b.label)).sort((a, b) => Math.hypot(a.cx - from[0], a.cz - from[1]) - Math.hypot(b.cx - from[0], b.cz - from[1]));
      for (const b of tops) {
        const alt = baseByKey(others, b.key);
        got = alt ? placeOn(others, { ...o, noAlt: true }, copy(), alt, null, now, now, true) : null;
        if (got && !got.failed) { how = 'top'; break; }
      }
    }
    if (!how) { // or the floor close by
      got = placeFloor(others, { ...o }, copy(), null, from, now, now, true);
      if (got && !got.failed) how = 'floor';
    }
    if (!how) continue;
    const n = got.entry;
    const why = !base ? (key ? 'what it stood on cannot hold things' : 'it stood on nothing') : how === 'back' ? 'it was floating beside it' : 'it did not fit there';
    Object.assign(o, { pos: n.pos, base: n.base ?? undefined, kind: n.kind, zone: n.zone, slot: n.slot ?? null, label: n.label, scale: n.scale, rotY: n.rotY, stand: n.stand, parts: n.parts, updatedAt: at });
    if (o.base === undefined) delete o.base;
    fixed.push(`${o.name} now stands ${n.label.replace(/ \(x .*\)$/, '')} (${why})`);
  }
  return fixed;
}
