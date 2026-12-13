// Pip's body: needs and feelings that change every tick, with no model call.
// The five bars (fullness, energy, wonder, joy, calm) live in feelings.js. This adds the drives that push him to do things:
//   creativity  the itch to make something. Grows with time, drops when he makes.
//   curiosity   the itch to find out. Grows with time, drops when he looks something up.
//   boredom     grows when he does the same kind of thing again and again. New kinds of things lower it.
//   loneliness  grows slowly, drops when someone writes or he writes to them, and when he is among people in his
//               village (the square, the shop, the library, the café): nobody has to write for him to feel less alone.
//   tidiness    how tidy his room feels (10 is tidy). Falls when the room fills up, rises when he puts things away.
//   coziness    how much his room feels like his home (0 to 10), from what is in it (coziness() below). Never a must:
//               a bare room gives a small push to make things for it, a cozy one a little calm.
// It also remembers his last 15 moves and last 5 moods, and counts what he did today.
import { turn } from './wording.js';
import { passTime } from './feelings.js';
import { isLamp } from './web/lighting.js';
import { allMisplaced } from './placement.js';

const clamp = (n) => Math.round(Math.max(0, Math.min(10, Number.isFinite(n) ? n : 5)) * 100) / 100;
export const DRIVES = ['creativity', 'curiosity', 'boredom', 'loneliness', 'tidiness'];
export const RECENT_MOVES = 15;
export const RECENT_MOODS = 5;

// What kind of thing each move is. Doing the same kind again and again is what makes him bored.
export const KIND = {
  decorate: 'make', change_thing: 'make', extend_thing: 'make', draw: 'make', make_app: 'make', update_app: 'make', make_clothes: 'make', add_use: 'make', blueprint: 'make', make_move: 'make',
  play_piano: 'music', compose: 'music', record_song: 'music',
  search_web: 'learn', read_book: 'learn', browse: 'learn', find_picture: 'learn', measure: 'learn', check_light: 'learn',
  plant: 'garden', water: 'garden', harvest: 'garden',
  eat: 'food', cook: 'food', buy: 'shop', happened: 'world', go_out: 'outside', came_home: 'outside',
  rest: 'rest',
  write: 'make', write_diary: 'write', tell: 'people', ask_for: 'people', want: 'people', drop_want: 'people', wish_world: 'people', start_hobby: 'learn', look_telescope: 'learn', ask_visitors: 'people', show_in_museum: 'room', make_plaything: 'make', code_weather: 'make', play: 'play', play_game: 'play', build_on: 'make', take_apart: 'room', quiet: 'quiet', dream: 'think', dream_step: 'think', end_dream: 'think', read_shelf: 'outside', build_outside: 'make', make_site: 'make', update_site: 'make', plan_project: 'make', judge_project: 'make', start_project: 'make', work_on_project: 'make', phone: 'room',
  take_photo: 'look', print_photo: 'look', place_picture: 'room', take_down_picture: 'room', take_down_print: 'room',
  move_thing: 'room', remove_decoration: 'room', take_out: 'room', place_tool: 'room', take_tool: 'room', lamp_auto: 'room',
  use: 'play', do: 'play', wear: 'clothes', take_off: 'clothes', walk_to: 'walk',
};
export const kindOf = (move) => KIND[move] ?? 'play';

// The day in his own time zone, like 2026-11-15.
export const dayOf = (now = Date.now(), tz = process.env.PIP_TZ || 'Europe/Amsterdam') => new Date(now).toLocaleDateString('en-CA', { timeZone: tz });

export function ensureBody(s, now = Date.now()) {
  s.body ??= {};
  s.body.creativity = clamp(s.body.creativity ?? 5);
  s.body.curiosity = clamp(s.body.curiosity ?? 5);
  s.body.boredom = clamp(s.body.boredom ?? s.boredom ?? 3);
  s.body.loneliness = clamp(s.body.loneliness ?? s.loneliness ?? 2);
  s.body.tidiness = clamp(s.body.tidiness ?? 7);
  s.body.at ??= new Date(now).toISOString();
  s.recent ??= {};
  s.recent.moves = Array.isArray(s.recent.moves) ? s.recent.moves.slice(-RECENT_MOVES) : [];
  s.recent.moods = Array.isArray(s.recent.moods) ? s.recent.moods.slice(-RECENT_MOODS) : [];
  const today = dayOf(now);
  if (s.today?.day !== today) s.today = { day: today, done: {}, tried: {}, kinds: {}, moods: {}, lift: {} };
}

