// The whole web, when there is a key for it. Without a key Pip looks things up on Wikipedia (pip.js): free, and good for
// "what is a radula", but an encyclopedia has no page for "how to build a wooden birdhouse". With a key from Tavily
// (a search service with a free plan: 1000 searches a month, no card) his search_web goes to the real web instead and he
// reads the best page it finds. The key is a secret of the repository (TAVILY_API_KEY), never in the code or the state.
// Nothing here is made up: what he reads is the text of the page that was found, with its address.
//
// He stays well under the free plan: at most WEB_PER_DAY searches a day and WEB_PER_MONTH a month (counted in
// s.webSearch). Over that, or when the service fails or finds nothing, he is back on Wikipedia for that search.
export const WEB_PER_DAY = 12;
export const WEB_PER_MONTH = 600;
export const WEB_BROWSE_PER_DAY = 3; // of those, the searches the game makes for him when he browses
const URL_ = 'https://api.tavily.com/search';
// Pages that are no use to read as text, or that are the encyclopedia again in a worse copy.
const SKIP_HOSTS = /(^|\.)(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|facebook\.com|x\.com|twitter\.com|pinterest\.[a-z.]+|reddit\.com|quora\.com|amazon\.[a-z.]+|ebay\.[a-z.]+|etsy\.com|aliexpress\.com|temu\.com|dictionary\.com|merriam-webster\.com|thefreedictionary\.com|vocabulary\.com|collinsdictionary\.com|wiktionary\.org|thesaurus\.com|grokipedia\.com|patents\.google\.com|freepatentsonline\.com)$/i;

const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
export function webLeft(s, now = Date.now()) {
  const w = s.webSearch ?? {};
  const day = dayOf(now), month = day.slice(0, 7);
  return Math.max(0, Math.min(WEB_PER_DAY - (w.day === day ? w.today ?? 0 : 0), WEB_PER_MONTH - (w.month === month ? w.thisMonth ?? 0 : 0)));
}
export function countWeb(s, now = Date.now(), { browse = false } = {}) {
  const w = s.webSearch ?? {};
  const day = dayOf(now), month = day.slice(0, 7);
  s.webSearch = { day, today: (w.day === day ? w.today ?? 0 : 0) + 1, month, thisMonth: (w.month === month ? w.thisMonth ?? 0 : 0) + 1, browsed: (w.day === day ? w.browsed ?? 0 : 0) + (browse ? 1 : 0) };
}
export const browseLeft = (s, now = Date.now()) => Math.max(0, Math.min(webLeft(s, now), WEB_BROWSE_PER_DAY - (s.webSearch?.day === dayOf(now) ? s.webSearch.browsed ?? 0 : 0)));
export const webKey = (env = process.env) => String(env.TAVILY_API_KEY ?? '').trim();

