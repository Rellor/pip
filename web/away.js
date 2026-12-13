// "While you were away": a short summary of what Pip did and thought about since you last looked. Plain code, no
// model: it reads his day log and his thoughts. Used by the page (main.js) and tested on its own.
const MADE = { decorate: ['🛠️', 'thing'], draw: ['🎨', 'drawing'], record_song: ['🎵', 'song'], make_app: ['💻', 'program'], make_clothes: ['👕', 'clothes'], make_site: ['🌐', 'website'], cook: ['🍳', 'dish'] };
const nice = (t) => String(t ?? '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
const bare = (t) => nice(t).replace(/[.!]+$/, '');
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (items, n = 3) => { const u = [...new Set(items.filter(Boolean))]; const first = u.slice(0, n); return first.length <= 1 ? first.join('') : `${first.slice(0, -1).join(', ')}${u.length > n ? `, ${first.at(-1)} and ${u.length - n} more` : ` and ${first.at(-1)}`}`; };
const words = (t) => new Set(String(t).toLowerCase().replace(/[^a-z ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3));
const alike = (a, b) => { const A = words(a), B = words(b); const both = [...A].filter((w) => B.has(w)).length; return both >= Math.min(A.size, B.size) * 0.6; };
// What he keeps saying before the real thought starts ("I finished my goals for today, so ...").
const OPENERS = /^(i (have )?finished (all )?(my|what i) [^,.;]*?(goals?|planned|projects?)[^,.;]*?(,| and| so|;|\.)\s*(so |and |now |since [^,]*, )?|i am full of energy( and [^,]*)?(,| and| so)\s*(so )?|my hands are (quiet|tired|rested)[^,]*(,| and| so)\s*(so )?)/i;
export const tidyThought = (t) => { const s = nice(t).replace(OPENERS, '').replace(OPENERS, ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; };

export const howLong = (ms) => { const m = Math.round(ms / 60000); return m < 90 ? `${m} minutes` : m < 2880 ? `${Math.round(m / 60)} hours` : `${Math.round(m / 1440)} days`; };

// { short, made: [..], did: [..], mind: [..], ideas: [..], mood, empty }
export function awaySummary(s, last, { log = s.log ?? [], thoughts = s.thoughts ?? [] } = {}) {
  const after = (iso) => Date.parse(iso) > last;
  const seen = new Set();
  const L = log.filter((e) => e?.at && after(e.at) && !e.failed && !seen.has(`${e.at}|${e.action}`) && seen.add(`${e.at}|${e.action}`)).sort((a, b) => a.at.localeCompare(b.at));
  const by = (a) => L.filter((e) => e.action === a);

  // ---- what he made (a program he changed counts once, with its newest version)
  const made = [];
  const apps = new Map();
  for (const e of L) {
    if (e.action === 'make_app' || e.action === 'update_app') { const k = nice(e.name).toLowerCase(); const a = apps.get(k) ?? { name: nice(e.name), isNew: false, v: 1 }; if (e.action === 'make_app') a.isNew = true; if (e.v) a.v = Math.max(a.v, e.v); a.changes = (a.changes ?? 0) + (e.action === 'update_app' ? 1 : 0); apps.set(k, a); continue; }
    const m = MADE[e.action];
    const name = nice(e.name ?? e.title ?? e.dish ?? e.what);
    if (m && name && !(e.action === 'cook' && !e.dish && !e.name)) made.push(`${m[0]} ${name} (${e.play || e.verb ? 'to go out with' : m[1]})`);
  }
  for (const a of apps.values()) made.push(`💻 ${a.name} (${a.isNew ? 'a new program' : 'his program'}${a.changes ? `, changed ${times(a.changes)}` : ''})`);

  // ---- what he did
  const did = [];
  const out = by('go_out');
  if (out.length) { const count = new Map(); for (const o of out) { const p = nice(o.placeName ?? o.place ?? 'outside'); count.set(p, (count.get(p) ?? 0) + 1); } did.push(`🚶 Went out ${times(out.length)}: ${list([...count].map(([p, n]) => (n > 1 ? `${p} (${n}x)` : p)), 4)}.`); }
  const read = L.filter((e) => ['read_book', 'search_web', 'browse'].includes(e.action));
  if (read.length) did.push(`📚 Read or looked up: ${list(read.map((e) => nice(e.topic ?? e.query ?? e.opened?.title)), 3) || times(read.length)}.`);
  const music = by('play_piano').length;
  if (music) did.push(`🎹 Played music ${times(music)}.`);
  const quiet = L.filter((e) => e.action === 'do' && e.as === 'quiet').length;
  if (quiet) did.push(`🪟 Took ${plural(quiet, 'quiet moment')}.`);
  const small = L.filter((e) => e.action === 'do' && e.as !== 'quiet' && bare(e.what)).map((e) => bare(e.what));
  if (small.length) did.push(`✋ Small things: ${list(small, 2)}.`);
  const garden = L.filter((e) => ['water', 'harvest', 'plant'].includes(e.action)).length;
  if (garden) did.push(`🌱 Looked after his garden ${times(garden)}.`);
  const dream = L.filter((e) => e.action === 'dream_step' || (e.action === 'do' && e.as === 'dream_step')).length;
  if (dream) did.push(`🌌 Did ${plural(dream, 'step')} for his big dream.`);
  const wrote = by('write_diary').length;
  if (wrote) did.push(`📓 Wrote in his diary${wrote > 1 ? ` ${times(wrote)}` : ''}.`);
  const happened = by('happened').map((e) => nice(e.what)).filter(Boolean);

  // ---- what was on his mind: a few thoughts that differ, in his own words, and what he thought of what he read
  const T = thoughts.filter((t) => t?.at && after(t.at) && nice(t.text)).sort((a, b) => a.at.localeCompare(b.at));
  const picked = [];
  const scored = T.map((t) => ({ t, text: tidyThought(t.text) })).filter((x) => x.text.length > 24).map((x) => ({ ...x, score: Math.min(x.text.length, 140) + (/\b(want|wonder|why|think|curious|idea|dream|try|build|love|hate|boring|strange)\b/i.test(x.text) ? 40 : 0) - (/\b(quiet moment|rest|hungry|eat|water)\b/i.test(x.text) ? 50 : 0) }));
  for (const x of [...scored].sort((a, b) => b.score - a.score)) { if (picked.length >= 3) break; if (!picked.some((p) => alike(p.text, x.text))) picked.push(x); }
  const mind = picked.sort((a, b) => a.t.at.localeCompare(b.t.at)).map((x) => `“${x.text.length > 150 ? `${x.text.slice(0, 147).replace(/\s+\S*$/, '')}…` : x.text}”`);
  const HOW = { love: 'loved it', like: 'liked it', meh: 'was not moved', dislike: 'did not like it', doubt: 'has his doubts' };
  const views = (s.opinions ?? []).filter((o) => o?.at && after(o.at) && nice(o.says)).slice(-2).map((o) => `About ${nice(o.topic)} (he ${HOW[o.how] ?? 'has a view'}): “${nice(o.says)}”`);

  // ---- his own ideas (his notebook)
  const ideas = (s.ownIdeas ?? []).filter((i) => i?.at && after(i.at) && !i.madeAt).map((i) => `💡 ${nice(i.what)}`);
  const ideasMade = (s.ownIdeas ?? []).filter((i) => i?.madeAt && after(i.madeAt)).map((i) => `✅ He made an idea of his own: ${nice(i.what)}`);

  // ---- his mood
  const moods = T.map((t) => nice(t.mood).toLowerCase()).filter(Boolean);
  const count = new Map(); for (const m of moods) count.set(m, (count.get(m) ?? 0) + 1);
  const most = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  const end = moods.at(-1);
  const mood = most ? (end && end !== most ? `Mostly ${most}, ${end} at the end.` : `Mostly ${most}.`) : '';

  // ---- one sentence
  const bits = [made.length ? `made ${plural(made.length, 'thing')}` : '', out.length ? `went out ${times(out.length)}` : '', read.length ? `read ${times(read.length)}` : '', !made.length && music ? `played music ${times(music)}` : ''].filter(Boolean);
  const empty = !L.length && !T.length;
  const short = empty ? 'Nothing new. He mostly slept.' : bits.length ? `He ${list(bits, 4)}.${mood ? ` ${mood}` : ''}` : `A quiet stretch: he made nothing new.${mood ? ` ${mood}` : ''}`;
  return { short, made, did, mind: [...mind, ...views], ideas: [...ideasMade, ...ideas], happened: happened.slice(-2), mood, empty, from: L[0]?.at ?? T[0]?.at ?? null };
}

// The days (YYYY-MM-DD) whose archive is needed to cover the time since `last` (newest first, at most `max`).
export function awayDays(last, now = Date.now(), max = 4) {
  const days = [];
  for (let t = now; days.length < max; t -= 86_400_000) { const d = new Date(t).toISOString().slice(0, 10); days.push(d); if (d <= new Date(last).toISOString().slice(0, 10)) break; }
  return days;
}