// How full the room feels: things on the floor and on the walls, beyond what feels cosy.
export function clutter(s) {
  const own = (s.decor ?? []).filter((d) => !d.image).length;
  const pics = (s.decor ?? []).filter((d) => d.image).length;
  // a surface with more on it than fits nicely (the desk holds 3) feels messy too: 1.5 for each thing too many
  const on = {};
  for (const d of s.decor ?? []) if (d.kind === 'surface' && d.base) on[d.base] = (on[d.base] ?? 0) + 1;
  const crowded = Object.entries(on).reduce((t, [k, n]) => t + Math.max(0, n - (k === 'desk' ? 2 : 4)), 0); // the desk also holds his computer, keyboard, mug and printer
  return Math.max(0, own - 6) * 0.6 + Math.max(0, pics - 4) * 0.4 + crowded * 1.5;
}

// How much the room feels like home, 0 to 10, from what is really in it. More is not always better: after about 6 things
// it stops rising, and clutter (too many things, see clutter) brings it down again.
//   things he made or hung up (up to 6)     0.6 each
//   variety: something on the floor, on a wall, on a surface, a light, a plant   0.8 each
//   a lamp of his that is on when it is dark   0.6
export function coziness(s, dark = false) {
  const items = (s.decor ?? []).filter((d) => d.pos);
  const own = items.filter((d) => !d.image);
  const kinds = [
    items.some((d) => !d.image && /floor/.test(d.zone ?? d.kind ?? '')),
    items.some((d) => d.image || d.kind === 'wall' || /^wall/.test(d.zone ?? '')),
    items.some((d) => !d.image && (d.kind === 'surface' || /^on_/.test(d.zone ?? ''))),
    own.some((d) => isLamp(d) || (d.parts ?? []).some((p) => p.glow)),
    own.some((d) => /plant|flower|greenhouse|herb|tree|fern|cactus|moss/i.test(d.name)) || (s.garden?.plots ?? []).length > 0,
  ].filter(Boolean).length;
  const lit = dark && own.some((d) => isLamp(d) && d.lit !== false) ? 0.6 : 0;
  const off = Math.min(1.2, allMisplaced(s).length * 0.4); // a thing in a place it does not belong feels a little off
  const v = 1 + Math.min(items.length, 6) * 0.6 + kinds * 0.8 + lit - clutter(s) * 0.5 - off;
  return clamp(v);
}

// Once per tick: the bars from feelings.js, then the drives.
export function tickBody(s, now = Date.now()) {
  ensureBody(s, now);
  passTime(s, now);
  const hours = Math.min(3, Math.max(0, (now - Date.parse(s.body.at)) / 3_600_000));
  const b = s.body;
  b.creativity = clamp(b.creativity + hours * 0.6);
  b.curiosity = clamp(b.curiosity + hours * 0.5);
  b.loneliness = clamp(b.loneliness + hours * 0.15);
  b.boredom = clamp(b.boredom + (sameKindRun(s) >= 3 ? hours * 0.8 : -hours * 0.3));
  b.tidiness = clamp(10 - clutter(s));
  const h = Number(new Date(now).toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: process.env.PIP_TZ || 'Europe/Amsterdam' }));
  b.coziness = coziness(s, h >= 18 || h < 8);
  if (b.coziness >= 7) s.calm = clamp((s.calm ?? 5) + hours * 0.2); // a cozy room settles him a little
  b.at = new Date(now).toISOString();
  s.boredom = b.boredom; // older fields the site and feelings.js still read
  s.loneliness = b.loneliness;
}

// How many of his last moves in a row were the same kind (walks do not count).
export function sameKindRun(s) {
  const list = (s.recent?.moves ?? []).filter((m) => m.kind !== 'walk' && m.kind !== 'rest');
  if (!list.length) return 0;
  const last = list[list.length - 1].kind;
  let n = 0;
  for (let i = list.length - 1; i >= 0 && list[i].kind === last; i--) n++;
  return n;
}

