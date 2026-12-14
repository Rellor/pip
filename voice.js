// How he sounds. A small model falls into stock sentences: in five days "I finished my goals" stood in 48 of his 231
// thoughts, "a quiet moment by the window" in 23, and 72 began with "I want to". Telling a model "do not say X" in every
// prompt makes it say X more. So this is done in code, the way Pino does it ("words he's leaned on get banned for a
// while", "his own best lines are handed back to him"):
//  - the guard: the game counts the phrases he leans on. A thought that uses one again is asked once more, in other
//    words (one extra small call, a few times a day at most). What he chooses to do can stay the same.
//  - his best lines: every thought gets a score (new words, something to see in it, no tic). The best few are kept and
//    two of them stand in his prompt as how he sounds when he says it well. They rotate, and saying one again counts as a tic.
export const GUARD_LOOK = 40; // his last thoughts that are counted
export const LEAN_AT = 5; // a phrase in this many of them is a tic
export const OPENER_SHARE = 0.25; // a beginning in this share of them is one too (and at least OPENER_MIN times)
export const OPENER_MIN = 8;
export const GUARD_PER_DAY = 20;
export const SAME_LOOK = 6; // his last thoughts that a new one may not simply repeat
export const SAME_SHARE = 0.85; // this share of its words again: the same sentence
export const BEST_KEEP = 10;
export const BEST_SHOWN = 2;
export const BEST_DAYS = 21;
const DAY = 86_400_000;

const STOP = new Set('i me my mine myself a an the and or but so to of in on at by for with from into out up down is am are was were be been it its this that these those there here now then when while as if not no do does did have has had will would can could should may might must just very really also too more most some any all one two again still today want wants wanted going go get got make makes made thing things something'.split(' '));
const norm = (t) => String(t ?? '').toLowerCase().replace(/[^a-z'\s]/g, ' ').replace(/\s+/g, ' ').trim();
const wordsOf = (t) => norm(t).split(' ').filter(Boolean);
const content = (t) => [...new Set(wordsOf(t).filter((w) => w.length >= 4 && !STOP.has(w)))];
const texts = (thoughts) => (thoughts ?? []).filter((t) => t && !t.private && !t.sealed && (t.text || t.short)).slice(-GUARD_LOOK).map((t) => t.short || t.text);
const grams = (t, n = 4) => { const w = wordsOf(t); const out = new Set(); for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n); if (g.some((x) => x.length >= 5 && !STOP.has(x))) out.add(g.join(' ')); } return out; }; // (four words with something in them: not "so i want to")
const opener = (t) => wordsOf(t).slice(0, 3).join(' ');

// The phrases he leans on, the worst first: [{ phrase, n, kind: 'phrase' | 'opener' }].
export function leaned(thoughts) {
  const list = texts(thoughts);
  const count = new Map();
  for (const t of list) for (const g of grams(t)) count.set(g, (count.get(g) ?? 0) + 1);
  const out = [...count.entries()].filter(([, n]) => n >= LEAN_AT).map(([phrase, n]) => ({ phrase, n, kind: 'phrase' }));
  const starts = new Map();
  for (const t of list) { const o = opener(t); if (o.split(' ').length === 3) starts.set(o, (starts.get(o) ?? 0) + 1); }
  for (const [phrase, n] of starts) if (n >= OPENER_MIN && n >= list.length * OPENER_SHARE) out.push({ phrase, n, kind: 'opener' });
  return out.sort((a, b) => b.n - a.n);
}
// Does this thought lean on one of them? (Or say one of his best lines again: `best`.) The hit, or null.
export function leansOn(text, thoughts, best = []) {
  const t = norm(text);
  if (!t) return null;
  for (const l of leaned(thoughts)) if (l.kind === 'opener' ? opener(t) === l.phrase : ` ${t} `.includes(` ${l.phrase} `)) return l;
  const mine = content(t);
  for (const b of best) { const other = content(b.text); if (other.length >= 4 && other.filter((w) => mine.includes(w)).length / other.length >= 0.7) return { phrase: b.text, n: 1, kind: 'line' }; }
  // The very sentence of one of his last thoughts, once more (he said "I have been inside enough and want to head out to
  // the green stone" twice in a row): that is a line he said before too.
  for (const prev of texts(thoughts).slice(-SAME_LOOK)) { const other = content(prev); if (other.length >= 4 && mine.length <= other.length * 1.5 && other.filter((w) => mine.includes(w)).length / other.length >= SAME_SHARE) return { phrase: prev, n: 1, kind: 'line' }; }
  return null;
}
// What is added to his prompt for the second try. (Only now is the phrase named: once, for this one answer.)
export function guardNote(hit) {
  if (hit.kind === 'line') return `\n\nONE MORE THING. My answer just now was nearly a sentence I have said before: "${hit.phrase}". A good line is said once. I say what I want now in new words of my own. What I choose to do can stay the same.`;
  return `\n\nONE MORE THING. I have ${hit.kind === 'opener' ? 'begun my thought with' : 'said'} "${hit.phrase}" in ${hit.n} of my last thoughts. It has become a tic. This time I say what I want in other words${hit.kind === 'opener' ? ', and I begin my sentence another way' : ', without that phrase'}: what I see, what I am after, what is in front of me. What I choose to do can stay the same.`;
}
const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
export const guardLeft = (s, now = Date.now()) => Math.max(0, GUARD_PER_DAY - (s.guard?.day === dayOf(now) ? s.guard.n ?? 0 : 0));
export function noteGuard(s, hit, { better = false, now = Date.now() } = {}) {
  const day = dayOf(now);
  const g = s.guard?.day === day ? s.guard : { day, n: 0, better: 0 };
  s.guard = { ...g, n: g.n + 1, better: (g.better ?? 0) + (better ? 1 : 0), last: { phrase: String(hit.phrase).slice(0, 80), kind: hit.kind, at: new Date(now).toISOString() } };
}

