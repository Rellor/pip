// Pip's telescope (telescope.js): a real one. What he sees is worked out from the clock, he can only look through a
// window (his desk has none), and only at the part of the sky that window faces, when it is dark and clear.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { WINDOWS, LOW, HIGH, LOOKS_PER_DAY, isTelescope, inWindow, windowFor, jupiterMoons, ringTilt, litOf, widthOf, skyState, sights, inView, viewWords, giveTelescope, lookThrough, telescopeLines } from '../telescope.js';
import { wanderers } from '../web/stars.js';
import { byName } from '../moves.js';
import { toAnswer } from '../brain.js';
import { hobbyMoves } from '../curiosity.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const at = (iso) => Date.parse(iso);
const NIGHT = at('2026-12-13T21:30:00Z'), DAY = at('2026-12-14T12:00:00Z');
const clear = { kind: 'clear', cloud: 0.1 };
const owner = (extra = {}) => { const s = { weather: clear, ...extra }; giveTelescope(s, NIGHT - 3_600_000); return s; };

// ---------- the numbers are the real ones
{
  // Jupiter's moons: the worked example in Meeus (16 December 1992, 0h): -3.44, +7.44, +1.24, +7.08 Jupiter radii.
  const m = jupiterMoons(new Date(Date.UTC(1992, 11, 16)));
  [[-3.44], [7.44], [1.24], [7.08]].forEach(([x], i) => assert.ok(Math.abs(m[i].x - x) < 0.05, `${m[i].name}: ${m[i].x} is ${x}`));
  assert.deepEqual(m.map((x) => x.name), ['Io', 'Europa', 'Ganymede', 'Callisto']);
  // Saturn's rings: edge-on in September 2009 and March 2025, wide open in 2017, open the other way in 2032.
  assert.ok(Math.abs(ringTilt(new Date('2009-09-04T00:00:00Z'))) < 1.5 && Math.abs(ringTilt(new Date('2025-03-23T00:00:00Z'))) < 1.5, 'edge-on when they really were');
  assert.ok(ringTilt(new Date('2017-10-15T00:00:00Z')) > 26 && ringTilt(new Date('2032-05-01T00:00:00Z')) < -26, 'wide open when they really were');
  // Venus: a thin big crescent before it passes between us and the Sun (March 2025), nothing lit when it does (3 June 2020).
  const venus = (iso) => { const ws = wanderers(new Date(iso)); return [ws.find((w) => w.name === 'Venus'), ws[0]]; };
  const [v1, s1] = venus('2025-03-01T18:00:00Z'), [v2, s2] = venus('2020-06-03T12:00:00Z');
  assert.ok(litOf(v1, s1) < 0.2 && widthOf(v1) > 45, 'a thin crescent, and big');
  assert.ok(litOf(v2, s2) < 0.02, 'no light on our side when it stands between us and the Sun');
  const jup = wanderers(new Date(NIGHT)).find((w) => w.name === 'Jupiter');
  assert.ok(widthOf(jup) > 30 && widthOf(jup) < 51, 'Jupiter is as wide as it really looks');
}

// ---------- a window shows only the part of the sky it faces
{
  assert.deepEqual(Object.keys(WINDOWS), ['north', 'west']);
  assert.ok(inWindow({ alt: 52, az: 1 }, 'north') && !inWindow({ alt: 52, az: 1 }, 'west'), 'the pole is in the north window');
  assert.ok(inWindow({ alt: 30, az: 270 }, 'west') && !inWindow({ alt: 30, az: 270 }, 'north'));
  for (const az of [90, 135, 180, 200]) assert.equal(windowFor({ alt: 40, az }), null, `the ${az} side is behind a wall`);
  assert.equal(windowFor({ alt: LOW - 1, az: 0 }), null, 'too low: roofs');
  assert.equal(windowFor({ alt: HIGH + 1, az: 0 }), null, 'too high: the frame');
  // Whatever the hour or the season, the pole star stays in the north window, and nothing in view is behind a wall.
  for (const iso of ['2026-12-13T19:00:00Z', '2027-02-01T23:00:00Z', '2027-04-10T21:00:00Z', '2027-09-10T21:00:00Z', '2027-11-01T05:00:00Z']) {
    const all = sights(at(iso));
    assert.equal(all.find((o) => o.name === 'Polaris').window, 'north', iso);
    for (const o of inView({ weather: clear }, at(iso)).list) { assert.ok(o.window && inWindow(o, o.window) && o.alt >= LOW, `${o.name} is really in the ${o.window} window`); }
    assert.ok(inView({ weather: clear }, at(iso)).list.length >= 5, `a dark clear night has plenty (${iso})`);
  }
}

