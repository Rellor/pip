// Finding new things on the web (Bas: "research on how to make searching the web better for him to find new stuff",
// then "Go do everything you think is best"). His real searches of 9-13 December opened a dictionary, a shop, a patent
// and a paint store; his reason held the real question and was not sent; he read one page and stopped; and browsing was
// a random encyclopedia page, so he had stopped browsing. No network here: every answer comes from this file.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { webSearch, webQuery, pageWorth, webLeft, browseLeft, countWeb, WEB_BROWSE_PER_DAY } from '../websearch.js';
import { parseFeed, fitItems, htmlText, readPage, refreshShelf, feedsFor, unfit, FEEDS, FEEDS_A_DAY, SHELF_KEEP } from '../feeds.js';
import { addLeads, leadText, findLead, dropLead, fadeLeads, shownLeads, shelfLeads, LEADS_KEEP, LEADS_SHOWN } from '../leads.js';
import { browse, browseRoute } from '../curiosity.js';
import { availableMoves } from '../moves.js';

const para = (t, n = 6) => `${t} `.repeat(n).trim();
const answer = (results) => async () => ({ ok: true, status: 200, json: async () => ({ results }) });

// ---- 1. his real question goes with the search
assert.equal(webQuery('Bird migration', 'I want to know how they always find where they are going without getting lost.'), 'Bird migration: how they always find where they are going without getting lost');
assert.equal(webQuery('Moog synthesizer', 'I found a note about it from Idris and want to know how it actually worked.'), 'Moog synthesizer: how it actually worked');
assert.equal(webQuery('flying kites', 'I want to see how people make them fly so well'), 'flying kites: how people make them fly so well');
assert.equal(webQuery('clocks', 'I need to know the next step for my project.'), 'clocks', 'a reason about his day is not a question about the thing');
assert.equal(webQuery('standing workshop lamp construction', 'The corner by my bed is a black hole and I want a lamp.'), 'standing workshop lamp construction', 'no question in it: nothing is added');
assert.equal(webQuery('how do birds find their way when they fly south', 'I want to know how they do it'), 'how do birds find their way when they fly south', 'a whole question stays as it is');
assert.equal(webQuery('Thunder', ''), 'Thunder');
assert.ok(webQuery('x'.repeat(200), `I wonder why ${'y '.repeat(200)}`).length <= 300);

