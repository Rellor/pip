// What he thinks of what he read: asked right after reading, every time, and kept with what he read.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { viewPrompt, viewSchema, toView, keepView, unsaidReads, unsaidLine, keepUnsaid, fakeView, curiosityLines } from '../curiosity.js';
import { brainPrompt, toAnswer, brainSchema } from '../brain.js';

// ---- the question
{
  const p = viewPrompt({ soul: 'SOUL', asked: 'how a whistle works', why: 'mine makes no sound', title: 'Whistle', site: 'sound.example', text: 'Air splits on an edge.', by: 'search' });
  assert.ok(p.startsWith('SOUL'));
  assert.ok(p.includes('I looked up "how a whistle works", because: mine makes no sound.'));
  assert.ok(p.includes('"Whistle" (sound.example): Air splits on an edge.'));
  assert.ok(/love, like, meh, dislike or doubt/.test(p));
  assert.ok(viewPrompt({ title: 'Kite', text: 'x', by: 'browse' }).includes('I was browsing the web'));
  assert.ok(viewPrompt({ asked: 'kites', title: 'Kite', text: 'x', by: 'read' }).includes('I wanted to read about "kites"'));
  assert.deepEqual(viewSchema.required, ['says', 'how']);
}
// ---- the answer
{
  assert.equal(toView(null), null);
  assert.equal(toView({ says: 'ok', how: 'like' }), null, 'too short to be a view');
  assert.deepEqual(toView({ says: 'Dull. It tells me what a whistle is, not how to make one.', how: 'dislike' }), { how: 'dislike', says: 'Dull. It tells me what a whistle is, not how to make one.' });
  assert.equal(toView({ says: 'It is fine, I suppose.', how: 'wonderful' }).how, 'meh', 'an unknown word: no strong feeling');
  assert.ok(toView(fakeView()));
}
// ---- kept with what he read, in his list of opinions, and his hobby feels it
{
  const s = { opinions: [], curious: { sparks: [], interests: [{ topic: 'building clocks', score: 8, since: '2026-12-01T10:00:00Z' }] } };
  const e = { at: '2026-12-09T14:29:00Z', action: 'search_web', query: 'how do I start building clocks', opened: { title: 'How to Build a Clock', text: 'Buy a kit.' } };
  const op = keepView(s, e, { how: 'dislike', says: 'It says buy a kit. That is not building.' });
  assert.deepEqual(e.opinion, { how: 'dislike', says: 'It says buy a kit. That is not building.' });
  assert.equal(op.topic, 'How to Build a Clock');
  assert.equal(s.opinions.length, 1);
  assert.ok(s.curious.interests[0].score < 8, 'a let-down about clocks cools the clocks a little');
  keepView(s, { ...e, opinion: undefined }, { how: 'love', says: 'Now this one shows the gears.' });
  assert.equal(s.opinions.length, 1, 'one opinion per topic: the newest');
  assert.equal(keepView(s, null, { how: 'like', says: 'nothing to keep it with' }), null);
}
// ---- catching up: what he read in the last two days and said nothing about
{
  const now = Date.parse('2026-12-10T10:00:00Z');
  const read = (at, title, more = {}) => ({ at, action: 'search_web', query: `q ${title}`, why: 'I wonder', opened: { title, text: `text about ${title}` }, ...more });
  const s = { opinions: [], log: [
    read('2026-12-07T10:00:00Z', 'Too old'),
    read('2026-12-09T10:00:00Z', 'Moog synthesizer'),
    read('2026-12-09T11:00:00Z', 'Said already', { opinion: { how: 'meh', says: 'Fine, fine.' } }),
    read('2026-12-09T12:00:00Z', 'Seen before', { dup: true }),
    { at: '2026-12-09T13:00:00Z', action: 'browse', opened: null, failed: 'no page' },
    read('2026-12-09T14:00:00Z', 'Asked three times', { askedView: 3 }),
    read('2026-12-09T15:00:00Z', 'Painting outdoors'),
    { at: '2026-12-09T16:00:00Z', action: 'read_book', topic: 'kites', opened: { title: 'Kite', text: 'A kite flies.' } },
  ] };
  const asked = unsaidReads(s, now);
  assert.deepEqual(asked.map((e) => e.opened.title), ['Kite', 'Painting outdoors'], 'the newest two');
  assert.equal(unsaidReads(s, now, 5).length, 3);
  assert.deepEqual(unsaidLine(asked[1]), { title: 'Painting outdoors', asked: 'q Painting outdoors', why: 'I wonder', text: 'text about Painting outdoors' });
  // the prompt asks, and his answer lands on the right entry
  const prompt = brainPrompt({ soul: 'SOUL', now: 'now', feelings: [], doing: [], events: [], messages: [], memories: [], projects: [], moves: [{ name: 'do', line: 'x' }], unsaid: asked.map(unsaidLine) });
  assert.ok(prompt.includes('WHAT I READ AND NEVER SAID WHAT I THINK OF'));
  assert.ok(prompt.includes('- "Kite" (I looked for "kites")') && prompt.includes('read_views'));
  assert.ok(!brainPrompt({ soul: 'SOUL', now: 'now', feelings: [], doing: [], events: [], messages: [], memories: [], projects: [], moves: [{ name: 'do', line: 'x' }] }).includes('WHAT I READ'));
  assert.ok(brainSchema(['do']).properties.read_views);
  const answer = toAnswer({ reason: 'r', moves: [{ move: 'do', details: { what: 'look' } }], mood: 'ok', read_views: [{ topic: 'painting outdoors', says: 'It is about house paint. Not what I meant.', how: 'dislike' }, { topic: '', says: 'no', how: 'meh' }, { topic: 'Kite', says: 'A kite is a sail on a string. I like that.', how: 'like' }] }, ['do']);
  assert.equal(answer.read_views.length, 2, 'an empty answer is no answer');
  const kept = keepUnsaid(s, asked, answer.read_views, now);
  assert.equal(kept.length, 2);
  assert.equal(s.log.at(-1).opinion.how, 'like');
  assert.equal(s.log.at(-2).opinion.says, 'It is about house paint. Not what I meant.');
  assert.equal(unsaidReads(s, now).length, 1, 'the next one is asked at the next thought');
  assert.deepEqual(keepUnsaid(s, [], [{ topic: 'x', says: 'nothing was asked', how: 'meh' }]), []);
}
// ---- a spark he already spoke about is not asked again
{
  const s = { opinions: [{ topic: 'Kite', how: 'like', says: 'A sail on a string.' }], curious: { sparks: [{ topic: 'Kite', text: 'A kite flies.', at: new Date().toISOString(), shown: 0 }, { topic: 'Altair', text: 'A star.', at: new Date().toISOString(), shown: 0 }], interests: [] } };
  const lines = curiosityLines(s);
  assert.ok(lines.find((l) => l.includes('Kite')) && !/In "spark"/.test(lines.find((l) => l.includes('Kite'))));
  assert.ok(/In "spark"/.test(lines.find((l) => l.includes('Altair'))));
}
// ---- in the game: he searches, and what he thinks of the page is on the day entry at once
{
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-view-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [] });
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  if (st.plan) st.plan.queue = [];
  // something he read yesterday and never spoke about
  st.log.push({ at: new Date(Date.now() - 3 * 3_600_000).toISOString(), action: 'read_book', topic: 'lighthouses zq', why: 'I saw one in a book', opened: { title: 'Lighthouse zq', text: 'A tower with a light.' } });
  fs.writeFileSync(file, JSON.stringify(st));
  const canned = path.join(work, 'canned.json');
  fs.writeFileSync(canned, JSON.stringify({ results: [{ title: 'How a whistle makes its note', url: 'https://www.sound.example/whistle', content: 'Air splits on an edge.', raw_content: 'Air blown through the slot splits on a sharp edge, and the air inside the tube starts to swing: that is the note. '.repeat(5) }] }));
  const dump = path.join(work, 'prompt.txt');
  const q = 'how does a whistle make its note zq';
  const out = execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_FAKE_MOVE: 'search_web', PIP_FAKE_WHAT: q, PIP_FAKE_WEB: canned, PIP_FAKE_VIEW: 'So it is the edge that sings, not the hole.', PIP_FAKE_HOW: 'like', PIP_DUMP: dump }, timeout: 120_000 });
  assert.ok(out.includes('what he thinks of "How a whistle makes its note" (like): So it is the edge that sings'), 'he says it at once');
  const prompt = fs.readFileSync(dump, 'utf8');
  assert.ok(prompt.includes('WHAT I READ AND NEVER SAID WHAT I THINK OF') && prompt.includes('"Lighthouse zq"'), 'what he read before and never spoke about is in front of him');
  assert.ok(fs.readFileSync(`${dump}.view`, 'utf8').includes('I JUST READ SOMETHING'));
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  const e = s.log.filter((x) => x.action === 'search_web' && x.query === q).at(-1);
  assert.deepEqual(e.opinion, { how: 'like', says: 'So it is the edge that sings, not the hole.' }, 'kept with what he read');
  assert.ok(e.why, 'next to his reason');
  assert.ok(s.opinions.some((o) => o.topic === 'How a whistle makes its note'));
  assert.ok(s.notes.some((n) => n.includes('What I thought of "How a whistle makes its note"')), 'and he knows it at his next thought');
  assert.equal(s.log.find((x) => x.opened?.title === 'Lighthouse zq').askedView, 1, 'the older one was asked once');
  fs.rmSync(work, { recursive: true, force: true });
}
console.log('readview: ok');
