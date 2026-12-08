// Which search result Pip opens. Wikipedia's first hit is often not what he meant ("simple clay pottery for beginners"
// opened "Ocarina"), so the results are ranked: the title should be about the words he searched for (a short word like
// "pot" matches "pottery"), a word in the snippet helps a little, and names of companies, people and places (a title with
// more capital letters, like "Roseville Pottery") or lists and disambiguation pages come last.
const FILLER = new Set('simple easy basic beginner beginners guide tutorial how what why when make made making build building small little tiny good best first some about with from that this your mine work works'.split(' '));
const plain = (t) => String(t ?? '').replace(/<[^>]+>/g, ' ').toLowerCase();
const wordsOf = (t) => [...new Set(plain(t).replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !FILLER.has(w)))];
const alike = (a, b) => a === b || (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a)));

// What he is really looking for. "how to build a small wooden corner shelf" is a question about a shelf: an encyclopedia
// has no page called that, and matching every word opened "Russian wooden architecture". So the question is cut down to
// the thing itself (core: "wooden corner shelf") and its main word (head: "shelf", the last one: in English the thing
// comes last, what it is like comes before).
const VERBS = new Set('build builds building make makes making design designs print prints create creates draw draws write writes play plays learn find fix improve add put use get start try want need plan sew cook bake grow paint carve record program code eat eats eating drink drinks sleep sleeps live lives breathe breathes move moves see hear smell'.split(' '));
const SOFT = new Set('small simple plain little tiny clumsy big large new old nice good better easy quick real proper own basic short long great quiet'.split(' '));
const SKIP = new Set('a an the my his her its some any to of or and i me you it is are do does can how what why when where which that this others other not no look looks seem seems very really just also than then there their them they we more most much many each every all be been being was were has have had will would could should may might must but because if so'.split(' '));
export function searchTerms(query) {
  const asks = /^\s*(why|what|when|where|who|which|is|are|does|do|can)\b/i.test(String(query ?? '')) && !/^\s*what (is|are) /i.test(String(query ?? '')); // "why is the sky blue": no single thing at the end
  let q = plain(query).replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  q = q.replace(/^(how (do|can|could|should) (i|you|we) |how to |i want to |i would like to |learn (how )?to |what is |what are |to )/, '');
  q = q.replace(/\s+(and|but|or) (why|how|what|when|where|which|if)\b.*$/, ''); // "star colors and why some look blue": the thing is named before the question
  const words = q.split(' ');
  const cut = words.findIndex((w, i) => i > 0 && ['for', 'with', 'in', 'on', 'from', 'using', 'so', 'by', 'at', 'out', 'like', 'without'].includes(w) && words.slice(0, i).some((x) => !VERBS.has(x) && !SOFT.has(x) && !SKIP.has(x)));
  const kept = (cut > 0 ? words.slice(0, cut) : words).filter((w) => w.length >= 2 && !VERBS.has(w) && !SOFT.has(w) && !SKIP.has(w) && !FILLER.has(w));
  if (!kept.length) return { core: String(query ?? '').trim(), head: '' };
  return { core: kept.join(' '), head: asks ? '' : kept.at(-1) };
}
// The searches he makes for one question, the most telling first: the thing as he described it ("night sky mechanics"),
// its main word alone ("mechanics"), what comes before the main word ("night sky": often that is the real subject), and
// only when all of that finds nothing good (thinHits), the question as he typed it. from: which of these a hit came from (hitScore).
export function searchPlan(query) {
  const { core, head } = searchTerms(query);
  const words = core.split(' ').filter(Boolean);
  const whole = String(query ?? '').trim();
  const plan = [{ q: core, from: 'core' }];
  if (head && words.length >= 2) plan.push({ q: head, from: 'head' });
  if (head && words.length >= 3) plan.push({ q: words.slice(0, -1).join(' '), from: 'lead' });
  if (whole && whole.toLowerCase() !== core.toLowerCase()) plan.push({ q: whole, from: 'whole', last: true }); // (only when the others found nothing good)
  return plan.filter((p, i, a) => p.q && p.q.length >= 2 && a.findIndex((x) => x.q.toLowerCase() === p.q.toLowerCase()) === i);
}
const bareTitle = (title) => plain(title).replace(/\([^)]*\)/g, ' ').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();

