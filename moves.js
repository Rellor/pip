// Every move Pip can make, with its rules in code. The brain never sees rules: it sees only the 6 to 10 moves
// that make sense right now (availableMoves), each with one short line.
//
// A move: { name, line(s), when(s), score(s), maker }
//   line   one short line in his words, with the details it takes
//   when   true when the move can really work now (tools, limits, things in the room)
//   score  how much he would like it now (needs and drives). Repetition lowers it in availableMoves.
//   maker  true when a separate maker call fills in the details (things he designs). The brain only says what.
import { dayLimits } from './limits.js';
import { missingTool, NEEDS } from './tools.js';
import { kitchenIn } from './food.js';
import { hasTelescope, inView, viewWords, LOOKS_PER_DAY } from './telescope.js';
import { supportsInfo, onDeskGear, roomThings, roomHasPlenty, roomIsFull } from './decor.js';
import { allMisplaced } from './placement.js';
import { notHungry as notHungryReason } from './feelings.js';
import { plantState, WATER_AGAIN_H, SLOTS_PER_GREENHOUSE, isGreenhouse } from './web/gardening.js';
import { kindOf } from './body.js';
import { noveltyBoost, untriedNow, nudgeNow, yesMoves, roomIsDark, needLampSpots, storageFull, darkLampOff } from './growth.js';
import { restingMove, tiredOf } from './loops.js';
import { canBrowse, interests, HOBBY_AT } from './curiosity.js';
// The small free step ("do") was his way out: 7 to 22 times a day, more than any real move ("a quiet moment by the
// window"). It makes nothing and changes nothing. Three of his last six moves were that: it is off his list until he has
// done other things. (Taken away, not forbidden in words: a small model follows its list better than a rule.)
export const DO_LOOK = 6;
export const DO_MAX = 3;
export const doRests = (s) => (s.recent?.moves ?? []).slice(-DO_LOOK).filter((m) => m.move === 'do').length >= DO_MAX;
import { canAskVisitors, unreadShelf, pieceWords } from './guests.js';
import { showable, carriedToday } from './museum.js';
import { canBuildOn } from './sittings.js';
import { bigDream } from './dream.js';
import { takeable, unlikedFirst } from './views.js';
import { playthings, madeToday, PLAYTHINGS_PER_DAY } from './play.js';
import { needsIce, needsWater, iceHolds, iceWord, CODES_PER_DAY } from './weather.js';
import { shopLine, shopOpen, wantsToBuy, canTake, CATALOGUE } from './shop.js';
import { goOptions, goLine, wantsOut, gearWish, canGo } from './world.js';
import { boardNotes, boardCalls } from './board.js';
import { landToday, LAND_PER_DAY } from './land.js';
import { lying, openNotes } from './strangers.js';
import { lampsOf, lampName, lampNow } from './web/lights.js';
import { missingForProject, workStep } from './projects.js';
import { hasTool } from './tools.js';
import { isToday } from './days.js';
import { headRests as resting } from './models.js';
import { canStartHobby, hobbyIdeas } from './curiosity.js';
import { ideaWords, writtenToday, WRITE_PER_DAY } from './forms.js';
// Each making move names a few of the many forms it can take (forms.js): the ones he used least, different every half hour.
const maybe = (s, move, n, room = 120, k = 3) => { const w = ideaWords(s, move, n, k, room); return w ? ` This time maybe ${w}.` : ''; };

export const MIN_MOVES = 6;
// The short list (Bas, idea 5). A small model picks from the top of what it is shown: with sixteen moves in front of him
// he took the same four, and "do" 565 times. So he sees about eight: what he needs, what he wants most, and the rest
// drawn by lot, where a move he hardly ever did or has not seen on his list for a while has the better chance.
export const SHORT_MENU = 8;
export const SHORT_MAX = 11; // needs can make it a little longer, never longer than this
const SHORT_TOP = 2; // what he wants most right now always stays
const SHORT_MAKING = 2; // ways to make something that are always on it (when his head for designs is fresh)
const MAKING = ['decorate', 'draw', 'record_song', 'make_app', 'make_clothes', 'write', 'build_outside', 'paint_wall', 'print_thing', 'make_plaything', 'shape_land', 'cook', 'take_photo', 'code_weather', 'make_site', 'update_site', 'update_app', 'change_thing', 'revise_song'];
const IN_THE_MIDDLE = ['plan_project', 'work_on_project', 'judge_project', 'build_on'];
// How much a move's turn has come: rare in his whole life, and not seen on his list for a while.
const agoOf = (s, name) => Math.min(12, (s.menu?.n ?? 0) - (s.menu?.last?.[name] ?? -12)); // thoughts since it was on his list
const turnOf = (s, name) => (1 + (s.ever?.[name] ?? 0) / 4) ** -0.35 * (0.4 + agoOf(s, name) / 4);
const SHORT_LOTS = 2; // places that always go by lot, however much he needs
// What a goal of today needs on his list to be done at all (intent.js: the same kinds).
const GOAL_MOVES = { learn: ['search_web', 'read_book', 'browse'], tend: ['water', 'harvest', 'plant', 'cook'], music: ['play_piano', 'record_song'], revisit: ['use', 'change_thing', 'extend_thing', 'move_thing'], outside: ['go_out', 'paint_wall', 'shape_land', 'build_outside', 'print_thing', 'play'], explore: ['take_photo', 'go_out'] };
// After a thought: which moves were in front of him (pip.js), so the others get their turn.
export function noteMenu(s, offered) {
  const m = (s.menu ??= { n: 0, last: {} });
  m.n += 1;
  for (const o of offered) m.last[o.name ?? o] = m.n;
  return m;
}
export const MAX_MOVES = 16; // (he has more ways to spend a day now: a wider menu, so looking things up and reading do not fall off it)
export const ASKS_PER_DAY = 2;
export const WANTS_MAX = 5; // wants on his list at one time
const openWants = (s) => (s.asks ?? []).filter((a) => a.status === 'open');
const outsideThings = (s) => (s.decor ?? []).filter((d) => d.kind === 'outside').length;
// How much his urge to make pulls (body.js: it grows by the hour and drops when he has made something), as a score.
const itch = (s, base, per) => base + (s.body?.creativity ?? 5) / per;
const DAY = 86_400_000;

