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
const URL_ = 'https://api.tavily.com/search';
// Pages that are no use to read as text, or that are the encyclopedia again in a worse copy.
const SKIP_HOSTS = /(^|\.)(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|facebook\.com|x\.com|twitter\.com|pinterest\.[a-z.]+|reddit\.com|quora\.com|amazon\.[a-z.]+|ebay\.[a-z.]+|etsy\.com|aliexpress\.com|temu\.com)$/i;

const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
export function webLeft(s, now = Date.now()) {
  const w = s.webSearch ?? {};
  const day = dayOf(now), month = day.slice(0, 7);
  return Math.max(0, Math.min(WEB_PER_DAY - (w.day === day ? w.today ?? 0 : 0), WEB_PER_MONTH - (w.month === month ? w.thisMonth ?? 0 : 0)));
}
export function countWeb(s, now = Date.now()) {
  const w = s.webSearch ?? {};
  const day = dayOf(now), month = day.slice(0, 7);
  s.webSearch = { day, today: (w.day === day ? w.today ?? 0 : 0) + 1, month, thisMonth: (w.month === month ? w.thisMonth ?? 0 : 0) + 1 };
}
export const webKey = (env = process.env) => String(env.TAVILY_API_KEY ?? '').trim();

// The text of a page as it comes back: menus, link lists and cookie lines go, sentences stay.
export function pageText(raw) {
  const lines = String(raw ?? '').replace(/\r/g, '').replace(/\[\\?\[[^\]]{1,8}\]\]\([^)]*\)/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_`>|]+/g, ' ').split('\n').map((l) => l.replace(/\s+/g, ' ').trim());
  const kept = lines.filter((l) => l.length >= 60 && /[.!?:]/.test(l) && !/cookie|subscribe|newsletter|sign in|log in|privacy policy|all rights reserved|advertis/i.test(l));
  return kept.join('\n').trim();
}
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

// One search. Gives { results: [{title, snippet, url}], opened: {title, url, text} | null }, or null when nothing was
// found. Throws when the service does not answer (the caller falls back on Wikipedia).
export async function webSearch(query, { key = webKey(), fetchFn = fetch } = {}) {
  const res = await fetchFn(URL_, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ query: String(query).slice(0, 300), search_depth: 'basic', max_results: 6, include_answer: false, include_raw_content: 'text' }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`the web search answered ${res.status}`);
  const hits = ((await res.json()).results ?? []).filter((h) => h?.url && /^https:\/\//.test(h.url) && h.title && !SKIP_HOSTS.test(hostOf(h.url)));
  if (!hits.length) return null;
  const short = (t, n) => { const x = String(t ?? '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n).replace(/\s+\S*$/, '')} …` : x; };
  const read = hits.map((h) => ({ h, text: pageText(h.raw_content) })).find((x) => x.text.length >= 300) ?? { h: hits[0], text: String(hits[0].content ?? '').trim() }; // the first page with real sentences on it
  return {
    results: hits.slice(0, 3).map((h) => ({ title: short(h.title, 90), snippet: short(h.content, 160), url: h.url })),
    opened: read.text ? { title: short(read.h.title, 90), url: read.h.url, text: read.text.slice(0, 2400), site: hostOf(read.h.url) } : null,
  };
}