// How well Wikipedia itself ranked a hit, by the search it came from. Its search only gives pages that hold every word
// asked for, so its first page for the thing as he described it is nearly always about that thing. (Weighing titles
// alone opened "Sky at Night" for "night sky", and "Dragon's teeth" for "garden snail radula teeth".)
const RANK = { core: [6, 4, 3, 2, 1], lead: [4, 2, 1], whole: [3, 2, 1] };
const WORK = /\b(is|are|was|were) (a|an|the) [^.]{0,70}\b(album|song|single|film|novel|band|television series|tv series|sitcom|video game|company|light novel|manga|anime|magazine|newspaper|record label|club|team|tournament|footballer|politician|actor|actress|singer|rapper|wrestler|personality)\b/i;
export function hitScore(query, hit) {
  if (hit.redirecttitle && !hit.viaRedirect) return Math.max(hitScore(query, { ...hit, redirecttitle: null }), hitScore(query, { ...hit, title: hit.redirecttitle, viaRedirect: true }) - 1); // "Birdhouse" leads to the page "Nest box": that page is the thing
  const { core, head } = searchTerms(query);
  const want = wordsOf(core).length ? wordsOf(core) : wordsOf(query);
  if (!want.length) return 0;
  const title = wordsOf(bareTitle(hit.title));
  const snip = wordsOf(hit.snippet);
  let score = 0;
  for (const w of want) {
    if (title.some((t) => alike(t, w))) score += head && alike(w, head) ? 5 : 3; // the thing itself counts most
    else if (snip.some((t) => alike(t, w))) score += head && alike(w, head) ? 2 : 1; // (a page that talks about the thing itself)
  }
  if (head && !bareTitle(hit.title).includes(' ') && alike(bareTitle(hit.title), head)) score += 4; // the page IS the thing
  score -= Math.min(3, title.filter((t) => !want.some((w) => alike(t, w))).length); // a page about something wider or something else
  const extraCaps = String(hit.title ?? '').split(/\s+/).slice(1).filter((x) => /^[A-Z]/.test(x)).length;
  if (extraCaps) score -= 2; // a name, not a thing
  score += RANK[hit.from]?.[hit.rank] ?? 0;
  if (want.length >= 2 && title.length === want.length && want.every((w) => title.some((x) => alike(x, w)))) score += 6; // the page is called what he asked for ("Night sky")
  else if (title.length >= 2 && title.every((x) => want.some((w) => alike(x, w)))) score += 3; // a page about part of it, and nothing else ("Night sky" for "night sky mechanics")
  const about = plain(hit.snippet).slice(0, 200);
  if (/may (also )?(refer|mean)|in wiktionary, the free dictionary/.test(about)) score -= 20; // a page that only lists other pages: never the one to open
  { const m = WORK.exec(about); if (m && !want.some((w) => alike(w, m[3].toLowerCase().split(' ')[0]))) score -= 5; } // a record, a film, a firm, a person: not the thing
  if (/\((born|n[eé]e) |\bborn [^.]{0,30}\b\d{4}\b|\(\d{4}\s*[–-]\s*\d{4}\)/i.test(about)) score -= 4; // somebody's life
  if (/\(([^)]*\b)?(album|song|film|band|magazine|novel|series|video game|company|ep|musical|book|newspaper|surname|name|brand|journal|comics|manga|anime|tv|radio|ship|software|club|team|group|musician|singer|play|opera|painting|poem|character)\)/i.test(String(hit.title))) score -= 10; // "Bike (magazine)": the word, but another thing altogether
  else if (/^list of|disambiguation|^glossary of|^outline of|^timeline of|^history of/i.test(String(hit.title))) score -= 4;
  return score;
}
// A page that is no use to wander into: a person, a village, a sports season. (For browsing: he came for a thing, an
// idea, an animal, a how. He still reads about people when he looks one up himself.)
export function dullPage(page) {
  const start = String(page?.text ?? '').slice(0, 320);
  if (/\b\d{4}\b/.test(String(page?.title ?? ''))) return true; // "1987 Tour of Flanders"
  if (/\((born|died|c\.|\d{3,4}\s*[–-])|\b(born|died)\b[^.]{0,40}\b\d{4}\b/i.test(start)) return true; // somebody's life
  if (/\b(is|was) an? [\w ,'-]{0,60}\b(politician|footballer|(?<!(record|media|music|cd|dvd|piano) )player|actor|actress|singer|minister|cricketer|bishop|judge|lawyer|businessman|businesswoman|army officer|professor|village|municipality|commune|district|parish|hamlet|suburb|railway station|constituency)\b/i.test(start)) return true;
  return /\b\d{4}([–-]\d{2,4})?\b[^.]{0,40}\b(season|election|championship|tournament|cup final)\b|\b(season|election|championship|tournament|cup final)\b[^.]{0,40}\b\d{4}\b/i.test(start);
}
// Nothing good yet: no hit, or the best one is only loosely about it ("stars flicker" found a singer and a novel). Then
// the question as he typed it gets its turn too.
export const thinHits = (query, hits, under = 6) => !hits.length || Math.max(...hits.map((h) => hitScore(query, h))) < under;
// And when even then the best page only shares a loose word with it ("why some stars flicker" gave a novel called The Dog
// Stars: Wikipedia calls it twinkling), he opens nothing. He is told so, and can ask in other words.
export const NO_USE = 4;
// The hits, best first; Wikipedia's own order breaks ties.
export const bestHits = (query, hits) => hits.map((h, i) => ({ h, i, s: hitScore(query, h) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.h);
