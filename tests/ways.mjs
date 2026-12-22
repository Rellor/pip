// Four things that help the small model Pip runs on do really different things (13 Dec):
// 1. many ways to make: every kind of making has a long list of forms, and a text of his own is a new move (forms.js)
// 2. a short list: about eight moves, not sixteen, and what he hardly ever did gets its turn (moves.js)
// 3. wordings that take turns: a fixed line is not said in the same words at every thought (wording.js)
// 4. the night plan: the smart model reads his week and sets tomorrow's goals, one for an untouched kind (week.js)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { FORMS, FORM_COUNT, formIdeas, ideaWords, formOf, noteForm, formsTried, writePrompt, cleanWriting, saveWriting, SLOT_MIN } from '../forms.js';
import { MOVES, availableMoves, noteMenu, byName, SHORT_MENU, SHORT_MAX, MAKER_MOVES, HOME_MAKING } from '../moves.js';
import { toAnswer, brainSchema } from '../brain.js';
import { turn, TURN_MIN } from '../wording.js';
import { dreamLines } from '../dream.js';
import { FAMILIES, untouched, lastTouched, weekLines, planPrompt, planSchema, toPlan, setPlan, fakePlan } from '../week.js';
import { markIntentions } from '../intent.js';
import { noteMove, ensureBody } from '../body.js';
import { daySummary } from '../night.js';
import { makerPrompt } from '../maker.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const live = () => { const s = JSON.parse(fs.readFileSync(path.join(root, 'web/state.json'), 'utf8')); Object.assign(s, { where: null, outings: [], energy: 8, fullness: 9, lastAte: null }); // (lastAte: the real Pip may have eaten after this test's fixed clock)
  if (s.plan) { s.plan.queue = []; s.plan.unread = 0; } delete s.owed; delete s.menu; delete s.forms; delete s.untried; delete s.nudge; delete s.tired; delete s.resting; if (s.recent) s.recent.moves = []; return s; };
const H = 3_600_000;
const DAY = 24 * H;
const now = Date.parse('2026-12-14T10:00:00Z');