// ---- 2. the best page, not the first one
{
  const text = para('Thunder is the sound caused by lightning, and in cold dry air it carries much further than on a warm day.', 8);
  assert.ok(pageWorth({ title: 'THUNDER Definition & Meaning | Dictionary', url: 'https://www.wordbook.example/browse/thunder', score: 0.95 }, text, 'Thunder') < pageWorth({ title: 'Why thunder sounds the way it does', url: 'https://weather.example/thunder', score: 0.5 }, text, 'Thunder'));
  assert.ok(pageWorth({ title: 'The T12 Cruiser: Wooden Toy Sailboat', url: 'https://boats.example/products/t12', score: 0.9 }, `Add to cart. Free shipping. ${text}`, 'sailing toy boats') < pageWorth({ title: 'Sailing a toy boat on a pond', url: 'https://pond.example/sailing', score: 0.5 }, text, 'sailing toy boats'));
  assert.ok(pageWorth({ title: 'DE700325C - Free-standing workshop lamp', url: 'https://patents.example/patent/DE700325C', score: 0.9 }, text, 'workshop lamp') < 0);
  assert.ok(pageWorth({ title: 'A page with nothing on it', url: 'https://x.example/a', score: 0.9 }, 'short', 'thing') < 0);

  const hits = [
    { title: 'Toy Sailboat T12 | Buy now', url: 'https://boats.example/products/t12', score: 0.92, content: 'A handcrafted boat.', raw_content: `Add to cart. Free shipping on all orders. ${para('This wooden toy sailboat is handcrafted and comes in three colours for the pond.', 8)}` },
    { title: 'SAIL Definition & Meaning', url: 'https://www.dictionary.com/browse/sail', score: 0.9, content: 'sail: a piece of cloth', raw_content: para('Sail, noun: a piece of cloth that catches the wind and moves a boat along.', 8) },
    { title: 'How a toy boat sails on a pond', url: 'https://pondsailing.example/how', score: 0.6, content: 'Trim the sail and let it go.', raw_content: para('A toy sailboat needs a deep keel and a sail you can trim, so that it holds a straight line across the pond.', 9) },
    { title: 'Model yacht racing, a short history', url: 'https://oldboats.example/history', score: 0.55, content: 'People have raced model yachts on ponds since 1850.', raw_content: para('People have raced model yachts on city ponds since the 1850s, and the oldest clubs still meet every Sunday morning.', 9) },
    { title: 'Building a pond boat from scrap wood', url: 'https://maker.example/pond-boat', score: 0.5, content: 'A plank, a dowel and a sheet.', raw_content: para('You can build a pond boat from one plank, a dowel for the mast and a piece of an old sheet for the sail.', 9) },
  ];
  const sent = [];
  const w = await webSearch('sailing toy boats', { key: 'k', fetchFn: async (url, opt) => { sent.push(JSON.parse(opt.body)); return answer(hits)(); } });
  assert.equal(w.opened.url, 'https://pondsailing.example/how', 'not the shop that came first, and never the dictionary');
  assert.equal(w.opened.site, 'pondsailing.example');
  assert.deepEqual(w.more.map((m) => m.url).sort(), ['https://maker.example/pond-boat', 'https://oldboats.example/history'], 'the other pages worth reading are kept; the shop is not');
  assert.ok(w.more.every((m) => m.text.length >= 300 && m.text.length <= 1500 && m.site && m.title));
  assert.ok(sent[0].exclude_domains.includes('dictionary.com') && sent[0].max_results === 8 && !('time_range' in sent[0]));
  // a page he read already is not opened again when the game searches for him
  const again = await webSearch('sailing toy boats', { key: 'k', fetchFn: answer(hits), timeRange: 'month', skip: (u) => u === 'https://pondsailing.example/how' });
  assert.notEqual(again.opened.url, 'https://pondsailing.example/how');
  // the service does not take one of the extras: the plain search still works
  const bodies = [];
  const plain = await webSearch('sailing toy boats', { key: 'k', timeRange: 'month', fetchFn: async (url, opt) => { const b = JSON.parse(opt.body); bodies.push(b); return 'exclude_domains' in b ? { ok: false, status: 400 } : answer(hits)(); } });
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0].time_range, 'month');
  assert.ok(!('exclude_domains' in bodies[1]) && !('time_range' in bodies[1]));
  assert.equal(plain.opened.url, 'https://pondsailing.example/how');
  await assert.rejects(() => webSearch('x y', { key: 'k', fetchFn: async () => ({ ok: false, status: 500 }) }));
  assert.equal(await webSearch('x y', { key: 'k', fetchFn: answer([]) }), null);
}

