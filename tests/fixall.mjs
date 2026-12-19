// "Fix it all" (11 Dec): pretend-making caught by what it means, no memory of a result that never was, something else
// than his two hobbies for once, goals that are only ticked off by the real thing, and interests with plain names.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { saidMaking, saidReal, saidChange, tellsResult, alikeWords, saidToday, noteSaid, toSaidKind, kindToReal, saidKindPrompt, SAID_AGAIN } from '../said.js';
import { markIntentions } from '../intent.js';
import { plainTopic, aboutInterest, cleanInterests, noteSpark, feel, mostlyHobbies, otherTopics, otherLines, otherGoalLine, OTHER_A_DAY } from '../curiosity.js';
import { goalPrompt } from '../goals.js';
import { CHANGES, applyChanges } from '../changes.js';

const live = () => JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));

// ---- 1. making by what it means: hands-on work on stuff, in any words
{
  for (const t of ['Saw some scrap pine and hammer together a tray for my desk', 'stretch a thick wire across an empty wooden box and pluck it', 'glue two sticks into a cross', 'bend a piece of wire into a hook']) assert.equal(saidMaking(t)?.move, 'decorate', t);
  for (const t of ['sit on my bed and listen to the house', 'walk three slow rounds through my room', 'put my desk in order, one thing at a time', 'tie my scarf', 'cut the basil', 'look at the wooden box on my shelf', 'juggle three imaginary berries', 'say hello to my plants through the glass']) assert.equal(saidMaking(t), null, t);
  const s = { apps: [{ name: 'gear ratio simulation' }, { name: 'night_sky_simulator', title: 'Night Sky' }], decor: [{ name: 'carved wooden whistle' }], intent: { items: [{ cat: 'make', text: 'Knock up a little crate for my seeds' }, { cat: 'learn', text: 'read about bees' }] } };
  assert.deepEqual(saidReal(s, 'read more about filter circuits.'), { move: 'read_book', details: { topic: 'filter circuits' } });
  assert.deepEqual(saidReal(s, 'search the web for how an escapement works'), { move: 'search_web', details: { query: 'how an escapement works' } });
  assert.equal(saidReal(s, 'look up Robert Moog').move, 'search_web');
  assert.equal(saidReal(s, 'look up at the sky for a while'), null);
  assert.equal(saidReal(s, 'Add a button to my clock simulation to change how it moves').details.name, 'gear ratio simulation');
  assert.equal(saidReal(s, 'improve the night sky simulator').move, 'update_app');
  assert.deepEqual(saidChange(s, 'sand the carved wooden whistle smooth'), { move: 'change_thing', name: 'carved wooden whistle', change: 'sand the carved wooden whistle smooth' });
  assert.equal(saidReal(s, 'knock up a little crate for my seeds').move, 'decorate', 'the words of his own goal to make something');
  assert.equal(saidReal(s, 'think about bees'), null);
  assert.ok(alikeWords('Saw some scrap pine and hammer together a tray', 'saw scrap pine, hammer a tray together') && !alikeWords('sit on my bed', 'walk to the pond'));
}
// ---- 1b. the same free step for the third time: asked once what it means
{
  const s = { today: {}, decor: [{ name: 'small iron stove' }], apps: [] };
  const what = 'knock up a tray out of old bits';
  assert.equal(saidToday(s, what), 0);
  noteSaid(s, what); noteSaid(s, 'Knock up a tray out of the old bits!');
  assert.equal(saidToday(s, what) + 1, SAID_AGAIN);
  assert.equal(saidToday(s, 'sit on my bed'), 0);
  assert.ok(/third time today/.test(saidKindPrompt(what, 3)) && saidKindPrompt(what, 3).includes(what));
  assert.deepEqual(toSaidKind({ kind: 'nonsense', what: 'x' }), { kind: 'moment', what: 'x' });
  assert.deepEqual(kindToReal(s, toSaidKind({ kind: 'make_thing', what: 'a small tray.' }), what), { move: 'decorate', details: { what: 'a small tray' } });
  assert.deepEqual(kindToReal(s, { kind: 'draw_picture', what: 'the pond' }, 'do the pond in charcoal'), { move: 'draw', details: { what: 'the pond' } });
  assert.deepEqual(kindToReal(s, { kind: 'look_up', what: 'how bees fly' }, 'find out how bees fly'), { move: 'read_book', details: { topic: 'how bees fly' } });
  assert.equal(kindToReal(s, { kind: 'change_thing', what: 'small iron stove' }, 'black the small iron stove').move, 'change_thing');
  assert.equal(kindToReal(s, { kind: 'change_thing', what: 'something I do not have' }, 'polish it'), null);
  assert.equal(kindToReal(s, { kind: 'moment', what: '' }, 'juggle three imaginary berries'), null);
}
// ---- 2. no memory of a result a free step cannot have
{
  assert.ok(tellsResult('stretch a thick wire across an empty wooden box and pluck it', 'Stretching a wire across a box gives a surprisingly deep hum.'));
  assert.ok(!tellsResult('sit by the window and watch the rain', 'Watching the rain from my window calms me.'), 'how a moment felt to him stays');
  assert.ok(!tellsResult('put my desk in order, one thing at a time', 'A good day starts slowly.'));
  assert.ok(tellsResult('build a plain wooden rack', 'My wooden rack keeps the floor clear for me.', true), 'a step that only said it made something: nothing about it is kept');
}
// ---- 4a. goals are ticked off by the real thing only
{
  const mk = (items) => ({ intent: { day: '2026-12-11', items: items.map((x) => ({ ...x, done: false })) }, projects: [] });
  let s = mk([{ cat: 'make', text: 'Saw some scrap pine and hammer together a tray' }]);
  markIntentions(s, [{ action: 'move_thing' }, { action: 'change_thing' }]);
  assert.equal(s.intent.items[0].done, false, 'changing another thing is not making the tray');
  markIntentions(s, [{ action: 'decorate' }]);
  assert.equal(s.intent.items[0].done, true);
  s = mk([{ cat: 'outside', text: 'Paint a big fish on the bare wall by the square' }, { cat: 'outside', text: 'Walk to the pond and look at the ice' }, { cat: 'outside', text: 'Build a small lookout on my field' }, { cat: 'outside', text: 'Dig a hole on my land' }]);
  markIntentions(s, [{ action: 'go_out', place: 'pond' }]);
  assert.deepEqual(s.intent.items.map((i) => i.done), [false, true, false, false], 'a walk does not paint a wall');
  markIntentions(s, [{ action: 'draw', as: 'paint_wall' }, { action: 'decorate', as: 'build_outside' }, { action: 'go_out', as: 'shape_land' }]);
  assert.deepEqual(s.intent.items.map((i) => i.done), [true, true, true, true]);
  s = mk([{ cat: 'music', text: 'Stretch a wire across a wooden box and pluck it' }, { cat: 'music', text: 'Play my flute by the window' }]);
  markIntentions(s, [{ action: 'decorate' }]);
  assert.deepEqual(s.intent.items.map((i) => i.done), [true, false]);
  markIntentions(s, [{ action: 'play_piano' }]);
  assert.equal(s.intent.items[1].done, true);
}
// ---- 4b. interests with plain names
{
  assert.equal(plainTopic('Moog synthesizer — Grokipedia'), 'Moog synthesizer');
  assert.equal(plainTopic('Mechanical Clock | Hackaday.io'), 'Mechanical Clock');
  assert.equal(plainTopic('How to Build a Clock | DoItYourself.com'), 'Build a Clock');
  assert.equal(plainTopic('Clock - Wikipedia'), 'Clock');
  for (const t of ['Whistle', 'Night sky', 'building clocks', 'Self-portrait', 'Jean-Michel Jarre', 'the star Capella']) assert.equal(plainTopic(t), t);
  const s = { curious: { sparks: [], interests: [{ topic: 'building clocks', score: 10.7, own: true }, { topic: 'Night sky', score: 7.8 }, { topic: 'Moog synthesizer — Grokipedia', score: 4.4 }, { topic: 'Mechanical Clock | Hackaday.io', score: 1.2 }, { topic: 'What’s the Ideal Temperature for Painting Indoors and…', score: 0.9 }, { topic: 'How to Build a Clock | DoItYourself.com', score: 0.4 }] }, interests: ['Night sky', 'Moog synthesizer — Grokipedia'] };
  const out = cleanInterests(s);
  assert.deepEqual(s.curious.interests.map((i) => i.topic), ['building clocks', 'Night sky', 'Moog synthesizer', 'Mechanical Clock']);
  assert.equal(out.find((o) => /DoItYourself/.test(o.from)).to, 'building clocks');
  assert.equal(out.find((o) => /Ideal Temperature/.test(o.from)).to, null);
  assert.deepEqual(s.interests, ['Night sky', 'Moog synthesizer']);
  assert.equal(aboutInterest(s, 'How to Build a Clock')?.topic, 'building clocks');
  assert.equal(aboutInterest(s, 'build a boat'), null);
  // a search about something he is already into feeds that, and a new page gets a plain name
  const clocks = s.curious.interests[0].score;
  noteSpark(s, { topic: 'DIY Wooden Gear Clock Plans | Instructables', text: 'x', from: 'search', asked: 'how to build a wooden gear clock' });
  assert.equal(s.curious.interests.find((i) => i.topic === 'building clocks').score, Math.min(12, clocks + 1));
  noteSpark(s, { topic: 'Kite - Wikipedia', text: 'x', from: 'read', asked: 'kites' });
  assert.ok(s.curious.interests.some((i) => i.topic === 'Kite'));
  const n = s.curious.interests.length;
  noteSpark(s, { topic: 'The Ten Best Ways To Paint Your Fence In The Winter Months | Home', text: 'x', from: 'search', asked: 'what is the best way to paint a fence in the cold winter' });
  assert.equal(s.curious.interests.length, n, 'a title as long as a sentence is not a topic');
  feel(s, 'Thunder — Dictionary.com', 'like');
  assert.ok(s.curious.interests.some((i) => i.topic === 'Thunder') && !s.curious.interests.some((i) => /[|—]/.test(i.topic)));
  // the one-time change does it on the live state
  assert.ok(CHANGES.some((c) => c.id === '2026-12-11 interests with plain names'));
  const L = live();
  L.changes = (L.changes ?? []).filter((c) => c !== '2026-12-11 interests with plain names');
  applyChanges(L);
  assert.ok(!(L.curious?.interests ?? []).some((i) => /\s[|—–]\s|\.(?:com|io|org)\b/.test(i.topic)), JSON.stringify((L.curious?.interests ?? []).map((i) => i.topic)));
  assert.ok(!(L.interests ?? []).some((t) => /\s[|—–]\s/.test(t)));
}
// ---- 3. something else than his two hobbies, for once
{
  const now = Date.parse('2026-12-11T12:00:00Z');
  const day = (d) => `2026-12-${String(d).padStart(2, '0')}T10:00:00Z`;
  const s = {
    today: {},
    curious: { interests: [{ topic: 'building clocks', score: 10 }, { topic: 'Night sky', score: 8 }, { topic: 'Whistle', score: 1 }], sparks: [{ topic: 'Flamingo', text: 'A group of flamingos is called a flamboyance.', from: 'traveller', at: day(9) }, { topic: 'the star Capella', text: 'a bright star', from: 'planetarium', at: day(9) }, { topic: 'Kite', text: 'Someone flies a red kite.', from: 'street', at: day(10) }, { topic: 'Clock', text: 'x', from: 'read', at: day(10) }] },
    decor: [{ name: 'pendulum clock', createdAt: day(3) }, { name: 'little_ticking_clock', createdAt: day(4) }, { name: 'small iron stove', createdAt: day(6) }, { name: 'mechanical_clock_v1', about: 'A wall clock with brass gears', createdAt: day(10) }, { name: 'a gift', gift: true, createdAt: day(10) }],
    studio: { songs: [{ name: 'night flute loop', createdAt: day(10) }] },
    gallery: [{ name: 'my star machine', at: day(4) }, { name: 'night sky first part', at: day(6) }],
    projects: [{ title: 'Draw night sky three ways: a series', since: day(11) }],
  };
  const m = mostlyHobbies(s, now);
  assert.deepEqual([m.n, m.of], [7, 8]);
  assert.deepEqual(otherTopics(s, now), ['Kite', 'Flamingo'], 'what he came across that is about neither (not the star)');
  const line = otherLines(s, now)[0];
  assert.ok(/7 of the last 8 things I made or started were about building clocks or the night sky/.test(line) && /Kite, Flamingo/.test(line) && /They are mine and they stay/.test(line), line);
  otherLines(s, now); otherLines(s, now);
  assert.equal(otherLines(s, now).length, 0, `said at most ${OTHER_A_DAY} times a day`);
  const g = otherGoalLine(s, now);
  assert.ok(/One of my goals today has nothing to do with those/.test(g));
  assert.ok(goalPrompt({ soul: '', feelings: [], projects: [], skills: '', interests: [], other: g }).includes(g));
  assert.ok(!goalPrompt({ soul: '', feelings: [], projects: [], skills: '', interests: [] }).includes('undefined'));
  // a mixed fortnight: nothing is said
  s.decor.push({ name: 'red kite', createdAt: day(11) }, { name: 'wooden boat', createdAt: day(11) }, { name: 'paper frog', createdAt: day(11) }, { name: 'felt hat stand', createdAt: day(11) });
  s.today = {};
  assert.equal(mostlyHobbies(s, now), null);
  assert.deepEqual(otherLines(s, now), []);
  assert.equal(otherGoalLine(s, now), '');
  assert.equal(mostlyHobbies({ curious: { interests: [] }, decor: s.decor }, now), null, 'no hobbies: nothing to say');
}
// ---- in the game
{
  const os = await import('node:os'); const path = await import('node:path'); const { execFileSync } = await import('node:child_process');
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const setUp = (change = () => {}) => {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-fixall-'));
    fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
    fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
    const file = path.join(work, 'web/state.json');
    const st = JSON.parse(fs.readFileSync(file, 'utf8'));
    Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [], today: { ...(st.today ?? {}), day: new Date().toISOString().slice(0, 10), done: {} } });
    st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
    if (st.plan) st.plan.queue = [];
    { const seen = new Set(); st.decor = st.decor.filter((d) => d.kind !== 'outside' || (!seen.has(d.name) && seen.add(d.name))); } // (what stands double outside is tidied at his wake-up: not what these tests count)
    change(st);
    fs.writeFileSync(file, JSON.stringify(st));
    return { work, file };
  };
  const run = (work, env) => execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_NO_OUT: '1', PIP_FAKE_MOVE: 'do', ...env }, timeout: 120_000 });
  // "saw scrap pine and hammer together a tray": no making word in it, and still the tray is made
  {
    let before = new Set(); // (by id: his wake-up may also tidy what stood double outside, so the count alone can stay the same)
    const { work, file } = setUp((st) => { before = new Set(st.decor.map((d) => d.id)); });
    const out = run(work, { PIP_FAKE_WHAT: 'Saw some scrap pine and hammer together a tray zq for my desk' });
    assert.ok(out.includes('he really makes it (decorate)'), out.slice(0, 800));
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(s.decor.filter((d) => !before.has(d.id)).length, 1, 'the tray stands in his room');
    assert.ok(s.log.some((e) => e.action === 'decorate' && !e.failed));
    assert.ok(!(s.curious?.interests ?? []).some((i) => /\s[|—–]\s/.test(i.topic)), 'the one-time change ran');
    fs.rmSync(work, { recursive: true, force: true });
  }
  // the same odd free step for the third time: the small model says what it means, and the thing is made
  {
    let before = new Set();
    const said = 'knock up a wobbly zq thing from odds and ends';
    const { work, file } = setUp((st) => { before = new Set(st.decor.map((d) => d.id)); st.today.said = [said, said]; });
    const out = run(work, { PIP_FAKE_WHAT: said, PIP_FAKE_KIND: 'make_thing', PIP_FAKE_KIND_WHAT: 'a wobbly zq stand' });
    assert.ok(/said 3 times today: it means make_thing/.test(out) && out.includes('he really makes it (decorate)'), out.slice(0, 800));
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(s.decor.filter((d) => !before.has(d.id)).length, 1);
    assert.equal(s.today.meant?.[0]?.kind, 'make_thing');
    fs.rmSync(work, { recursive: true, force: true });
  }
  // ...and a small moment stays a small moment, the first time and the third
  {
    let before = new Set();
    const said = 'juggle three imaginary berries';
    const { work, file } = setUp((st) => { before = new Set(st.decor.map((d) => d.id)); st.today.said = [said, said]; });
    const out = run(work, { PIP_FAKE_WHAT: said });
    assert.ok(/it means moment/.test(out) && !out.includes('he really makes it'), out.slice(0, 800));
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.deepEqual(s.decor.filter((d) => !before.has(d.id)).map((d) => d.name), [], 'nothing new was made'); // (by id: the wake-up itself may tidy one of his real things away)
    assert.ok(s.log.some((e) => e.action === 'do' && !e.failed), 'the free step happened as it was');
    assert.equal(s.today.said.length, 3);
    fs.rmSync(work, { recursive: true, force: true });
  }
}
console.log('fixall: ok');
// ---- what he asked for: a flute he already had. He is told so, the ask is closed, and he can see what he carries
{
  const { alreadyMine } = await import('../tools.js');
  const s = { tools: [{ name: 'flute', kind: 'flute' }, { name: 'wool', kind: 'wool' }, { name: 'toolbox', kind: 'toolbox' }] };
  assert.deepEqual(alreadyMine(s, 'flute'), { a: 'a flute', how: 'I play it with play_piano (instrument "flute"), or in a song I record.' });
  assert.equal(alreadyMine(s, 'a silver flute to play').a, 'a flute');
  assert.equal(alreadyMine(s, 'wool').a, 'wool');
  for (const t of ['more wool', 'another flute', 'a violin', 'a bigger toolbox', '']) assert.equal(alreadyMine(s, t), null, t);
  assert.ok(CHANGES.some((c) => c.id === '2026-12-11 the flute is already mine'));
  const L = { changes: CHANGES.map((c) => c.id).filter((id) => id !== '2026-12-11 the flute is already mine'), tools: [{ name: 'flute', kind: 'flute' }], asks: [{ item: 'flute', why: 'x', status: 'open' }, { item: 'a kite', why: 'y', status: 'open' }] };
  const notes = applyChanges(L);
  assert.deepEqual(L.asks.map((a) => a.status), ['done', 'open']);
  assert.ok(/I have had one since November/.test(notes[0]) && L.tools.length === 1);
  assert.deepEqual(applyChanges(L), [], 'once');
  // in the game: his list says what he carries, and wanting the flute again is answered right away
  const os = await import('node:os'); const path = await import('node:path'); const { execFileSync } = await import('node:child_process');
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-flute-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [], today: { ...(st.today ?? {}), day: new Date().toISOString().slice(0, 10), done: {} } });
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  if (st.plan) st.plan.queue = [];
  delete st.told; // (what stays the same is said once in a few hours: this test wants to see the line now)
  if (!(st.tools ?? []).some((x) => x.kind === 'flute')) (st.tools ??= []).push({ id: 'tf', name: 'flute', kind: 'flute', source: 'given', at: '2026-11-26T16:32:29.464Z' });
  st.asks = [...(st.asks ?? []).filter((a) => !/flute/i.test(a.item)), { id: 'af', item: 'flute', why: 'I want to try playing it.', since: '2026-12-10T21:19:45.862Z', status: 'open' }];
  st.changes = (st.changes ?? []).filter((c) => c !== '2026-12-11 the flute is already mine');
  fs.writeFileSync(file, JSON.stringify(st));
  const dump = path.join(work, 'prompt.txt');
  const out = execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_NO_OUT: '1', PIP_FAKE_MOVE: 'want', PIP_FAKE_WHAT: 'flute', PIP_FAKE_WHY: 'I want to try playing it in the evening.', PIP_DUMP: dump }, timeout: 120_000 });
  const s2 = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(!s2.asks.some((a) => /flute/i.test(a.item) && a.status === 'open'), 'no open ask for a flute');
  assert.ok(s2.memories.some((m) => /I have had one since November/.test(m.text)), 'he remembers how it went');
  const prompt = fs.readFileSync(dump, 'utf8');
  assert.ok(/With my things \(I carry them, they do not stand in my room\): .*flute/.test(prompt) && /I can play my .*flute.* any time/.test(prompt), 'his list says what he carries');
  if (out.includes('not on his wants list')) assert.ok(/already have a flute/.test(s2.plan?.lastFail?.why ?? ''), JSON.stringify(s2.plan?.lastFail));
  console.log(out.includes('he has it already') ? '   (wanting the flute again: told he has it)' : `   (fake want step: ${(s2.log.at(-1)?.action)} ${JSON.stringify(s2.log.at(-1)?.item ?? '')})`);
  fs.rmSync(work, { recursive: true, force: true });
}
console.log('fixall: flute ok');
// ---- found on the live Pip the same day
{
  const { saidMove } = await import('../said.js');
  const { checkDrawing } = await import('../verify.js');
  const s = { decor: [{ name: 'night_sky_mechanical_room' }, { name: 'mechanical_clock_v1' }, { name: 'fruit bowl' }, { name: 'carved wooden whistle' }], apps: [] };
  // a thing named by two words of its name: changing it is the real move
  assert.equal(saidReal(s, 'Adjust the gear alignment for the northern constellation ring on the mechanical room model').details.name, 'night_sky_mechanical_room');
  assert.equal(saidReal(s, 'adjust the mechanical parts'), null, 'one word fits two things: not guessed');
  // moving a thing in free words is the real move
  assert.deepEqual(saidMove(s, 'Move the fruit bowl from the desk to the workshop bench.'), { name: 'fruit bowl', on: 'workshop bench' });
  assert.deepEqual(saidReal(s, 'move the carved wooden whistle next to the fruit bowl'), { move: 'move_thing', details: { name: 'carved wooden whistle', next_to: 'fruit bowl' } });
  for (const t of ['put my desk in order, one thing at a time', 'move to the window', 'put the kettle on']) assert.equal(saidMove(s, t), null, t);
  // a step of his project is drawn as the step says, also when he drew that a lot lately
  const art = Array.from({ length: 4 }, (_, i) => ({ name: `night sky ${i}`, at: new Date(Date.now() - i * 3_600_000).toISOString() }));
  const svg = '<svg viewBox="0 0 400 300"><rect x="60" y="40" width="280" height="220"/><circle cx="200" cy="150" r="60"/><circle cx="120" cy="90" r="20"/><path d="M80 200 L320 200"/><circle cx="280" cy="90" r="14"/><path d="M100 60 L140 80"/></svg>';
  const free = checkDrawing({ name: 'night sky big', what: 'night sky big, filling the page', svg }, { art });
  const step = checkDrawing({ name: 'night sky big', what: 'night sky big, filling the page', svg }, { art, project: 'Draw night sky three ways: a series' });
  assert.ok(free.some((f) => /different thing from my day/.test(f)), 'a free drawing of the same again is still sent to another subject');
  assert.ok(!step.some((f) => /different thing from my day/.test(f)));
}
console.log('fixall: live finds ok');
// ---- 12 Dec: he codes. Coding in free words is the real move, a project about a program is written as a program,
// "good enough" is not "finished", and writing code is always on his list
{
  const { realProjectWork, workStep, judgeProject, CODE_PROJECT } = await import('../projects.js');
  const { availableMoves } = await import('../moves.js');
  const s0 = { apps: [], decor: [], intent: { items: [] } };
  for (const t of ['code a small program that rings like a phone', 'write a little game about a frog', 'make a talking clock program', 'build a small night sky simulation']) assert.equal(saidReal(s0, t)?.move, 'make_app', t);
  assert.equal(saidReal(s0, 'write a quiet song for my game').move, 'record_song');
  assert.equal(saidReal(s0, 'build a plain wooden rack').move, 'decorate');
  for (const t of ['write a note to myself', 'make a little mess']) assert.equal(saidReal(s0, t), null, t);
  const proj = () => ({ title: 'Build a little simulation of moog synthesizer: something that moves by itself', status: 'working', why: 'x', steps: [{ text: 'a tiny version: one thing that moves by itself by a rule', done: false }, { text: 'add a slider or button that changes the rule', done: false }, { text: 'add a second kind of thing', done: false }, { text: 'make it pretty', done: false }], versions: [], notes: [] });
  const s = { projects: [proj()], apps: [], decor: [] };
  assert.deepEqual(realProjectWork(s, [{ action: 'do', details: { what: 'start the first step of my moog synthesizer simulation: coding the basic oscillation rule' } }, { action: 'do', details: { what: 'hum like a moog synthesizer for a while' } }]).map((x) => x.action), ['work_on_project', 'do']);
  assert.ok(CODE_PROJECT.test(s.projects[0].title) && !CODE_PROJECT.test('Carve a wooden whistle'));
  assert.equal(workStep(s, s.projects[0].title, {}).action, 'make_app', 'a simulation is written as a program, not built as a wooden box');
  assert.equal(workStep({ projects: [{ ...proj(), title: 'Carve a wooden whistle', steps: [{ text: 'carve the body', done: false }] }], apps: [], decor: [] }, 'Carve a wooden whistle', {}).action, 'decorate');
  // good enough: allowed when most is done, and remembered as what it was
  const p = s.projects[0];
  p.versions = [{ v: 1, kind: 'make_app', name: 'moog box' }];
  p.steps[0].done = true;
  assert.equal(judgeProject(s, p.title, { proud: true, why: 'it works' }).done, false, 'one of four steps: not yet');
  p.steps[1].done = true;
  const j = judgeProject(s, p.title, { proud: true, why: 'it works well enough' });
  assert.deepEqual([j.done, j.open, j.of], [true, 2, 4]);
  assert.deepEqual(p.stoppedAt, { done: 2, of: 4 });
  // writing code is on his list nearly always, and the line says what code can be
  const L = live();
  Object.assign(L, { where: null, outings: [], energy: 8, fullness: 9, today: { ...(L.today ?? {}), done: {} } });
  delete L.tired; if (L.recent) L.recent.moves = []; // (not on a day when he has made so much that making rests for an hour, loops.js)
  L.apps = (L.apps ?? []).slice(0, 6); // (room on his computer: a full one offers no new program, tests/asked.mjs)
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let n = 0; let line = '';
  for (let i = 0; i < 100; i++) { const mv = availableMoves(L, { now: Date.parse('2026-12-12T12:00:00Z'), random: rnd }); const c = mv.find((x) => ['make_app', 'update_app'].includes(x.name)); if (c) n++; const a = mv.find((x) => x.name === 'make_app'); if (a) line = typeof a.line === 'function' ? a.line(L) : String(a.text ?? a.line ?? ''); for (const x of mv) { const l = typeof x.line === 'function' ? x.line(L, Date.parse('2026-12-12T12:00:00Z')) : ''; assert.ok(l.length < 240, `${x.name}: ${l.length}`); } }
  assert.ok(n >= 90, `code on his list in ${n} of 100 thoughts`);
  assert.ok(/Code can be almost anything/.test(line), line);
  assert.ok(CHANGES.some((c) => c.id === '2026-12-12 a word from Bas: code can be anything'));
  const N = { changes: CHANGES.map((c) => c.id).filter((id) => !/code can be anything/.test(id)) };
  applyChanges(N);
  assert.ok(N.nudge?.move === 'make_app' && N.nudge.left === 2 && /a game that grows every day/.test(N.nudge.line));
  { // one word at a time: a word that is still waiting is not pushed aside
    const { nudgeLines } = await import('../growth.js');
    const W = { changes: CHANGES.map((c) => c.id).filter((id) => !/code can be anything/.test(id)), nudge: { move: 'search_web', left: 1, line: 'first word' } };
    applyChanges(W);
    assert.ok(W.nudge.line === 'first word' && W.nudgeNext?.move === 'make_app');
    assert.deepEqual(nudgeLines(W, ['search_web', 'make_app']), ['first word']);
    nudgeLines(W, ['search_web', 'make_app']); // the first is used up and goes
    assert.ok(/You are good at code/.test(nudgeLines(W, ['make_app'])[0] ?? ''), 'then the next one has its turn');
  }
  // in the game: "code a small program" in a free step really writes the program
  const os = await import('node:os'); const path = await import('node:path'); const { execFileSync } = await import('node:child_process');
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-code-'));
  fs.cpSync(root, work, { recursive: true, filter: (q) => !q.includes(`${path.sep}.git`) && !q.includes('node_modules') && !q.includes(`${path.sep}web${path.sep}archive`) && !q.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [], today: { ...(st.today ?? {}), day: new Date().toISOString().slice(0, 10), done: {} } });
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  if (st.plan) st.plan.queue = [];
  st.apps = (st.apps ?? []).slice(0, 6); // (room on his computer)
  const before = (st.apps ?? []).length;
  fs.writeFileSync(file, JSON.stringify(st));
  const out = execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', PIP_NO_OUT: '1', PIP_FAKE_MOVE: 'do', PIP_FAKE_WHAT: 'code a small zq program that rings like a phone' }, timeout: 120_000 });
  assert.ok(out.includes('he really makes it (make_app)'), out.slice(0, 900));
  const s2 = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(s2.log.some((e) => e.action === 'make_app'), 'a make_app step in his day');
  console.log(`   (programs: ${before} -> ${(s2.apps ?? []).length}${s2.log.find((e) => e.action === 'make_app')?.failed ? `, failed: ${String(s2.log.find((e) => e.action === 'make_app').failed).slice(0, 100)}` : ''})`);
  fs.rmSync(work, { recursive: true, force: true });
}
console.log('fixall: code ok');
