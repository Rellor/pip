// His programs get a helper ("pip"): a small memory on the visitor's device, a voice, and a way to ring a visitor on
// his page (12 Dec). The page only passes small, plain things out of the locked box.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { bridgeScript, remember, sayable, ringing, MEMORY_KEYS, MEMORY_CHARS, SAY_CHARS } from '../web/appbridge.js';

// ---- 1. the helper inside a program: load what was kept, save and say go out as small messages
{
  const src = bridgeScript('app1', { calls: 3, name: 'a</script><b>' }, true);
  assert.ok(src.startsWith('<script>') && src.endsWith('</script>'));
  assert.equal(src.split('</script>').length, 2, 'what is remembered can not close the script');
  const sent = [];
  const win = { parent: { postMessage: (m, to) => sent.push([m, to]) } };
  win.window = win;
  vm.runInNewContext(src.replace(/^<script>|<\/script>$/g, ''), win);
  const pip = win.pip;
  assert.equal(pip.picked, true);
  assert.equal(pip.load('calls', 0), 3);
  assert.equal(pip.load('name'), 'a</script><b>');
  assert.equal(pip.load('nothing', 7), 7);
  assert.equal(pip.load('nothing'), null);
  pip.save('calls', 4);
  assert.equal(pip.load('calls'), 4, 'it reads back what it just saved');
  pip.say('Hello?', { pitch: 1.5 });
  pip.hush();
  assert.deepEqual(JSON.parse(JSON.stringify(sent.map((x) => x[0]))), [{ pipApp: 'app1', save: 'calls', value: 4 }, { pipApp: 'app1', say: 'Hello?', pitch: 1.5 }, { pipApp: 'app1', hush: true }]);
  const plain = {}; plain.window = plain; plain.parent = { postMessage() {} };
  vm.runInNewContext(bridgeScript('a2').replace(/^<script>|<\/script>$/g, ''), plain);
  assert.equal(plain.pip.picked, false);
}
// ---- 2. what the page keeps: small things, not too many
{
  assert.deepEqual(remember({}, 'score', 12), { score: 12 });
  assert.deepEqual(remember({ a: 1 }, 'b', { x: [1, 2] }), { a: 1, b: { x: [1, 2] } });
  assert.equal(remember({}, '', 1), null);
  assert.equal(remember({}, 'f', () => 1), null, 'only plain things');
  assert.equal(remember({}, 'big', 'x'.repeat(MEMORY_CHARS + 1)), null);
  const full = Object.fromEntries(Array.from({ length: MEMORY_KEYS }, (_, i) => [`k${i}`, i]));
  assert.equal(remember(full, 'one more', 1), null);
  assert.equal(remember(full, 'k3', 99).k3, 99, 'a thing it already has can still change');
  const before = { a: 1 }; remember(before, 'a', 2); assert.equal(before.a, 1, 'the old memory is left alone');
}
// ---- 3. what is said out loud: short plain text, at a pitch and speed a voice can do
{
  assert.deepEqual(sayable({ say: '  Hello\n there  ' }), { text: 'Hello there', pitch: 1, rate: 1 });
  assert.deepEqual(sayable({ say: 'x', pitch: 9, rate: 0.01 }), { text: 'x', pitch: 2, rate: 0.5 });
  assert.deepEqual(sayable({ say: 'x', pitch: 'high', rate: null }), { text: 'x', pitch: 1, rate: 1 });
  assert.equal(sayable({ say: '   ' }), null);
  assert.equal(sayable({}), null);
  assert.equal(sayable({ say: 'a'.repeat(900) }).text.length, SAY_CHARS);
}
// ---- 4. which program rings: the newest one that calls people
{
  assert.equal(ringing([]), null);
  assert.equal(ringing([{ id: 'a' }, { id: 'b', calls: '  ' }]), null);
  assert.equal(ringing([{ id: 'a', calls: 'Hello?' }, { id: 'b' }, { id: 'c', calls: 'Moon office.' }, { id: 'd' }]).id, 'c');
}
// ---- 5. the page: only the open program is listened to, a visitor chooses to pick up, once a day
{
  const main = fs.readFileSync(new URL('../web/main.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  assert.ok(/frame\.contentWindow !== e\.source/.test(main) || /e\.source !== frame\.contentWindow/.test(main) || /contentWindow === e\.source/.test(main), 'a message is checked against the open program');
  assert.ok(/dataset\.app/.test(main) && /sayable\(/.test(main) && /remember\(/.test(main));
  assert.ok(/Pick up/.test(main) && /Not now/.test(main) && /pip\.ring/.test(main));
  assert.ok(/sandbox="allow-scripts"/.test(html) && !/allow-same-origin/.test(html + main), 'the box stays locked');
  assert.ok(/remember small things on this device/.test(html));
}
// ---- 6. in the game: a program he gives "calls" is kept with that line; his file is his own code
{
  const root = path.resolve(new URL('..', import.meta.url).pathname);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-calls-'));
  fs.cpSync(root, dir, { recursive: true, filter: (q) => !q.includes(`${path.sep}.git`) && !q.includes('node_modules') && !q.includes(`${path.sep}web${path.sep}archive`) && !q.includes(`${path.sep}web${path.sep}photos`) });
  const file = path.join(dir, 'web/state.json');
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(s, { energy: 8, fullness: 9, where: null, outings: [], today: { ...(s.today ?? {}), day: new Date().toISOString().slice(0, 10), done: {} } });
  s.inbox = (s.inbox ?? []).map((m) => ({ ...m, read: true }));
  s.apps = (s.apps ?? []).slice(0, 6); // (room on his computer: a full one starts no new program)
  if (s.plan) s.plan.queue = [];
  fs.writeFileSync(file, JSON.stringify(s));
  const html = '<!doctype html><title>Ring</title><button id="b">Call</button><p id="n"></p><script>const n = pip.load("n", 0); document.getElementById("n").textContent = "calls: " + n; document.getElementById("b").onclick = () => { pip.save("n", n + 1); pip.say("Hello? Is your fridge running?"); }; if (pip.picked) pip.say("You picked up.");</script>';
  const env = { ...process.env, PIP_FAKE: '1', PIP_FAKE_MOVE: 'make_app', PIP_FAKE_TITLE: 'ring ring', PIP_FAKE_WHAT: 'a program that rings', PIP_FAKE_HTML: html, PIP_FAKE_CALLS: 'Hello? Is your fridge running?', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_NO_OUT: '1' };
  const out = execFileSync('node', ['pip.js'], { cwd: dir, env, encoding: 'utf8', timeout: 240000 });
  const after = JSON.parse(fs.readFileSync(file, 'utf8'));
  const app = after.apps.at(-1);
  assert.equal(after.apps.length, new Set((s.apps ?? []).map((a) => a.name.toLowerCase())).size + 1, out.slice(-1500)); // (two with one name in the live state become one first)
  assert.equal(app.calls, 'Hello? Is your fridge running?');
  const kept = fs.readFileSync(path.join(dir, 'web', app.file), 'utf8');
  assert.ok(kept.includes('pip.say(') && !kept.includes('pipApp'), 'the file is his own code, without the helper pasted in');
  assert.equal(ringing(after.apps).id, app.id);
  fs.rmSync(dir, { recursive: true, force: true });
  // the game's own test run of a program has the helper too: a program that uses pip runs without an error
  const { testHtml } = await import('../photo.js');
  const res = await testHtml(html);
  if (!res.failed) {
    assert.deepEqual(res.errors, [], 'a program that uses pip.save, pip.load and pip.say starts clean');
    assert.equal(res.blank, false);
    const bad = await testHtml('<!doctype html><p>x</p><script>nothelper.say("x")</script>');
    assert.ok(bad.errors.length > 0, 'a real mistake is still found');
  }
}
// ---- 7. his skill card for a program that talks or calls (howto.js)
{
  const { cardsFor, cardText } = await import('../howto.js');
  assert.deepEqual(cardsFor('a call centre that phones people with odd news').map((c) => c.id), ['talk']);
  assert.ok(cardsFor('a talking joke machine').map((c) => c.id).includes('talk'));
  assert.match(cardText(cardsFor('a program that rings a visitor')), /pip\.say\(text/);
  assert.ok(!cardsFor('a frog game with a score').some((c) => c.id === 'talk'));
}
console.log('appcalls: ok');
