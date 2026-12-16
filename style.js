// What Pip builds outside should belong to his village. He designs from plain shapes and colours, and the game helps
// him the way a builder helps: it gives things a size that fits what they are, it keeps a seat where he can sit on it,
// and it builds each part from one of the materials the village is made of (the page draws those like the houses).
// - Sizes: he builds "something big" outside, and with no size named everything was built 4 m: a bench 4 m wide with
//   its seat above his head, a kite of 4 m, a model plane of 4 m.
// - Materials: every part has a "mat" (wood, brick, stone, metal, roof, plaster). He may name it; the game fills in the
//   rest from the colour. Pitch-black walls become dark timber: nothing in the village is a black hole.
import { turnedHalf, MATS } from './decor.js';
import { scaleParts, SEAT_H, WORK_H } from './scale.js';

const r2 = (n) => Math.round(n * 100) / 100;
const bare = (name) => String(name ?? '').replace(/^\s*(a|an|the|my)\s+/i, '');
export { MATS };
export const DEFAULT_OUT_M = 4; // "something big" with no size named, when it is no kind of thing the game knows

// [what it is, smallest, biggest, when he names no size]: its longest side in metres. The first that fits counts.
// Matched on the thing itself, the last word of its name: a "bench by the pond" is a bench, a "kite workshop" is not a kite.
const OUT_SIZE = [
  [/\bkite$/, 0.8, 1.8, 1.3],
  [/\b(bench|sofa|couch)$/, 1.4, 3, 2.2],
  [/\b(chair|stool|pouf)$/, 0.7, 1.3, 1],
  [/\b(table|desk|workbench)$/, 1.2, 3.2, 2],
  [/\b(lantern|bird ?house|bird ?feeder|sign|signpost|mail ?box|letter ?box|sundial|weather ?vane|wind ?chime|flower ?pot|planter|scarecrow)$/, 0.5, 2.4, 1.4],
  [/\b(model|toy|paper) \w+$|\b(model|toy)$/, 0.4, 1.6, 1],
];
const SIT = /\b(bench|sofa|couch|chair|stool|pouf)$/;
const TABLE = /\b(table|desk|workbench)$/;
// The thing itself in a name: "a small wooden bench by the pond" -> "small wooden bench".
export const headOf = (name) => String(name ?? '').toLowerCase().replace(/[_\-]+/g, ' ').replace(/\b(v\d+|\d+)\s*$/, '').split(/\s+(?:with|for|by|in|on|at|near|beside|under|over|of|from|to|that|and its)\s+/)[0].replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();

// How big it is built: { metres, note }. `note` says what the game changed, in his words (null when nothing).
export function outsideMetres(name, metres, big = true) {
  const n = headOf(name);
  const asked = Number(metres) > 0 ? Number(metres) : null;
  const kind = OUT_SIZE.find(([re]) => re.test(n));
  if (!kind) return { metres: asked ?? (big ? DEFAULT_OUT_M : null), note: null };
  const [, lo, hi, usual] = kind;
  if (asked === null) return { metres: usual, note: null };
  const m = Math.min(hi, Math.max(lo, asked));
  return { metres: m, note: m === asked ? null : `at ${r2(asked)} m it would not be something I can use (I am 1.35 m tall), so I built it ${r2(m)} m` };
}

// The box around the parts as they really lie.
function boxOf(parts) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const p of parts ?? []) { const e = turnedHalf(p); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.pos[i] - e[i]); hi[i] = Math.max(hi[i], p.pos[i] + e[i]); } }
  return Number.isFinite(lo[0]) ? { lo, hi, size: hi.map((v, i) => v - lo[i]) } : null;
}
// The height of its seat or table top above its own bottom: the highest thin, wide, flat part.
function topOf(parts, b) {
  const flat = (parts ?? []).filter((p) => { const [x, y, z] = turnedHalf(p); return y * 2 <= 0.15 && x * 2 >= 0.2 && z * 2 >= 0.08 && !(p.rot ?? []).some((r) => Math.abs(r) > 8); });
  const wide = flat.filter((p) => turnedHalf(p)[0] * 2 >= b.size[0] * 0.5 || turnedHalf(p)[2] * 2 >= b.size[2] * 0.5); // the seat itself, not an armrest
  const tops = (wide.length ? wide : flat).map((p) => p.pos[1] + turnedHalf(p)[1] - b.lo[1]);
  const under = tops.filter((t) => t <= b.size[1] * 0.75); // a backrest's top rail is no seat
  return (under.length ? Math.max(...under) : tops.length ? Math.min(...tops) : null);
}
// A seat or a table outside keeps its top where his body fits, however big he builds it. Returns { parts, note }.
export function seatFits(parts, name, metres) {
  const b = boxOf(parts);
  const limit = SIT.test(headOf(name)) ? SEAT_H : TABLE.test(headOf(name)) ? WORK_H : null;
  if (!b || !limit || !(Number(metres) > 0)) return { parts, note: null };
  const k = Number(metres) / Math.max(...b.size);
  const top = topOf(parts, b);
  if (!top || top * k <= limit * 1.15) return { parts, note: null };
  const lifted = parts.map((p) => ({ ...p, pos: [p.pos[0], p.pos[1] - b.lo[1], p.pos[2]] })); // from its own bottom, so the legs shorten and nothing sinks
  return { parts: scaleParts(lifted, 1, limit / (top * k)), note: `its ${limit === SEAT_H ? 'seat' : 'top'} would have been ${r2(top * k)} m high, so I made the legs shorter: it is at ${limit} m now, where I can ${limit === SEAT_H ? 'sit on it' : 'work at it'}` };
}

