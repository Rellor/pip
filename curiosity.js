// Curiosity: how Pip finds new things to love, the way someone does while browsing the web.
// 1. Browsing (the browse move): the game opens something for him: today's news, a "did you know", or a page close to
//    what he already likes (Wikipedia's "more like this"), so one interest can lead to the next (3D printing -> synths).
// 2. Sparks: everything he comes across (browsing, looking up, reading) leaves a spark: a topic and a short text.
// 3. He says what caught him (the brain's "spark" answer: love, like or meh). A topic he loves or keeps coming back to
//    becomes an interest; a strong interest pulls at him to make it a hobby (a project: learn it, get what it needs, make).
// 4. Interests fade slowly when he leaves them alone, so new ones get room.
// Plain code; the only model call is his own answer in the normal brain call.
import { isHeavy } from './news.js';
import { dullPage } from './research.js';

export const MAX_SPARKS = 30;
export const INTEREST_AT = 3; // a topic with this score is an interest
export const HOBBY_AT = 6; // ...and with this score it pulls at him to make it a hobby
export const MASTER_AFTER = 12; // a hobby he has done this many times is something he has mastered
export const MAX_BROWSE_PER_DAY = 8;
const FADE_PER_DAY = 0.3;
const DAY = 86_400_000;
const dayKey = (when) => new Date(when).toLocaleDateString('en-CA', { timeZone: 'Europe/Amsterdam' }); // his calendar day
const LOVE = { love: 3, like: 1.5, meh: -0.5, dislike: -1.5, doubt: -0.3 };
const clip = (t, n) => { const x = String(t ?? '').replace(/\s+/g, ' ').trim(); return x.length <= n ? x : `${x.slice(0, n).replace(/\s+\S*$/, '')}…`; };
const key = (t) => String(t ?? '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const same = (a, b) => { const x = key(a); const y = key(b); return Boolean(x && y) && (x === y || (x.length > 4 && y.includes(x)) || (y.length > 4 && x.includes(y))); };

export function ensureCurious(s) {
  s.curious ??= {};
  s.curious.sparks ??= [];
  s.curious.interests ??= [];
  return s.curious;
}

// Something he came across. from: browse, search, read, news, street (the storyteller), outing, traveller (a note someone left).
export function noteSpark(s, { topic, text = '', url = '', from = 'browse', via = null, asked = '' }, now = Date.now()) {
  const c = ensureCurious(s);
  if (!topic || isHeavy(`${topic} ${text}`)) return null;
  const spark = { topic: clip(topic, 80), text: clip(text, 400), url, from, via, at: new Date(now).toISOString(), shown: 0 };
  c.sparks = [...c.sparks.filter((x) => !same(x.topic, topic)), spark].slice(-MAX_SPARKS);
  if (from === 'search' || from === 'read') { // he chose to look it up himself: that already says something
    const mine = aboutInterest(s, `${asked} ${topic}`); // ...about a thing he is already into: that grows, not a new one named after the page
    const plain = mine?.topic ?? [plainTopic(topic), plainTopic(asked)].find((x) => x && x.split(' ').length <= 5);
    if (plain) feel(s, plain, 1, now); // (a page title as long as a sentence is not a topic: nothing is noted)
  }
  return spark;
}
// A page title is not a topic. "Moog synthesizer — Grokipedia" is the Moog synthesizer, "Mechanical Clock | Hackaday.io"
// is a mechanical clock: the name of the site goes, and so does "How to" in front.
export function plainTopic(t) {
  let x = String(t ?? '').replace(/…$/, '').trim();
  for (let i = 0; i < 2; i++) x = x.replace(/^(.{3,}?)\s+(?:[|—–·]|-(?=\s))\s*(?:\S+\s*){1,4}$/u, '$1').trim();
  x = x.replace(/^(?:how\s+(?:to|do\s+(?:i|you)|does|can\s+i)|what(?:\s+is|\s+are|['’]s)|why\s+(?:is|are|do|does)|a\s+guide\s+to|guide\s+to|introduction\s+to)\s+(?:(?:a|an|the)\s+(?=\S+\s+\S))?/i, '').replace(/[?.!:]+$/, '').trim();
  return x === String(t ?? '').trim() ? x : x ? x[0].toUpperCase() + x.slice(1) : '';
}
// One time: the interests he already has get their plain names. One that is really another interest of his ("How to
// Build a Clock" next to "building clocks") goes into that one, and a title as long as a sentence that never became a
// real interest goes. Returns [{ from, to }] (to: null when it went).
export function cleanInterests(s) {
  const c = ensureCurious(s);
  const out = [];
  const keep = [];
  for (const it of [...c.interests].sort((a, b) => b.score - a.score)) {
    const plain = it.own ? it.topic : plainTopic(it.topic);
    const into = plain === it.topic ? null : keep.find((k) => same(k.topic, plain)) ?? aboutInterest({ curious: { interests: keep } }, plain);
    if (into) { into.score = Math.min(12, Math.round((into.score + it.score / 2) * 10) / 10); out.push({ from: it.topic, to: into.topic }); continue; }
    if (!plain || (plain.split(' ').length > 5 && it.score < INTEREST_AT)) { out.push({ from: it.topic, to: null }); continue; }
    if (plain !== it.topic) { out.push({ from: it.topic, to: plain }); it.topic = clip(plain, 60); }
    keep.push(it);
  }
  c.interests = keep;
  if (Array.isArray(s.interests)) s.interests = [...new Set(s.interests.map((x) => out.find((o) => o.from === x)?.to ?? (out.some((o) => o.from === x) ? null : plainTopic(x) || x)).filter(Boolean))];
  return out;
}
// The interest of his these words are about: every word of its name is in them ("How to Build a Clock" is about
// "building clocks"). Null when there is none.
const stem = (w) => w.slice(0, 5);
export function aboutInterest(s, words) {
  const have = new Set(key(words).split(' ').filter((w) => w.length >= 3).map(stem));
  return (s.curious?.interests ?? []).filter((i) => i.score >= 1).find((i) => { const w = key(i.topic).split(' ').filter((x) => x.length >= 3).map(stem); return w.length > 0 && w.length <= 3 && w.every((x) => have.has(x)); }) ?? null;
}

// His own opinion about something he read or came across: it is kept with what he read (the page shows it there, and on
// the screen of the internet café), and in a short list of what he thinks about things. Returns the opinion or null.
export function noteOpinion(s, { topic, how, says }, now = Date.now()) {
  const t = clip(says, 200);
  if (!topic || !t) return null;
  const op = { topic: clip(topic, 80), how, says: t, at: new Date(now).toISOString() };
  const words = key(topic).split(' ').filter((w) => w.length > 3);
  const recent = [...(s.log ?? [])].reverse().filter((e) => ['search_web', 'read_book', 'browse'].includes(e.action) && !e.opinion && now - Date.parse(e.at) < 24 * 3_600_000);
  const entry = recent.find((e) => words.some((w) => key(`${e.query ?? ''} ${e.topic ?? ''} ${e.opened?.title ?? ''}`).includes(w))) ?? (recent[0] && now - Date.parse(recent[0].at) < 3 * 3_600_000 ? recent[0] : null);
  if (entry) entry.opinion = { how, says: t };
  s.opinions = [...(s.opinions ?? []).filter((o) => !same(o.topic, op.topic)), op].slice(-30);
  return op;
}
// ---- What he thinks of what he read: asked at once, every time (it used to be an extra he could leave out, and he
// left it out 148 times out of 151).
export const HOWS = ['love', 'like', 'meh', 'dislike', 'doubt'];
export const viewSchema = { type: 'OBJECT', properties: { says: { type: 'STRING' }, how: { type: 'STRING', enum: HOWS } }, required: ['says', 'how'], propertyOrdering: ['says', 'how'] };
// The question, right after reading: { asked: what he looked for, why, title, site, text, by: 'search' | 'read' | 'browse' }.
export function viewPrompt({ soul = '', asked = '', why = '', title = '', site = '', text = '', by = 'search' }) {
  const how = by === 'browse' ? 'I was browsing the web and came across this.' : `I ${by === 'read' ? 'wanted to read about' : 'looked up'} "${clip(asked, 120)}"${why ? `, because: ${clip(why, 160)}` : ''}.`;
  return `${soul}

I JUST READ SOMETHING
${how}
What I read: "${clip(title, 100)}"${site ? ` (${site})` : ''}: ${clip(text, 900)}

What do I honestly think of it? Not what it says: what I make of it. It can bore me, let me down, surprise me, make me want to try something, or I can doubt it or disagree with it. Was it what I was looking for?
I answer in JSON: {"says": "one or two short sentences, dry and plain, in my own words", "how": "love, like, meh, dislike or doubt"}`;
}
export const fakeView = () => ({ says: process.env.PIP_FAKE_VIEW ?? '(fake) Thinner than I hoped, but I know more now.', how: process.env.PIP_FAKE_HOW ?? 'meh' });
// A usable answer, or null.
export function toView(reply) {
  const says = clip(reply?.says, 200);
  if (says.length < 6) return null;
  return { how: HOWS.includes(reply?.how) ? reply.how : 'meh', says };
}
// His view is kept with what he read (a day entry), and in the short list of what he thinks about things.
export function keepView(s, entry, view, now = Date.now()) {
  if (!entry || !view?.says) return null;
  entry.opinion = { how: view.how, says: view.says };
  const op = { topic: clip(entry.opened?.title ?? entry.query ?? entry.topic ?? '', 80), how: view.how, says: view.says, at: new Date(now).toISOString() };
  if (op.topic) s.opinions = [...(s.opinions ?? []).filter((o) => !same(o.topic, op.topic)), op].slice(-30);
  // a hobby or interest of his that this was about feels it too: reading something dull about clocks cools the clocks a little
  const about = key(`${entry.query ?? ''} ${entry.topic ?? ''} ${entry.opened?.title ?? ''}`);
  const hit = (s.curious?.interests ?? []).find((i) => key(i.topic).split(' ').filter((w) => w.length > 3).some((w) => about.includes(w)));
  if (hit) feel(s, hit.topic, view.how === 'love' ? 1 : view.how === 'like' ? 0.5 : view.how, now);
  return op;
}
// What he read in the last two days and never said anything about (the question right after reading got no answer):
// he catches up at his next thought, two at a time, and each is asked at most three times.
export function unsaidReads(s, now = Date.now(), n = 2) {
  return [...(s.log ?? [])].reverse().filter((e) => ['search_web', 'read_book', 'browse'].includes(e.action) && !e.failed && !e.dup && e.opened?.title && !e.opinion?.says && (e.askedView ?? 0) < 3 && now - Date.parse(e.at) < 48 * 3_600_000).slice(0, n);
}
export const unsaidLine = (e) => ({ title: clip(e.opened.title, 80), asked: clip(e.query ?? e.topic ?? '', 80), why: clip(e.why ?? '', 120), text: clip(e.opened.text ?? '', 260) });
// His answers ("read_views") go to what was asked, by title, else in order.
export function keepUnsaid(s, asked, views, now = Date.now()) {
  const left = [...asked];
  const out = [];
  for (const v of views ?? []) {
    const i = left.findIndex((e) => same(e.opened.title, v.topic) || key(e.opened.title).includes(key(v.topic)) || key(v.topic).includes(key(e.opened.title)));
    const entry = left.splice(i >= 0 ? i : 0, 1)[0];
    const view = toView(v);
    if (!entry || !view) continue;
    out.push(keepView(s, entry, view, now));
  }
  return out.filter(Boolean);
}

// He felt something about a topic: love, like or meh (or a number).
export function feel(s, topic, how, now = Date.now()) {
  const c = ensureCurious(s);
  const add = typeof how === 'number' ? how : LOVE[String(how ?? '').toLowerCase()] ?? 0;
  if (!c.interests.some((i) => i.topic === topic)) topic = plainTopic(topic); // (never the name of a website with it)
  if (!topic || !add) return null;
  let it = c.interests.find((i) => same(i.topic, topic));
  if (!it) { it = { topic: clip(topic, 60), score: 0, since: new Date(now).toISOString() }; c.interests.push(it); }
  const was = it.score;
  it.score = Math.round(Math.max(0, Math.min(12, it.score + add)) * 10) / 10;
  it.last = new Date(now).toISOString();
  c.interests = c.interests.filter((i) => i.score > 0.2).sort((a, b) => b.score - a.score).slice(0, 20);
  return { topic: it.topic, became: was < INTEREST_AT && it.score >= INTEREST_AT ? 'interest' : was < HOBBY_AT && it.score >= HOBBY_AT ? 'hobby' : null };
}

// Interests fade a little each day he leaves them alone.
export function fade(s, now = Date.now()) {
  const c = ensureCurious(s);
  const last = Date.parse(c.fadedAt ?? 0) || now;
  const days = (now - last) / DAY;
  if (days < 1) { c.fadedAt ??= new Date(now).toISOString(); return; }
  for (const i of c.interests) if (!(i.own && (i.practice ?? 0) < HOBBY_REAL_AFTER)) i.score = Math.round(Math.max(0, i.score - FADE_PER_DAY * Math.floor(days)) * 10) / 10; // (an idea of his own waits for him: it does not fade, it is tried or let go)
  c.interests = c.interests.filter((i) => i.score > 0.2);
  c.fadedAt = new Date(now).toISOString();
}

export const interests = (s) => ensureCurious(s).interests.filter((i) => i.score >= INTEREST_AT);
// He did or made something: if it is about one of his interests, that is practice (the page counts it, and a hobby he
// practised often is mastered). `what` is what he did, in words. Returns the interests it counted for.
export function practiseInterest(s, what, now = Date.now()) {
  const t = key(what);
  if (!t) return [];
  const hit = ensureCurious(s).interests.filter((i) => i.score >= INTEREST_AT && key(i.topic).split(' ').filter((w) => w.length > 3).some((w) => t.includes(w)));
  for (const i of hit) { i.practice = (i.practice ?? 0) + 1; i.practisedAt = new Date(now).toISOString(); }
  return hit;
}
// Where an interest stands: an interest, a hobby, or mastered.
export const levelOf = (i) => (i.score >= HOBBY_AT && (i.practice ?? 0) >= MASTER_AFTER ? 'mastered' : i.score >= HOBBY_AT ? 'hobby' : 'interest');
const browsedToday = (s, now) => (s.log ?? []).filter((e) => e.action === 'browse' && !e.failed && now - Date.parse(e.at) < DAY).length;
export const canBrowse = (s, now = Date.now()) => browsedToday(s, now) < MAX_BROWSE_PER_DAY;

// Where browsing goes this time: { kind: 'near', topic } (a page close to something he likes), { kind: 'news', item },
// or { kind: 'random' }. random() is passed in for tests.
export function browseRoute(s, random = Math.random, { web = false, shelf = [] } = {}) {
  const c = ensureCurious(s);
  const liked = c.interests.filter((i) => i.score >= 1);
  const seen = new Set(c.sparks.map((x) => key(x.topic)));
  const news = (s.news?.items ?? []).filter((n) => n.topic && !seen.has(key(n.topic)) && !isHeavy(`${n.text} ${n.topic}`));
  const weighted = () => { // toward what he likes most, but not always the top one
    const total = liked.reduce((a, i) => a + i.score, 0);
    let x = random() * total;
    return liked.find((i) => (x -= i.score) <= 0)?.topic ?? liked[0].topic;
  };
  // The real web first, when it is there: a fresh page about something he likes (a search of the last month), or
  // something from the day's shelf, written by a person on their own site.
  if (web || shelf.length) {
    const r0 = random();
    if (web && liked.length && r0 < 0.35) return { kind: 'fresh', topic: weighted() };
    if (shelf.length && r0 < 0.7) return { kind: 'shelf', item: shelf[Math.floor(random() * shelf.length)] };
  }
  const r = random();
  if (liked.length && r < 0.55) return { kind: 'near', topic: weighted() };
  if (news.length && r < 0.85) return { kind: 'news', item: news[Math.floor(random() * news.length)] };
  return { kind: 'random' };
}

// One browse: fetches a page and leaves a spark. wiki(params) is a Wikipedia API call, read(title) reads an article.
// A way of looking at something he likes, so the same interest does not give the same pages every time.
const ANGLES = ['', 'homemade', 'how it works', 'unusual', 'history of', 'a project', 'by hand', 'for the first time'];
// web (optional, pip.js): { search(query): a search of the last month, or null when there is none left today;
// page(url): reads a page; shelf: the day's titles; taken(url): that title is used; leads(list, via): pages to keep }.
export async function browse(s, { wiki, read, random = Math.random, now = Date.now(), web = null }) {
  let route = browseRoute(s, random, { web: Boolean(web?.search), shelf: web?.shelf ?? [] });
  const seen = new Set(ensureCurious(s).sparks.map((x) => key(x.topic)));
  const webPage = (page, via, from) => {
    const spark = noteSpark(s, { topic: page.title, text: page.text, url: page.url, from: 'browse', via }, now);
    return { title: page.title, text: clip(page.text, 300), url: page.url, site: page.site ?? '', via, from, spark };
  };
  if (route.kind === 'fresh') {
    let found = null;
    try { found = await web.search(`${route.topic} ${ANGLES[Math.floor(random() * ANGLES.length)]}`.trim()); } catch { found = null; }
    if (found?.opened?.title && !seen.has(key(found.opened.title)) && !isHeavy(`${found.opened.title} ${String(found.opened.text).slice(0, 600)}`)) {
      web.leads?.(found.more ?? [], route.topic);
      return webPage(found.opened, route.topic, 'fresh');
    }
    route = { kind: 'near', topic: route.topic }; // nothing new out there today: a page near it from the library
  }
  if (route.kind === 'shelf') {
    const item = route.item;
    web.taken?.(item.url);
    const page = (await web.page?.(item.url)) ?? (String(item.text ?? '').length >= 200 ? { title: item.title, url: item.url, site: item.site, text: item.text } : null);
    if (page && !isHeavy(`${page.title} ${String(page.text).slice(0, 600)}`)) return webPage({ ...page, title: page.title || item.title, site: page.site || item.site }, null, 'shelf');
    route = browseRoute(s, random); // that page would not open: the old ways
  }
  let title = null;
  let via = null;
  if (route.kind === 'near') {
    const found = await wiki(`action=query&list=search&srlimit=12&srsearch=${encodeURIComponent(`morelike:${route.topic}`)}`);
    const hits = (found.query?.search ?? []).map((h) => h.title).filter((t) => !seen.has(key(t)) && !same(t, route.topic) && !isHeavy(t));
    title = hits[Math.floor(random() * Math.min(6, hits.length))] ?? null;
    via = route.topic;
  }
  if (!title && route.kind === 'news') title = route.item.topic;
  if (!title) {
    const r = await wiki('action=query&list=random&rnnamespace=0&rnlimit=5');
    const titles = (r.query?.random ?? []).map((x) => x.title).filter((t) => !isHeavy(t) && !/^(list of|\d{4} in)/i.test(t));
    title = titles.find((t) => t.split(' ').filter((w) => /^[A-Z]/.test(w)).length < 2 && !/\b\d{4}\b/.test(t)) ?? titles[0] ?? null; // (a title of one capital is mostly a thing; two or more is mostly somebody's name)
  }
  if (!title) return { failed: 'the pages did not load' };
  let page = await read(title);
  if (!page) return { failed: `I could not open the page about ${title}` };
  // A stranger's biography, a village, a sports season: not what he wanders the web for. He clicks on (twice at most).
  for (let i = 0; i < 2 && route.kind === 'random' && dullPage(page); i++) {
    const r = await wiki('action=query&list=random&rnnamespace=0&rnlimit=8');
    const next = (r.query?.random ?? []).map((x) => x.title).find((t) => !isHeavy(t) && !/^(list of|\d{4} in)/i.test(t) && !/\b\d{4}\b/.test(t) && t.split(' ').filter((w) => /^[A-Z]/.test(w)).length < 2);
    const other = next ? await read(next) : null;
    if (other) page = other;
  }
  const spark = noteSpark(s, { topic: page.title, text: page.text, url: page.url, from: route.kind === 'news' ? 'news' : 'browse', via }, now);
  return { title: page.title, text: clip(page.text, 300), url: page.url, via, from: route.kind, spark };
}

// For the brain: what he came across lately, what he is into, and a hobby pulling at him.
export function curiosityLines(s, projects = [], now = Date.now()) {
  const c = ensureCurious(s);
  const out = [];
  const fresh = c.sparks.filter((x) => x.shown < 2 && now - Date.parse(x.at) < 12 * 3_600_000).slice(-2);
  for (const x of fresh) {
    x.shown += 1;
    const said = (s.opinions ?? []).some((o) => same(o.topic, x.topic)); // (what he read he has spoken about already, right after reading)
    out.push(`I came across ${x.topic}${x.via ? ` (while reading about ${x.via})` : ''}: ${clip(x.text, 220)}${said ? '' : ' In "spark" I say what I really think of it: love, like, meh, dislike or doubt, and one honest sentence of my own (says).'}`);
  }
  const into = interests(s).slice(0, 4);
  if (into.length) out.push(`Things I am into lately: ${into.map((i) => `${i.topic}${i.score >= HOBBY_AT ? ' (I love it)' : ''}`).join(', ')}.`);
  const hobby = into.find((i) => i.score >= HOBBY_AT && !projects.some((p) => p.status === 'working' && same(p.title, i.topic)) && !projects.some((p) => key(p.title).split(' ').some((w) => w.length > 4 && key(i.topic).includes(w))));
  if (hobby) out.push(`${hobby.topic} keeps pulling at me. I could make it a hobby: a project to learn it, get what I need for it (I can ask Bas), and make something with it.`);
  if (!into.length && !fresh.length) out.push('I have no hobby of my own yet. Browsing the web (browse) is how people stumble on something they love.');
  return out;
}

// ---- A hobby of his own idea. Until now a hobby could only grow out of something he happened to read. Now he can also
// simply think: "I want to start graffiti" (the start_hobby move). He has to say why. From then on it is a hobby he is
// trying: he hears it when he thinks, with the move that would be a way to do it, and every time he really does
// something for it, that counts (practice): once a day at most, because coming back to it on another day is what makes a
// hobby. Six days and it is a hobby for real; often enough and he has mastered it.
// An idea he never tries is let go after a few days, like anyone's.
export const HOBBY_IDEA_EVERY_DAYS = 3; // a new idea at most this often (many small things catch him, few become a hobby)
export const HOBBIES_TRYING_MAX = 2; // ideas he has not made real yet, at one time
export const HOBBY_REAL_AFTER = 6; // done on this many different days: it is a real hobby (it grows over weeks, like a person's)
export const HOBBY_STALE_DAYS = 10; // a real hobby he has not touched for this long: he notices, and says he is done with it
export const HOBBY_DROP_DAYS = 4; // never tried in this many days: he lets the idea go
// Which of his moves are a way to do a hobby, by the words in it.
const HOBBY_MOVES = [
  [/bik(e|ing)|cycl|kite|plane|aircraft|glider|balloon|sail|boat|skat|scooter|sled|juggl|unicycle|swing|fishing|\bball\b|football|frisbee|disc\b|kart|stilts|hoop|yo-?yo|skipping|camp|tent|chess|marbles|card games|hammock|drumming outside/, ['play', 'make_plaything']],
  [/graffiti|mural|street art|spray|tag(ging)?s?\b|wall paint/, ['paint_wall']],
  [/garden|plant|grow(ing)?|herb|vegetable|tomato|flower|botan/, ['plant', 'water', 'harvest']],
  [/music|song|sing|flute|guitar|piano|violin|melod|compos|drum|band/, ['play_piano', 'record_song', 'compose']],
  [/draw|sketch|paint|watercolou?r|illustrat|comic|cartoon|portrait/, ['draw', 'paint_wall']],
  [/cook|bak(e|ing)|recipe|soup|bread|kitchen|food/, ['cook']],
  [/cod(e|ing)|program|game|app\b|software|website|web ?design|pixel/, ['make_app', 'update_app', 'make_site', 'update_site', 'code_weather']],
  [/weather|meteorolog|climate|snow|frost|storms?\b|clouds?\b/, ['code_weather', 'go_out']],
  [/build|carpent|wood|sculpt|potter|clay|ceramic|craft|furniture|architect|model|invent|machine|clock|whittl|carv/, ['extend_thing', 'change_thing', 'build_outside', 'print_thing', 'decorate']], // (adding to a piece he has comes first; a new piece is the last way, and it can go to his museum)
  [/sew|knit|cloth|fashion|costume|hat\b|tailor|weav/, ['make_clothes']],
  [/danc|ballet|gymnast|juggl|acrobat/, ['make_move']],
  [/photo|camera|film/, ['take_photo']],
  [/landscap|dig(ging)?|hill|earth|terrain|land art/, ['shape_land']],
  [/print/, ['print_thing']],
  [/star|astronom|night sky|planet|moon|telescope/, ['look_telescope']],
  [/walk|hik|bird|star ?gaz|astronom|night sky|explor|collect|stone|fossil|nature|cloud|weather|fish|duck|kite|map/, ['go_out']],
  [/\bread(ing)?\b|\bbooks?\b|poe(m|try)|\bwrit|stor(y|ies)|diary|journal|histor|philosoph|language/, ['read_book', 'write', 'write_diary', 'search_web']],
];
export const hobbyMoves = (topic) => { const t = key(topic); const out = HOBBY_MOVES.filter(([re]) => re.test(t)).flatMap(([, m]) => m); return [...new Set(out.length ? out : ['search_web', 'read_book'])]; }; // nothing fits: he starts by finding out about it
const MOVE_WORDS = { look_telescope: 'look through my telescope', paint_wall: 'paint a wall', plant: 'plant something', water: 'water my plants', harvest: 'harvest', play_piano: 'play music', record_song: 'record a song', compose: 'compose', draw: 'draw', cook: 'cook', make_app: 'write a program', update_app: 'work on a program', make_site: 'make my website', update_site: 'work on my website', decorate: 'make a thing', play: 'go out and do it', make_plaything: 'build what I need for it', build_outside: 'build outside', change_thing: 'make a piece of mine better', extend_thing: 'add to a piece of mine', print_thing: 'print a model', make_clothes: 'make clothes', make_move: 'design a move', take_photo: 'take a photo', shape_land: 'shape the land', go_out: 'go outside', read_book: 'read about it', write_diary: 'write', search_web: 'look it up' };
const ownHobbies = (s) => ensureCurious(s).interests.filter((i) => i.own);
export const tryingHobbies = (s) => ownHobbies(s).filter((i) => (i.practice ?? 0) < HOBBY_REAL_AFTER);
// May he think of a new hobby now? (not too often, and not while two ideas are still waiting to be tried)
export const canStartHobby = (s, now = Date.now()) => tryingHobbies(s).length < HOBBIES_TRYING_MAX && (!s.curious?.hobbyIdeaAt || now - Date.parse(s.curious.hobbyIdeaAt) >= HOBBY_IDEA_EVERY_DAYS * DAY);
// A few ideas that fit his world, different every day (he can also think of anything else).
const HOBBY_IDEAS = ['graffiti on the bare walls', 'growing tomatoes', 'bird watching at the pond', 'stargazing by the green stone', 'building big things on my field', 'writing songs for my flute', 'baking bread', 'carving wood', 'making kites', 'collecting stones', 'drawing a map of my village', 'writing poems', 'land art with hills and holes', 'photography', 'making small games', 'pottery', 'making hats', 'inventing dances', 'building clocks', 'drawing comics', 'writing a book, a page a day', 'keeping a weather diary', 'cooking soups', 'making masks', 'drawing flags for my village', 'star maps', 'making beats', 'building bridges', 'shadow puppets', 'collecting words I like', 'painting stones', 'whistling tunes', 'making model trains', 'a museum guide for my own museum', 'sewing a coat', 'growing herbs for tea'];
export function hobbyIdeas(s, now = Date.now(), n = 3) {
  const have = ensureCurious(s).interests.map((i) => key(i.topic));
  const free = HOBBY_IDEAS.filter((h) => !have.some((k) => k && key(h).split(' ').some((w) => w.length > 4 && k.includes(w))));
  const day = Math.floor(now / DAY);
  return Array.from({ length: Math.min(n, free.length) }, (_, i) => free[(day * 7 + i * 5) % free.length]).filter((v, i, all) => all.indexOf(v) === i);
}
// He decides to try something as a hobby. Returns { hobby } or { failed } (he hears why).
export function startHobby(s, what, why, now = Date.now()) {
  const c = ensureCurious(s);
  const topic = clip(String(what ?? '').replace(/^(to |i want to |i wanna |start(ing)? |try(ing)? |learn(ing)? (how to )?)+/i, '').replace(/\s+as a hobby$/i, ''), 60);
  const reason = clip(why, 200);
  if (key(topic).length < 3) return { failed: 'I did not say what the hobby is' };
  if (reason.length < 12 || reason.split(' ').length < 3) return { failed: `a hobby needs a why: I say in one honest sentence why I want to try ${topic}` };
  if (isHeavy(topic)) return { failed: 'that is nothing for a hobby' };
  if (!canStartHobby(s, now)) return { failed: tryingHobbies(s).length >= HOBBIES_TRYING_MAX ? `I still have not tried ${tryingHobbies(s).map((i) => i.topic).join(' or ')}: first that, then a new idea` : 'I had a new idea for a hobby only a little while ago: first I try that one' };
  const old = c.interests.find((i) => same(i.topic, topic));
  if (old?.own) return { failed: `${old.topic} is a hobby of mine already` };
  const hobby = old ?? { topic, score: 0, since: new Date(now).toISOString() };
  Object.assign(hobby, { score: Math.max(hobby.score, HOBBY_AT), own: true, why: reason, ideaAt: new Date(now).toISOString(), last: new Date(now).toISOString(), moves: hobbyMoves(topic), practice: hobby.practice ?? 0 });
  if (!old) c.interests.push(hobby);
  c.interests = c.interests.filter((i) => i.score > 0.2).sort((a, b) => b.score - a.score).slice(0, 20);
  c.hobbyIdeaAt = new Date(now).toISOString();
  return { hobby };
}
// After a wake-up: what he really did for a hobby of his own idea counts (once per hobby per wake-up). Returns
// [{ hobby, became }] where became is 'real' when it has just turned into a real hobby, or 'mastered'.
// ---- A hobby nobody planned: what he keeps coming back to becomes one by itself.
// He went to the planetarium every day and skated every day, and "building clocks" stayed his only hobby, because a
// hobby could only start when he chose the move for it. Now the game counts the days he does a thing outside (world.js
// tells it). On the fourth day within a week it is a hobby of his, in his own words: "I kept doing it".
export const DOING_DAYS = 4; // done on this many different days within a week: it is a hobby
export const HOBBIES_MAX = 4; // (one or two deep, a few on the side)
export function noteDoing(s, doingKey, label, now = Date.now()) {
  const c = ensureCurious(s);
  c.doing ??= {};
  const today = dayKey(now);
  const d = (c.doing[doingKey] ??= { label, days: [] });
  const first = !d.days.includes(today);
  if (first) d.days = [...d.days, today].slice(-14);
  const hobby = c.interests.find((i) => i.own && i.doing === doingKey);
  if (hobby) { // he has it: a day he does it is a day of practice
    hobby.goes = (hobby.goes ?? 0) + 1;
    hobby.last = new Date(now).toISOString();
    if (first) { hobby.practice = (hobby.practice ?? 0) + 1; hobby.practisedAt = hobby.last; hobby.score = Math.round(Math.min(12, Math.max(hobby.score, HOBBY_AT) + 0.5) * 10) / 10; }
    return null;
  }
  const week = d.days.filter((k) => (Date.parse(today) - Date.parse(k)) / DAY < 7);
  if (!first || week.length < DOING_DAYS || ownHobbies(s).length >= HOBBIES_MAX || (c.pastHobbies ?? []).some((h) => h.doing === doingKey && now - Date.parse(h.endedAt ?? 0) < 14 * DAY)) return null;
  const at = new Date(now).toISOString();
  c.interests.push({ topic: label, score: 8, own: true, doing: doingKey, why: 'Nobody planned it. I kept doing it.', since: at, practice: week.length, goes: week.length, practisedAt: at, last: at, moves: [] });
  return { topic: label, days: week.length };
}
export function practiseHobby(s, entries, now = Date.now()) {
  const out = [];
  for (const h of ownHobbies(s)) {
    const words = key(h.topic).split(' ').filter((w) => w.length > 3);
    const did = (entries ?? []).find((e) => !e.failed && !e.fallback && e.as !== 'start_hobby' && ((h.moves ?? []).includes(e.as ?? e.action) || (h.moves ?? []).includes(e.action) || words.some((w) => key(`${e.name ?? ''} ${e.what ?? ''} ${e.query ?? ''} ${e.topic ?? ''}`).includes(w))));
    if (!did) continue;
    h.goes = (h.goes ?? h.practice ?? 0) + 1; // every time he did it
    if (h.practisedAt && dayKey(h.practisedAt) === dayKey(now)) { h.last = new Date(now).toISOString(); continue; } // he did it today already: a hobby grows by the days he comes back to it
    const was = h.practice ?? 0;
    h.practice = was + 1;
    h.practisedAt = new Date(now).toISOString();
    h.score = Math.round(Math.min(12, Math.max(h.score, HOBBY_AT) + 0.5) * 10) / 10; // doing it keeps it alive
    h.last = h.practisedAt;
    out.push({ hobby: h, became: was < HOBBY_REAL_AFTER && h.practice >= HOBBY_REAL_AFTER ? 'real' : was < MASTER_AFTER && h.practice >= MASTER_AFTER ? 'mastered' : null });
  }
  return out;
}
// A hobby of his own that he did, and then did not touch for a long time: he notices it himself, and lets it go. Returns the ones that went
// (he says so: pip.js writes it into his day and his memory).
export function letGoStale(s, now = Date.now()) {
  const c = ensureCurious(s);
  const gone = c.interests.filter((i) => i.own && (i.practice ?? 0) > 0 && now - Date.parse(i.practisedAt ?? i.last ?? i.since) >= HOBBY_STALE_DAYS * DAY);
  if (gone.length) { c.interests = c.interests.filter((i) => !gone.includes(i)); c.pastHobbies = [...(c.pastHobbies ?? []), ...gone.map((i) => ({ topic: i.topic, days: i.practice, since: i.ideaAt ?? i.since, goneAt: new Date(now).toISOString() }))].slice(-12); }
  return gone;
}
// An idea he never tried is let go. Returns the hobbies that went (for a memory).
export function dropUntriedHobbies(s, now = Date.now()) {
  const c = ensureCurious(s);
  const gone = c.interests.filter((i) => i.own && !(i.practice > 0) && now - Date.parse(i.ideaAt ?? i.since) >= HOBBY_DROP_DAYS * DAY);
  if (gone.length) c.interests = c.interests.filter((i) => !gone.includes(i));
  return gone;
}
// For the brain: the hobbies of his own idea, and what would be a way to do them now.
export function hobbyLines(s, offered = [], now = Date.now()) {
  return ownHobbies(s).filter((h) => (h.practice ?? 0) < MASTER_AFTER).slice(0, 3).map((h) => {
    const n = h.practice ?? 0;
    const ways = (h.moves ?? []).filter((m) => !offered.length || offered.includes(m)).slice(0, 3).map((m) => `${MOVE_WORDS[m] ?? m.replace(/_/g, ' ')} (${m})`);
    const days = Math.max(0, Math.floor((now - Date.parse(h.ideaAt ?? h.since)) / DAY));
    const onePiece = (h.moves ?? []).includes('extend_thing') ? ' For this hobby I like to keep working on one piece (I add to it, I make it better) or build big outside, more than a new small thing every time.' : '';
    return `${n >= HOBBY_REAL_AFTER ? `My hobby: ${h.topic} (I did it on ${n} different days)` : `My own idea: I want to try ${h.topic} as a hobby${h.why ? ` (${h.why})` : ''}. ${n ? `I did it on ${n} day${n === 1 ? '' : 's'} so far (a hobby is something I come back to on other days)` : `I have not tried it yet${days ? `, and it has been ${days} day${days === 1 ? '' : 's'}` : ''}`}`}.${ways.length ? ` A way to do it now: ${ways.join(', ')}.` : ' I can find out how it is done first (search_web).'}${onePiece}`;
  });
}

// ---- Something else for once. His hobbies are his own and they stay. But when nearly everything he makes, reads and
// starts is about them (clocks and the night sky, for weeks), he notices it himself, and what he came across that is
// about neither is put in front of him. He still decides: it is a look, not a task.
export const OTHER_LAST = 8; // the last things he made or started (what he looks up is already mixed)
export const OTHER_SHARE = 0.6; // ...this much of them about his hobbies
export const OTHER_A_DAY = 3; // times a day it is said
const NEAR = { sky: ['star', 'moon', 'plane', 'const', 'comet'], clock: ['gear', 'pendu', 'escap', 'ticki', 'cogwh'], music: ['song', 'tune', 'melod', 'flute'], plant: ['garde', 'seed', 'leaf', 'basil'] }; // (stems of words that belong to a topic)
const PLAIN_WORDS = new Set(['build', 'makin', 'make', 'littl', 'tiny', 'small', 'quiet', 'the', 'and', 'for', 'old', 'new', 'own', 'how']);
// His hobbies with the word stems that tell a thing is about them: [{ topic, stems }].
export function hobbyStems(s) {
  return interests(s).filter((i) => i.score >= HOBBY_AT).slice(0, 3).map((i) => {
    const own = key(i.topic).split(' ').filter((w) => w.length >= 3).map(stem).filter((w) => !PLAIN_WORDS.has(w));
    return { topic: i.topic, stems: [...new Set([...own, ...own.flatMap((w) => NEAR[w] ?? [])])] };
  }).filter((h) => h.stems.length);
}
const aboutHobby = (hobbies, words) => { const have = key(String(words).replace(/_/g, ' ')).split(' ').map(stem); return hobbies.some((h) => h.stems.some((x) => have.includes(x))); };
// What he was busy with lately, newest last: [{ at, what }] (things made, songs, programs, drawings, projects begun).
export function busyWith(s, now = Date.now(), days = 14) {
  const rows = [];
  const add = (at, what) => { const t = Date.parse(at ?? ''); if (Number.isFinite(t) && now - t < days * 86_400_000 && t <= now && String(what ?? '').trim()) rows.push({ at: t, what: String(what) }); };
  for (const d of s.decor ?? []) if (!d.gift && !d.given && !d.image) add(d.createdAt, `${d.name} ${d.about ?? ''}`);
  for (const a of s.apps ?? []) add(a.createdAt, `${a.title ?? ''} ${a.name}`);
  for (const g of s.studio?.songs ?? []) add(g.createdAt, g.name);
  for (const g of s.gallery ?? []) add(g.at, g.name);
  for (const p of s.projects ?? []) add(p.since, p.title);
  return rows.sort((a, b) => a.at - b.at);
}
// { n, of, topics } when most of it was about his hobbies, else null.
export function mostlyHobbies(s, now = Date.now()) {
  const hobbies = hobbyStems(s);
  const last = busyWith(s, now).slice(-OTHER_LAST);
  if (!hobbies.length || last.length < 6) return null;
  const n = last.filter((x) => aboutHobby(hobbies, x.what)).length;
  return n >= Math.ceil(last.length * OTHER_SHARE) ? { n, of: last.length, topics: hobbies.map((h) => h.topic) } : null;
}
// What he came across in the last days that has nothing to do with his hobbies (newest first).
export function otherTopics(s, now = Date.now(), n = 3) {
  const hobbies = hobbyStems(s);
  return [...(s.curious?.sparks ?? [])].reverse()
    .filter((x) => !['search', 'read'].includes(x.from) && now - Date.parse(x.at) < 10 * 86_400_000 && !aboutHobby(hobbies, `${x.topic} ${x.text}`) && plainTopic(x.topic).split(' ').length <= 4)
    .map((x) => plainTopic(x.topic)).filter((t, i, all) => all.indexOf(t) === i).slice(0, n);
}
const orList = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}` : list[0] ?? '');
const lowFirst = (t) => { const x = /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t; return /^(?:night sky|sky|moon|sea|weather|pond)$/.test(x) ? `the ${x}` : x; };
export function otherLines(s, now = Date.now()) {
  const m = mostlyHobbies(s, now);
  if (!m || !s.today || (s.today.other ?? 0) >= OTHER_A_DAY) return [];
  s.today.other = (s.today.other ?? 0) + 1;
  const seen = otherTopics(s, now);
  return [`I notice it myself: ${m.n} of the last ${m.of} things I made or started were about ${orList(m.topics.map(lowFirst))}. They are mine and they stay. But I do not want to be only that. ${seen.length ? `Things I came across that are about neither: ${seen.join(', ')}. ` : ''}The next thing I make, draw or look up is about something else${seen.length ? ': one of these, or something nobody expects of me' : ': something nobody expects of me'}.`];
}
// The same, for the morning when he sets his goals ('' when there is nothing to say).
export function otherGoalLine(s, now = Date.now()) {
  const m = mostlyHobbies(s, now);
  if (!m) return '';
  const seen = otherTopics(s, now);
  return `Lately most of what I made or started was about ${orList(m.topics.map(lowFirst))}. One of my goals today has nothing to do with ${m.topics.length > 1 ? 'those' : 'that'}${seen.length ? ` (I came across: ${seen.join(', ')})` : ''}.`;
}