// The text of a page as it comes back: menus, link lists and cookie lines go, sentences stay.
export function pageText(raw) {
  const lines = String(raw ?? '').replace(/\r/g, '').replace(/\[\\?\[[^\]]{1,8}\]\]\([^)]*\)/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_`>|]+/g, ' ').split('\n').map((l) => l.replace(/\s+/g, ' ').trim());
  const kept = lines.filter((l) => l.length >= 60 && /[.!?:]/.test(l) && !/cookie|subscribe|newsletter|sign in|log in|privacy policy|all rights reserved|advertis/i.test(l));
  return kept.join('\n').trim();
}
export const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

// Which page he opens. The first page with enough text was a dictionary for "Thunder", a shop for "sailing toy boats"
// and a patent for a lamp. So every hit gets a worth: what the search service thinks of it, whether its title is about
// his words, whether there is really something to read, and a firm minus for a shop, a dictionary, a patent or a list
// of "the 10 best".
const wordsOf = (t) => [...new Set(String(t ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 4))];
const SHOP_URL = /\/(products?|shop|store|collections?|cart|checkout|buy|catalog|item|p)\/|[?&](sku|variant)=/i;
const SHOP_TEXT = /\b(add to (cart|basket|bag)|free shipping|in stock|out of stock|sku\b|buy now|shop now|our price|\$\s?\d+(\.\d\d)?)\b/gi;
export function pageWorth(hit, text, query = '') {
  const title = String(hit?.title ?? '');
  const url = String(hit?.url ?? '');
  let worth = Math.max(0, Math.min(1, Number(hit?.score) || 0)) * 4;
  const want = wordsOf(query);
  const inTitle = wordsOf(title);
  worth += Math.min(3, want.filter((w) => inTitle.some((t) => t.startsWith(w.slice(0, 5)) || w.startsWith(t.slice(0, 5)))).length);
  const len = String(text ?? '').length;
  worth += len >= 1500 ? 3 : len >= 800 ? 2 : len >= 300 ? 0 : -6; // (nothing to read)
  if (/\b(definition|meaning|synonyms?|pronunciation)\b/i.test(title) && /\b(definition|meaning|dictionary)\b/i.test(`${title} ${url}`)) worth -= 8; // a dictionary
  if (/patent/i.test(url) || /^[A-Z]{2}\d{5,}[A-Z]\d?\b/.test(title)) worth -= 8; // a patent
  const shopSigns = (String(text ?? '').match(SHOP_TEXT) ?? []).length;
  if (SHOP_URL.test(url) || shopSigns >= 2 || /\b(buy|for sale|price|shop)\b/i.test(title)) worth -= 6; // a shop
  if (/\b(top|best) \d+\b|\b\d+ best\b|\bbest .{0,40}\b(of )?20\d\d\b/i.test(title)) worth -= 3; // a list that sells
  if (/(^|\.)wikipedia\.org$/.test(hostOf(url))) worth -= 1; // (his library has that already: read_book)
  return Math.round(worth * 10) / 10;
}

// What goes to the search. He typed "Bird migration" and his reason was "I want to know how they always find where they
// are going without getting lost": the reason is the real question, and only two words were sent. When his why holds a
// question (how, why, what, if ...), it goes with it.
export function webQuery(query, why) {
  const q = String(query ?? '').replace(/\s+/g, ' ').trim();
  const w = String(why ?? '').replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
  if (!q || !w || q.split(' ').length >= 7) return q.slice(0, 300); // (a whole question already)
  const m = /\b(?:to (?:know|see|find out|understand|learn|check|hear)|wonder(?:ing)?|curious)(?: more about)?\s+((?:how|why|what|if|whether|which|when|where|who)\b.*)$/i.exec(w) ?? /^((?:how|why|what|which|when|where|who)\b.*)$/i.exec(w);
  const ask = m?.[1]?.trim() ?? '';
  if (ask.split(' ').length < 4 || /\bmy (project|goal|plan|list|step)\b|\bnext step\b/i.test(ask)) return q.slice(0, 300); // (about his day, not about the thing)
  return `${q}: ${ask}`.slice(0, 300);
}

const EXCLUDE = ['youtube.com', 'tiktok.com', 'instagram.com', 'facebook.com', 'pinterest.com', 'reddit.com', 'quora.com', 'amazon.com', 'ebay.com', 'etsy.com', 'dictionary.com', 'merriam-webster.com', 'grokipedia.com', 'patents.google.com'];
const short = (t, n) => { const x = String(t ?? '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n).replace(/\s+\S*$/, '')} …` : x; };

// One search. Gives { results: [{title, snippet, url}], opened: {title, url, text, site} | null, more: [the other pages
// worth reading: {title, url, site, snippet, text}] }, or null when nothing was found. Throws when the service does not
// answer (the caller falls back on Wikipedia). timeRange ('week', 'month', 'year'): only pages from that long ago.
// skip(url): pages he has read already.
export async function webSearch(query, { key = webKey(), fetchFn = fetch, timeRange = null, skip = () => false } = {}) {
  const base = { query: String(query).slice(0, 300), search_depth: 'basic', max_results: 8, include_answer: false, include_raw_content: 'text' };
  const ask = (body) => fetchFn(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(25_000) });
  let res = await ask({ ...base, exclude_domains: EXCLUDE, ...(timeRange ? { time_range: timeRange } : {}) });
  if (res.status === 400 || res.status === 422) res = await ask({ ...base, max_results: 6 }); // (the service did not take one of the extras: the plain search still works)
  if (!res.ok) throw new Error(`the web search answered ${res.status}`);
  const hits = ((await res.json()).results ?? []).filter((h) => h?.url && /^https:\/\//.test(h.url) && h.title && !SKIP_HOSTS.test(hostOf(h.url)) && !skip(h.url));
  if (!hits.length) return null;
  const ranked = hits.map((h, i) => { const text = pageText(h.raw_content); return { h, i, text, worth: pageWorth(h, text, query) }; }).sort((a, b) => b.worth - a.worth || a.i - b.i);
  const read = ranked.find((x) => x.text.length >= 300) ?? { h: hits[0], text: String(hits[0].content ?? '').trim() }; // the best page with real sentences on it
  return {
    results: hits.slice(0, 3).map((h) => ({ title: short(h.title, 90), snippet: short(h.content, 160), url: h.url })),
    opened: read.text ? { title: short(read.h.title, 90), url: read.h.url, text: read.text.slice(0, 2400), site: hostOf(read.h.url) } : null,
    more: ranked.filter((x) => x.h !== read.h && x.text.length >= 300 && x.worth >= 2).slice(0, 3).map((x) => ({ title: short(x.h.title, 90), url: x.h.url, site: hostOf(x.h.url), snippet: short(x.h.content, 160), text: x.text.slice(0, 1500) })),
  };
}
