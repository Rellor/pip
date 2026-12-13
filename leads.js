// Pages he found and has not read. A search finds more than the one page he opens, and until now the others were
// thrown away: he read one page and that was the end of it. Now they wait for him a few days as leads, with a title
// or two from the day's shelf that is near what he likes (feeds.js). He sees them when he thinks: he gives
// the title as his search and reads that page. One thing leads to another, and it is his choice which.
export const LEADS_KEEP = 6;
export const LEADS_SHOWN = 3;
export const LEAD_DAYS = 3;
const DAY = 86_400_000;
const key = (t) => String(t ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const words = (t) => key(t).split(' ').filter((w) => w.length >= 3);
const leads = (s) => (Array.isArray(s.leads) ? s.leads : (s.leads = []));

// list: [{ title, url, site, snippet, text }]. from: 'search' (with via: what he searched for) or 'shelf'.
export function addLeads(s, list, { via = null, from = 'search', now = Date.now() } = {}) {
  const read = new Set((s.log ?? []).map((e) => e.opened?.url).filter(Boolean));
  const added = [];
  leads(s);
  for (const l of list ?? []) {
    if (!l?.title || !l.url || read.has(l.url) || leads(s).some((x) => x.url === l.url || key(x.title) === key(l.title))) continue;
    const lead = { title: String(l.title).slice(0, 90), url: l.url, site: l.site ?? '', snippet: String(l.snippet ?? '').slice(0, 160), ...(l.text ? { text: String(l.text).slice(0, 1500) } : {}), from, ...(via ? { via: String(via).slice(0, 80) } : {}), at: new Date(now).toISOString(), shown: 0 };
    s.leads.unshift(lead);
    added.push(lead);
  }
  // The newest stay; of what he was shown often and never opened, the oldest go first.
  if (s.leads.length > LEADS_KEEP) s.leads = [...s.leads].sort((a, b) => (a.shown >= 4) - (b.shown >= 4) || Date.parse(b.at) - Date.parse(a.at)).slice(0, LEADS_KEEP);
  return added;
}
export function fadeLeads(s, now = Date.now()) {
  if (Array.isArray(s.leads)) s.leads = s.leads.filter((l) => now - Date.parse(l.at) < LEAD_DAYS * DAY && (l.shown ?? 0) < 8);
}
// The few he sees now: the least shown first, so they take turns. count: he really sees them (the brain prompt).
export function shownLeads(s, { count = false } = {}) {
  const pick = [...leads(s)].sort((a, b) => (a.shown ?? 0) - (b.shown ?? 0) || Date.parse(b.at) - Date.parse(a.at)).slice(0, LEADS_SHOWN);
  if (count) for (const l of pick) l.shown = (l.shown ?? 0) + 1;
  return pick;
}
const shortTitle = (t) => (t.length > 60 ? `${t.slice(0, 58).replace(/\s+\S*$/, '')}…` : t);
// For his prompt: what he could read on.
export function leadText(s) {
  const pick = shownLeads(s);
  if (!pick.length) return '';
  return `Pages I found and have not read: ${pick.map((l) => `"${shortTitle(l.title)}"${l.site ? ` (${l.site})` : ''}`).join('; ')}. To read one I look it up (search_web) with its title as my query.`;
}
// Is his query one of his leads? The title as he was shown it, or nearly all of its words.
export function findLead(s, query) {
  const q = key(query).replace(/…$/, '');
  if (q.length < 6) return null;
  const qw = new Set(words(q));
  return leads(s).find((l) => {
    const t = key(l.title);
    if (t === q || (q.length >= 12 && (t.startsWith(q) || q.startsWith(key(shortTitle(l.title)).replace(/…$/, '').trim())))) return true;
    const tw = words(shortTitle(l.title));
    return tw.length >= 3 && tw.filter((w) => qw.has(w)).length / tw.length >= 0.8 && qw.size <= tw.length + 3;
  }) ?? null;
}
export const dropLead = (s, lead) => { if (Array.isArray(s.leads)) s.leads = s.leads.filter((l) => l.url !== lead.url); };

const LOOSE = /^(build\w*|mak(e|es|ing)|made|learn\w*|play\w*|writ\w*|draw\w*|paint\w*|cook\w*|read\w*|simple|small|little|home\w*|thing\w*|about|with|from|amateur|modern|early|basic|first)$/;
// From the day's shelf: a title or two that is near what he likes becomes a lead (once a day).
export function shelfLeads(s, items, liked, { now = Date.now(), max = 2 } = {}) {
  const today = new Date(now).toISOString().slice(0, 10);
  if (s.leadsDay === today || !items?.length) return [];
  s.leadsDay = today;
  const want = new Set(liked.flatMap((t) => words(t)).filter((w) => w.length >= 4 && !LOOSE.test(w))); // ("building clocks" is about clocks: "building" alone offered him a laptop repair)
  const near = items.filter((i) => words(`${i.title} ${i.text ?? ''}`).some((w) => want.has(w) || [...want].some((x) => x.length >= 5 && w.startsWith(x.slice(0, 5)))));
  return addLeads(s, near.slice(0, max).map((i) => ({ title: i.title, url: i.url, site: i.site, snippet: i.text })), { from: 'shelf', now });
}
