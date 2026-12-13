// What is out there today. Browsing used to be Wikipedia only, mostly a random page (a moth species, a fossil,
// "Government agencies in Iceland"), and he stopped doing it. Once a day the game now reads a few feeds of sites where
// people write about what they make and find: a handful of titles goes on his shelf (s.webShelf). Browsing can open one,
// and one or two that are near what he likes are offered to him as pages he could read (leads.js).
//
// Free, no key: a feed is made to be read like this. One request per feed, a few feeds a day, with our name on it.
// Nothing here is made up: a title, the address, and the first lines as the site wrote them.
import { isHeavy } from './news.js';
import { pageText, hostOf } from './websearch.js';

// `always`: read every day. The others take turns, FEEDS_A_DAY of them a day.
export const FEEDS = [
  { id: 'smallweb', site: 'the small web', url: 'https://kagi.com/api/v1/smallweb/feed', always: true }, // posts from people's own sites (Kagi Small Web)
  { id: 'hackaday', url: 'https://hackaday.com/blog/feed/' }, // things people built
  { id: 'lowtech', url: 'https://solar.lowtechmagazine.com/posts/index.xml' }, // old and simple ways of making things work
  { id: 'publicdomain', url: 'https://publicdomainreview.org/rss.xml' }, // old drawings, books and curiosities
  { id: 'atlas', url: 'https://www.atlasobscura.com/feeds/latest' }, // odd places and things
  { id: 'colossal', url: 'https://www.thisiscolossal.com/feed/' }, // art and craft
  { id: 'earthsky', url: 'https://earthsky.org/feed/' }, // tonight's sky
  { id: 'makezine', url: 'https://makezine.com/feed/' }, // projects to make
  { id: 'kottke', url: 'https://feeds.kottke.org/main' }, // one person's finds
  { id: 'quanta', url: 'https://www.quantamagazine.org/feed/' }, // how the world works
  { id: 'synthtopia', url: 'https://www.synthtopia.com/feed/' }, // synthesizers
];
export const FEEDS_A_DAY = 3;
export const SHELF_KEEP = 14;
const PER_FEED = 3;
const UA = 'PipCharacter/0.1 (personal hobby project)';

// Not for his page: grown-up things, money schemes, and the fights people have. (news.js keeps the grim things out.)
const UNFIT = /\b(porn\w*|nsfw|sex|sexual\w*|nude\w*|erotic\w*|escort\w*|casino\w*|betting|gambl\w*|crypto\w*|bitcoin|nfts?|trump|biden|republican\w*|democrat\w*|election\w*|abortion\w*|guns?|rifle\w*|rape\w*|cocaine|heroin|nazi\w*|hitler|racis\w*|genocid\w*|israel\w*|gaza|palestin\w*|ukrain\w*|putin|immigra\w*|sponsored|giveaway|coupon\w*|discount code|black friday|deals?)\b/i;
export const unfit = (text) => UNFIT.test(String(text ?? '')) || isHeavy(String(text ?? ''));