// ---------- 1. many ways to make
{
  assert.ok(FORM_COUNT >= 280, `a lot of forms (${FORM_COUNT})`);
  for (const [move, list] of Object.entries(FORMS)) {
    assert.ok(list.length >= 20, `${move} has many forms (${list.length})`);
    assert.equal(new Set(list.map((f) => f[0])).size, list.length, `${move}: every form has its own key`);
    for (const f of list) { assert.ok(f[1].length <= 66, `short enough for his list: ${f[1]}`); assert.ok(!/\n/.test(`${f[1]}${f[2]}`)); new RegExp(f[3] ?? 'x'); }
    assert.ok(move === 'write' || byName(move), `${move} is a move`);
  }
  assert.ok(byName('write') && MAKER_MOVES.includes('write') && HOME_MAKING.includes('write'), 'writing is a way to make, like drawing');
  for (const f of FORMS.draw) assert.ok(f[2].length > 40, `every drawing form says how it is done: ${f[0]}`);
  for (const f of FORMS.write) assert.ok(f[2].length > 40, `every writing form says how it is done: ${f[0]}`);
  for (const f of FORMS.record_song) assert.ok(f[2].length > 40, `every song form says how it is done: ${f[0]}`);

  // three ideas, the least used first, and other ones half an hour later
  const s = {};
  const a = formIdeas(s, 'draw', now).map((f) => f.key);
  assert.equal(a.length, 3);
  assert.deepEqual(formIdeas(s, 'draw', now + 60_000).map((f) => f.key), a, 'the same within one thought');
  const seen = new Set();
  for (let i = 0; i < 40; i++) for (const f of formIdeas(s, 'draw', now + i * SLOT_MIN * 60_000)) seen.add(f.key);
  assert.ok(seen.size >= 25, `over a day nearly every drawing form is named (${seen.size})`);
  for (const f of FORMS.draw.slice(0, -2)) noteForm(s, 'draw', f[0], now);
  assert.deepEqual(formIdeas(s, 'draw', now, 2).map((f) => f.key).sort(), FORMS.draw.slice(-2).map((f) => f[0]).sort(), 'what he never tried comes first');
  assert.equal(formsTried(s), FORMS.draw.length - 2);
  assert.equal(noteForm(s, 'draw', 'no such form'), false);
  assert.ok(ideaWords({}, 'write', now, 3, 30).length <= 36, 'only what there is room for');
  assert.equal(ideaWords({}, 'eat', now), '');

  // the form he meant: named in "form", or in his own words
  assert.equal(formOf('draw', { form: 'a comic of my day in 4 panels' }).key, 'comic');
  assert.equal(formOf('draw', { form: 'comic' }).key, 'comic');
  assert.equal(formOf('draw', { what: 'a map of my world with the pond' }).key, 'map');
  assert.equal(formOf('draw', { what: 'a postage stamp with the green stone' }).key, 'stamp');
  assert.equal(formOf('draw', { what: 'the pond at dusk' }), null, 'a plain picture has no form');
  assert.equal(formOf('write', { form: 'haiku' }).key, 'haiku');
  assert.equal(formOf('write', { what: 'a formal complaint to the wind' }).key, 'complaint');
  assert.equal(formOf('record_song', { what: 'a lullaby for my plants' }).key, 'lullaby');
  assert.equal(formOf('build_outside', { what: 'a lighthouse by the pond' }).key, 'lighthouse');
  assert.equal(formOf('eat', { what: 'a comic' }), null);
  assert.match(formOf('draw', { form: 'comic' }).how, /four panels in a 2 x 2 grid/);

  // every making line names forms, stays one short line, and asks for the form
  const st = live();
  for (const state of [st, { ...st, decor: [] }, { ...st, projects: [] }]) {
    for (let i = 0; i < 60; i++) {
      for (const name of [...Object.keys(FORMS)]) {
        const line = byName(name).line(state, now + i * SLOT_MIN * 60_000);
        assert.ok(line.length < 240 && !/\n/.test(line), `${name}: one short line (${line.length}): ${line}`);
        assert.match(line, /\bform\b/, `${name} asks for the form`);
      }
    }
  }
  assert.match(byName('draw').line(st, now), /This time maybe .+, .+ or .+\. \{what, why, form/);
  assert.ok(brainSchema(['draw']).properties.moves.items.properties.details.properties.form, 'he can say the form');

  // the maker hears how the form is done
  const p = makerPrompt({ soul: 'SOUL', step: { action: 'draw', details: { what: 'my day', form: 'comic' } }, form: formOf('draw', { form: 'comic' }).how, rules: '', room: [] });
  assert.match(p, /THE FORM IT TAKES THIS TIME\nA COMIC: four panels/);
  assert.doesNotMatch(makerPrompt({ soul: 'SOUL', step: { action: 'draw', details: { what: 'the pond' } }, rules: '', room: [] }), /THE FORM IT TAKES/);

  // a text of his own: a real step with a design
  const ans = toAnswer({ reason: 'x', moves: [{ move: 'write', details: { form: 'a riddle', what: 'the green stone', why: 'nobody knows what it is' }, thought: 'A riddle.' }], mood: 'calm' }, ['write']);
  assert.equal(ans.steps.length, 1);
  assert.deepEqual([ans.steps[0].action, ans.steps[0].as, ans.steps[0].make], ['do', 'write', true]);
  assert.equal(ans.steps[0].details.what, 'write a riddle about the green stone');
  assert.equal(ans.steps[0].details.form, 'a riddle');
  const wp = writePrompt({ soul: 'SOUL', what: 'a riddle about the green stone', why: 'nobody knows', form: formOf('write', { form: 'a riddle' }), day: ['go out: the pond'], past: ['a poem: "Stool"'] });
  assert.match(wp, /I AM WRITING THIS NOW\na riddle about the green stone\nWhy: nobody knows/);
  assert.match(wp, /THE FORM IT TAKES\nA RIDDLE: four to six lines/);
  assert.match(wp, /WHAT REALLY HAPPENED TODAY[^\n]*\n- go out: the pond/);
  assert.match(wp, /WHAT I WROTE BEFORE[^\n]*\n- a poem: "Stool"/);
  assert.equal(cleanWriting({ title: 'x', text: 'short' }), null, 'no real text: nothing is kept');
  const w = cleanWriting({ title: ' The stone ', text: 'I am green.\r\nI do not move.\n\n\n\nAnswer: the stone', about: 'A riddle.', thinks: 'Too easy.' }, { form: formOf('write', { form: 'riddle' }), why: 'nobody knows' });
  assert.deepEqual([w.title, w.form, w.kind, w.why], ['The stone', 'riddle', 'a riddle', 'nobody knows']);
  assert.equal(w.text, 'I am green.\nI do not move.\n\nAnswer: the stone');
  const s2 = {};
  const kept = saveWriting(s2, w, now);
  assert.ok(kept.id.startsWith('w') && s2.writings.length === 1 && s2.writings[0].at === new Date(now).toISOString());
}

// ---------- 2. the short list
{
  const s = live();
  s.tasks = (s.tasks ?? []).filter((t) => t.status !== 'accepted'); // (a yes of his that is still open keeps its moves on every list until it is done: counted in tests/asked.mjs, not here)
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const long = availableMoves(s, { now, random });
  assert.ok(long.length >= 12, 'the long list is still there for whoever asks for it');
  const seen = {};
  const sizes = [];
  for (let i = 0; i < 80; i++) {
    const o = availableMoves(s, { now: now + i * 60_000, random, short: true });
    noteMenu(s, o);
    sizes.push(o.length);
    assert.equal(new Set(o.map((m) => m.name)).size, o.length, 'no move twice');
    for (const m of o) { seen[m.name] = (seen[m.name] ?? 0) + 1; assert.ok(m.line.length < 240); }
    assert.ok(o.some((m) => m.name === 'go_out'), 'going outside never drops off his list');
    assert.ok(o.filter((m) => ['decorate', 'draw', 'record_song', 'make_app', 'make_clothes', 'write', 'build_outside', 'paint_wall', 'print_thing', 'make_plaything', 'shape_land', 'cook', 'take_photo', 'code_weather', 'make_site', 'update_site', 'update_app', 'change_thing', 'revise_song'].includes(m.name)).length >= 2, 'always ways to make something');
  }
  assert.ok(Math.min(...sizes) >= SHORT_MENU && Math.max(...sizes) <= SHORT_MAX, `about eight moves (${Math.min(...sizes)} to ${Math.max(...sizes)})`);
  assert.equal(s.menu.n, 80);
  const can = MOVES.filter((m) => { try { return m.when(s, now); } catch { return false; } }).map((m) => m.name);
  const never = can.filter((n) => !seen[n]);
  assert.ok(never.length <= 4, `nearly everything he can do gets its turn (never shown: ${never.join(', ')})`);
  assert.ok((seen.do ?? 0) <= 30, `the free step is not on every list (${seen.do})`);
  assert.ok((seen.quiet ?? 0) >= 12, `quiet time is never away for long (${seen.quiet})`);
  assert.ok((seen.write ?? 0) >= 4 && (seen.paint_wall ?? 0) >= 4, 'what he hardly ever did comes up');
  const rare = can.filter((n) => (s.ever?.[n] ?? 0) <= 3 && !['do', 'tell', 'rest'].includes(n) && byName(n) && !['end_dream', 'wear', 'take_out', 'drop_want', 'phone', 'move_thing', 'remove_decoration', 'extend_thing', 'find_picture', 'take_tool'].includes(n));
  const often = can.filter((n) => (s.ever?.[n] ?? 0) >= 40 && !['go_out', 'eat', 'water', 'quiet', 'do'].includes(n));
  const avg = (list) => list.reduce((a, n) => a + (seen[n] ?? 0), 0) / Math.max(1, list.length);
  assert.ok(rare.length >= 5 && often.length >= 3);

  // needs come first: food, an unanswered message, a test's move, what a goal needs
  const hungry = availableMoves({ ...s, fullness: 2 }, { now, random, short: true }).map((m) => m.name);
  assert.ok(hungry.includes('eat'), 'hungry: food is on it');
  const wrote = availableMoves({ ...s, plan: { ...s.plan, unread: 1 } }, { now, random, short: true }).map((m) => m.name);
  assert.ok(wrote.includes('tell'), 'someone wrote: he can answer');
  process.env.PIP_FAKE_MOVE = 'take_apart';
  assert.ok(availableMoves(s, { now, random, short: true }).some((m) => m.name === 'take_apart'));
  delete process.env.PIP_FAKE_MOVE;
  for (let i = 0; i < 12; i++) {
    const g = { ...s, intent: { day: 'x', items: [{ cat: 'fresh', text: 'sew a hat', done: false, moves: ['make_clothes'] }, { cat: 'learn', text: 'read about bees', done: false }] } };
    const o = availableMoves(g, { now: now + i * 60_000, random, short: true }).map((m) => m.name);
    assert.ok(o.includes('make_clothes'), 'the move a goal needs stays on his list');
    assert.ok(o.some((n) => ['search_web', 'read_book', 'browse'].includes(n)), 'a goal to learn something: a way to learn is on it');
  }
  assert.equal(avg(rare) > 0 && avg(often) > 0, true);
}

// ---------- 3. wordings that take turns
{
  const slot = TURN_MIN * 60_000;
  const v = ['one', 'two', 'three'];
  const got = [0, 1, 2, 3, 4, 5].map((i) => turn('k', v, now + i * slot));
  assert.deepEqual(new Set(got).size, 3, 'every wording comes by');
  assert.notEqual(got[0], got[1], 'the next thought reads another one');
  assert.equal(turn('k', v, now), turn('k', v, now + 60_000), 'the same within one thought');
  assert.equal(turn('k', ['only'], now), 'only');
  assert.equal(turn('k', [() => 'made'], now), 'made');
  process.env.PIP_ONE_WORDING = '1';
  assert.deepEqual([0, 1, 2].map((i) => turn('k', v, now + i * slot)), ['one', 'one', 'one']);
  delete process.env.PIP_ONE_WORDING;
  const s = { bigDream: { text: 'a real telescope', why: 'the sky', since: new Date(now - 3 * DAY).toISOString(), steps: [] } };
  const lines = new Set([0, 1, 2, 3, 4, 5, 6, 7].map((i) => dreamLines(s, now + i * slot)[0]));
  assert.ok(lines.size >= 3, `his dream is not put to him in the same words every time (${lines.size})`);
  for (const l of lines) assert.match(l, /^MY BIG DREAM \(for 3 days now\): a real telescope\. Because: the sky/, 'the facts stay');
  assert.ok([...lines].filter((l) => /It stays in front of me/.test(l)).length === 1);
}

// ---------- 4. the night plan
{
  const s = live();
  ensureBody(s, now);
  delete s.did;
  s.writings = []; // (the real Pip has written by now: this is about one who never did)
  s.recent = { ...s.recent, moves: (s.recent?.moves ?? []).filter((m) => m.move !== 'write') };
  if (s.today?.done) delete s.today.done.write;
  if (s.ever) delete s.ever.write;
  for (const d of s.days ?? []) { if (d.done) delete d.done.write; d.most = (d.most ?? []).filter((m) => m !== 'write'); }
  const un = untouched(s, now);
  assert.ok(un.some((f) => f.key === 'text' && f.days == null), 'he never wrote a text: it is on the list');
  assert.ok(un.every((f) => f.days == null || f.days >= 7));
  assert.ok(!un.some((f) => f.key === 'program'), 'what he made this week is not on it');
  // a move he does now is touched, whatever the old data says
  const fam = FAMILIES.find((f) => f.key === 'clothes');
  noteMove(s, 'make_clothes', { now });
  assert.equal(s.did.make_clothes, new Date(now).toISOString(), 'the game keeps when he last did each move');
  assert.ok(lastTouched(s, fam, now) >= now, 'touched now (or later, when the real Pip made clothes after this test\'s clock)');
  assert.ok(!untouched(s, now).some((f) => f.key === 'clothes'));
  assert.ok(untouched(s, Math.max(now, lastTouched(s, fam, now)) + 8 * DAY).some((f) => f.key === 'clothes'), 'eight days later it is untouched again');
  assert.ok('done' in daySummary({ today: { day: 'x', done: { draw: 2, do: 5, eat: 1 } } }) && daySummary({ today: { day: 'x', done: { draw: 2, do: 5, eat: 1 } } }).done.draw === 2, 'a kept day counts every move');

  const w = weekLines(s, now);
  assert.ok(w.days.length >= 5 && /mostly /.test(w.days[0]), 'a line for each day of his week');
  assert.ok(w.made.length >= 2 && /: \d+$/.test(w.made[0]));
  const p = planPrompt({ soul: 'SOUL', s, now, feelings: ['fine'], projects: ['"Clock"'], dream: 'a telescope', ideas: ['a kite'] });
  assert.match(p, /BEFORE I SLEEP I LOOK BACK AT MY WEEK AND PLAN TOMORROW/);
  assert.match(p, /MY WEEK, DAY BY DAY\n- \w+day \d+ \w+: mostly/);
  assert.match(p, /WHAT I HAVE NOT TOUCHED FOR A WEEK OR MORE[^\n]*\n- text: a text of my own[^\n]*\(never yet\)/);
  assert.match(p, /Goal 3 \("fresh"\): something from the list of what I have not touched/);
  assert.match(planPrompt({ soul: 'SOUL', s, now, tomorrow: false }), /GOOD MORNING\. I LOOK BACK AT MY WEEK AND PLAN TODAY[\s\S]*3 goals for today/);
  const keys = untouched(s, now).slice(0, 9).map((f) => f.key);
  assert.deepEqual(planSchema(keys).properties.fresh.properties.kind.enum, keys, 'the fresh goal can only be a kind from the list');

  const plan = toPlan(s, { week: 'Too many programs.', goals: [{ text: 'read about bees', kind: 'learn' }, { text: 'walk to the pond', kind: 'outside' }, { text: 'a third', kind: 'make' }], fresh: { kind: 'text', text: 'write a complaint to the wind' } }, now);
  assert.equal(plan.items.length, 3, 'two goals of his own and the fresh one');
  assert.deepEqual([plan.items[2].cat, plan.items[2].fresh, plan.items[2].moves], ['fresh', 'text', ['write']]);
  assert.equal(toPlan(s, { goals: [], fresh: { kind: 'program', text: 'x' } }, now), null, 'a kind that is not untouched is no fresh goal');
  assert.ok(setPlan(s, { ...plan, night: true }, '2026-12-15'));
  assert.deepEqual([s.intent.day, s.intent.items.length, s.intent.night, s.intent.week], ['2026-12-15', 3, true, 'Too many programs.']);
  // the game ticks the fresh goal off when he really does it, and not before
  assert.equal(markIntentions(s, [{ action: 'draw', name: 'x' }]).filter((i) => i.fresh).length, 0);
  assert.equal(markIntentions(s, [{ action: 'do', as: 'write', name: 'Complaint' }]).filter((i) => i.fresh).length, 1);
  assert.ok(toPlan(s, fakePlan(s, now), now).items.some((i) => i.fresh));
}

// ---------- the game itself
const world = (change = () => {}) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pip-ways-'));
  fs.cpSync(root, work, { recursive: true, filter: (p) => !p.includes(`${path.sep}.git`) && !p.includes('node_modules') && !p.includes(`${path.sep}web${path.sep}archive`) && !p.includes(`${path.sep}web${path.sep}photos`) });
  fs.mkdirSync(path.join(work, 'web/archive'), { recursive: true });
  const file = path.join(work, 'web/state.json');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  Object.assign(st, { energy: 8, fullness: 9, where: null, outings: [], quota: {} });
  if (st.plan) st.plan.queue = [];
  st.inbox = (st.inbox ?? []).map((m) => ({ ...m, read: true }));
  delete st.menu; delete st.forms; delete st.writings; delete st.tomorrow; delete st.tired; delete st.resting; if (st.recent) st.recent.moves = [];
  if (st.ever) delete st.ever.write; if (st.did) delete st.did.write; // (the real Pip has written by now: this one has not yet)
  if (st.last) st.last.sleeping = false; // (the real Pip may be asleep right now: this one is up)
  for (const f of fs.readdirSync(path.join(work, 'inbox'))) if (f.endsWith('.json')) fs.rmSync(path.join(work, 'inbox', f)); // (and no post waits for him)
  change(st);
  fs.writeFileSync(file, JSON.stringify(st));
  return { work, file, run: (env) => execFileSync('node', ['pip.js'], { cwd: work, encoding: 'utf8', env: { ...process.env, PIP_FAKE: '1', PIP_AWAKE: '1', PIP_NO_PHOTO: '1', PIP_NO_STORY: '1', ...env }, timeout: 120_000 }), read: () => JSON.parse(fs.readFileSync(file, 'utf8')), write: (fn) => { const s = JSON.parse(fs.readFileSync(file, 'utf8')); fn(s); fs.writeFileSync(file, JSON.stringify(s)); } };
};
{
  // he writes a riddle: it is kept, with its form, and his list was short
  const t = world();
  const dump = path.join(t.work, 'dump');
  const out = t.run({ PIP_FAKE_MOVE: 'write', PIP_FAKE_FORM: 'a riddle', PIP_FAKE_WHAT: 'the green stone', PIP_FAKE_WHY: 'nobody knows what it is', PIP_FAKE_TITLE: 'Green and still', PIP_FAKE_TEXT: 'I am green.\nI do not move.\n\nAnswer: the stone', PIP_DUMP: dump });
  const s = t.read();
  assert.match(out, /✍️ {2}wrote a riddle: "Green and still"/);
  assert.equal(s.writings.length, 1);
  assert.deepEqual([s.writings[0].title, s.writings[0].form, s.writings[0].kind, s.writings[0].why], ['Green and still', 'riddle', 'a riddle', 'nobody knows what it is']);
  const e = s.log.at(-1);
  assert.deepEqual([e.action, e.as, e.name, e.form, e.writing], ['do', 'write', 'Green and still', 'riddle', s.writings[0].id]);
  assert.match(e.what, /^write a riddle: "Green and still"$/);
  assert.equal(s.forms.write.riddle.n, 1, 'the form is counted');
  assert.ok(s.did.write, 'and when he last wrote');
  assert.equal(s.ever.write, 1);
  assert.match(fs.readFileSync(`${dump}.maker`, 'utf8'), /I AM WRITING THIS NOW\na riddle about the green stone[\s\S]*THE FORM IT TAKES\nA RIDDLE/);
  const prompt = fs.readFileSync(dump, 'utf8');
  const listed = prompt.split('\n').filter((l) => /^- [a-z_]+: /.test(l) && MOVES.some((m) => l.startsWith(`- ${m.name}: `)));
  assert.ok(listed.length >= SHORT_MENU && listed.length <= SHORT_MAX, `his list is short (${listed.length} moves)`);
  assert.equal(s.menu.n, 1);
  assert.ok(s.menu.last.write === 1);
}
{
  // a drawing in a form: the maker is told how a comic is done, and the drawing keeps its form
  const t = world();
  const dump = path.join(t.work, 'dump');
  const out = t.run({ PIP_FAKE_MOVE: 'draw', PIP_FAKE_FORM: 'comic', PIP_FAKE_WHAT: 'my day', PIP_DUMP: dump });
  const s = t.read();
  assert.match(out, /🧩 the form it takes: a comic of my day in 4 panels/);
  assert.match(fs.readFileSync(`${dump}.maker`, 'utf8'), /THE FORM IT TAKES THIS TIME\nA COMIC: four panels/);
  assert.equal(s.log.at(-1).form, 'comic');
  assert.equal(s.art.at(-1).form, 'comic');
  assert.equal(s.forms.draw.comic.n, 1);
  // a plain drawing has none
  const t2 = world();
  t2.run({ PIP_FAKE_MOVE: 'draw', PIP_FAKE_WHAT: 'the pond at dusk' });
  assert.equal(t2.read().log.at(-1).form, undefined);
  assert.equal(t2.read().forms, undefined);
}
{
  // the night: he plans tomorrow from his week. The morning takes the plan over.
  const t = world();
  const dump = path.join(t.work, 'dump');
  const out = t.run({ PIP_AWAKE: '', PIP_NIGHT: '1', PIP_DUMP: dump });
  let s = t.read();
  assert.match(out, /🗓️ {2}planned tomorrow from his week: /);
  assert.equal(s.tomorrow.items.length, 3);
  const fresh = s.tomorrow.items.find((i) => i.fresh);
  assert.ok(fresh && fresh.moves.length, 'one goal is for a kind of thing he has not touched for a week');
  assert.match(fs.readFileSync(`${dump}.plan`, 'utf8'), /BEFORE I SLEEP I LOOK BACK AT MY WEEK[\s\S]*WHAT I HAVE NOT TOUCHED FOR A WEEK OR MORE/);
  assert.ok(s.memories.some((m) => /Before I slept I looked back at my week/.test(m.text)));
  t.write((st) => { st.intent.day = '2000-01-01'; st.last.sleeping = false; st.plan.queue = []; });
  const out2 = t.run({ PIP_NIGHT: '0', PIP_FAKE_MOVE: 'quiet' });
  s = t.read();
  assert.match(out2, /🌅 goals for today \(planned last night\)/);
  assert.equal(s.tomorrow, undefined);
  assert.equal(s.intent.night, true);
  assert.ok(s.intent.items.some((i) => i.fresh === fresh.fresh), 'the fresh goal is one of today\'s goals');
  // no night plan: the morning makes one itself
  const t3 = world((st) => { st.intent.day = '2000-01-01'; });
  const out3 = t3.run({ PIP_NIGHT: '0', PIP_FAKE_MOVE: 'quiet' });
  assert.match(out3, /🌅 goals for today \(from his week\)/);
  assert.ok(t3.read().intent.items.some((i) => i.fresh));
}
console.log('ways: ok');