// ---- his best lines
const ADMIN = /\b(goals?|projects?|steps?|plans?|lists?|tasks?|today|finished|done)\b/i; // talk about his day, not about the world
const NEEDS = /\b(hungry|hunger|food|eat|tired|sleepy?|rest|thirsty|energy)\b/i; // every creature says these
export function lineScore(text, thoughts = []) {
  const t = String(text ?? '').trim();
  if (!t || /\(fake\)/i.test(t)) return -10;
  const w = wordsOf(t);
  const mine = content(t);
  const seen = new Set(texts(thoughts).flatMap((x) => content(x)));
  let score = mine.length ? (mine.filter((x) => !seen.has(x)).length / mine.length) * 4 : 0; // words he has not used lately
  score += Math.min(4, mine.filter((x) => x.length >= 6).length) * 0.5; // something in it
  score += w.length >= 8 && w.length <= 30 ? 1 : -1.5; // a sentence, not a word and not a speech
  if (ADMIN.test(t)) score -= 6; // (on his first live day "I finished my plans for today, but the project calls to me" got in on its brass counterweight)
  if (NEEDS.test(t)) score -= 2;
  if (/\bi (want|need|should|will|am going) to\b/i.test(t)) score -= /^i /i.test(t) ? 2.5 : 1.5; // his most used turn of phrase, wherever it stands
  if (leansOn(t, thoughts)) score -= 5;
  else if (texts(thoughts).filter((x) => opener(x) === opener(t)).length >= 3) score -= 3; // a beginning he has used a few times lately: not a tic yet, not his best either
  return Math.round(score * 10) / 10;
}
// A thought he just had: kept when it is good enough and better than the weakest. Call before it joins his thoughts.
export function noteLine(s, text, { now = Date.now() } = {}) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length < 30 || t.length > 220) return null;
  const score = lineScore(t, s.thoughts);
  s.bestLines = (s.bestLines ?? []).filter((b) => now - Date.parse(b.at) < BEST_DAYS * DAY && !ADMIN.test(b.text));
  const mine = content(t);
  const alike = s.bestLines.filter((b) => { const o = content(b.text); return o.filter((x) => mine.includes(x)).length >= Math.min(o.length, mine.length) * 0.5; });
  if (alike.length) { s.bestLines = s.bestLines.filter((b) => !alike.includes(b)); return null; } // he said nearly that before: a line he keeps saying is a tic, not one of his best (whatever this one scores)
  if (score < 3.5) return null;
  if (texts(s.thoughts).length < 12) return null; // (too few thoughts to know what is new for him)
  if (s.bestLines.length >= BEST_KEEP) {
    const weakest = [...s.bestLines].sort((a, b) => a.score - b.score)[0];
    if (weakest.score >= score) return null; // it has to be worth more than the weakest, or it does not get in
    s.bestLines = s.bestLines.filter((b) => b !== weakest);
  }
  const line = { text: t, score, at: new Date(now).toISOString(), shown: 0 };
  s.bestLines.push(line);
  return line;
}
// The two he is shown now: the least shown first, so they take turns. count: he really sees them.
export function shownBest(s, { count = false } = {}) {
  const pick = [...(s.bestLines ?? [])].sort((a, b) => (a.shown ?? 0) - (b.shown ?? 0) || b.score - a.score).slice(0, BEST_SHOWN);
  if (count) for (const b of pick) b.shown = (b.shown ?? 0) + 1;
  return pick;
}
