// The whole web with a key (websearch.js): what he reads is the page that was found, he stays under the free plan,
// and without a key nothing changes.
import assert from 'node:assert/strict';
import { webSearch, webLeft, countWeb, webKey, pageText, WEB_PER_DAY, WEB_PER_MONTH } from '../websearch.js';

// ---- no key: off
assert.equal(webKey({}), '');
assert.equal(webKey({ TAVILY_API_KEY: '  tvly-x  ' }), 'tvly-x');

// ---- the budget: a day and a month, both counted in his state
{
  const s = {};
  const noon = Date.parse('2026-12-09T12:00:00Z');
  assert.equal(webLeft(s, noon), WEB_PER_DAY);
  for (let i = 0; i < WEB_PER_DAY; i++) countWeb(s, noon);
  assert.equal(webLeft(s, noon), 0, 'the day is used up');
  assert.equal(webLeft(s, noon + 86_400_000), WEB_PER_DAY, 'a new day');
  s.webSearch = { day: '2026-12-09', today: 0, month: '2026-12', thisMonth: WEB_PER_MONTH };
  assert.equal(webLeft(s, noon), 0, 'the month is used up');
  assert.equal(webLeft(s, Date.parse('2027-01-01T12:00:00Z')), WEB_PER_DAY, 'a new month');
}

// ---- a page as it comes back: the menu goes, the sentences stay
{
  const raw = ['Home', 'Shop | About | Contact', 'We use cookies to make this site better. Accept all cookies to go on.', '# How to build a birdhouse', 'A birdhouse needs a floor of about 10 by 10 cm for small birds, and a hole of 28 mm for a blue tit.', '[Read more](https://x.example/more)', 'Drill four small holes in the floor so rain can run out: a wet nest is a cold nest.'].join('\n');
  const t = pageText(raw);
  assert.ok(/28 mm for a blue tit/.test(t) && /Drill four small holes/.test(t));
  assert.ok(!/cookies|Shop|Read more|Home/.test(t), t);
}

// ---- one search: the request is what the service asks for, the answer is the real page
{
  let asked = null;
  const long = 'A birdhouse needs a floor of about 10 by 10 cm for small birds, and a hole of 28 mm for a blue tit. '.repeat(5);
  const fetchFn = async (url, opt) => {
    asked = { url, opt };
    return { ok: true, json: async () => ({ results: [
      { title: 'Birdhouse video', url: 'https://www.youtube.com/watch?v=1', content: 'a video', raw_content: long },
      { title: 'Plain http', url: 'http://old.example/birdhouse', content: 'x', raw_content: long },
      { title: 'A shop page', url: 'https://shop.example/birdhouse', content: 'Buy a birdhouse', raw_content: 'Menu\nCart\nBuy' },
      { title: 'How to build a birdhouse', url: 'https://www.birds.example/build', content: 'A birdhouse needs a floor of about 10 by 10 cm.', raw_content: `Menu\n${long}` },
    ] }) };
  };
  const r = await webSearch('how to build a wooden birdhouse', { key: 'tvly-test', fetchFn });
  assert.equal(asked.url, 'https://api.tavily.com/search');
  assert.equal(asked.opt.headers.Authorization, 'Bearer tvly-test');
  assert.equal(JSON.parse(asked.opt.body).query, 'how to build a wooden birdhouse');
  assert.ok(!asked.url.includes('tvly-test') && !asked.opt.body.includes('tvly-test'), 'the key is only in the header');
  assert.deepEqual(r.results.map((x) => x.url), ['https://shop.example/birdhouse', 'https://www.birds.example/build'], 'no video sites, no plain http');
  assert.equal(r.opened.url, 'https://www.birds.example/build', 'he opens the first page with real sentences on it');
  assert.equal(r.opened.site, 'birds.example');
  assert.ok(/28 mm for a blue tit/.test(r.opened.text) && r.opened.text.length <= 2400 && !/Menu/.test(r.opened.text));

  assert.equal(await webSearch('zzz', { key: 'k', fetchFn: async () => ({ ok: true, json: async () => ({ results: [] }) }) }), null, 'nothing found');
  await assert.rejects(webSearch('zzz', { key: 'k', fetchFn: async () => ({ ok: false, status: 432 }) }), /432/, 'the service refuses: the caller goes to Wikipedia');
  const thin = await webSearch('q', { key: 'k', fetchFn: async () => ({ ok: true, json: async () => ({ results: [{ title: 'T', url: 'https://a.example/', content: 'A short but real line about the thing.', raw_content: null }] }) }) });
  assert.equal(thin.opened.text, 'A short but real line about the thing.', 'no full page: the piece the search gave');
}

// ---- in the game: with a key his search_web reads a real page from the web, it is in his log with its address, and
// the search is counted. (No network: the answer of the service comes from a file.)
{
  const fs = await import('node:fs'); const os = await import('node:os'); const path = await import('node:path');
  const { execFileSync } = await import('node:child_process');
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-web-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [] });
  if (st.plan) st.plan.queue = []; // a step he had waiting must not go first
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  delete st.webSearch;
  fs.writeFileSync(file, JSON.stringify(st));
  const canned = path.join(work, 'canned.json');
  const long = 'A nest box for a blue tit has a hole of 28 mm, a floor of 10 by 10 cm and no perch under the hole. '.repeat(5);
  fs.writeFileSync(canned, JSON.stringify({ results: [{ title: 'Build a nest box', url: 'https://www.birds.example/nestbox', content: 'A nest box for a blue tit has a hole of 28 mm.', raw_content: long }] }));
  const q = 'how to build a nest box for a blue tit zq';
  execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_FAKE_MOVE: 'search_web', PIP_FAKE_WHAT: q, PIP_FAKE_WEB: canned }, timeout: 120_000 });
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  const e = s.log.filter((x) => x.action === 'search_web' && x.query === q).at(-1);
  assert.ok(e, 'the search is in his log');
  assert.equal(e.web, true);
  assert.equal(e.opened.url, 'https://www.birds.example/nestbox');
  assert.ok(/hole of 28 mm/.test(e.opened.text));
  assert.equal(s.webSearch.today, 1, 'counted against the free plan');
  assert.ok(s.notes.some((n) => n.includes('Searched the web for') && n.includes('birds.example')), 'and he knows what he read, and where');
  fs.rmSync(work, { recursive: true, force: true });
}
console.log('websearch: ok');
