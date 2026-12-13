// A description and a reason, always, from the moment itself: on everything he makes and everything he looks up.
// (Bas: "on all searches and arts and stuff there needs to be a description and reason always. Not that Pip will look at
// it later.")
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { makerPrompt, FORMATS, ABOUT_LINE, fakeMade } from '../maker.js';
import { setAbout, findMade, keepInAlbum } from '../views.js';
import { CHANGES, applyChanges } from '../changes.js';
import { availableMoves } from '../moves.js';

// ---- the maker is asked what it is, with every kind of thing that also gets his view
for (const [kind, format] of Object.entries(FORMATS)) assert.equal(format.includes('"about"'), format.includes('"thinks"'), `${kind}: a description wherever there is a view`);
assert.ok(makerPrompt({ soul: 'I am Pip.', step: { action: 'draw', details: { what: 'the pond at night' } }, rules: '' }).includes(ABOUT_LINE));
assert.ok(!makerPrompt({ soul: 'I am Pip.', step: { action: 'extend_thing', details: { name: 'a lamp' } }, rules: '' }).includes(ABOUT_LINE));
assert.ok(fakeMade({ action: 'draw', details: { what: 'x' } }).about);

// ---- it is kept with the thing, once
{
  const s = { art: [{ id: 'a1', name: 'pond at night', why: 'the ice was black' }], decor: [], apps: [], studio: { songs: [] } };
  assert.ok(setAbout(s, 'pond at night', 'A black pond with one white star above it.', 'drawing'));
  assert.equal(findMade(s, 'pond at night').item.about, 'A black pond with one white star above it.');
  assert.equal(setAbout(s, 'pond at night', 'Something else entirely, said later.', 'drawing'), null, 'a description is said once');
  assert.equal(setAbout(s, 'pond at night', 'x', 'drawing'), null);
  assert.equal(setAbout(s, 'no such thing', 'A thing that is not there.'), null);
}

// ---- his album keeps what belongs to a drawing, also after it left his newest ones
{
  const s = { art: [{ id: 'a1', name: 'pond', why: 'the ice was black', about: 'A black pond.', thinks: 'Too black.', thinksAt: '2026-12-09T10:00:00.000Z' }], gallery: [{ id: 'a0', name: 'old one', file: 'x.svg' }, { id: 'a1', name: 'pond', file: 'y.svg' }] };
  keepInAlbum(s);
  assert.deepEqual([s.gallery[1].why, s.gallery[1].about, s.gallery[1].thinks], ['the ice was black', 'A black pond.', 'Too black.']);
  assert.equal(s.gallery[0].why, undefined, 'nothing is made up for a drawing he said nothing about');
}
// ---- once: the reasons of his older drawings are read back from his saved days
{
  const ID = '2026-12-09 every drawing in his album keeps its reason';
  const s = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  s.changes = CHANGES.map((c) => c.id).filter((id) => id !== ID);
  for (const g of s.gallery ?? []) delete g.why;
  applyChanges(s, Date.now());
  assert.ok(s.changes.includes(ID));
  const newest = new Map((s.art ?? []).map((a) => [a.id, a]));
  for (const g of s.gallery ?? []) if (newest.get(g.id)?.why) assert.equal(g.why, newest.get(g.id).why, `${g.name}: his own reason, as he said it`);
  if (fs.existsSync(new URL('../web/archive/2026-11-17.json', import.meta.url)) && (s.gallery ?? []).some((g) => g.name === 'dark rain over distant hills')) assert.match(s.gallery.find((g) => g.name === 'dark rain over distant hills').why, /dark rain sweep over the hills/, 'read back from the day he drew it');
}

// ---- he is asked for the reason with a search and with a book
{
  const s = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  Object.assign(s, { energy: 8, fullness: 9, where: null });
  const lines = Object.fromEntries(availableMoves(s, { now: Date.parse('2026-12-09T12:00:00Z'), random: () => 0.5 }).map((m) => [m.name, m.line]));
  for (const name of ['search_web', 'read_book']) if (lines[name]) assert.ok(/why\}/.test(lines[name]), lines[name]);
}

// ---- in the game: a drawing has its description and its reason at once, on the thing and in his day
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const fresh = () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-about-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [] });
  if (st.plan) st.plan.queue = []; // a step he had waiting must not go first
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  fs.writeFileSync(file, JSON.stringify(st));
  return { work, file, run: (env) => execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', ...env }, timeout: 120_000 }), read: () => JSON.parse(fs.readFileSync(file, 'utf8')) };
};
{
  const t = fresh();
  t.run({ PIP_FAKE_MOVE: 'draw', PIP_FAKE_WHAT: 'a yellow moon over my frozen pond zq' });
  const s = t.read();
  const e = s.log.filter((x) => x.action === 'draw').at(-1);
  assert.ok(e && !e.failed, `he drew: ${e?.failed ?? ''}`);
  const art = s.art.at(-1);
  assert.ok(art.about && art.about.length >= 6, 'the drawing says what it is');
  assert.ok(art.why && art.why.length >= 2, 'and why he made it');
  assert.ok(e.about && e.why, 'and so does his day');
  fs.rmSync(t.work, { recursive: true, force: true });
}
// ---- a search has its reason at once, also when he did not give one with the move: then it is what he wanted
{
  const t = fresh();
  const canned = path.join(t.work, 'canned.json');
  fs.writeFileSync(canned, JSON.stringify({ results: [{ title: 'Why ice is slippery', url: 'https://www.ice.example/slippery', content: 'A thin wet layer sits on top of ice.', raw_content: 'A thin wet layer sits on top of ice, even well below freezing, and that is what a skate glides on. '.repeat(5) }] }));
  const q = 'why is ice slippery zq';
  t.run({ PIP_FAKE_MOVE: 'search_web', PIP_FAKE_WHAT: q, PIP_FAKE_WEB: canned });
  const e = t.read().log.filter((x) => x.action === 'search_web' && x.query === q).at(-1);
  assert.ok(e, 'the search is in his day');
  assert.ok(e.why && e.why.length >= 2, 'with why he looked it up');
  assert.ok(e.opened?.text, 'and what he found');
  fs.rmSync(t.work, { recursive: true, force: true });
}
console.log('about: ok');