const entities = (t) => String(t ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&#8217;|&#8216;|&rsquo;|&lsquo;/g, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"').replace(/&#8211;|&#8212;|&ndash;|&mdash;/g, '-').replace(/&#160;|&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => (Number(n) < 65536 ? String.fromCharCode(Number(n)) : ' ')).replace(/&amp;/g, '&');
const strip = (html) => entities(entities(html)).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const clip = (t, n) => (t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')} …`);
const english = (t) => { const s = String(t ?? ''); return s.length > 0 && (s.match(/[A-Za-z\s.,'":;!?()-]/g) ?? []).length / s.length >= 0.9; };

// A feed (RSS or Atom) as a list of { title, url, text }. Forgiving: what it cannot read it leaves out.
export function parseFeed(xml, max = 60) {
  const out = [];
  for (const block of String(xml ?? '').match(/<(entry|item)\b[\s\S]*?<\/\1>/g)?.slice(0, max) ?? []) {
    const tag = (name) => new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(block)?.[1] ?? '';
    const title = strip(tag('title'));
    const href = /<link\b(?![^>]*\brel=["'](?:self|enclosure|replies|edit)["'])[^>]*\bhref=["']([^"']+)["']/i.exec(block)?.[1] ?? strip(tag('link')) ?? '';
    const url = entities(href).trim();
    const text = strip(tag('content:encoded') || tag('content') || tag('summary') || tag('description'));
    if (title && /^https:\/\//.test(url)) out.push({ title, url, text });
  }
  return out;
}
// The ones that may go on his shelf.
export const fitItems = (items) => items.filter((i) => i.title.length >= 8 && i.title.length <= 140 && english(i.title) && !unfit(`${i.title} ${i.text.slice(0, 400)}`));

// The readable text of a web page: the paragraphs of the article, without menus, scripts and forms.
export function htmlText(html) {
  let h = String(html ?? '').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|nav|header|footer|aside|form|button|select|iframe)\b[\s\S]*?<\/\1>/gi, ' ');
  const main = /<article\b[\s\S]*<\/article>/i.exec(h)?.[0] ?? /<main\b[\s\S]*<\/main>/i.exec(h)?.[0];
  if (main && main.length > 600) h = main;
  const paras = [...h.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => strip(m[1])).filter(Boolean);
  return pageText(paras.join('\n'));
}
const publicHost = (url) => { try { const u = new URL(url); return u.protocol === 'https:' && /[a-z]/i.test(u.hostname) && u.hostname.includes('.') && !/^(localhost|.*\.local|.*\.internal)$/i.test(u.hostname) && !u.username; } catch { return false; } };

// Opens one page and reads it: { title, url, site, text } or null when there is nothing to read there.
export async function readPage(url, { fetchFn = fetch } = {}) {
  if (!publicHost(url)) return null;
  try {
    const res = await fetchFn(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(20_000), redirect: 'follow' });
    if (!res.ok || !/html/i.test(res.headers?.get?.('content-type') ?? 'text/html')) return null;
    const html = (await res.text()).slice(0, 800_000);
    const text = htmlText(html);
    if (text.length < 300 || unfit(text.slice(0, 1500))) return null;
    const title = strip(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i.exec(html)?.[1] ?? /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '');
    return { title: clip(title, 90), url, site: hostOf(url), text: text.slice(0, 2400) };
  } catch { return null; }
}

// Which feeds are read on this day: the ones that always are, and a few of the others in turn.
export function feedsFor(dayNumber, feeds = FEEDS) {
  const turn = feeds.filter((f) => !f.always);
  const picked = Array.from({ length: Math.min(FEEDS_A_DAY, turn.length) }, (_, i) => turn[(dayNumber * FEEDS_A_DAY + i) % turn.length]);
  return [...feeds.filter((f) => f.always), ...picked];
}

// Fills his shelf once a day. If a feed fails, the others still count; how each one did is kept (health), so a dead
// address shows. read(url) gives the text of a feed (tests pass their own).
export async function refreshShelf(s, { now = Date.now(), read = null, feeds = FEEDS, random = Math.random } = {}) {
  const today = new Date(now).toISOString().slice(0, 10);
  const shelf = s.webShelf ?? { day: '', items: [], health: {}, triedAt: 0 };
  if (shelf.day === today || now - (shelf.triedAt ?? 0) < 3_600_000) return shelf;
  shelf.triedAt = now;
  const get = read ?? (async (url) => { const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(12_000) }); if (!res.ok) throw new Error(`answered ${res.status}`); return (await res.text()).slice(0, 1_500_000); });
  const seen = new Set([...(shelf.items ?? []).map((i) => i.url), ...(s.log ?? []).map((e) => e.opened?.url).filter(Boolean)]);
  const fresh = [];
  let any = false;
  const todays = feedsFor(Math.floor(now / 86_400_000), feeds);
  const texts = await Promise.all(todays.map((f) => get(f.url).then((xml) => ({ xml }), (e) => ({ err: e })))); // (side by side: a slow site does not hold up his wake-up)
  for (const [n, f] of todays.entries()) {
    try {
      if (texts[n].err) throw texts[n].err;
      const all = fitItems(parseFeed(texts[n].xml)).filter((i) => !seen.has(i.url));
      const take = f.always ? [...all].sort(() => random() - 0.5).slice(0, PER_FEED + 2) : all.slice(0, PER_FEED); // (the small web is thousands of sites: any few; a magazine: its newest)
      for (const i of take) { seen.add(i.url); fresh.push({ title: clip(i.title, 100), url: i.url, site: f.site ?? hostOf(i.url), text: clip(i.text, 280), feed: f.id, at: new Date(now).toISOString() }); }
      shelf.health[f.id] = { ok: true, n: all.length, at: today };
      any = true;
    } catch (e) {
      shelf.health[f.id] = { ok: false, err: String(e?.message ?? e).slice(0, 80), at: today };
      console.error(`⚠️  feed ${f.id}:`, e?.message ?? e);
    }
  }
  if (any) { shelf.day = today; shelf.items = [...fresh, ...(shelf.items ?? [])].slice(0, SHELF_KEEP); }
  s.webShelf = shelf;
  return shelf;
}
export const shelfItems = (s) => s.webShelf?.items ?? [];
export const offShelf = (s, url) => { if (s.webShelf?.items) s.webShelf.items = s.webShelf.items.filter((i) => i.url !== url); };