// ---------- he needs a dark sky and a clear one
{
  const day = inView({ weather: clear }, DAY);
  assert.ok(day.list.every((o) => o.kind === 'moon') && (day.list.length || /light/.test(day.why)), 'by day: only the Moon, if it is there');
  for (const kind of ['snow', 'rain', 'fog', 'storm']) { const v = inView({ weather: { kind, cloud: 0.9 } }, NIGHT); assert.equal(v.list.length, 0, kind); assert.ok(v.why.length > 8); }
  assert.equal(inView({ weather: { kind: 'cloudy', cloud: 0.8 } }, NIGHT).list.length, 0, 'clouded over');
  assert.ok(inView({ weather: { kind: 'cloudy', cloud: 0.4 } }, NIGHT).gaps, 'clouds with gaps: he waits for a gap');
  assert.ok(skyState(clear).clear && !skyState({ kind: 'snow' }).clear);
  const night = inView({ weather: clear }, NIGHT);
  const names = night.list.map((o) => o.name);
  assert.ok(names.includes('Saturn') && night.list.find((o) => o.name === 'Saturn').window === 'west', 'Saturn goes down in the west on that evening');
  assert.ok(!names.includes('Jupiter') && !names.includes('the Pleiades'), 'what is in the east is behind the wall');
  // In midsummer it is never really dark before he sleeps: no faint things.
  assert.ok(inView({ weather: clear }, at('2027-06-21T20:30:00Z')).list.every((o) => ['planet', 'moon'].includes(o.kind)), 'a summer evening: only the Moon and planets');
}

