// Wordings that take turns (Bas, idea 6). A line the game says to him in the very same words at every thought ends up in
// his own mouth: he wrote "I finished my plans for today" and "it sits in front of me" day after day, because he read
// them a hundred times. So every fixed line has a few wordings that mean the same, and they take turns: each thought he
// reads another one. The first wording is the one the line always had.
export const TURN_MIN = 8; // about one thought
const hash = (t) => [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
// variants: strings, or functions that make the string. PIP_ONE_WORDING (tests): always the first.
export function turn(key, variants, now = Date.now()) {
  const i = process.env.PIP_ONE_WORDING || variants.length < 2 ? 0 : (Math.floor(now / (TURN_MIN * 60_000)) + hash(key)) % variants.length;
  const v = variants[i];
  return typeof v === 'function' ? v() : v;
}
