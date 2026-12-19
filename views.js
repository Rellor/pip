// What he thinks of his own work, and taking it apart.
// - Every thing he makes keeps its real reason (why he made it). After he has made something he looks at it, and what he
//   thinks of it then is kept with the thing, in his own words. When he sees it again later (in his museum, in his
//   workshop) he may think something new: the newest view is shown, the older ones are kept behind it.
// - He may take apart or destroy anything he made. It is really gone from his world, but a record stays: what it was,
//   why he made it, what he thought of it, and why he took it apart.
export const VIEWS_KEPT = 4;
export const GONE_KEPT = 60;
const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const bare = (n) => clip(n, 80).toLowerCase().replace(/^(my|the|a|an)\s+/, '');
const lists = (s) => [['drawing', s.art ?? []], ['program', s.apps ?? []], ['thing', (s.decor ?? []).filter((d) => !d.image)], ['thing', s.stored ?? []], ['thing', s.museum ?? []], ['thing', s.playthings ?? []], ['song', s.studio?.songs ?? []], ['clothes', s.wardrobe ?? []]];
const nameOf = (x) => x.name ?? x.title ?? '';
// Something he made, by its name: { item, kind } (the newest one with that name), or null.
// (A drawing and a thing can have the same name: "pendulum clock". With `kind` given, that kind is looked at first.)
export function findMade(s, name, kind = null) {
  const n = bare(name);
  if (n.length < 2) return null;
  const all = lists(s);
  const ordered = kind ? [...all.filter(([k]) => k === kind), ...all.filter(([k]) => k !== kind)] : all;
  for (const exact of [true, false]) for (const [kind, list] of ordered) {
    const item = [...list].reverse().find((x) => (exact ? bare(nameOf(x)) === n || bare(x.title) === n : n.length > 3 && (bare(nameOf(x)).includes(n) || n.includes(bare(nameOf(x))))));
    if (item) return { item, kind };
  }
  return null;
}
// The things he made and never said anything about, newest first (at most n): he catches up, a few each time he thinks.
export function unviewed(s, n = 3) {
  const out = [];
  for (const [kind, list] of lists(s)) for (const item of list) if (!item.thinks && nameOf(item) && !item.gift && item.source !== 'gift') out.push({ item, kind, at: Date.parse(item.createdAt ?? item.at ?? 0) || 0 });
  return out.sort((a, b) => b.at - a.at).slice(0, n);
}
// What he thinks of it now, in his own words. Returns the thing, or null when it is not his or he said nothing.
export function setView(s, name, text, now = Date.now(), kind = null) {
  const words = clip(text, 300);
  const hit = findMade(s, name, kind);
  if (!hit || words.length < 6) return null;
  const at = new Date(now).toISOString();
  hit.item.views = [...(hit.item.views ?? []), { at, text: words }].slice(-VIEWS_KEPT);
  hit.item.thinks = words;
  hit.item.thinksAt = at;
  return hit;
}

// What it is, in one plain sentence, kept with the thing from the moment it is made (its card shows it first). Said
// once: a later word about it is a view (setView), not a new description. Returns the thing, or null.
export function setAbout(s, name, text, kind = null) {
  const words = clip(text, 220);
  const hit = findMade(s, name, kind);
  if (!hit || words.length < 6 || hit.item.about) return null;
  hit.item.about = words;
  return hit;
}

// His album (s.gallery) keeps every drawing he ever made, long after it left the short list of his newest ones (s.art).
// So what belongs to a drawing goes into the album with it: what it is, why he made it, what he thinks of it.
export function keepInAlbum(s) {
  const album = new Map((s.gallery ?? []).map((g) => [g.id, g]));
  for (const a of s.art ?? []) {
    const g = album.get(a.id);
    if (g) for (const k of ['about', 'why', 'thinks', 'thinksAt', 'mood']) if (a[k] && g[k] !== a[k]) g[k] = a[k];
  }
}

// He takes something apart (or throws it away, or destroys it). `why` is his reason: without one it stays.
// Returns { gone } (the record that is kept) or { failed }.
export function takeApart(s, name, why, now = Date.now()) {
  const reason = clip(why, 240);
  const n = bare(name);
  if (n.length < 2) return { failed: 'I did not say what I take apart' };
  if (reason.length < 8) return { failed: `I do not take ${clip(name, 40)} apart without a reason: I say why` };
  const places = [['room', 'decor'], ['chest', 'stored'], ['museum', 'museum'], ['playthings', 'playthings'], ['computer', 'apps']]; // (a program he does not like goes the same way: Bas, "if he doesn't like something it should just go")
  const plain = (x) => bare(x).replace(/[_-]+/g, ' ').replace(/^program\s+|\s+program$/g, '').trim();
  const hits = [(x) => plain(x.name) === plain(n), (x) => n.length > 3 && (bare(x.name).includes(n) || n.includes(bare(x.name)))]; // the exact name first, everywhere: a program and a thing may be named nearly alike
  for (const hit of hits) for (const [where, key] of places) {
    const list = s[key] ?? [];
    const d = list.find((x) => !x.image && !x.art && hit(x));
    if (!d) continue;
    if (key === 'decor') for (const x of s.decor) if (String(x.base ?? '').split('#')[0] === d.id) delete x.base; // what stood on it stays
    s[key] = list.filter((x) => x.id !== d.id);
    const gone = { id: d.id, name: d.name, ...(d.about ? { about: d.about } : {}), why: clip(d.why, 200), thinks: d.thinks ?? null, parts: d.parts ?? [], createdAt: d.createdAt ?? d.at ?? null, goneAt: new Date(now).toISOString(), said: reason, from: where, ...(key === 'apps' ? { program: true, file: d.file ?? null } : {}) };
    s.gone = [...(s.gone ?? []), gone].slice(-GONE_KEPT);
    return { gone };
  }
  return { failed: `I have no thing called "${clip(name, 60)}" to take apart` };
}
// What he could take apart (for the move): the things in his room, chest, museum and what he plays with.
export const takeable = (s) => [...(s.decor ?? []).filter((d) => !d.image && !d.art && d.kind !== 'outside'), ...(s.stored ?? []).filter((d) => !d.image), ...(s.museum ?? []), ...(s.playthings ?? []), ...(s.apps ?? [])];
// His programs, the ones he sounded least happy about first (then the ones he has not touched for longest): what the move names.
const SOUR = /\b(too plain|plain and dry|dull|boring|clumsy|messier|messy|not right|does not work|half the time|do not like|dislike|ugly|useless|annoy\w*|unpleasant|let me down|disappoint\w*|pointless|loops too fast)\b/i;
export const unlikedFirst = (apps) => [...(apps ?? [])].sort((a, b) => (SOUR.test(String(b.thinks?.text ?? b.thinks ?? '')) ? 1 : 0) - (SOUR.test(String(a.thinks?.text ?? a.thinks ?? '')) ? 1 : 0) || Date.parse(a.updatedAt ?? a.createdAt ?? 0) - Date.parse(b.updatedAt ?? b.createdAt ?? 0));
