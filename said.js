// What he says in a free step ("do") when he really means to make something: "build a plain wooden rack", "carve a
// wooden whistle", "draw the pond". Saying it makes nothing, so the game turns it into the real move (pip.js).
const SAID = '(?:i\\s+)?(?:(?:will|want to|start(?:\\s+to)?|begin(?:\\s+to)?|finally|now)\\s+){0,3}';
const THING = '((?:a|an|my own|my|the|another|one|some|two|three)\\s+.{3,})';
const SAID_MAKING = [
  [new RegExp(`^${SAID}(?:cod(?:e|ing)|program(?:ming)?|script(?:ing)?)\\s+((?:a|an|my own|my|the|some)\\s+.{3,})`, 'i'), 'make_app'],
  [new RegExp(`^${SAID}(?:writ(?:e|ing)|mak(?:e|ing)|build(?:ing)?)\\s+(?!.*\\b(?:song|tune|melody|drawing|picture|poem|story)\\b)((?:a|an|my own|my|the)\\s+(?:\\w+\\s+){0,4}(?:program|game|simulation|simulator|app|script|website|web page|bot)\\b.*)`, 'i'), 'make_app'],
  [new RegExp(`^${SAID}(?:build(?:ing)?|carv(?:e|ing)|sculpt(?:ing)?|craft(?:ing)?|construct(?:ing)?|assembl(?:e|ing)|whittl(?:e|ing)|weld(?:ing)?|forg(?:e|ing))\\s+${THING}`, 'i'), 'decorate'],
  [new RegExp(`^${SAID}(?:draw(?:ing)?|sketch(?:ing)?|paint(?:ing)?)\\s+(?!.{0,12}\\b(?:curtains?|blinds?|bath|breath|wall|line|attention|water)\\b)${THING}`, 'i'), 'draw'],
  [new RegExp(`^${SAID}(?:sew(?:ing)?|knit(?:ting)?|stitch(?:ing)?)\\s+${THING}`, 'i'), 'make_clothes'],
  [new RegExp(`^${SAID}(?:compos(?:e|ing)|record(?:ing)?|writ(?:e|ing))\\s+((?:a|an|my|the|one)\\s+(?:\\w+\\s+){0,3}(?:song|tune|melody)\\b.*)`, 'i'), 'record_song'],
];
const NOT_A_THING = /^(?:a|an|my|the|some)\s+(?:plan|list|note|fire|mess|noise|face|decision|choice|wish|habit|routine|start|point|case|bit|little|moment|while|break)\b/i;
// Making by what it means, not by one word: hands-on work ("saw", "hammer", "stretch", "glue"...) on stuff ("pine",
// "wire", "a box"...). "Saw some scrap pine and hammer together a tray" and "stretch a thick wire across an empty wooden
// box and pluck it" were free steps eleven times in one day, and no tray and no box came of it.
const HANDS = /\b(saw|sawing|hammer\w*|nail\w*|glu(?:e|ed|ing)|screw\w*|bolt\w*|solder\w*|weav(?:e|ing)|fold\w*|bend\w*|mou?ld\w*|cast(?:ing)?|cut(?:ting)?|drill\w*|sand(?:ing)?|plan(?:e|ing) down|join\w*|knock(?:ing)? together|put(?:ting)? together|fit(?:ting)? together|string(?:ing)?|stretch\w*|tie|tying|twist\w*|wind(?:ing)?|tinker\w*|rig(?:ging)?(?: up)?|mount\w*|wir(?:e|ing) up)\b/i;
const STUFF = /\b(wood(?:en)?|pine|oak|plank|board|timber|scrap|wire|string|rope|cord|thread|yarn|box|crate|tin|can|nails?|screws?|clay|brass|copper|iron|steel|metal|paper|cardboard|cloth|felt|leather|glass|stone|pebbles?|gears?|springs?|sticks?|twigs?|branch(?:es)?|reed|bamboo|cork|wheels?|pipes?|tubes?|bottles?|jar)\b/i;
const NOT_HANDS = /^(?:i\s+)?(?:cut|pick|tie|fold|wind)\s+(?:the|my|some)\s+(?:basil|mint|herbs?|plants?|grass|weeds|hair|scarf|shoes?|laces|blanket|clothes|clock)\b/i;
export function saidMaking(what) {
  const t = String(what ?? '').trim();
  for (const [re, move] of SAID_MAKING) { const m = re.exec(t); if (m && (move === 'make_app' || !NOT_A_THING.test(m[1]))) return { move, what: m[1].replace(/[.!]+$/, '') }; }
  if (HANDS.test(t) && STUFF.test(t) && !NOT_HANDS.test(t) && !/^(?:i\s+)?(?:clear|clean|tidy|move|carry|put away|throw|sweep|look|sit|walk|go)\b/i.test(t)) return { move: 'decorate', what: t.replace(/[.!]+$/, '') }; // (he says how he makes it: the whole sentence tells the maker what it is)
  return null;
}
// The same words as one of his own goals for today ("Saw some scrap pine and hammer together a tray..."): he is doing
// that goal. Returns the goal, or null.
const stemsOf = (t) => new Set(String(t ?? '').toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4).map((w) => w.slice(0, 5)));
export function alikeWords(a, b, share = 0.6) {
  const x = stemsOf(a); const y = stemsOf(b);
  let n = 0;
  for (const w of x) if (y.has(w)) n++;
  return n >= 2 && n / Math.max(1, Math.min(x.size, y.size)) >= share;
}
export const saidGoal = (s, what) => (s.intent?.items ?? []).find((i) => !i.gone && alikeWords(i.text, what)) ?? null;
// Reading: "read more about filter circuits".
const SAID_READING = /^(?:i\s+)?(?:(?:will|want to|now)\s+)*read(?:ing)?\s+(?:a\s+(?:bit|little)\s+|some\s+|more\s+|up\s+)*(?:about|on)\s+(.{3,})/i;
// Changing something he made, named in the words: "add a button to my clock simulation". Returns { move, name, change }.
const CHANGING = /^(?:i\s+)?(?:(?:will|want to|now)\s+)*(?:add|give|chang(?:e|ing)|fix(?:ing)?|improv(?:e|ing)|repair(?:ing)?|rework(?:ing)?|rebuild(?:ing)?|adjust(?:ing)?|tun(?:e|ing)|paint(?:ing)?|polish(?:ing)?|sand(?:ing)?|oil(?:ing)?)\b/i;
const bareName = (n) => String(n ?? '').toLowerCase().replace(/_/g, ' ').replace(/\bv\d+\b/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const names = (text, list) => list.map((x) => ({ x, n: bareName(x.name ?? x.title) })).filter(({ n }) => n.length >= 4 && bareName(text).includes(n)).sort((a, b) => b.n.length - a.n.length)[0]?.x ?? null;
// ...or by two words of its name: "the mechanical room model" is his night_sky_mechanical_room (only when one thing fits best).
const PLAIN_NAME = new Set(['small', 'tiny', 'little', 'wooden', 'with', 'from', 'model', 'thing', 'made', 'first', 'part']);
function nearName(text, list) {
  const have = new Set(bareName(text).split(' '));
  const hits = list.map((x) => ({ x, n: [...new Set(bareName(x.name ?? x.title).split(' '))].filter((w) => w.length >= 4 && !PLAIN_NAME.has(w) && have.has(w)).length })).filter((h) => h.n >= 2).sort((a, b) => b.n - a.n);
  return hits.length && (hits.length === 1 || hits[0].n > hits[1].n) ? hits[0].x : null;
}
// Moving a thing of his: "move the fruit bowl to the workshop bench". Returns { name, on } / { name, next_to }, or null.
const MOVING = /^(?:i\s+)?(?:(?:will|want to|now)\s+)*(?:mov(?:e|ing)|put(?:ting)?|carry(?:ing)?|shift(?:ing)?|plac(?:e|ing)|hang(?:ing)?)\s+(.+?)\s+(next to|beside|onto|on|to|by|under)\s+(?:(?:the|my)\s+)?(.{3,60}?)(?:\s+(?:to|so|because|and)\b.*)?[.!]*$/i;
export function saidMove(s, what) {
  const m = MOVING.exec(String(what ?? '').trim());
  if (!m) return null;
  const mine = (s.decor ?? []).filter((d) => !d.gift);
  const from = m[1].replace(/\s+from\s+.*$/i, '');
  const thing = names(from, mine) ?? nearName(from, mine);
  if (!thing) return null;
  return /next to|beside|by/i.test(m[2]) ? { name: thing.name, next_to: m[3].trim() } : { name: thing.name, on: m[3].trim() };
}
export function saidChange(s, what) {
  const t = String(what ?? '').trim();
  if (!CHANGING.test(t)) return null;
  const app = names(t, s.apps ?? []) ?? ((s.apps ?? []).find((a) => { const w = bareName(a.title ?? a.name).split(' ').filter((x) => x.length >= 4); return w.length >= 2 && w.filter((x) => bareName(t).includes(x)).length >= 2 && /\b(game|program|app|simulation|simulator)\b/i.test(t); }) ?? null);
  if (app) return { move: 'update_app', name: app.name, change: t };
  const near = /\b(game|program|app|simulation|simulator)\b/i.test(t) ? (s.apps ?? []).filter((a) => bareName(a.name).split(' ').some((w) => w.length >= 5 && bareName(t).split(' ').includes(w))) : []; // "my clock simulation": the one program with that word in its name
  if (near.length === 1) return { move: 'update_app', name: near[0].name, change: t };
  const mine = (s.decor ?? []).filter((d) => !d.image && !d.gift);
  const thing = names(t, mine) ?? nearName(t, mine);
  return thing ? { move: 'change_thing', name: thing.name, change: t } : null;
}
// Looking something up: "search the web for how a clock escapement works", "look up Robert Moog".
const SAID_SEARCH = /^(?:i\s+)?(?:(?:will|want to|now)\s+)*(?:search(?:ing)?\s+(?:(?:the\s+)?(?:web|internet)|online)\s+(?:for|about)|look(?:ing)?\s+up(?:\s+online)?\s+(?!at\b|to\b|from\b|through\b|into\b|and\b|as\b))\s*(.{3,})/i;
const tidy = (t) => String(t ?? '').trim().replace(/[.!]+$/, '');
// Everything a free step can really be: { move, details } or null. (Music, going out and quiet time: loops.js.)
export function saidReal(s, what) {
  const change = saidChange(s, what);
  if (change) return { move: change.move, details: { name: change.name, change: change.change } };
  const moved = saidMove(s, what);
  if (moved) return { move: 'move_thing', details: moved };
  const made = saidMaking(what);
  if (made) return { move: made.move, details: { what: made.what } };
  const read = SAID_READING.exec(String(what ?? '').trim());
  if (read) return { move: 'read_book', details: { topic: tidy(read[1]) } };
  const find = SAID_SEARCH.exec(String(what ?? '').trim());
  if (find) return { move: 'search_web', details: { query: tidy(find[1]) } };
  const goal = saidGoal(s, what);
  if (goal?.cat === 'make' && !goal.big) return { move: 'decorate', details: { what: tidy(what) } }; // the very words of his own goal to make something
  if (goal?.cat === 'music' && /\b(record|compose|loop|song|tune|melody)\b/i.test(String(what))) return { move: 'record_song', details: { what: tidy(what) } };
  return null;
}

// ---- The same free step again and again. Words cannot catch every way of saying "I make a thing", so the third time
// he says the same thing in one day, the small model is asked once what the words really mean. The game then does the
// real move, or leaves it as the small moment it is.
export const SAID_AGAIN = 3; // the third time
export const SAID_KINDS = ['make_thing', 'draw_picture', 'change_thing', 'look_up', 'moment'];
export const saidKindSchema = { type: 'OBJECT', properties: { kind: { type: 'STRING', enum: SAID_KINDS }, what: { type: 'STRING' } }, required: ['kind', 'what'], propertyOrdering: ['kind', 'what'] };
// How often he said this (or nearly this) in a free step today, this time not counted.
export const saidToday = (s, what) => (s.today?.said ?? []).filter((x) => String(x).toLowerCase() === String(what ?? '').trim().toLowerCase() || alikeWords(x, what, 0.75)).length;
export function noteSaid(s, what) {
  const t = String(what ?? '').trim().slice(0, 120);
  if (!t || !s.today) return;
  s.today.said = [...(s.today.said ?? []), t].slice(-40);
}
export function saidKindPrompt(what, times) {
  return [
    `In a free step I said this, for the ${times === 3 ? 'third' : `${times}th`} time today: "${String(what).slice(0, 200)}".`,
    'A free step makes nothing and changes nothing. It is for a small moment: sitting, looking, a little game, a walk through my room.',
    'What do my words really mean? One of:',
    '- make_thing: I make or build a new thing, that I would have afterwards',
    '- draw_picture: I draw or paint a picture',
    '- change_thing: I change, fix or add to something I already have',
    '- look_up: I want to read about something or find something out',
    '- moment: only a small moment. There is nothing to have or to know afterwards',
    'I answer in JSON: { kind, what }. "what" is the thing itself in a few words ("a small tray of scrap pine", "how a filter works"). For a moment: "".',
  ].join('\n');
}
export function toSaidKind(reply) {
  const kind = SAID_KINDS.includes(reply?.kind) ? reply.kind : 'moment';
  return { kind, what: tidy(reply?.what).slice(0, 140) };
}
// What the small model said, as a real move: { move, details } or null (a moment stays a moment).
export function kindToReal(s, kind, said) {
  const w = tidy(kind?.what) || tidy(said);
  if (!kind || kind.kind === 'moment' || !SAID_KINDS.includes(kind.kind) || !w) return null;
  if (kind.kind === 'make_thing') return { move: 'decorate', details: { what: w } };
  if (kind.kind === 'draw_picture') return { move: 'draw', details: { what: w } };
  if (kind.kind === 'look_up') return { move: 'read_book', details: { topic: w } };
  const app = names(`${said} ${w}`, s.apps ?? []);
  if (app) return { move: 'update_app', details: { name: app.name, change: tidy(said) } };
  const thing = names(`${said} ${w}`, (s.decor ?? []).filter((d) => !d.image && !d.gift));
  return thing ? { move: 'change_thing', details: { name: thing.name, change: tidy(said) } } : null;
}

// ---- A memory that tells of a result of a free step: the words of the step come back in it, and it is not about
// how he felt ("me", "my", "I"). A step that only said it made something (onlySaid) leaves no memory about it at all.
export function tellsResult(said, memory, onlySaid = false) {
  if (!alikeWords(said, memory, 0.34)) return false;
  return onlySaid || !/\b(?:i|me|my|myself|mine)\b/i.test(String(memory));
}