const left = (s, action, now) => {
  const L = dayLimits(s, now)[action];
  return L ? L.max - L.used : Infinity;
};
// What needs a design from the smart model. While his smart calls are ahead of the day (models.js), these wait.
const DESIGNED = ['decorate', 'draw', 'record_song', 'make_app', 'update_app', 'make_clothes', 'change_thing', 'extend_thing'];
const headRests = (s, now) => resting(s.quota, now);
const can = (s, action, now) => left(s, action, now) > 0 && !missingTool(s, action) && !(DESIGNED.includes(action) && headRests(s, now));
const names = (list, n = 3) => list.slice(0, n).map((x) => `"${x}"`).join(', ');
const own = (s) => (s.decor ?? []).filter((d) => !d.image);
const usable = (s) => own(s).filter((d) => (d.uses ?? []).length);
const plots = (s) => s.garden?.plots ?? [];
const thirsty = (s, now) => plots(s).filter((p) => plantState(p, now).moistLeft <= WATER_AGAIN_H);
const ripe = (s, now) => plots(s).filter((p) => plantState(p, now).ready);
const seeds = (s) => (s.garden?.seeds ?? []).filter((x) => x.qty > 0);
const greenhouse = (s) => own(s).some(isGreenhouse); // a greenhouse or a planter
const food = (s) => (s.pantry ?? []).filter((p) => p.qty > 0);
const STORE_FOOD = CATALOGUE.filter((c) => c.kind === 'food').map((c) => c.item).join(', '); // what the grocery store always has
const working = (s) => (s.projects ?? []).filter((p) => p.status === 'working');
// He has ingredients or a food project, but nothing to cook on: building a stove is the way forward.
const needsKitchen = (s) => !kitchenIn(s.decor) && (food(s).some((p) => p.kind === 'ingredient') || working(s).some((p) => /bread|bake|cook|soup|kitchen|food|meal/i.test(p.title)));
// Projects whose next step he can do now (a step that needs a tool he lacks waits for the tool).
const stuckStep = (p) => p.stuck?.n >= 2 && Date.now() - Date.parse(p.stuck.at ?? 0) < 12 * 3_600_000 && (p.steps ?? []).find((x) => !x.done)?.text === p.stuck.text; // stuck for 12 hours at most // the game's way failed twice: he plans it again
export const workable = (s) => working(s).filter((p) => { const st = workStep(s, p.title); return st && !stuckStep(p) && can(s, st.action, Date.now()) && findProjectTitle(st) === p.title; }); // not when the step's move is used up for today or needs a tool he lacks
const findProjectTitle = (st) => st.forStep?.project;
// A surface with too much on it, and a place of his with room: what to move where (or null).
const tidyUp = (s) => {
  const info = supportsInfo(s.decor ?? []);
  const free = info.find((b) => !b.full && !b.high && b.room > 0 && !/^(desk|piano)$/.test(b.label));
  const messy = onDeskGear(s.decor)[0]; // something standing on his keyboard or screen is in the way, however few things are on the desk
  if (messy && free) return { full: 'desk', thing: messy.name, to: free.label.replace(/ \(level \d+\)$/, ''), why: `stands on ${messy.on}` };
  const full = info.find((b) => !b.high && b.on.length > (b.label === 'desk' ? 2 : 4)); // the desk: his computer, keyboard, mug and printer take most of it
  return full && free ? { full: full.label, thing: full.on[full.on.length - 1], to: free.label.replace(/ \(level \d+\)$/, '') } : null;
};
const unplanned = (s) => working(s).filter((p) => !(p.steps ?? []).length || stuckStep(p)); // a project with no steps has no next step, so he goes round in circles
const unplacedGifts = (s) => (s.pictures ?? []).filter((p) => p.by !== 'pip' && !(s.decor ?? []).some((d) => d.picture === p.id));
const daysSince = (iso, now) => (iso ? (now - Date.parse(iso)) / DAY : Infinity);
const lastFail = (s) => s.plan?.lastFail ?? null;
const HELD_KINDS = ['guitar', 'violin', 'flute', 'clarinet', 'kalimba', 'harp'];
// What he can make music on now: the piano when it is in his room (or was given back), and held instruments he owns.
export const instruments = (s) => ['voice', ...(!s.furniture?.piano?.gone || (s.tools ?? []).some((t) => /piano/i.test(`${t.kind} ${t.name}`)) ? ['piano'] : []), ...new Set((s.tools ?? []).map((t) => String(t.kind ?? '').toLowerCase()).filter((k) => HELD_KINDS.includes(k)))];