// ---- materials
const hsl = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};
const hex = (h, s, l) => {
  const f = (n) => { const k = (n + h / 30) % 12; const c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
};
const DARK_TIMBER = '#6a4a34'; // what a pitch-black wall becomes
const DARK_IRON = '#4a4f57';
// What a part is made of, from its colour: brown is wood, grey is stone (thin and dark: iron), pale is plaster.
export function matOf(p) {
  if (MATS.includes(p.mat)) return p.mat;
  const [h, s, l] = hsl(p.color);
  const thin = Math.min(...turnedHalf(p)) * 2 <= 0.05;
  if (s < 0.14) return l < 0.42 ? (thin ? 'metal' : 'stone') : l < 0.78 ? 'stone' : 'plaster';
  if (h >= 36 && h <= 56 && s > 0.5 && l > 0.38 && l < 0.7) return 'metal'; // brass and gold
  if (h >= 12 && h <= 50) return l < 0.66 && s < 0.72 ? 'wood' : 'plaster';
  if ((h < 12 || h > 345) && s < 0.62 && l > 0.22 && l < 0.5 && !thin) return 'brick';
  return 'plaster'; // painted
}
// One part in the village's way: a material, and a colour that is no black hole and no neon. Glowing parts stay as they are.
export function villagePart(p) {
  if (p.glow || !/^#[0-9a-fA-F]{6}$/.test(String(p.color))) return p;
  let [h, s, l] = hsl(p.color);
  let color = p.color;
  let mat = MATS.includes(p.mat) ? p.mat : null;
  if (l < 0.16 && s < 0.35) { // near black
    const thin = Math.min(...turnedHalf(p)) * 2 <= 0.05;
    mat ??= thin ? 'metal' : 'wood';
    color = mat === 'metal' ? DARK_IRON : mat === 'wood' ? DARK_TIMBER : hex(h, s, 0.24);
  } else if (s > 0.78 || l < 0.26) {
    s = Math.min(s, 0.78); l = Math.max(l, 0.26);
    color = hex(h, s, l);
  }
  return { ...p, color, mat: mat ?? matOf({ ...p, color }) };
}
export const villageStyle = (parts) => (parts ?? []).map(villagePart);

// Everything the game does for a new thing outside: { parts, metres, notes }.
export function villageFit(parts, { name = '', metres = null, big = true } = {}) {
  const size = outsideMetres(name, metres, big);
  const seat = seatFits(parts, name, size.metres);
  return { parts: villageStyle(seat.parts), metres: size.metres, notes: [size.note, seat.note].filter(Boolean) };
}

// What already stands outside is brought into line once (marked `village`): size, seat, materials. Returns what changed
// for him to hear, in his words (sizes only: the materials he sees for himself).
export function fitVillage(decor) {
  const said = [];
  for (const o of decor ?? []) {
    if (o.kind !== 'outside' || o.image || o.village || !o.parts?.length) continue;
    const b = boxOf(o.parts);
    const now = b ? Math.max(...b.size) * (o.scale || 1) : null;
    const size = outsideMetres(o.name, Number(o.metres) === DEFAULT_OUT_M ? null : now, false); // 4 m was the size for everything when he named none: then the usual size of such a thing
    if (now && size.metres && Math.abs(size.metres - now) > 0.05 && outsideMetres(o.name, null, false).metres) { // (only a kind of thing the game knows a size for)
      o.scale = Math.floor(((o.scale || 1) * size.metres * 1000) / now) / 1000;
      o.metres = size.metres;
      said.push(`my ${bare(o.name)} was ${r2(now)} m, far too big to use, so it is ${r2(size.metres)} m now`);
    }
    const seat = seatFits(o.parts, o.name, b ? Math.max(...b.size) * (o.scale || 1) : null);
    o.parts = villageStyle(seat.parts);
    if (seat.note) said.push(`my ${bare(o.name)}: ${seat.note}`);
    o.village = 1;
  }
  return said;
}

// For the maker, when the thing is for outside.
export const VILLAGE_NOTE = `THIS STANDS OUTSIDE, IN MY VILLAGE. I build it so it belongs there.
- The village is made of red and brown brick, pale plaster, wooden planks, grey stone, dark iron and orange roof tiles, in warm, faded colours. No pure black and no neon: a dark wall is dark brown timber, a bright thing is a painted one.
- Each part may say what it is made of: "mat": "wood", "brick", "stone", "metal", "roof" or "plaster". The game builds it from that, like the houses. (No mat: the game picks one from the colour.)
- Real sizes. I am 1.35 m tall. A seat is 0.6 m high, a table top 0.95 m, a door for me 1.6 m, a lamp post 3 m. "metres" is its longest side: a bench about 2 m, a kite about 1.3 m, a hut 3 to 5 m, a tower more.
- Something with walls is a small building: walls, a roof that sticks out a little (mat "roof"), a door and a window. A thing stands on the ground on feet, legs or a base: nothing hangs in the air.`;