// ---------- getting it, and looking
{
  assert.ok(isTelescope('A small brass telescope to mount on my desk.') && isTelescope('spyglass') && !isTelescope('a small desk') && !isTelescope('microscope'));
  assert.ok(lookThrough({ weather: clear }, {}, NIGHT).failed, 'no telescope, no look');
  const s = { weather: clear, curious: { interests: [{ topic: 'watching the stars', moves: ['go_out'] }, { topic: 'baking bread', moves: ['cook'] }] } };
  const said = giveTelescope(s, NIGHT - 3_600_000);
  assert.ok(/window/.test(said) && /desk does not stand at a window/.test(said) && /stair/.test(said), 'it stands at a window, and he is told why');
  assert.equal(s.telescope.at, 'north');
  assert.deepEqual(s.curious.interests.map((h) => h.moves[0]), ['look_telescope', 'cook'], 'looking counts for his stars hobby');
  assert.equal(giveTelescope(s, NIGHT), null, 'only one');
  assert.ok(hobbyMoves('watching the stars').includes('look_telescope'));

  const a = lookThrough(s, { target: 'Saturn' }, NIGHT, () => 0);
  assert.equal(a.target, 'Saturn'); assert.equal(a.window, 'west'); assert.ok(a.moved && a.first && a.count === 1);
  assert.equal(a.view.type, 'saturn'); assert.ok(Math.abs(a.view.tilt + 6) < 2, 'the rings as they are in December 2026');
  assert.ok(/carried my telescope to the west window/.test(a.saw) && /rings/.test(a.saw) && /First time/.test(a.saw));
  assert.equal(s.telescope.at, 'west'); assert.equal(s.telescope.seen.Saturn.n, 1); assert.equal(s.telescope.log.length, 1);
  const b = lookThrough(s, { target: 'saturn' }, NIGHT + 600_000, () => 0);
  assert.ok(!b.first && !b.moved && !/First time/.test(b.saw), 'the second look is not a first');
  // He names something that is behind the wall: he hears where it is, and looks at what is there.
  const c = lookThrough(s, { target: 'Jupiter' }, NIGHT + 1_200_000, () => 0);
  assert.ok(!c.failed && c.target !== 'Jupiter' && c.wanted === 'Jupiter' && /I wanted Jupiter, but that is/.test(c.saw), c.saw);
  // Something he does not know: he just looks at the best thing in view (what he has not seen comes first).
  const d = lookThrough(s, { target: 'the thing over there' }, NIGHT + 1_800_000, () => 0);
  assert.ok(!d.failed && d.first && !d.wanted);
  const e = lookThrough(s, {}, NIGHT + 2_400_000, () => 0);
  assert.ok(!e.failed && e.first && e.target !== d.target, 'never the same new thing twice');
  for (const r of [a, b, c, d, e]) { assert.ok(r.saw.length > 60 && r.saw.length < 900 && r.view?.type, 'he says what he saw, and the page can draw it'); assert.ok(!/undefined|NaN|\[object/.test(r.saw), r.saw); }
  lookThrough(s, {}, NIGHT + 3_000_000, () => 0);
  const tired = lookThrough(s, {}, NIGHT + 3_600_000, () => 0);
  assert.ok(LOOKS_PER_DAY === 6 && tired.failed && /tired/.test(tired.failed), 'not all night');
  // Every kind of sight gives words and a picture, somewhere in the year.
  const kinds = new Set();
  for (let t = at('2026-12-01T00:00:00Z'); t < at('2027-12-01T00:00:00Z'); t += 9.5 * 3_600_000) {
    const x = owner();
    for (const o of inView(x, t).list.slice(0, 40)) {
      const y = owner(); const r = lookThrough(y, { target: o.name }, t, () => 0);
      assert.ok(!r.failed && r.target === o.name, `${o.name}: ${r.failed ?? r.target}`);
      assert.ok(r.saw.length > 60 && !/undefined|NaN/.test(r.saw) && r.view.type, r.saw);
      kinds.add(r.view.type);
    }
  }
  for (const k of ['moon', 'jupiter', 'saturn', 'mars', 'double', 'star', 'cluster', 'nebula', 'galaxy', 'globular']) assert.ok(kinds.has(k), `in a year he can see a ${k}`);
  // (Venus is a morning star that year: it rises in the east, behind his wall. As an evening star it is his: February 2025.)
  const ev = owner(); const venus = lookThrough(ev, { target: 'Venus' }, at('2025-02-10T18:15:00Z'), () => 0);
  assert.ok(venus.target === 'Venus' && venus.window === 'west' && venus.view.type === 'venus' && venus.view.lit < 0.5 && /crescent/.test(venus.saw), venus.saw ?? venus.failed);
  // Clouds: he is told why, and nothing is counted.
  const x = owner({ weather: { kind: 'snow', cloud: 0.9 } });
  const no = lookThrough(x, { target: 'the Moon' }, NIGHT);
  assert.ok(no.failed && /snow/.test(no.failed) && x.telescope.looks === 0);
  assert.ok(/Not now: snow/.test(telescopeLines(x, NIGHT)[0]) && /not on my desk/.test(telescopeLines(x, NIGHT)[0]));
  assert.ok(/In view now: .*window/.test(telescopeLines(owner(), NIGHT)[0]));
  assert.deepEqual(telescopeLines({ weather: clear }, NIGHT), [], 'no telescope, no line');
  assert.ok(/through the (north|west) window/.test(viewWords(owner(), NIGHT)));
}

// ---------- the move
{
  const m = byName('look_telescope');
  assert.ok(m && !m.maker);
  const s = JSON.parse(fs.readFileSync(path.join(root, 'web/state.json'), 'utf8'));
  Object.assign(s, { where: null, outings: [], energy: 8, fullness: 9, weather: clear }); delete s.tired; delete s.resting; delete s.telescope;
  assert.ok(!m.when(s, NIGHT), 'not without a telescope');
  giveTelescope(s, NIGHT - 3_600_000);
  assert.ok(m.when(s, NIGHT), 'dark and clear: he can look');
  assert.ok(!m.when(s, at('2026-12-14T11:00:00Z')) || inView(s, at('2026-12-14T11:00:00Z')).list.every((o) => o.kind === 'moon'), 'by day only for the Moon');
  assert.ok(!m.when({ ...s, weather: { kind: 'snow', cloud: 0.9 } }, NIGHT), 'not when it snows');
  for (const t of [NIGHT, at('2027-03-20T20:00:00Z'), at('2027-09-10T20:00:00Z')]) assert.ok(m.line(s, t).length < 240, `a short line (${m.line(s, t).length})`);
  assert.ok(/in view: .*window/.test(m.line(s, NIGHT)));
  const ans = toAnswer({ moves: [{ move: 'look_telescope', details: { target: 'Saturn', why: 'I want to see the rings' }, thought: 'x' }], reason: 'r', mood: 'curious' }, ['look_telescope']);
  const st = (ans.steps ?? []).find((x) => x.as === 'look_telescope');
  assert.ok(st && st.action === 'do' && st.details.target === 'Saturn' && /telescope/.test(st.details.what), 'the move becomes a real step');
}

// ---------- in the game: Bas gives it, it gets its place at the window, and he looks
{
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-scope-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  const st = read();
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [], quota: {} });
  if (st.plan) st.plan.queue = [];
  delete st.tired; delete st.resting; delete st.telescope; delete st.menu; if (st.recent) st.recent.moves = [];
  const item = 'A small brass telescope to mount on my desk.';
  st.asks = [...(st.asks ?? []).filter((a) => !isTelescope(a.item) && a.status !== 'open'), { id: 'ask-scope', item, why: 'It is about time I look closer at those lights outside instead of just guessing.', since: new Date(Date.now() - 3_600_000).toISOString(), status: 'open' }]; // (last, and the only open one: only his 15 newest answered asks are kept)
  st.inbox = [...(st.inbox ?? []).map((m) => ({ ...m, read: true })), { id: 'gift-scope', at: new Date().toISOString(), text: `I did this for you: "${item}"`, read: false }];
  fs.writeFileSync(file, JSON.stringify(st));
  for (const f of fs.readdirSync(path.join(work, 'inbox'))) if (f.endsWith('.json')) fs.rmSync(path.join(work, 'inbox', f)); // (no real post waits in this copy)
  const run = (env) => execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_NO_OUT: '1', PIP_LONG_MENU: '1', PIP_SKY_AT: '2026-12-13T21:30:00Z', ...env }, timeout: 120_000 });
  const out = run({ PIP_SKY: 'clear', PIP_FAKE_MOVE: 'look_telescope', PIP_FAKE_WHAT: 'Saturn' });
  const s = read();
  assert.ok(s.telescope, `he has it\n${out.slice(-1500)}`);
  const ask = s.asks.find((a) => a.id === 'ask-scope');
  assert.equal(ask.status, 'done'); assert.ok(/window/.test(ask.given[0]), 'the want came true, at the window');
  assert.ok(!(s.arrivals ?? []).some((a) => isTelescope(a.what)) && !(s.playthings ?? []).some((p) => isTelescope(p.name)), 'it is not a plaything in a box');
  const e = s.log.findLast((x) => x.as === 'look_telescope'); // (the newest: the real Pip has looked through it by now)
  assert.ok(e, `he looked\n${out.slice(-1500)}`);
  assert.equal(e.target, 'Saturn'); assert.equal(e.window, 'west'); assert.equal(e.view.type, 'saturn'); assert.ok(e.first && /rings/.test(e.saw) && !e.failed);
  assert.equal(s.telescope.at, 'west'); assert.equal(s.telescope.seen.Saturn.n, 1);
  assert.ok((s.ever?.look_telescope ?? 0) >= 1 && s.did?.look_telescope, 'it counts as a move he did');
  assert.ok((s.memories ?? []).some((m) => /telescope/.test(m.text ?? '')), 'he remembers');
  // Snow: the move is not on his list, and nothing is looked at.
  const before = s.telescope.looks;
  run({ PIP_SKY: 'snow', PIP_FAKE_MOVE: 'look_telescope' });
  assert.equal(read().telescope.looks, before, 'snow: no look');
  fs.rmSync(work, { recursive: true, force: true });
}
// ---------- the gift comes while he sleeps: it is kept sealed overnight, and in the morning he can still read it
{
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-scope-night-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  const st = read();
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [], quota: {} });
  if (st.plan) st.plan.queue = [];
  delete st.tired; delete st.resting; delete st.telescope; if (st.recent) st.recent.moves = [];
  const item = 'A small brass telescope to mount on my desk.';
  st.asks = [...(st.asks ?? []).filter((a) => !isTelescope(a.item) && a.status !== 'open'), { id: 'ask-scope', item, why: 'To look closer.', since: new Date(Date.now() - 3_600_000).toISOString(), status: 'open' }];
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  fs.writeFileSync(file, JSON.stringify(st));
  for (const f of fs.readdirSync(path.join(work, 'inbox'))) if (f.endsWith('.json')) fs.rmSync(path.join(work, 'inbox', f));
  fs.writeFileSync(path.join(work, 'inbox/gift-night.json'), JSON.stringify({ id: 'gift-night', at: new Date().toISOString(), text: `I did this for you: "${item}"` }));
  const run = (env) => execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_NO_OUT: '1', PIP_REPLY_KEY: 'a-test-key', PIP_PRIVATE_KEY: '', ...env }, timeout: 120_000 });
  const night = run({ PIP_AWAKE: '', PIP_NIGHT: '1' });
  assert.match(night, /Bas wrote while Pip sleeps/);
  const kept = read().inbox.find((m) => m.id === 'gift-night');
  assert.ok(kept && !kept.read && kept.enc && !/telescope/.test(kept.text), 'overnight the message is kept sealed');
  assert.ok(!read().telescope, 'asleep: nothing is given yet');
  const morning = run({ PIP_AWAKE: '1', PIP_NIGHT: '0' });
  const s = read();
  assert.ok(s.telescope, `in the morning he reads it, and the telescope is his\n${morning.slice(0, 1200)}`);
  assert.equal(s.asks.find((a) => a.id === 'ask-scope').status, 'done');
  assert.ok(!/telescope/.test(JSON.stringify(s.inbox.find((m) => m.id === 'gift-night'))), 'what is saved stays sealed');
  fs.rmSync(work, { recursive: true, force: true });
}
console.log('telescope: ok');