// A project whose next step needs a tool he does not have (and has not asked for yet): it cannot go on without it.
export function blockedProject(s) {
  for (const p of working(s)) {
    const st = workStep(s, p.title);
    const need = st && missingTool(s, st.action) ? NEEDS[st.action] : null;
    if (need && !(s.asks ?? []).some((a) => a.status === 'open' && a.item.toLowerCase().includes(need.split(' ')[0]))) return { project: p.title, tool: need, step: st.forStep.text };
  }
  return null;
}
// Why an ask would make sense now, or null. At most ASKS_PER_DAY a day, plus one more for a project that is stuck without a tool.
export function askReason(s, now = Date.now()) {
  const asked = s.today?.done?.ask_for ?? 0;
  const blocked = blockedProject(s);
  if (blocked && asked < ASKS_PER_DAY + 1) return `my project "${blocked.project}" cannot go on: "${blocked.step}" needs ${blocked.tool}, and I do not have any`;
  if (asked >= ASKS_PER_DAY) return null;
  const askedForMusic = (s.asks ?? []).some((a) => a.status === 'open' && /piano|guitar|violin|flute|clarinet|kalimba|harp|instrument|ukulele|drum/i.test(a.item));
  if (instruments(s).length === 1 && !askedForMusic && (s.today?.done?.play_piano ?? 0) >= 2) return 'I can only hum and sing, and I would like an instrument'; // he sang today and wants more
  // (hungry is no reason to ask for anything any more: there is always food, he just eats)
  const need = missingForProject(s, (n) => hasTool(s, n) || (s.tools ?? []).some((t) => String(t.name).toLowerCase().includes(String(n).toLowerCase())));
  if (need) return `my project "${need.project}" needs ${need.tool}, and I looked into how it is done`;
  const gear = gearWish(s, now); // the rain, the frost or a missing library card keeps him in (world.js)
  if (gear) return gear;
  const f = lastFail(s);
  if (f && /need|missing|do not have|don't have|ask for|no tool|nothing called/i.test(f.why)) return `my last try failed: ${f.why}`;
  const stuck = working(s).find((p) => daysSince(p.updatedAt ?? p.since, now) >= 2);
  if (stuck) return `my project "${stuck.title}" has been stuck for days`;
  const proud = (s.projects ?? []).find((p) => p.status === 'done' && p.proud && !p.shown);
  if (proud) return `I finished "${proud.title}" and I am proud of it`;
  return null;
}

// A message from Bas he read and has not answered yet (pip.js keeps it for a day and a half).
const owes = (s, now = Date.now()) => Boolean(s.owed) && now - Date.parse(s.owed.at) < 36 * 3_600_000;
// What he may do all day long if he likes: these never drop off his list for having been done a lot.
const FREE = ['eat', 'rest', 'water', 'harvest', 'go_out', 'quiet', 'play', 'play_game', 'play_piano', 'read_book', 'check_board', 'search_web', 'browse', 'look_telescope'];
// Making at home: one of these is always on his list (when it can work now), so he never has to pretend in a free step.
export const HOME_MAKING = ['decorate', 'draw', 'record_song', 'make_app', 'make_clothes', 'write'];
export const WILD = 3; // places on his list that go to a different move each time, drawn from everything he could do now
const KEEP_TOP = 4; // the best moves that are never swapped out for one of those
const DULL = ['rest', 'end_dream', 'wear', 'take_out', 'drop_want', 'phone', 'move_thing', 'remove_decoration', 'extend_thing', 'find_picture', 'take_tool', 'tell'];
export const QUIET_PUSHED = 4; // quiet moments a day that are always on his list; after that quiet has to earn its place like any move
// What he came across lately (a star he found, something on the square, a word in a book) and has not looked up yet: at most three.
export function wondering(s, now = Date.now()) {
  const looked = (s.log ?? []).filter((e) => ['search_web', 'read_book'].includes(e.action) && !e.failed && now - Date.parse(e.at) < 4 * 86_400_000).map((e) => `${e.query ?? ''} ${e.topic ?? ''}`.toLowerCase());
  const out = [];
  for (const sp of [...(s.curious?.sparks ?? [])].sort((x, y) => Date.parse(y.at ?? 0) - Date.parse(x.at ?? 0))) { // the newest first
    if (now - Date.parse(sp.at ?? 0) > 36 * 3_600_000 || ['browse', 'news'].includes(sp.from)) continue; // (what he read online he has read already)
    const topic = String(sp.topic ?? '').trim();
    const word = topic.toLowerCase().replace(/^the (star )?/, '').split(' ')[0];
    if (!topic || word.length < 3 || looked.some((q) => q.includes(word)) || out.some((x) => x.toLowerCase() === topic.toLowerCase())) continue;
    out.push(topic);
    if (out.length >= 3) break;
  }
  return out;
}
// What he can go out with right now: skates need ice that holds, a boat needs open water (weather.js).
export const cannotPlay = (s, p) => (needsIce(p) && !iceHolds(s) ? `the pond is not frozen: ${iceWord(s.pond?.ice ?? 0)}` : needsWater(p) && iceHolds(s) ? 'the pond is frozen over' : null);
const playable = (s) => playthings(s).filter((p) => !cannotPlay(s, p));
export const MOVES = [
  // --- making (a maker fills in the design) ---
  { name: 'decorate', maker: true, line: (s, n) => roomIsFull(s.decor) ? `make a thing from simple shapes. My room is full, so it goes on a plinth in my museum for everyone to see.${maybe(s, 'decorate', n, 95)} {what, why, form${working(s).length ? ', project' : ''}}` : `make a sculpture, a piece of furniture or a thing for my room from simple shapes${needsKitchen(s) ? ' (I have no kitchen yet: a small stove or oven would let me cook)' : storageFull(s) ? ' (my desk is full: a shelf, a small table or a stand would give my things a place)' : roomIsDark(s, n) ? ` (no lamp of mine reaches the ${needLampSpots(s, n)[0].name}: a lamp there would help)` : ''}.${maybe(s, 'decorate', n, needsKitchen(s) || storageFull(s) || roomIsDark(s, n) ? 40 : 110)} {what, why, form${working(s).length ? ', project' : ''}}`, when: (s, n) => can(s, 'decorate', n), score: (s, n) => (itch(s, 0.2, 2.6) + (roomThings(s.decor).length < 8 ? 0.9 : 0) + (needsKitchen(s) ? 1.5 : 0) + (roomHasPlenty(s.decor) ? 0 : (roomIsDark(s, n) ? 0.6 : 0) + (storageFull(s) ? 0.6 : 0))) * (roomHasPlenty(s.decor) ? 0.5 : 1) }, // (a full room: what he makes goes to his museum, museum.js) // his urge to make decides (body.js): right after making it is quiet, hours later it pulls. A full room pulls a little less (but one way to make something at home is always on his list: HOME_MAKING)
  { name: 'draw', maker: true, line: (s, n) => `draw a picture. It can take any form.${maybe(s, 'draw', n, 150)} {what, why, form${working(s).length ? ', project' : ''}}`, when: (s, n) => can(s, 'draw', n), score: (s) => 0.8 + s.body.creativity / 4 },
  { name: 'record_song', maker: true, line: (s, n) => `write and record a song (with ${instruments(s).join(', ')}${instruments(s).length ? ' and drums' : ''}).${maybe(s, 'record_song', n)} {what, why, form${working(s).length ? ', project' : ''}}`, when: (s, n) => can(s, 'record_song', n) && instruments(s).length > 0, score: (s) => 0.8 + s.body.creativity / 4 },
  { name: 'make_app', maker: true, line: (s, n) => `code something on my computer. Code can be almost anything. It starts small and can grow every day.${maybe(s, 'make_app', n, 95)} {what, why, form${working(s).length ? ', project' : ''}}`, when: (s, n) => can(s, 'make_app', n), score: (s) => 0.8 + s.body.creativity / 4 }, // (as much his as drawing: it was on his list in 9 of 100 thoughts, and he wrote nothing for two weeks)
  { name: 'update_app', maker: true, line: (s) => `add one new thing to a program I made (${names((s.apps ?? []).slice(-3).reverse().map((a) => `${a.name}${a.v ? ` v${a.v}` : ''}`))}): {name, change}`, when: (s, n) => (s.apps ?? []).length > 0 && can(s, 'update_app', n), score: (s) => 0.6 + s.body.creativity / 5 + ((s.apps ?? []).some((a) => (s.projects ?? []).some((p) => p.status === 'working' && (p.versions ?? []).some((v) => v.name === a.name))) ? 0.8 : 0) },
  { name: 'make_clothes', maker: true, line: (s) => `sew something to wear that really fits me and moves with me (a hat, glasses, a scarf, a sweater, trousers, a cape, mittens, boots, skates...): {what, why${working(s).length ? ', project' : ''}}`, when: (s, n) => can(s, 'make_clothes', n), score: (s) => 0.4 + s.body.creativity / 6 },
  { name: 'change_thing', maker: true, line: (s) => `change or improve something I made (${names(own(s).map((d) => d.name))}): {name, change${working(s).length ? ', project' : ''}}`, when: (s, n) => own(s).length > 0 && can(s, 'change_thing', n), score: (s) => itch(s, 0.5, 6) + working(s).length * 0.3 + (roomHasPlenty(s.decor) ? 0.4 : 0) }, // making what he has better: also an answer to the urge to make
  { name: 'extend_thing', maker: true, line: (s) => `add more parts to something I made (${names(own(s).map((d) => d.name))}): {name, add}`, when: (s, n) => own(s).length > 0 && can(s, 'extend_thing', n), score: () => 0.4 },
  // --- music ---
  { name: 'revise_song', maker: true, line: (s) => `rewrite one section of a song I made (${names((s.studio?.songs ?? []).filter((x) => x.pattern).slice(-3).map((x) => x.name))}): {name, section, why}`, when: (s, n) => (s.studio?.songs ?? []).some((x) => x.pattern) && can(s, 'record_song', n) && instruments(s).length > 0, score: (s) => 0.5 + s.body.creativity / 6 },
  { name: 'play_piano', line: (s) => `${instruments(s).length === 1 ? 'hum or sing a tune' : 'make music'}: {notes like "C4 E4 G4:2 E4:4", instrument: ${instruments(s).join(' or ')}}`, when: (s) => instruments(s).length > 0, score: (s) => 0.8 + s.calm / 10 },
  // --- learning ---
  { name: 'search_web', line: (s, n) => `look something up online and say why I want to know (my why is searched with it)${wondering(s, n).length ? ` (I came across these and know little about them: ${wondering(s, n).map((t) => (t.length > 44 ? `${t.slice(0, 42)}…` : t)).join(', ')})` : ''}: {query, why}`, when: () => true, score: (s, n) => 0.8 + s.body.curiosity / 3 + (wondering(s, n).length ? 1.0 : 0) + (s.leads?.length ? 0.4 : 0) },
  { name: 'browse', line: (s) => `browse the web for a while: the game opens something for me (a fresh page about something I like, something a person wrote on their own site, today's news, or something new): {}`, when: (s, n) => canBrowse(s, n), score: (s) => 0.7 + s.body.curiosity / 3 + s.body.boredom / 6 + (interests(s).length ? 0 : 1) },
  { name: 'read_book', line: () => 'read about something and say why I want to: {topic, why}', when: () => true, score: (s) => 0.8 + s.body.curiosity / 4 },
  { name: 'find_picture', line: () => 'find a picture of something online: {query}', when: (s, n) => left(s, 'find_picture', n) > 0, score: (s) => 0.3 + s.body.curiosity / 6 },
  // --- garden and food ---
  { name: 'water', line: (s, n) => `water my plants (${names([...new Set(thirsty(s, n).map((p) => p.plant))])} are dry): {plant}`, when: (s, n) => thirsty(s, n).length > 0 && !missingTool(s, 'water'), score: () => 3 },
  { name: 'harvest', line: (s, n) => `harvest what is ripe (${names([...new Set(ripe(s, n).map((p) => p.plant))])}): {plant}`, when: (s, n) => ripe(s, n).length > 0, score: (s) => 2 + (10 - s.fullness) / 3 },
  { name: 'plant', line: (s) => `plant seeds (${names(seeds(s).map((x) => x.name))}): {seed}`, when: (s) => seeds(s).length > 0 && greenhouse(s) && plots(s).length < SLOTS_PER_GREENHOUSE && !missingTool(s, 'plant'), score: () => 1.5 },
  // He just eats: whatever he feels like, whenever he is hungry. There is always food (Bas: "just let him eat"). What he grew or cooked himself fills him more.
  { name: 'eat', line: (s) => `eat something, whatever I feel like: there is always food${food(s).length ? ` (my own, which fills me more: ${names(food(s).map((p) => p.name), 4)})` : ''}: {food}`, when: (s, n) => !notHungryReason(s, n), score: (s) => 1 + (10 - s.fullness) / 2 },
  { name: 'cook', line: (s) => `cook a dish: {dish, ingredients: [1 to 4]}. In my pantry: ${food(s).filter((p) => p.kind === 'ingredient').slice(0, 5).map((p) => p.name).join(', ') || 'nothing'}. What I miss I fetch at the grocery store on the way (${STORE_FOOD})`, when: (s, n) => kitchenIn(s.decor) && can(s, 'cook', n) && s.fullness < 7, score: (s) => 1 + (10 - s.fullness) / 3 },
  // --- body ---
  { name: 'rest', line: () => 'rest for a while: {}', when: () => true, score: (s) => 0.2 + (10 - s.energy) / 2 },
  // A free move in his own words. It leaves nothing behind, so it is offered, but less than the moves that really make or grow something.
  { name: 'do', line: () => 'do something small in my own words, only when no other move fits; not for planning, judging, cooking or anything that has its own move above (it does not make anything): {what}', when: (s) => !doRests(s), score: () => 0.4 },
  // --- my things ---
  { name: 'phone', line: (s) => `use my phone: Lights (${lampsOf(s).slice(0, 3).map((e) => `"${lampName(e)}" ${lampNow(e).on ? `on ${lampNow(e).level}%` : 'off'}`).join(', ')}) or an app: {lamp, switch, level 25/50/75/100, color, name, timer: {at, do}} or {app}`, when: (s) => Boolean(s.phone) && (lampsOf(s).length > 0 || (s.apps ?? []).length > 0), score: (s, n) => 0.5 + (darkLampOff(s, n) ? 2.5 : 0) },
  { name: 'use', line: (s) => `use one of my things (${usable(s).slice(0, 3).map((d) => `"${d.name}": ${(d.uses ?? []).map((u) => u.label).slice(0, 2).join(' / ')}`).join('; ')}): {name, label}`, when: (s) => usable(s).length > 0, score: (s) => 1.1 + (roomHasPlenty(s.decor) ? 0.4 : 0) }, // using what he has, more so when he has a lot
  { name: 'take_photo', line: () => 'take a photo of something that matters to me: {target: window, room, myself or one of my things, why, camera: close, wide, low or high, caption}', when: (s, n) => left(s, 'take_photo', n) > 0, score: () => 0.5 },
  { name: 'place_picture', line: (s) => `hang a picture I was given (${names(unplacedGifts(s).map((p) => p.id))}): {id, wall}`, when: (s) => unplacedGifts(s).length > 0, score: () => 1.5 },
  { name: 'move_thing', line: (s) => { const t = tidyUp(s); const p = allMisplaced(s)[0]; /* (with a hint only one name: the line stays short) */ return `move something in my room (${names(own(s).map((d) => d.name), t || p ? 1 : 3)})${t ? (t.why ? ` (my ${t.thing} ${t.why}: I can put it on my ${t.to})` : ` (my ${t.full} is too full: I can put ${t.thing} on my ${t.to})`) : p ? ` (my ${p.e.name} would be better ${p.m.better})` : ''}: {name, next_to / on / wall / where: "ceiling" or "outside by the pond"}`; }, when: (s, n) => own(s).length > 0 && left(s, 'move_thing', n) > 0, score: (s) => 0.3 + (s.tasks ?? []).filter((t) => t.status === 'accepted').length + (tidyUp(s) ? 2.5 : allMisplaced(s).length ? 1.5 : 0) },
  { name: 'remove_decoration', line: (s) => `put something away in my chest (${names(own(s).map((d) => d.name))}): {name}`, when: (s) => own(s).length > 0, score: (s) => (10 - s.body.tidiness) / 3 },
  { name: 'take_out', line: (s) => `take something out of my chest (${names((s.stored ?? []).map((d) => d.name))}): {name}`, when: (s) => (s.stored ?? []).length > 0, score: () => 0.3 },
  { name: 'take_tool', line: () => 'pick up a tool or instrument so I can use it: {name}', when: (s) => /take_tool|inventory/.test(lastFail(s)?.why ?? ''), score: () => 3 },
  { name: 'wear', line: (s) => `wear something (${names((s.wardrobe ?? []).filter((c) => !c.worn).map((c) => c.name))}): {name}`, when: (s) => (s.wardrobe ?? []).some((c) => !c.worn), score: () => 0.3 },
  // --- writing and people ---
  // A text of his own that stays (forms.js): a poem, a recipe, a complaint, the rules of a game... Not his diary.
  { name: 'write', maker: true, line: (s, n) => `write something of my own that stays, at my desk (not my diary: a real text with a title).${maybe(s, 'write', n, 95)} {form, what: what it is about, why}`, when: (s, n) => writtenToday(s, isToday, n) < WRITE_PER_DAY, score: (s) => 0.8 + s.body.creativity / 4 },
  { name: 'write_diary', line: () => 'write in my diary: {text}', when: () => true, score: (s, n) => 0.3 + (new Date(n).getHours() >= 20 ? 1 : 0) },
  // (He can write to Bas when Bas wrote, when he still owes him an answer, or when he is lonely. It used to drop off his list the
  // moment he had read a message: he could not answer afterwards even if he wanted to.)
  { name: 'tell', line: (s, n) => `write a message to Bas${owes(s, n) ? ' (I have not answered what he wrote yet)' : ''}: {text}`, when: (s, n) => s.plan?.unread > 0 || owes(s, n) || (s.body.loneliness >= 7 && daysSince(s.outbox?.filter((m) => m.kind === 'tell').at(-1)?.at, n) >= 1), score: (s, n) => (s.plan?.unread ? 5 : owes(s, n) ? 3.5 : 1) },
  { name: 'answer_visitor', line: (s, n) => `answer a note from a visitor or a traveller (${names(openNotes(s, n).slice(-2).map((v) => v.id))}): {id, text, keep: true or false}`, when: (s, n) => openNotes(s, n).length > 0, score: () => 2 },
  { name: 'buy', line: (s) => `walk to the grocery store and take something home (nothing costs anything in my world: I take what I need): ${shopLine(s)}: {item}`, when: (s, n) => shopOpen(n) && canTake(s, n) && wantsToBuy(s), score: (s) => 0.5 + ((s.fullness ?? 10) <= 5 && !(s.pantry ?? []).some((p) => p.qty > 0) ? 3.5 : 0) + ((s.projects ?? []).some((p) => p.status === 'working' && (p.needs ?? []).length) ? 0.8 : 0) },
  // His telescope (telescope.js): only when it is dark and clear enough and something stands in front of one of his two windows.
  { name: 'look_telescope', line: (s, n) => `look through my telescope at the window, at something that is really there now (in view: ${viewWords(s, n)}): {target, why}`, when: (s, n) => hasTelescope(s) && (s.today?.done?.look_telescope ?? 0) < LOOKS_PER_DAY && inView(s, n).list.length > 0, score: (s, n) => 1.5 + (inView(s, n).list.slice(0, 4).some((o) => !s.telescope.seen?.[o.name]) ? 0.9 : 0) + ((s.wonder ?? 5) < 4.5 ? 0.5 : 0) },
  { name: 'check_board', line: (s, n) => `walk to the notice board on the square and read what people in the village are up to${boardNotes(s, n).some((w) => !w.seen) ? ' (there is something new on it)' : ''}. Nobody asks me for anything there: {}`, when: (s, n) => !process.env.PIP_NO_OUT && Boolean(canGo(s, 'board', n).ok) && boardCalls(s, n), score: (s, n) => (boardNotes(s, n).some((w) => !w.seen) ? 1.4 : 0.5) },
  { name: 'fetch_note', line: (s) => `walk to where someone left a note for me (${lying(s)[0]?.where ?? 'in my world'}) and pick it up: {}`, when: (s, n) => !process.env.PIP_NO_OUT && lying(s).length > 0 && Boolean(canGo(s, 'drops', n).ok), score: () => 1.7 },
  { name: 'shape_land', line: (s) => `take the land tool from the land workshop and shape the ground of my world${(s.land ?? []).length ? '' : ' (it is all flat now)'}: {kind: "hill", "hole", or "flat" to undo one, where: "on my land" or a place like "by the pond", size: "small", "medium" or "big", name}`, when: (s, n) => !process.env.PIP_NO_OUT && Boolean(canGo(s, 'land', n).ok) && landToday(s, n) < LAND_PER_DAY && (s.energy ?? 10) > 3, score: (s) => 0.55 + s.body.creativity / 5 + ((s.land ?? []).length ? 0 : 0.5) },
  { name: 'paint_wall', line: (s, n) => `paint something big on a wall outside in my world, for everyone to see.${maybe(s, 'paint_wall', n, 62)} {what, why, form, wall: "any wall" or one I pick like "the back wall of the library"}`, when: (s, n) => !process.env.PIP_NO_OUT && left(s, 'draw', n) > 0 && Boolean(canGo(s, 'walls', n).ok), score: (s) => 0.9 + s.body.creativity / 4 + ((s.gallery ?? s.art ?? []).some((a) => a.wall) ? 0 : 0.7) },
  { name: 'print_thing', line: (s, n) => `design a small 3D model and print it at the print workshop (it stays there on my shelf of prints).${maybe(s, 'print_thing', n, 85)} {what, why, form}`, when: (s, n) => !process.env.PIP_NO_OUT && Boolean(canGo(s, 'workshop', n).ok) && (s.prints ?? []).filter((x) => isToday(x.at, n)).length < 3, score: (s) => 0.7 + s.body.creativity / 4 },
  { name: 'go_out', line: (s, n) => `go outside for a while (I come home by myself): ${goLine(s, n)}: {place, what}`, when: (s, n) => goOptions(s, n).length > 0, score: (s, n) => wantsOut(s, n) },
  // His list of wants (it used to be a list of asks to Bas): anything he would like to have, or to exist in his world.
  // He has to say why: a want with no reason is not written down. Bas reads the list; he can also get a thing himself.
  { name: 'want', line: (s, n) => `I want something${askReason(s, n) ? ` (${askReason(s, n).slice(0, 70)})` : ''}: I put it on my wants list and say why in one honest sentence (no reason, no want). Bas reads the list: {what, why}`, when: (s, n) => openWants(s).length < WANTS_MAX && ((s.today?.done?.ask_for ?? 0) < ASKS_PER_DAY || Boolean(askReason(s, n))), score: (s, n) => (askReason(s, n) ? 2 : 0.6) },
  { name: 'drop_want', line: (s) => `cross something off my wants list because I do not want it any more (${names(openWants(s).map((a) => a.item.slice(0, 24)), 5)}): {what, why}`, when: (s) => openWants(s).length >= 3, score: () => 0.3 },
  // His visitors (guests.js): one question he puts to everyone who comes by, and what they left for him on the library shelf.
  { name: 'ask_visitors', line: () => 'ask the people who visit my page one question I really want an answer to (they answer on my page, and I read it later). I say why I want to know: {question, why}', when: (s, n) => canAskVisitors(s, n), score: (s) => 0.5 + (s.body?.loneliness ?? 0) / 6 + (s.pastQuestions?.length || s.openQuestion ? 0 : 0.5) },
  { name: 'read_shelf', line: (s) => `walk to the library and read the ${pieceWords(unreadShelf(s)[0])} that was left for me on the shelf there: {}`, when: (s, n) => !process.env.PIP_NO_OUT && unreadShelf(s).length > 0 && Boolean(canGo(s, 'library', n).ok), score: () => 2.6 },
  // A big thing takes days (sittings.js): he goes on with what he started, one sitting a day. No model is asked.
  { name: 'build_on', line: (s, n) => `go on building the big thing I started (${canBuildOn(s, n).map((d) => `"${d.name}": day ${d.stage} of ${d.stages} done`).join('; ')}): {name}`, when: (s, n) => canBuildOn(s, n).length > 0, score: (s) => 1.6 + itch(s, 0, 5) },
  // His one big dream (dream.js): he names it himself, and it stays in front of him until he reaches it or lets it go.
  { name: 'dream', line: () => 'name my one big dream: something I really want to reach, have or do, that will take me a long time. It stays in front of me from now on. I say why it matters: {what, why}', when: (s) => !bigDream(s), score: (s) => 0.5 + ((s.curious?.interests ?? []).some((i) => i.score >= 6) ? 0.7 : 0) + ((s.pastDreams ?? []).length ? 0 : 0.3) },
  { name: 'dream_step', line: (s) => `do one small thing for my big dream ("${bigDream(s)?.text.slice(0, 60)}") and say what: {what}`, when: (s) => Boolean(bigDream(s)) && !isToday((bigDream(s).steps ?? []).at(-1)?.at, Date.now()), score: () => 1.3 },
  { name: 'end_dream', line: (s) => `my big dream ("${bigDream(s)?.text.slice(0, 60)}") is over: I reached it, or I let it go. I say which and why: {how: "reached" or "let go", why}`, when: (s, n) => Boolean(bigDream(s)) && n - Date.parse(bigDream(s).since) > 2 * 86_400_000, score: () => 0.15 },
  // He may take apart, throw away or destroy what he made (views.js). It is really gone; a record stays on his Made tab.
  { name: 'take_apart', line: (s) => { const pr = unlikedFirst(s.apps).slice(0, 2).map((a) => a.name.slice(0, 20)); return `take a thing of mine apart for good, or throw away a program: it is not right, I am done with it, or I do not like it (${names([...takeable(s).filter((d) => !d.file).slice(pr.length ? -2 : -4).map((d) => d.name.slice(0, 20)), ...pr], 4)}). I say why: {name, why}`; }, when: (s) => takeable(s).length > 0, score: (s) => 0.2 + (roomIsFull(s.decor) ? 0.3 : 0) + ((s.emo?.irritated ?? 0) >= 3.5 ? 0.5 : 0) },
  // Quiet time: doing nothing much, on purpose. It is a real part of his day, not a filler.
  { name: 'quiet', line: () => 'have a quiet moment and do nothing much: sit by the window, lie on the floor and look at the ceiling, listen to the house. I say where and what I notice: {where, what}', when: () => true, score: (s) => 0.9 + ((s.calm ?? 5) < 4.5 ? 0.8 : 0) + ((s.energy ?? 5) < 5 ? 0.6 : 0) + ((s.recent?.moves ?? []).slice(-4).every((m) => m.kind !== 'quiet') ? 0.5 : -0.4) },
  // Things to do that leave nothing behind (play.js): he builds anything he can use outside and says how it is used,
  // takes it out whenever he likes, and plays the games he wrote.
  // The weather of his world is his to write (weather.js): rules for when it rains, snows or freezes. The pond follows the cold.
  { name: 'code_weather', line: (s) => `${s.myWeather ? `rewrite the weather program of my world ("${s.myWeather.name}")` : 'write the weather of my world myself: a small program of rules for when it rains, snows, storms or freezes (the pond follows the cold)'}: {what: how I want the weather to be, in my own words, why}${s.myWeather ? ', or {real: true} to follow the real sky again' : ''}`, when: (s, n) => (s.weatherCodedAt ?? []).filter((t) => isToday(t, n)).length < CODES_PER_DAY, score: (s) => (s.myWeather ? 0.5 : 1.4) + (playthings(s).some((p) => cannotPlay(s, p)) ? 2.2 : 0) + s.body.creativity / 12 },
  { name: 'make_plaything', maker: true, line: (s, n) => `build something I can really USE outside, life-size, and say how I use it. Anything I can think of.${maybe(s, 'make_plaything', n, 70)} It does not go in my room: {what, why, form}`, when: (s, n) => !process.env.PIP_NO_OUT && madeToday(s, isToday, n) < PLAYTHINGS_PER_DAY, score: (s) => itch(s, 0.3, 4) + (playthings(s).length ? 0 : 1.3) + (s.body?.boredom ?? 0) / 8 },
  { name: 'play', line: (s) => `go out with something of mine and really do it (${playable(s).slice(-4).map((p) => `"${p.name}": ${p.verb} it, ${p.goes ? `${p.goes} time${p.goes === 1 ? '' : 's'} so far` : 'never tried yet'}`).join('; ')})${playthings(s).filter((p) => cannotPlay(s, p)).slice(0, 2).map((p) => `; not now: my ${p.name} (${cannotPlay(s, p)})`).join('')}: {name}`, when: (s, n) => !process.env.PIP_NO_OUT && playable(s).some((p) => Boolean(canGo(s, p.where, n).ok)), score: (s, n) => 1.2 + wantsOut(s, n) * 0.5 + (s.body?.boredom ?? 0) / 5 + ((s.joy ?? 5) < 4.5 ? 0.6 : 0) + (playthings(s).some((p) => !p.goes) ? 0.9 : 0) },
  { name: 'play_game', line: (s) => `play one of the games I wrote myself, just for fun (${names((s.apps ?? []).slice(-3).map((a) => a.title ?? a.name))}): {name}`, when: (s) => (s.apps ?? []).length > 0 && (s.today?.done?.play_game ?? 0) < 3, score: (s) => 0.7 + (s.body?.boredom ?? 0) / 6 + ((s.joy ?? 5) < 4.5 ? 0.4 : 0) },
  // His museum (museum.js): he carries a thing there from his room or his chest, so everyone can see it.
  { name: 'show_in_museum', line: (s) => `carry one of my things to my museum, where everyone can see it (${names(showable(s).map((d) => d.name.slice(0, 30)), 3)}${showable(s).length > 3 ? ', or another' : ''}): {name, why}`, when: (s, n) => !process.env.PIP_NO_OUT && showable(s).length > 0 && carriedToday(s, isToday, n) < 3, score: (s) => 0.4 + (roomIsFull(s.decor) ? 1.9 : roomHasPlenty(s.decor) ? 0.5 : 0) + ((s.stored ?? []).length >= 3 ? 0.4 : 0) + ((s.museum ?? []).length ? 0 : 0.6) },
  // A hobby he thinks up himself (curiosity.js): "I want to start graffiti". He says why, and then he really tries it.
  { name: 'start_hobby', line: (s, n) => `think of something new I would like to try as a hobby, and say why (ideas: ${hobbyIdeas(s, n).join(', ')}, or anything else): {what, why}`, when: (s, n) => canStartHobby(s, n), score: (s) => 0.7 + (s.body?.boredom ?? 0) / 8 },
  // His own website (site.js). He makes it at the internet café, and works on it there: a little at a time, with what he
  // made and thought that day.
  { name: 'make_site', maker: true, line: () => 'make my own website at the internet café: my home page on the internet, for anyone who visits (who I am, what I make, what I think): {title, what: what is on it, why}', when: (s) => !s.site, score: (s) => 1.5 + s.body.creativity / 5 },
  { name: 'update_site', maker: true, line: (s) => `work on my website at the internet café ("${String(s.site?.title ?? '').slice(0, 40)}", version ${s.site?.v ?? 1}): add or change one thing, like something I made or thought today: {change, why}`, when: (s, n) => Boolean(s.site) && left(s, 'update_site', n) > 0, score: (s, n) => 0.6 + (daysSince(s.site?.updatedAt, n) >= 1 ? 0.7 : 0) },
  // Building out in his world is its own move, so it is one of the things he sees he can do (he never once built outside
  // while it was only a way to use "decorate").
  { name: 'build_outside', maker: true, line: (s, n) => `build something big out in my world, for everyone to see${outsideThings(s) ? '' : ' (nothing of mine stands there yet)'}.${maybe(s, 'build_outside', n, outsideThings(s) ? 45 : 12)} {what, why, form, where: "my land, north side", "by the pond" or "next to my <thing>", metres: longest side}`, when: (s, n) => !process.env.PIP_NO_OUT && left(s, 'build_outside', n) > 0 && !headRests(s, n) && (s.energy ?? 10) > 3, score: (s) => itch(s, 0.5, 3.5) + (outsideThings(s) ? 0 : 0.9) },
  // --- projects ---
  { name: 'wish_world', line: () => 'wish for something new in my world that is too big to make myself: a building that does something, a place, an animal (Bas might build it for real): {what, where, why}', when: (s, n) => daysSince(s.bigDreamAt, n) >= 3 && s.body.creativity >= 6, score: () => 0.8 },
  { name: 'work_on_project', line: (s) => `work on my project: the game does its next step the right way (${workable(s).slice(0, 2).map((p) => `"${p.title.slice(0, 40)}", next: ${p.steps.find((x) => !x.done).text.slice(0, workable(s).length > 1 ? 26 : 40)}`).join('; ')}): {title}`, when: (s) => workable(s).length > 0, score: (s) => itch(s, 0.6, 6) },
  { name: 'plan_project', line: (s) => `plan my project ${names(unplanned(s).map((p) => p.title))} in 3 to 5 small steps I can really do with my moves: {title, steps: [3 to 5 short steps]}`, when: (s) => unplanned(s).length > 0, score: () => 4 },
  { name: 'judge_project', line: (s) => `look at my project (${names(working(s).filter((p) => (p.versions ?? []).length).slice(0, 2).map((p) => `${p.title.length > 34 ? `${p.title.slice(0, 32)}…` : p.title}: ${(p.steps ?? []).filter((x) => x.done).length} of ${(p.steps ?? []).length} steps done`))}) and say if I am proud of it. Good enough is fine: {title, proud: "yes" or "no", why}`, when: (s) => working(s).some((p) => (p.versions ?? []).length && (p.steps ?? []).filter((x) => !x.done).length <= (p.steps ?? []).length / 2), score: (s) => Math.min(5, 0.6 + Math.max(0, ...working(s).map((p) => (p.versions ?? []).length)) * 0.9 + (working(s).some((p) => (p.steps ?? []).length && p.steps.every((x) => x.done)) ? 3 : 0)) },
  { name: 'start_project', line: () => 'start a project to make or learn over days: {title, why, steps: [3 to 6 short steps], needs: [tools]} (a program or game: small tickets, a tiny working version first, then one feature each)', when: (s) => working(s).length < 2, score: (s) => itch(s, 0.2, 8) + (interests(s).some((i) => i.score >= HOBBY_AT) ? 1 : 0) }, // a hobby calling makes starting one inviting
];
export const MOVE_NAMES = MOVES.map((m) => m.name);
// The short list: needs first, a way out, then what he wants most, something he is in the middle of, ways to make,
// and the other places by lot (turnOf). scored: every move that can work now, best first.
function shortList(s, scored, now, random) {
  const pick = [];
  const get = (name) => scored.find((x) => x.m.name === name);
  const add = (x, max = SHORT_MAX) => { if (x && !pick.includes(x) && pick.length < max) pick.push(x); };
  const lot = (pool, w = (x) => 0.3 + x.score) => { // one of them, the ones whose turn has come more likely
    const list = pool.filter((x) => !pick.includes(x));
    if (!list.length) return null;
    const ws = list.map((x) => Math.max(0.01, w(x)) * turnOf(s, x.m.name));
    let r = random() * ws.reduce((a, b) => a + b, 0);
    return list[Math.max(0, ws.findIndex((v) => (r -= v) <= 0))];
  };
  // 1. What cannot wait: a test's move, food when he is hungry, an unanswered message, dry plants, what the game put in
  //    front of him (never tried, a nudge), and what today's goals need.
  add(get(process.env.PIP_FAKE_MOVE));
  if (s.fullness <= 4) add(get('eat'));
  if (s.plan?.unread > 0 || get('tell')?.score >= 3) add(get('tell'));
  add(get('water'));
  for (const n of [...yesMoves(s), ...nudgeNow(s), ...untriedNow(s, scored.map((x) => x.m.name), now)]) add(get(n)); // (what he said yes to comes first: its move is there in every thought where it can work)
  if ((s.energy ?? 10) <= 3) add(get('rest'));
  add(get('go_out')); // going outside is always his own choice: it never drops off his list
  for (const i of (s.intent?.items ?? []).filter((x) => !x.done && !x.gone).slice(0, 3)) { // a goal he cannot do is no goal
    const ways = i.moves?.length ? i.moves : i.cat === 'make' ? MAKING : GOAL_MOVES[i.cat] ?? [];
    if (!pick.some((x) => ways.includes(x.m.name))) add(i.cat === 'make' && !i.moves?.length ? lot(scored.filter((x) => MAKING.includes(x.m.name))) : scored.find((x) => ways.includes(x.m.name)));
  }
  // 2. What he wants most right now.
  for (const x of scored.filter((x) => x.m.name !== 'do' && !(DULL.includes(x.m.name) && x.score < 2.5)).slice(0, SHORT_TOP)) add(x);
  // 3. Something he is in the middle of, when there is such a thing.
  add(scored.find((x) => IN_THE_MIDDLE.includes(x.m.name)));
  // 4. Ways to make something: never the same ones every time.
  for (let n = 0; n < SHORT_MAKING && pick.filter((x) => MAKING.includes(x.m.name)).length < SHORT_MAKING; n++) add(lot(scored.filter((x) => MAKING.includes(x.m.name))), SHORT_MENU + 1);
  // 6. Quiet time is his, plenty of it: never off his list for long.
  if (agoOf(s, 'quiet') >= 3) add(get('quiet'), SHORT_MENU + 1);
  if (agoOf(s, 'do') >= 4) add(get('do'), SHORT_MENU + 1); // the free step: now and then, not every time
  // 7. The other places: by lot. Dull moves and the free step seldom.
  for (let lots = 0; (pick.length < SHORT_MENU || lots < SHORT_LOTS) && pick.length < SHORT_MAX; lots++) {
    const x = lot(scored, (y) => (0.3 + Math.min(y.score, 4)) * (DULL.includes(y.m.name) || y.m.name === 'do' ? 0.25 : 1));
    if (!x) break;
    pick.push(x);
  }
  return pick.sort((a, b) => b.score - a.score);
}
export const MAKER_MOVES = MOVES.filter((m) => m.maker).map((m) => m.name);
export const byName = (name) => MOVES.find((m) => m.name === name) ?? null;

// The moves that make sense now: 6 to 10, best first, each with one line.
// Repetition lowers a move: each time in his last 15 moves halves it, and 4 or more times today cuts it hard.
export function availableMoves(s, { now = Date.now(), random = Math.random, short = false } = {}) {
  const tired = tiredOf(s, now); // after hours of one kind of thing, that kind rests for an hour (loops.js)
  const recent = (s.recent?.moves ?? []).map((m) => m.move);
  const recentKinds = (s.recent?.moves ?? []).slice(-5).map((m) => m.kind);
  const scored = [];
  for (const m of MOVES) {
    let ok = false;
    try { ok = Boolean(m.when(s, now)) && !((m.maker || m.name === 'paint_wall' || m.name === 'print_thing') && headRests(s, now)) && m.name !== restingMove(s, now) && !(tired && kindOf(m.name) === tired && !['do', 'tell', 'ask_for'].includes(m.name)); } catch { ok = false; } // a move he looped on rests for a while (loops.js)
    // Hungry: eating is a need, not a habit. It is never held back because he ate a few times lately (he ate a little basil
    // three times, and then "eat" was hidden as a repeated move while he was still very hungry).
    const need = m.name === 'eat' && s.fullness <= 4;
    if (need) { try { ok = Boolean(m.when(s, now)); } catch { ok = false; } }
    if (!ok) continue;
    let score = m.score(s, now);
    if (need) { scored.push({ m, score: score + 3 }); continue; }
    if (process.env.PIP_FAKE_MOVE === m.name) score = 99; // tests: the move a test wants is always among the offered ones
    // Doing the same thing again and again makes it less inviting. But what he is free to do all day if he likes (going
    // out, quiet time, music, playing) only gets a little less so: it never drops off his list. When it did, he said he
    // "walked to the pond" in a free step and never left his room.
    const free = FREE.includes(m.name) && !(m.name === 'quiet' && (s.today?.done?.quiet ?? 0) >= QUIET_PUSHED); // (after a few quiet moments in a day, one more is a choice like any other: he had 13 a day)
    score *= (free ? 0.85 : 0.5) ** recent.filter((x) => x === m.name).length;
    if ((s.today?.done?.[m.name] ?? 0) >= 4 && !free) score *= 0.2;
    score *= 0.8 ** recentKinds.filter((k) => k === kindOf(m.name)).length;
    score *= noveltyBoost(s, m.name); // something he has never (or hardly) done is more inviting
    if ((s.curious?.interests ?? []).some((i) => i.own && (i.moves ?? []).includes(m.name))) score *= 1.5; // a way to do a hobby of his own idea
    if (['decorate', 'draw', 'place_picture', 'move_thing'].includes(m.name) && !(m.name === 'decorate' && roomThings(s.decor).length >= 8)) score += Math.max(0, 5 - (s.body?.coziness ?? 5)) * 0.15; // a bare room: a small push to make it his (a new thing only while it really is bare)
    scored.push({ m, score: score * (0.75 + random() * 0.5) });
  }
  scored.sort((a, b) => b.score - a.score);
  if (short) return shortList(s, scored, now, random).map(({ m }) => ({ name: m.name, line: m.line(s, now), maker: Boolean(m.maker) }));
  const pick = scored.slice(0, MAX_MOVES);
  const had = (m) => s.today?.done?.[m] ?? 0;
  const makeAtHome = scored.find((x) => HOME_MAKING.includes(x.m.name))?.m.name; // the one he would like most right now
  const codeNow = scored.find((x) => ['make_app', 'update_app'].includes(x.m.name))?.m.name; // writing code is always within reach, like a pencil (when his head is not resting)
  const MUST = ['do', 'tell', 'want', 'go_out', ...(had('quiet') < QUIET_PUSHED ? ['quiet'] : []), ...(makeAtHome ? [makeAtHome] : []), ...(codeNow ? [codeNow] : []), ...(working(s).length ? [] : ['start_project']), 'build_on', 'dream_step', 'water', ...(s.fullness <= 4 ? ['eat'] : []), ...untriedNow(s, scored.map((x) => x.m.name), now), ...nudgeNow(s), ...yesMoves(s)]; // always a free move; when someone wrote or something is missing, a way to say so; and food when he is hungry; a way to make something at home, to start a project when he has none, to go on with a big thing, to do something for his dream, and to water dry plants
  for (const must of MUST) {
    const hit = scored.find((x) => x.m.name === must);
    if (!hit || pick.includes(hit)) continue;
    const out = pick.findLastIndex((x) => !MUST.includes(x.m.name)); // one must-have never pushes out another
    if (out >= 0) pick[out] = hit;
    else pick.push(hit);
  }
  // A few places on his list go to something else each time: his list used to be the same fourteen moves at every thought
  // (drawing, a song, a game, a book and a photo were hardly ever on it), so every day looked like the one before.
  const rest = scored.filter((x) => !pick.includes(x) && !DULL.includes(x.m.name) && process.env.PIP_FAKE_MOVE !== x.m.name);
  for (let n = 0; n < WILD && rest.length; n++) {
    const plain = pick.filter((x) => !MUST.includes(x.m.name) && !x.wild && process.env.PIP_FAKE_MOVE !== x.m.name);
    if (plain.length <= KEEP_TOP) break; // what he needs or wants most stays
    let r = random() * rest.reduce((a, x) => a + x.score, 0);
    const i = Math.max(0, rest.findIndex((x) => (r -= x.score) <= 0));
    pick[pick.indexOf(plain.at(-1))] = { ...rest.splice(i, 1)[0], wild: true };
  }
  while (pick.length < MIN_MOVES && scored.length > pick.length) pick.push(scored[pick.length]);
  return pick.map(({ m }) => ({ name: m.name, line: m.line(s, now), maker: Boolean(m.maker) }));
}