// ---- 3. leads: the pages he found and has not read
{
  const now = Date.parse('2026-12-13T12:00:00Z');
  const s = { log: [{ action: 'search_web', opened: { url: 'https://read.example/already' } }] };
  const more = [
    { title: 'Model yacht racing, a short history', url: 'https://oldboats.example/history', site: 'oldboats.example', snippet: 'Since 1850.', text: para('People have raced model yachts on ponds since the 1850s.', 12) },
    { title: 'Building a pond boat from scrap wood', url: 'https://maker.example/pond-boat', site: 'maker.example', snippet: 'A plank.' },
    { title: 'A page he read', url: 'https://read.example/already', site: 'read.example', snippet: '' },
  ];
  assert.equal(addLeads(s, more, { via: 'sailing toy boats', now }).length, 2, 'not the page he has read');
  assert.equal(addLeads(s, more, { via: 'sailing toy boats', now }).length, 0, 'never twice');
  const line = leadText(s);
  assert.ok(/Pages I found and have not read \(to read one I give its title as my query\)/.test(line) && line.includes('"Model yacht racing, a short history" (oldboats.example)'), line);
  assert.equal(leadText({}), '');
  // he gives the title as his query: as shown, in small letters, or nearly
  assert.equal(findLead(s, 'Model yacht racing, a short history').url, 'https://oldboats.example/history');
  assert.equal(findLead(s, 'model yacht racing a short history').url, 'https://oldboats.example/history');
  assert.equal(findLead(s, 'Building a pond boat from scrap wood (maker.example)').url, 'https://maker.example/pond-boat');
  assert.equal(findLead(s, 'sailing toy boats'), null, 'another search is another search');
  assert.equal(findLead(s, 'boat'), null);
  assert.equal(findLead(s, 'how to build a wooden clock'), null);
  // a long title is shown short, and the short form finds it too
  addLeads(s, [{ title: 'The remarkable and almost entirely forgotten story of the pond yacht builders of old London town', url: 'https://long.example/a', site: 'long.example' }], { now });
  const shown = /"(The remarkable[^"]*)"/.exec(leadText(s))[1];
  assert.ok(shown.length <= 60 && shown.endsWith('…'), shown);
  assert.equal(findLead(s, shown).url, 'https://long.example/a');
  // they take turns, and they do not stay for ever
  for (let i = 0; i < 9; i++) addLeads(s, [{ title: `Another page number ${i} about boats`, url: `https://n.example/${i}`, site: 'n.example' }], { now: now + i });
  assert.equal(s.leads.length, LEADS_KEEP);
  const first = shownLeads(s, { count: true }).map((l) => l.url);
  assert.equal(first.length, LEADS_SHOWN);
  const second = shownLeads(s, { count: true }).map((l) => l.url);
  assert.ok(second.every((u) => !first.includes(u)), 'the next time he sees the others');
  dropLead(s, s.leads[0]);
  assert.equal(s.leads.length, LEADS_KEEP - 1);
  fadeLeads(s, now + 4 * 86_400_000);
  assert.equal(s.leads.length, 0, 'after a few days they are gone');
  // on his list of moves
  const st = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  Object.assign(st, { where: null, leads: [] });
  addLeads(st, [{ title: 'Model yacht racing, a short history', url: 'https://oldboats.example/history', site: 'oldboats.example' }], {});
  const mv = availableMoves(st).find((m) => m.name === 'search_web');
  assert.ok(mv && /\{query, why\}/.test(mv.line) && mv.line.includes('"Model yacht racing, a short history" (oldboats.example)') && /a real question finds a better page/.test(mv.line), mv?.line);
}