// After each move: remember it, count it, and let it change the drives.
export function noteMove(s, move, { failed = false, mood = null, now = Date.now() } = {}) {
  ensureBody(s, now);
  const kind = kindOf(move);
  s.today.tried[move] = (s.today.tried[move] ?? 0) + 1;
  if (!failed) {
    s.ever ??= {}; // every move he ever did (for the pull towards new things)
    s.ever[move] = (s.ever[move] ?? 0) + 1;
    s.today.done[move] = (s.today.done[move] ?? 0) + 1;
    (s.did ??= {})[move] = new Date(now).toISOString(); // when he last did each move (week.js: what he has not touched for a week)
    s.today.kinds[kind] = (s.today.kinds[kind] ?? 0) + 1;
  }
  s.recent.moves = [...s.recent.moves, { move, kind, at: new Date(now).toISOString(), ...(failed ? { failed: true } : {}) }].slice(-RECENT_MOVES);
  if (mood) s.recent.moods = [...s.recent.moods, mood].slice(-RECENT_MOODS);
  if (failed) return;
  const b = s.body;
  const fresh = !s.recent.moves.slice(0, -1).some((m) => m.kind === kind);
  // (Making used to cost 4 and music 2: after one thing he was told for hours that his hands were quiet, at 68 of 160
  // wake-ups in four days, and he gave it as his reason to make nothing. Now it costs half, and the line asks less.)
  if (kind === 'make') b.creativity = clamp(b.creativity - MAKE_COST);
  if (kind === 'music') b.creativity = clamp(b.creativity - MUSIC_COST);
  if (kind === 'learn') b.curiosity = clamp(b.curiosity - 3);
  if (kind === 'people') b.loneliness = clamp(b.loneliness - 3);
  if (['search_web', 'browse', 'read_book', 'buy', 'check_board'].includes(move)) b.loneliness = clamp(b.loneliness - 0.5); // at the café, the library, the shop or the board there are people around him: he is not alone there
  if (move === 'remove_decoration' || move === 'take_down_picture') b.tidiness = clamp(b.tidiness + 1);
  b.boredom = clamp(b.boredom + (fresh ? -2 : sameKindRun(s) >= 3 ? 1 : 0));
  if (sameKindRun(s) >= 4) s.joy = clamp((s.joy ?? 5) - 0.3); // the same thing again and again feels flat
  if (fresh) s.wonder = clamp((s.wonder ?? 5) + 0.5);
}

// His mood after a tick: the last 5 are kept, so code can see when he is stuck in one mood.
export function noteMood(s, mood, now = Date.now()) {
  ensureBody(s, now);
  if (!mood) return;
  s.recent.moods = [...s.recent.moods, String(mood)].slice(-RECENT_MOODS);
  s.today.moods ??= {};
  s.today.moods[mood] = (s.today.moods[mood] ?? 0) + 1;
}

// Someone wrote to him.
export function heardFrom(s) {
  ensureBody(s);
  s.body.loneliness = clamp(s.body.loneliness - 4);
}

export const MAKE_COST = 2; // what making one thing takes from his itch to make (it comes back at 0.6 an hour)
export const MUSIC_COST = 1;
export const MADE_PLENTY = 2; // at or under this he is told his hands can rest
const level = (v, low, high) => (v >= 7 ? high : v <= 3 ? low : null);
// Short lines for the brain: only what stands out, plus what he keeps repeating.
export function bodyText(s, now = Date.now()) {
  const b = s.body;
  const lines = [
    level(s.energy, 'I am tired', 'I am full of energy'),
    s.fullness <= 2 ? 'I am very hungry: I eat something now (there is always food)' : level(s.fullness, 'I am hungry', null),
    b.creativity <= MADE_PLENTY ? turn('hands', ['I made a lot just now: my hands can rest, unless an idea pulls at me', 'I have made plenty for the moment: no need for more, unless something really asks to be made', 'the urge to make is quiet, after all I made'], now) : b.creativity >= 7 ? 'my hands itch to make something' : null,
    level(b.curiosity, null, 'I want to find something out'),
    level(b.boredom, null, 'I am bored of doing the same things'),
    level(b.loneliness, null, 'I feel a bit lonely'),
    b.tidiness <= 4 ? 'my room feels too full' : null,
    (b.coziness ?? 5) <= 3 ? 'my room feels bare, not quite mine yet' : (b.coziness ?? 5) >= 7 ? 'my room feels cozy, like home' : null,
    level(s.wonder, 'nothing feels new', 'everything feels full of wonder'),
    level(s.joy, 'I feel low', 'I feel happy'),
  ].filter(Boolean);
  const often = Object.entries(s.today?.done ?? {}).filter(([m, n]) => n >= 4 && !['walk_to', 'rest', 'eat'].includes(m)).map(([m, n]) => `I did ${m.replace(/_/g, ' ')} ${n} times today`);
  const moods = s.recent?.moods ?? [];
  const sameMood = moods.length >= 4 && moods.every((m) => m === moods[0]) ? `I have felt ${moods[0]} ${moods.length} times in a row` : null;
  return [...lines, ...often, sameMood].filter(Boolean);
}
