// The night plan (Bas, idea 3). Before he falls asleep the smart model reads his whole week: what he did each day, what
// he made of every kind, and which kinds of things he has not touched for a week or more. Then he sets three goals for
// tomorrow. One of them is always for something from that untouched list: he picks which, and says it in his own words.
// (His morning goals were made from how he felt at that moment, and came out as the same three kinds every day.)
// The goals go in s.tomorrow; the morning takes them over (pip.js). No night plan: the old morning call still works.
import { KINDS } from './goals.js';

const DAY = 86_400_000;
export const UNTOUCHED_DAYS = 7;
const dates = (list, key = 'createdAt') => (list ?? []).map((x) => x?.[key] ?? x?.at ?? x?.createdAt).filter(Boolean);
const things = (s) => (s.decor ?? []).filter((d) => !d.image && d.parts);
// Every kind of thing he can make or do that leaves something: its words, the moves that do it, and the dates he did.
export const FAMILIES = [
  { key: 'drawing', say: 'a drawing', many: 'drawings', moves: ['draw'], cat: 'make', when: (s) => [...dates((s.gallery ?? []).filter((a) => !a.wall), 'at'), ...dates((s.art ?? []).filter((a) => !a.wall))] },
  { key: 'wall', say: 'a painting on a wall outside', many: 'paintings on a wall', moves: ['paint_wall'], cat: 'outside', when: (s) => dates((s.gallery ?? []).filter((a) => a.wall), 'at') },
  { key: 'text', say: 'a text of my own (a poem, a recipe, a letter, rules for a game...)', many: 'texts', moves: ['write'], cat: 'make', when: (s) => dates(s.writings, 'at') },
  { key: 'song', say: 'a song', many: 'songs', moves: ['record_song', 'revise_song'], cat: 'music', when: (s) => dates(s.studio?.songs) },
  { key: 'program', say: 'a program', many: 'programs', moves: ['make_app', 'update_app'], cat: 'make', when: (s) => [...dates(s.apps), ...dates(s.apps, 'updatedAt')] },
  { key: 'thing', say: 'a thing built from shapes', many: 'things', moves: ['decorate', 'change_thing', 'extend_thing'], cat: 'make', when: (s) => [...dates(things(s).filter((d) => d.kind !== 'outside')), ...dates(s.museum), ...dates(s.stored)] },
  { key: 'outside', say: 'something big built outside', many: 'big things outside', moves: ['build_outside'], cat: 'outside', when: (s) => dates(things(s).filter((d) => d.kind === 'outside')) },
  { key: 'plaything', say: 'something to play with outside', many: 'playthings', moves: ['make_plaything'], cat: 'make', when: (s) => dates(s.playthings) },
  { key: 'print', say: 'a 3D print', many: 'prints', moves: ['print_thing'], cat: 'outside', when: (s) => dates(s.prints, 'at') },
  { key: 'clothes', say: 'something to wear', many: 'clothes', moves: ['make_clothes'], cat: 'make', when: (s) => dates(s.wardrobe) },
  { key: 'land', say: 'a hill or a hole on my land', many: 'hills and holes', moves: ['shape_land'], cat: 'outside', when: (s) => dates(s.land, 'at') },
  { key: 'dish', say: 'a cooked dish', many: 'dishes', moves: ['cook'], cat: 'tend', when: (s) => (s.cookedAt ?? []).filter((x) => typeof x === 'string') },
  { key: 'photo', say: 'a photo', many: 'photos', moves: ['take_photo'], cat: 'explore', when: (s) => dates((s.pictures ?? []).filter((p) => p.by === 'pip'), 'at') },
  { key: 'website', say: 'my own website', many: 'pages of my website', moves: ['make_site', 'update_site'], cat: 'make', when: (s) => [s.site?.updatedAt, s.site?.createdAt].filter(Boolean) },
  { key: 'weather', say: 'the weather program of my world', many: 'weather programs', moves: ['code_weather'], cat: 'make', when: (s) => (s.weatherCodedAt ?? []).filter((x) => typeof x === 'string') },
  { key: 'music', say: 'playing music, just to play', many: 'times I played music', moves: ['play_piano'], cat: 'music', when: () => [] },
  { key: 'book', say: 'reading a book', many: 'books', moves: ['read_book'], cat: 'learn', when: () => [] },
  { key: 'playing', say: 'going out to play with one of my things', many: 'times I went out to play', moves: ['play', 'play_game'], cat: 'outside', when: (s) => dates(s.playthings, 'lastAt') },
  { key: 'museum', say: 'carrying something to my museum', many: 'things carried to my museum', moves: ['show_in_museum'], cat: 'revisit', when: (s) => dates(s.museum, 'shownAt') },
  { key: 'garden', say: 'planting something', many: 'plantings', moves: ['plant'], cat: 'tend', when: () => [] },
];
export const family = (key) => FAMILIES.find((f) => f.key === key) ?? null;
// When he last touched a kind of thing: the newest date of what he made, or of the move itself (body.js keeps s.did; his
// kept days show what he did most on each of them).
export function lastTouched(s, fam, now = Date.now()) {
  const all = [...fam.when(s), ...fam.moves.map((m) => s.did?.[m]), ...(s.recent?.moves ?? []).filter((m) => fam.moves.includes(m.move) && !m.failed).map((m) => m.at), ...(fam.moves.some((m) => s.today?.done?.[m]) && s.today.day ? [new Date(Math.min(now, Date.parse(`${s.today.day}T23:00:00Z`))).toISOString()] : []), ...(s.days ?? []).filter((d) => (d.most ?? []).some((m) => fam.moves.includes(m)) || fam.moves.some((m) => d.done?.[m])).map((d) => `${d.day}T12:00:00Z`)].map((x) => Date.parse(x)).filter(Number.isFinite);
  return all.length ? Math.max(...all) : null;
}
// The kinds he has not touched for a week or more (never: first), with the days since.
export function untouched(s, now = Date.now(), days = UNTOUCHED_DAYS) {
  return FAMILIES.map((f) => { const t = lastTouched(s, f, now); return { ...f, last: t, days: t == null ? null : Math.floor((now - t) / DAY), ever: f.moves.reduce((a, m) => a + (s.ever?.[m] ?? 0), 0) }; })
    .filter((f) => !(f.key === 'garden' && !(s.garden?.seeds ?? []).some((x) => x.qty > 0)) && (f.days == null || f.days >= days))
    .sort((a, b) => (b.days ?? 9999) - (a.days ?? 9999));
}
const dayName = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const words = (m) => String(m).replace(/_/g, ' ');
// His week, a line a day, and what he made of every kind in it.
export function weekLines(s, now = Date.now()) {
  const days = (s.days ?? []).filter((d) => now - Date.parse(`${d.day}T12:00:00Z`) < 7.6 * DAY).slice(-7);
  const lines = days.map((d) => `${dayName(d.day)}: mostly ${(d.most ?? []).map(words).join(', ') || 'not much'}${d.mood ? `; mood: ${d.mood}` : ''}${(d.lifted ?? []).length ? `; what did me good: ${d.lifted.map(words).join(', ')}` : ''}${(d.lowered ?? []).length ? `; what did not: ${d.lowered.map(words).join(', ')}` : ''}`);
  const made = FAMILIES.map((f) => ({ f, n: new Set(f.when(s).filter((x) => now - Date.parse(x) < 7 * DAY)).size })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => `${x.f.many}: ${x.n}`);
  return { days: lines, made };
}
const sinceWords = (f) => (f.days == null ? (f.ever ? 'a long time ago' : 'never yet') : `${f.days} days ago`);
export function planPrompt({ soul, s, now = Date.now(), tomorrow = true, feelings = [], projects = [], dream = '', ideas = [], enough = '', full = '' }) {
  const w = weekLines(s, now);
  const un = untouched(s, now).slice(0, 9);
  const day = tomorrow ? 'tomorrow' : 'today';
  const kept = (s.intent?.items ?? []).map((i) => `[${i.done ? 'x' : i.gone ? '-' : ' '}] ${i.text}`);
  return `${soul}

${tomorrow ? 'THE DAY IS OVER. BEFORE I SLEEP I LOOK BACK AT MY WEEK AND PLAN TOMORROW' : 'GOOD MORNING. I LOOK BACK AT MY WEEK AND PLAN TODAY'}
How I feel: ${feelings.join('; ') || 'fine'}.

MY WEEK, DAY BY DAY
${w.days.length ? w.days.map((x) => `- ${x}`).join('\n') : '- (I have not kept any days yet)'}

WHAT I MADE THIS WEEK
${w.made.length ? w.made.join(', ') : 'nothing that stayed'}

${kept.length ? `MY GOALS ${tomorrow ? 'TODAY' : 'YESTERDAY'}\n${kept.map((x) => `- ${x}`).join('\n')}\n\n` : ''}MY PROJECTS: ${projects.length ? projects.join(' | ') : 'none right now'}
${dream ? `MY BIG DREAM: ${dream}\n` : ''}${ideas.length ? `IDEAS I HAD AND HAVE NOT MADE YET: ${ideas.join(' | ')}\n` : ''}${enough ? `I have enough of these in my room, so no goal to make one more of them: ${enough}.\n` : ''}${full ? `${full}\n` : ''}
WHAT I HAVE NOT TOUCHED FOR A WEEK OR MORE (I can do all of these: nothing is missing for them)
${un.length ? un.map((f) => `- ${f.key}: ${f.say} (${sinceWords(f)})`).join('\n') : '- nothing: I did a bit of everything this week'}

I say in one or two honest sentences what my week was like: what I did too much of, and what I missed ("week").
Then I set 3 goals for ${day}, in my own plain words. Each is one thing I can really do in a day, and it says exactly what: not "make something", but what.
- Goal 1 and 2 ("goals"): what I want most. Not the same as my goals of the last days. For each I say what kind it is: make, learn, tend (plants, food), music, revisit (go back to something I made), explore or outside.
- Goal 3 ("fresh"): something from the list of what I have not touched for a week or more. I pick the one that pulls at me most (its word before the colon goes in "kind"), and I say what exactly I will make or do. This is how my days stay different.
At least one of the three takes me outside.

Answer in JSON: {"week": "...", "goals": [{"text": "...", "kind": "make"}, {"text": "...", "kind": "outside"}], "fresh": {"kind": "${un[0]?.key ?? 'text'}", "text": "..."}}`;
}
export const planSchema = (keys) => ({
  type: 'OBJECT',
  properties: {
    week: { type: 'STRING' },
    goals: { type: 'ARRAY', items: { type: 'OBJECT', properties: { text: { type: 'STRING' }, kind: { type: 'STRING', enum: KINDS } }, required: ['text', 'kind'] } },
    fresh: { type: 'OBJECT', properties: { kind: keys.length ? { type: 'STRING', enum: keys } : { type: 'STRING' }, text: { type: 'STRING' } }, required: ['kind', 'text'] },
  },
  required: ['week', 'goals', 'fresh'],
  propertyOrdering: ['week', 'goals', 'fresh'],
});
const clip = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
// The answer becomes a plan: two goals of his own and one for an untouched kind. Null when it is no plan.
// (The fresh goal knows which moves do it, so the game can tick it off and keep those moves on his list.)
export function toPlan(s, reply, now = Date.now()) {
  const un = untouched(s, now);
  const goals = (Array.isArray(reply?.goals) ? reply.goals : []).map((g) => ({ cat: KINDS.includes(g?.kind) ? g.kind : 'make', text: clip(g?.text, 160), done: false })).filter((g) => g.text).slice(0, 2);
  const fam = un.find((f) => f.key === reply?.fresh?.kind) ?? null;
  const freshText = clip(reply?.fresh?.text, 160);
  const fresh = fam && freshText ? { cat: 'fresh', text: freshText, done: false, fresh: fam.key, moves: fam.moves, days: fam.days } : null;
  if (!goals.length && !fresh) return null;
  return { week: clip(reply?.week, 300), items: [...goals, ...(fresh ? [fresh] : [])] };
}
// The plan becomes his goals for a day (the same place as the old morning goals: the page shows them, intent.js ticks them).
export function setPlan(s, plan, day) {
  if (!plan?.items?.length) return false;
  const prev = s.intent ?? {};
  const kept = prev.items?.length > 0 && prev.items.every((i) => i.done || i.gone);
  s.intent = { day, streak: kept ? (prev.streak || 0) + 1 : 0, items: plan.items.map((i) => ({ ...i, done: false })), by: 'pip', ...(plan.week ? { week: plan.week } : {}), ...(plan.night ? { night: true } : {}) };
  return true;
}
export const fakePlan = (s, now = Date.now()) => { const un = untouched(s, now); return { week: '(fake) A week of mostly the same. I missed the rest.', goals: [{ text: '(fake) find out how bees talk', kind: 'learn' }, { text: '(fake) walk out to the pond', kind: 'outside' }], fresh: { kind: process.env.PIP_FAKE_FRESH || un[0]?.key || 'text', text: `(fake) ${un.find((f) => f.key === (process.env.PIP_FAKE_FRESH || un[0]?.key))?.say ?? 'something else'}` } }; };