// ---- 4. the day's shelf: titles from feeds, read politely once a day
const RSS = `<?xml version="1.0"?><rss><channel><title>Makers</title><link>https://makers.example/</link>
<item><title>A clock that runs on falling sand</title><link>https://makers.example/sand-clock</link><description><![CDATA[<p>Somebody built a clock whose only power is sand falling through a funnel, and it keeps time to a minute a day.</p>]]></description></item>
<item><title>The 10 best deals of Black Friday</title><link>https://makers.example/deals</link><description>Coupons inside.</description></item>
<item><title>Election night live</title><link>https://makers.example/election</link><description>Results.</description></item>
<item><title>Tonight&#8217;s sky: the winter triangle</title><link>https://makers.example/sky</link><description>Three bright stars rise in the east after dark.</description></item>
<item><title>No address</title><description>nothing</description></item>
<item><title>Plain http</title><link>http://makers.example/old</link><description>old</description></item>
</channel></rss>`;
const ATOM = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Small web</title>
<entry><title>I taught my synthesizer to hum like a fridge</title><link rel="alternate" href="https://ana.example/fridge-hum"/><link rel="self" href="https://feed.example/self"/><summary type="html">&lt;p&gt;It took a low pass filter and a very slow wobble.&lt;/p&gt;</summary></entry>
<entry><title>Carving spoons in the dark months</title><link href="https://ben.example/spoons"/><content type="html">&lt;p&gt;Green birch is soft enough to carve with one knife.&lt;/p&gt;</content></entry>
<entry><title>Заметки о погоде</title><link href="https://ru.example/a"/><summary>текст</summary></entry>
</feed>`;
{
  const rss = parseFeed(RSS);
  assert.deepEqual(rss.map((i) => i.url), ['https://makers.example/sand-clock', 'https://makers.example/deals', 'https://makers.example/election', 'https://makers.example/sky']);
  assert.equal(rss[0].text, 'Somebody built a clock whose only power is sand falling through a funnel, and it keeps time to a minute a day.');
  assert.equal(rss[3].title, "Tonight's sky: the winter triangle");
  assert.deepEqual(fitItems(rss).map((i) => i.url), ['https://makers.example/sand-clock', 'https://makers.example/sky'], 'no adverts and no politics on his shelf');
  const atom = parseFeed(ATOM);
  assert.equal(atom[0].url, 'https://ana.example/fridge-hum', 'the page, not the address of the feed');
  assert.equal(atom[0].text, 'It took a low pass filter and a very slow wobble.');
  assert.deepEqual(fitItems(atom).map((i) => i.url), ['https://ana.example/fridge-hum', 'https://ben.example/spoons'], 'only what he can read');
  assert.deepEqual(parseFeed('not a feed at all'), []);
  assert.ok(unfit('a casino night') && unfit('the war in the east') && !unfit('a clock made of sand'));

  assert.equal(FEEDS.filter((f) => f.always).length, 1);
  assert.ok(FEEDS.every((f) => /^https:\/\//.test(f.url) && f.id));
  const days = [0, 1, 2, 3].map((d) => feedsFor(d).map((f) => f.id));
  assert.ok(days.every((d) => d.length === 1 + FEEDS_A_DAY && d[0] === 'smallweb'));
  assert.ok(new Set(days.flat()).size >= FEEDS.length, 'in a few days every feed had its turn');

  const now = Date.parse('2026-12-13T12:00:00Z');
  const s = { log: [{ opened: { url: 'https://ben.example/spoons' } }] };
  const asked = [];
  const feeds = [{ id: 'smallweb', site: 'the small web', url: 'https://feed.example/small', always: true }, { id: 'makers', url: 'https://makers.example/feed' }, { id: 'dead', url: 'https://dead.example/feed' }];
  const read = async (url) => { asked.push(url); if (url.includes('dead')) throw new Error('answered 404'); return url.includes('small') ? ATOM : RSS; };
  await refreshShelf(s, { now, read, feeds, random: () => 0.5 });
  assert.equal(asked.length, 3);
  assert.deepEqual(s.webShelf.items.map((i) => i.url).sort(), ['https://ana.example/fridge-hum', 'https://makers.example/sand-clock', 'https://makers.example/sky'], 'what he read already is not on it');
  assert.equal(s.webShelf.items.find((i) => i.feed === 'smallweb').site, 'the small web');
  assert.equal(s.webShelf.items.find((i) => i.feed === 'makers').site, 'makers.example');
  assert.deepEqual([s.webShelf.health.makers.ok, s.webShelf.health.dead.ok, s.webShelf.health.dead.err], [true, false, 'answered 404'], 'a dead feed shows, and does not stop the others');
  await refreshShelf(s, { now: now + 3_600_000, read, feeds });
  assert.equal(asked.length, 3, 'once a day');
  await refreshShelf(s, { now: now + 86_400_000, read, feeds, random: () => 0.5 });
  assert.equal(asked.length, 6);
  assert.equal(s.webShelf.items.length, 3, 'the same titles are not put on it twice');
  assert.ok(s.webShelf.items.length <= SHELF_KEEP);
  // every feed failing: he keeps what he had, and it is tried again in an hour
  const t = { webShelf: { day: '2026-12-12', items: [{ title: 'kept', url: 'https://k.example/' }], health: {}, triedAt: 0 } };
  await refreshShelf(t, { now, read: async () => { throw new Error('answered 500'); }, feeds });
  assert.deepEqual([t.webShelf.day, t.webShelf.items.length], ['2026-12-12', 1]);

  // a title near what he likes becomes a lead, once a day
  const u = { log: [] };
  const got = shelfLeads(u, s.webShelf.items, ['synthesizers', 'building clocks'], { now });
  assert.deepEqual(got.map((l) => l.url).sort(), ['https://ana.example/fridge-hum', 'https://makers.example/sand-clock']);
  assert.ok(got.every((l) => l.from === 'shelf'));
  assert.equal(shelfLeads(u, s.webShelf.items, ['synthesizers'], { now }).length, 0);
  assert.equal(shelfLeads({ log: [] }, s.webShelf.items, [], { now }).length, 0, 'he likes nothing yet: nothing is pushed at him');
  assert.equal(shelfLeads({ log: [] }, [{ title: 'Reviving a Mini Laptop with a Custom SSD', url: 'https://h.example/laptop', site: 'h.example', text: 'Building a new drive for an old machine.' }], ['building clocks', 'Night sky'], { now }).length, 0, 'near means the thing itself (clocks), not a loose word like building');
  assert.equal(shelfLeads({ log: [] }, [{ title: 'A clock that runs on falling sand', url: 'https://h.example/clock', site: 'h.example', text: '' }], ['building clocks'], { now }).length, 1);
}

// ---- 5. reading a page
const HTML = `<!doctype html><html><head><title>Carving spoons in the dark months | Ben</title><script>var x = "<p>not this, it is a script that says a lot of words and ends here.</p>";</script></head><body>
<nav><p>Home. About. Contact. Subscribe to the newsletter for more of this every single week of the year.</p></nav>
<article><h1>Carving spoons</h1>
<p>Green birch is soft enough to carve with one knife, and a spoon takes an evening if you do not hurry it along.</p>
<p>Start with a branch as thick as your wrist. Split it down the middle, and draw the spoon on the flat side with a pencil.</p>
<p>The bowl comes last. A bent knife does it best, but a gouge and some patience will get you there as well, I found.</p>
<p>Leave it to dry for a week before you oil it: a wet spoon cracks when it is put by the stove, as mine did.</p>
</article><footer><p>All rights reserved. This site uses cookies to remember who you are between your visits.</p></footer></body></html>`;
{
  const text = htmlText(HTML);
  assert.ok(text.startsWith('Green birch is soft enough') && text.includes('a wet spoon cracks'), text);
  assert.ok(!/newsletter|cookies|script that says/.test(text), 'no menu, no footer, no script');
  const page = await readPage('https://ben.example/spoons', { fetchFn: async () => ({ ok: true, headers: { get: () => 'text/html; charset=utf-8' }, text: async () => HTML }) });
  assert.deepEqual([page.title, page.site, page.url], ['Carving spoons in the dark months | Ben', 'ben.example', 'https://ben.example/spoons']);
  assert.equal(await readPage('http://ben.example/spoons', { fetchFn: async () => { throw new Error('never asked'); } }), null, 'only https');
  assert.equal(await readPage('https://localhost/x', { fetchFn: async () => { throw new Error('never asked'); } }), null);
  assert.equal(await readPage('https://10.0.0.1/x', { fetchFn: async () => { throw new Error('never asked'); } }), null);
  assert.equal(await readPage('https://ben.example/pdf', { fetchFn: async () => ({ ok: true, headers: { get: () => 'application/pdf' }, text: async () => HTML }) }), null);
  assert.equal(await readPage('https://ben.example/404', { fetchFn: async () => ({ ok: false, headers: { get: () => 'text/html' }, text: async () => '' }) }), null);
  assert.equal(await readPage('https://ben.example/empty', { fetchFn: async () => ({ ok: true, headers: { get: () => 'text/html' }, text: async () => '<p>Hi.</p>' }) }), null, 'nothing to read: nothing');
  assert.equal(await readPage('https://ben.example/down', { fetchFn: async () => { throw new Error('timeout'); } }), null);
}

// ---- 6. browsing goes to the real web
{
  const liked = { curious: { interests: [{ topic: 'synthesizers', score: 6 }], sparks: [] }, news: { items: [] } };
  const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };
  assert.equal(browseRoute(liked, seq(0.1, 0.5), { web: true }).kind, 'fresh');
  assert.equal(browseRoute(liked, seq(0.5, 0.5), { web: true, shelf: [{ title: 't', url: 'https://a.example/' }] }).kind, 'shelf');
  assert.equal(browseRoute(liked, seq(0.9, 0.1), { web: true, shelf: [{ title: 't', url: 'https://a.example/' }] }).kind, 'near', 'the library still has its turn');
  assert.equal(browseRoute(liked, seq(0.1), {}).kind, 'near', 'without the web: as it was');
  assert.equal(browseRoute({ curious: { interests: [], sparks: [] } }, seq(0.1, 0.9), { web: true }).kind, 'random', 'he likes nothing yet and the shelf is empty');
  assert.equal(browseRoute({ curious: { interests: [], sparks: [] } }, seq(0.1, 0.5), { shelf: [{ title: 't', url: 'https://a.example/' }] }).kind, 'shelf', 'the shelf needs no key');

  const wiki = async () => { throw new Error('the library was not needed'); };
  // a fresh page about something he likes
  const s1 = structuredClone(liked);
  const asked = []; const kept = [];
  const b1 = await browse(s1, { wiki, read: wiki, random: seq(0.1, 0.5, 0), web: { search: async (q) => { asked.push(q); return { opened: { title: 'A synth made from a bicycle wheel', url: 'https://sound.example/wheel', site: 'sound.example', text: para('The spokes are plucked by a card and a pickup turns it into a drone.', 8) }, more: [{ title: 'More drones', url: 'https://sound.example/more', site: 'sound.example' }] }; }, leads: (list, via) => kept.push([list.length, via]) } });
  assert.deepEqual([b1.title, b1.site, b1.via, b1.from], ['A synth made from a bicycle wheel', 'sound.example', 'synthesizers', 'fresh']);
  assert.ok(asked[0].startsWith('synthesizers') && b1.text.length <= 310 && b1.spark);
  assert.deepEqual(kept, [[1, 'synthesizers']], 'what else it found is kept for him');
  assert.ok(s1.curious.sparks.some((x) => /bicycle wheel/.test(x.topic)));
  // from the shelf: the page itself is read
  const s2 = structuredClone(liked);
  const taken = [];
  const item = { title: 'Carving spoons in the dark months', url: 'https://ben.example/spoons', site: 'the small web', text: 'Green birch is soft.' };
  const b2 = await browse(s2, { wiki, read: wiki, random: seq(0.5, 0), web: { shelf: [item], taken: (u) => taken.push(u), page: async (u) => readPage(u, { fetchFn: async () => ({ ok: true, headers: { get: () => 'text/html' }, text: async () => HTML }) }) } });
  assert.deepEqual([b2.from, b2.site, b2.url], ['shelf', 'ben.example', 'https://ben.example/spoons']);
  assert.ok(/Green birch/.test(b2.text));
  assert.deepEqual(taken, ['https://ben.example/spoons'], 'it is off the shelf');
  // nothing fresh today, or a page that will not open: the library, as before
  const lib = async (p) => (/morelike/.test(p) ? { query: { search: [{ title: 'Theremin' }] } } : { query: { random: [{ title: 'Kite' }] } });
  const readLib = async (title) => ({ title, url: `https://en.wikipedia.org/wiki/${title}`, text: 'An instrument played without touching it.' });
  const b3 = await browse(structuredClone(liked), { wiki: lib, read: readLib, random: seq(0.1, 0.5, 0), web: { search: async () => null } });
  assert.deepEqual([b3.title, b3.from, b3.via], ['Theremin', 'near', 'synthesizers']);
  const b4 = await browse(structuredClone(liked), { wiki: lib, read: readLib, random: seq(0.5, 0, 0.1, 0.1, 0), web: { shelf: [{ title: 'Gone', url: 'https://gone.example/', text: '' }], page: async () => null } });
  assert.equal(b4.title, 'Theremin');
  // a grim page is not opened
  const b5 = await browse(structuredClone(liked), { wiki: lib, read: readLib, random: seq(0.1, 0.5, 0), web: { search: async () => ({ opened: { title: 'Synth maker killed in crash', url: 'https://n.example/x', site: 'n.example', text: para('Sad news today.', 30) } }) } });
  assert.equal(b5.title, 'Theremin');
}

