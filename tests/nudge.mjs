// A nudge from Bas: one line at his next thought, the move on his list, and then it is gone. He decides.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { nudgeNow, nudgeLines, nudgeDone } from '../growth.js';
import { CHANGES, applyChanges } from '../changes.js';

{
  const s = { nudge: { move: 'search_web', left: 1, line: 'A word from Bas: try it.' } };
  assert.deepEqual(nudgeNow(s), ['search_web'], 'the move is on his list');
  assert.deepEqual(nudgeLines(s, ['do', 'rest']), [], 'not possible right now: it waits');
  assert.equal(s.nudge.left, 1);
  assert.deepEqual(nudgeLines(s, ['do', 'search_web']), ['A word from Bas: try it.']);
  assert.deepEqual(nudgeNow(s), [], 'said once');
  assert.deepEqual(nudgeLines(s, ['search_web']), [], 'and not again');
  assert.equal(s.nudge, undefined, 'then it is gone');
}
{
  const s = { nudge: { move: 'search_web', left: 1, line: 'x' } };
  nudgeDone(s, ['walk_to', 'rest']);
  assert.ok(s.nudge, 'something else: the nudge stays');
  nudgeDone(s, ['walk_to', 'search_web']);
  assert.equal(s.nudge, undefined, 'he did it: done');
  assert.deepEqual(nudgeNow({}), []);
  assert.deepEqual(nudgeLines({}, ['search_web']), []);
}
// ---- the one-time change: a memory, and the nudge
{
  const ID = '2026-12-09 a word from Bas: my search reaches the whole web';
  const s = { changes: CHANGES.map((c) => c.id).filter((id) => id !== ID) };
  const notes = applyChanges(s, Date.now());
  assert.ok(notes.some((n) => /whole web/.test(n)));
  assert.equal(s.nudge.move, 'search_web');
  assert.ok(s.nudge.line.length < 400 && /I do not have to/.test(s.nudge.line));
  assert.deepEqual(applyChanges(s, Date.now()), [], 'once');
}
// ---- in the game: he reads it at his next thought, searches, and reads a real page from the web
{
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-nudge-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [] });
  if (st.plan) st.plan.queue = []; // a step he had waiting must not go first
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  st.changes = (st.changes ?? []).filter((id) => !/a word from Bas: my search/.test(id));
  delete st.nudge; delete st.webSearch;
  fs.writeFileSync(file, JSON.stringify(st));
  const canned = path.join(work, 'canned.json');
  fs.writeFileSync(canned, JSON.stringify({ results: [{ title: 'How a whistle makes its note', url: 'https://www.sound.example/whistle', content: 'Air splits on an edge.', raw_content: 'Air blown through the slot splits on a sharp edge, and the air inside the tube starts to swing: that is the note. '.repeat(5) }] }));
  const dump = path.join(work, 'prompt.txt');
  const q = 'how does a whistle make its note zq';
  execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_FAKE_MOVE: 'search_web', PIP_FAKE_WHAT: q, PIP_FAKE_WEB: canned, PIP_DUMP: dump }, timeout: 120_000 });
  const prompt = fs.readFileSync(dump, 'utf8');
  assert.ok(prompt.includes('A word from Bas: my search at the internet café reaches the whole web now'), 'the nudge is in front of him');
  assert.ok(/look something up online/.test(prompt), 'and looking something up is on his list');
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  const e = s.log.filter((x) => x.action === 'search_web' && x.query === q).at(-1);
  assert.ok(e?.web && e.opened?.url === 'https://www.sound.example/whistle', 'he read a real page from the web');
  assert.equal(s.nudge, undefined, 'the nudge is done');
  assert.ok((s.memories ?? []).some((m) => /whole web/.test(m.text ?? m)), 'and he remembers what his search can do');
  fs.rmSync(work, { recursive: true, force: true });
}
console.log('nudge: ok');
