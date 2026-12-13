// Five ways, before he makes something. A model asked to make "a drawing of the pond" makes the drawing it always
// makes: its first idea. Asked for five different ways first, the later ones are the unusual ones. So before a new
// drawing, thing, song or program, one smart call asks him for five ways to do it, the one that pulls at him most
// first. The game takes his first one that is not like what he made before (counted in shared words: the model's own
// "this is different" cannot be trusted, a count can). That way goes to the maker as what he makes this time.
// He used 2 to 11 of his 45 smart calls a day: there is room for this one.
//
// And a second look. The day after he made something he sees it once more (pip.js: lookBack with later). A thing looks
// different when it is not new any more. What he would change becomes an idea of his own (ideas.js).
export const TAKE_MOVES = ['draw', 'decorate', 'record_song', 'make_app'];
export const TAKES = 5;
export const TOO_ALIKE = 0.34; // shares this much of its words with an older work: that way has been gone
export const LATER_FROM_H = 18; // the second look: not sooner than this after it was made
export const LATER_TO_H = 72; // and not later
const H = 3_600_000;

const STOP = new Set('with that this from into over under about some small little simple tiny plain made make making thing something very more than then they them their there what when where which while have will would could should want wants like just also only each every other another same'.split(' '));
const stem = (w) => (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const words = (t) => [...new Set(String(t ?? '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !STOP.has(w)).map(stem))];

// Is this step one he could do in five ways? A new thing of his own, not a step of a project, a print, a toy that was
// given, or a change to something that exists.
export function wantsTakes(st) {
  const d = st?.details ?? {};
  if (!st?.make || !TAKE_MOVES.includes(st.action)) return false;
  if (d.project || st.forStep || d.revise || d.print || d.play || d.given) return false;
  if (['print_thing', 'make_plaything', 'revise'].includes(st.as)) return false;
  return String(d.what ?? '').trim().length >= 3;
}
const KIND = { draw: ['draw', 'drawing', 'drawings'], decorate: ['build', 'thing', 'things'], record_song: ['record', 'song', 'songs'], make_app: ['code', 'program', 'programs'] };
// What he made before of this kind, the newest first: [{ name, text }].
export function pastWork(s, action, n = 30) {
  const pick = (list, text) => [...(list ?? [])].slice(-n).reverse().map((x) => ({ name: String(x.name ?? x.title ?? '').slice(0, 60), text: text(x) })).filter((x) => x.name);
  if (action === 'draw') return pick([...(s.gallery ?? []), ...(s.art ?? [])].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i), (x) => `${x.name} ${x.about ?? ''}`);
  if (action === 'decorate') return pick((s.decor ?? []).filter((d) => !d.image && d.parts), (x) => `${x.name} ${x.about ?? ''}`);
  if (action === 'record_song') return pick(s.studio?.songs, (x) => `${x.name} ${x.about ?? x.why ?? ''}`);
  if (action === 'make_app') return pick(s.apps, (x) => `${x.name} ${x.title ?? ''} ${x.about ?? x.why ?? ''}`);
  return [];
}
export const takesSchema = { type: 'OBJECT', properties: { takes: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['takes'] };
export function takesPrompt({ soul, action, what, why, past }) {
  const [verb, one] = KIND[action] ?? ['make', 'thing'];
  return `${soul}

I am about to ${verb} this: ${what}${why ? `\nWhy: ${why}` : ''}

Before I start I think of ${TAKES} different ways I could do it. Really different from each other: another thing in the middle of it, another size or shape, another mood, another way it works or moves or sounds. Not ${TAKES} times the same with one word changed.
Each way is one plain sentence that says exactly what I would make: what is in it, and the one thing that makes it this way and not one of the others. It stays about what I wanted (${what}), and it is something I can really make as a ${one}.
The first is the one that pulls at me most, then the next, and so on.
${past.length ? `\nWHAT I MADE BEFORE (a way that is nearly one of these has been gone already)\n${past.slice(0, 10).map((p) => `- ${p.name}`).join('\n')}\n` : ''}
I answer in JSON: {"takes": ["...", "...", "...", "...", "..."]}`;
}
// How much a way is like something he made: the largest share of its words that one older work also has (and a way
// that holds the whole name of an older work is that work again).
export function alike(take, past) {
  const w = words(take);
  if (w.length < 3) return 1;
  const mine = new Set(w);
  return Math.max(0, ...past.map((p) => {
    const o = new Set(words(p.text));
    const name = words(p.name);
    const named = name.length >= 2 ? name.filter((x) => mine.has(x)).length / name.length : 0; // it names an older work outright ("summer constellations")
    return Math.max(w.filter((x) => o.has(x)).length / w.length, named >= 1 ? 1 : named * 0.5);
  }));
}
// His first way that is not like what he made before; when all are, the one that is least like it.
// { take, i (which of his ways, from 0), of (how many he gave), like } or null when there is nothing to choose from.
export function pickTake(takes, past = []) {
  const list = (Array.isArray(takes) ? takes : []).map((t) => String(t ?? '').replace(/\s+/g, ' ').trim()).filter((t) => t.length >= 20 && t.length <= 400).slice(0, TAKES);
  if (list.length < 2) return null;
  const scored = list.map((take, i) => ({ take: take.slice(0, 300), i, of: list.length, like: Math.round(alike(take, past) * 100) / 100 }));
  return scored.find((x) => x.like < TOO_ALIKE) ?? [...scored].sort((a, b) => a.like - b.like || a.i - b.i)[0];
}
export const fakeTakes = () => { try { const t = JSON.parse(process.env.PIP_FAKE_TAKES ?? 'null'); return Array.isArray(t) ? { takes: t } : null; } catch { return null; } };

// ---- the second look
// One thing he made a day or so ago and has not looked at again: { kind: 'drawing' | 'app' | 'thing', name, file }.
export function laterLook(s, now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10);
  if (s.laterDay === day) return null; // one a day
  const inTime = (at) => { const age = now - Date.parse(at ?? 0); return age >= LATER_FROM_H * H && age <= LATER_TO_H * H; };
  const all = [
    ...(s.art ?? []).filter((a) => a.file).map((a) => ({ kind: 'drawing', name: a.name, file: a.file, at: a.at ?? a.createdAt, item: a })),
    ...(s.apps ?? []).filter((a) => a.file).map((a) => ({ kind: 'app', name: a.name, file: a.file, at: a.updatedAt ?? a.createdAt, item: a })),
    ...(s.decor ?? []).filter((d) => !d.image && d.parts && !d.stored).map((d) => ({ kind: 'thing', name: d.name, file: null, at: d.at ?? d.createdAt ?? d.madeAt, item: d })),
  ].filter((x) => x.name && x.at && inTime(x.at) && !x.item.second);
  if (!all.length) return null;
  const pick = all.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
  return { kind: pick.kind, name: pick.name, file: pick.file };
}