// ---- 7. his searches for browsing have their own small share of the day
{
  const now = Date.parse('2026-12-13T12:00:00Z');
  const s = {};
  assert.equal(browseLeft(s, now), WEB_BROWSE_PER_DAY);
  for (let i = 0; i < WEB_BROWSE_PER_DAY; i++) countWeb(s, now, { browse: true });
  assert.equal(browseLeft(s, now), 0);
  assert.ok(webLeft(s, now) > 0, 'his own searches are not used up by it');
  countWeb(s, now);
  assert.equal(s.webSearch.browsed, WEB_BROWSE_PER_DAY);
  assert.equal(browseLeft(s, now + 86_400_000), WEB_BROWSE_PER_DAY, 'a new day');
}

// ---- 8. in the game
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const fresh = (change = () => {}) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-find-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [] });
  if (st.plan) st.plan.queue = [];
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  delete st.webSearch; delete st.webShelf; delete st.leads; delete st.leadsDay;
  change(st);
  fs.writeFileSync(file, JSON.stringify(st));
  return { work, run: (env) => execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', ...env }, timeout: 120_000 }), read: () => JSON.parse(fs.readFileSync(file, 'utf8')) };
};
{
  // a search: his why is sent with it, the best page is read, the others wait as leads; then he reads one on
  const t = fresh();
  const canned = path.join(t.work, 'canned.json');
  const good = para('A toy sailboat zq needs a deep keel and a sail you can trim, so that it holds a straight line across the pond.', 9);
  const other = para('People have raced model yachts on city ponds since the 1850s, and the oldest clubs still meet every Sunday.', 9);
  fs.writeFileSync(canned, JSON.stringify({ results: [
    { title: 'Toy Sailboat T12 | Buy now', url: 'https://boats.example/products/t12', score: 0.95, content: 'A boat.', raw_content: `Add to cart. Free shipping. ${good}` },
    { title: 'How a toy boat sails on a pond', url: 'https://pondsailing.example/how', score: 0.6, content: 'Trim the sail.', raw_content: good },
    { title: 'Model yacht racing zq, a short history', url: 'https://oldboats.example/history', score: 0.55, content: 'Since 1850.', raw_content: other },
  ] }));
  t.run({ PIP_FAKE_MOVE: 'search_web', PIP_FAKE_WHAT: 'sailing toy boats zq', PIP_FAKE_WHY: 'I want to know if it is worth building a boat for the pond', PIP_FAKE_WEB: canned });
  let s = t.read();
  const e = s.log.filter((x) => x.action === 'search_web' && x.query === 'sailing toy boats zq').at(-1);
  assert.ok(e && e.web, 'the search is in his log');
  assert.equal(e.opened.url, 'https://pondsailing.example/how', 'he read the page about it, not the shop');
  assert.equal(e.opened.site, 'pondsailing.example');
  assert.equal(e.sent, 'sailing toy boats zq: if it is worth building a boat for the pond', 'his real question went with it');
  assert.deepEqual(s.leads.map((l) => l.url), ['https://oldboats.example/history'], 'the other page waits for him');
  assert.equal(s.leads[0].via, 'sailing toy boats zq');
  assert.equal(s.webSearch.today, 1);

  t.run({ PIP_FAKE_MOVE: 'search_web', PIP_FAKE_WHAT: 'Model yacht racing zq, a short history', PIP_FAKE_WHY: 'the other page looked good' });
  s = t.read();
  const e2 = s.log.filter((x) => x.action === 'search_web').at(-1);
  assert.ok(e2.lead && e2.web && !e2.failed, 'he read on');
  assert.equal(e2.opened.url, 'https://oldboats.example/history');
  assert.ok(/raced model yachts/.test(e2.opened.text));
  assert.equal(s.leads.length, 0, 'it is off his list');
  assert.equal(s.webSearch.today, 1, 'reading on costs no search');
}
{
  // the day's shelf is filled from a feed, a title near what he likes is offered, and browsing opens a page from it
  const t = fresh((st) => { st.curious ??= {}; st.curious.interests = [{ topic: 'synthesizers', score: 6, since: new Date().toISOString(), last: new Date().toISOString() }]; });
  const feed = path.join(t.work, 'feed.xml'); fs.writeFileSync(feed, ATOM);
  const pageFile = path.join(t.work, 'page.html'); fs.writeFileSync(pageFile, HTML);
  t.run({ PIP_FAKE_MOVE: 'browse', PIP_FAKE_FEED: feed, PIP_FAKE_PAGE: pageFile });
  const s = t.read();
  assert.ok(s.webShelf.day && Object.values(s.webShelf.health).some((h) => h.ok), 'the shelf was filled');
  const e = s.log.filter((x) => x.action === 'browse').at(-1);
  assert.ok(e && !e.failed && e.opened?.url, `he browsed: ${e?.failed ?? ''}`);
  const fromShelf = ['https://ana.example/fridge-hum', 'https://ben.example/spoons'].includes(e.opened.url);
  if (fromShelf) { assert.ok(e.web && /Green birch/.test(e.opened.text), 'the page itself was read'); assert.ok(!s.webShelf.items.some((i) => i.url === e.opened.url), 'and it is off the shelf'); }
  const lead = [...(s.leads ?? [])].find((l) => l.url === 'https://ana.example/fridge-hum');
  assert.ok(lead || e.opened.url === 'https://ana.example/fridge-hum', 'the title about synthesizers was offered to him (or he opened it at once)');
}
console.log('webfind: ok');
