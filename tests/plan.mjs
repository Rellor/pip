// The plan Bas and Pip agreed on, checked piece by piece: he decides his own day, quiet time is real, his pace follows
// his mood. (More pieces of the plan are checked in the tests of their own parts.)
process.env.PIP_ONE_WORDING = '1'; // (the game's fixed lines take turns in wording, wording.js: here always the first)
import assert from 'node:assert/strict';
delete process.env.PIP_NO_OUT;
const { byName } = await import('../moves.js');
const { toAnswer } = await import('../brain.js');
const { paceMin, PACE } = await import('../pace.js');
const { kindOf, ensureBody } = await import('../body.js');

const ok = (name) => console.log(`ok  ${name}`);
const now = Date.parse('2026-11-27T11:00:00Z');
const fresh = (more = {}) => { const s = { energy: 8, fullness: 8, joy: 5, calm: 5, wonder: 5, boredom: 4, loneliness: 4, emo: { excited: 0 }, decor: [], stored: [], log: [], outings: [], curious: { sparks: [], interests: [] }, ...more }; ensureBody(s, now); return s; };

// ---- quiet time is a real move of its own
{
  const s = fresh();
  assert.equal(Boolean(byName('quiet').when(s, now)), true);
  assert.equal(kindOf('quiet'), 'quiet');
  const a = toAnswer({ moves: [{ move: 'quiet', details: { where: 'by the window', what: 'watch the rain run down the glass' } }], reason: 'r', mood: 'calm' });
  assert.deepEqual([a.steps[0].action, a.steps[0].as, a.steps[0].details.what], ['do', 'quiet', 'watch the rain run down the glass']);
  assert.ok(byName('quiet').score(fresh({ calm: 3, energy: 4 }), now) > byName('quiet').score(s, now) + 1, 'restless and tired: quiet pulls more');
  const just = fresh(); just.recent.moves = [{ move: 'quiet', kind: 'quiet' }];
  assert.ok(byName('quiet').score(just, now) < byName('quiet').score(s, now), 'not one quiet moment after the other');
}
ok('quiet time is a real move: it pulls when he is restless or tired, and not twice in a row');

// ---- his pace follows his mood
{
  assert.equal(paceMin(fresh()), PACE.steady);
  assert.equal(paceMin(fresh({ emo: { excited: 6 } })), PACE.quick, 'excited: he thinks again sooner');
  assert.equal(paceMin(fresh({ plan: { queue: [{ action: 'go_out' }] } })), PACE.quick, 'in the middle of a plan too');
  assert.equal(paceMin(fresh({ energy: 2 })), PACE.slow, 'tired: later');
  const q = fresh(); q.recent.moves = [{ move: 'quiet', kind: 'quiet' }];
  assert.equal(paceMin(q), PACE.slow, 'after a quiet moment: later');
  assert.ok(PACE.quick < PACE.steady && PACE.steady < PACE.slow);
  assert.equal(paceMin(fresh(), 16), 16, 'a slower loop slows all of it');
}
ok('his pace follows his mood: sooner when excited or mid-plan, later when tired or quiet');

// ---- no money, easy food, a nap anywhere
{
  const { buy, canTake, shopLine } = await import('../shop.js');
  const { fallbackSteps } = await import('../autopilot.js');
  const { startOuting, outingTick } = await import('../world.js');
  const { passTime } = await import('../feelings.js');
  const { CHANGES } = await import('../changes.js');
  const s = fresh({ pantry: [], tools: [], garden: { seeds: [], beds: [] }, weather: { kind: 'clear', temp: 8 } });
  assert.equal(Boolean(byName('buy').when(s, now)), true, 'no coins needed to go to the store');
  assert.match(byName('buy').line(s, now), /nothing costs anything/);
  assert.ok(buy(s, 'bread', now).bought && canTake(s, now) && !/coin/.test(JSON.stringify(s)));
  // hungry: he just eats. There is always food, also with an empty pantry (Bas: "just let him eat")
  const hungry = fresh({ fullness: 3, pantry: [] });
  assert.equal(Boolean(byName('eat').when(hungry, now)), true, 'eating is offered with an empty pantry');
  assert.match(byName('eat').line(hungry, now), /whatever I feel like/);
  assert.equal(fallbackSteps(hungry, [{ name: 'eat' }, { name: 'buy' }], now)[0].action, 'eat');
  assert.equal(Boolean(byName('eat').when(fresh({ fullness: 9, pantry: [] }), now)), false, 'not with a full belly');
  { // he ate a few small things in a row and is still hungry: eating is still offered (it was hidden as a repeated move)
    const { availableMoves } = await import('../moves.js');
    const again = fresh({ fullness: 1.5, pantry: [], recent: { moves: Array.from({ length: 8 }, () => ({ move: 'eat', kind: 'body' })), moods: [] } });
    for (let i = 0; i < 20; i++) assert.ok(availableMoves(again, { now: now + i }).some((m) => m.name === 'eat'), 'eat is offered when hungry');
  }
  // a full belly lasts most of a day
  const t = fresh({ fullness: 9, feelAt: new Date(now - 6 * 3_600_000).toISOString() });
  passTime(t, now);
  assert.ok(t.fullness > 4.5, `six hours later: ${t.fullness}`);
  // a nap outside gives him his energy back
  const n = fresh({ energy: 4, weather: { kind: 'clear', temp: 8 } });
  assert.ok(startOuting(n, { place: 'the pond in the park', what: 'take a nap on the bench' }, now).ok);
  assert.equal(n.where.thing, 'nap');
  const back = outingTick(n, Date.parse(n.where.homeAt) + 60_000);
  assert.ok(back.home && /nap|slept/i.test(back.outing.did) && n.energy >= 6.5, `${back.outing.did} (${n.energy})`);
  // the one-time change takes the coins away
  const old = fresh({ coins: 13, bought: [{ item: 'clay', price: 3, at: new Date(now).toISOString() }] });
  const said = CHANGES.find((c) => c.id === '2026-11-28 no money, and my house is my workshop').run(old, new Date(now).toISOString());
  assert.ok(old.coins === undefined && old.bought[0].price === undefined);
  assert.match(said, /Money is gone from my world.*My house is my workshop now.*rest anywhere/s);
}
ok('no money: he takes what he needs at the store, a full belly lasts, and he can nap anywhere');

// ---- his one big dream, and joy in getting better
{
  const { nameDream, dreamStep, endDream, dreamLines, bigDream } = await import('../dream.js');
  const { makePlaything, playJob, playDone } = await import('../play.js');
  const s = fresh();
  assert.equal(Boolean(byName('dream').when(s, now)), true);
  assert.match(nameDream(s, 'a real telescope on my own tower', 'yes', now).failed, /needs a why/);
  const d = nameDream(s, 'a real telescope on my own tower', 'The night sky keeps pulling at me and I want to see it properly.', now).dream;
  assert.ok(d && bigDream(s) === d);
  assert.match(nameDream(s, 'a boat as big as the pond', 'because it would be funny to try', now).failed, /One at a time/);
  assert.equal(Boolean(byName('dream').when(s, now)), false);
  assert.match(dreamLines(s, now)[0], /^MY BIG DREAM \(since today\): a real telescope on my own tower\. Because: The night sky.*I have not done anything for it yet\. It stays in front of me/);
  assert.equal(Boolean(byName('dream_step').when(s, now)), true);
  dreamStep(s, 'paced out where the tower could stand on my field', now);
  assert.match(dreamLines(s, now + 3 * 86_400_000)[0], /\(for 3 days now\).*The last thing I did for it: paced out where the tower could stand/);
  const a = toAnswer({ moves: [{ move: 'end_dream', details: { how: 'reached', why: 'The tower stands and I saw the rings of Saturn.' } }], reason: 'r', mood: 'happy' });
  assert.deepEqual([a.steps[0].as, a.steps[0].details.how], ['end_dream', 'reached']);
  const e = endDream(s, 'reached', 'The tower stands and I saw the rings of Saturn.', now + 30 * 86_400_000).dream;
  assert.ok(e.ended === 'reached' && s.bigDream === null && s.pastDreams.length === 1);
  assert.equal(Boolean(byName('dream').when(s, now)), true, 'after it he may name a new one, himself');
  // getting better at something feels good
  const t = fresh();
  const bike = makePlaything(t, { name: 'bike', parts: [{ shape: 'box', size: [1, 0.5, 0.3], pos: [0, 0.4, 0], rot: [0, 0, 0], color: '#c04030' }] }, now).thing;
  const runs = Array.from({ length: 8 }, () => playDone(t, playJob(bike), () => 0.2));
  assert.deepEqual(runs.map((r) => r.better ?? '-'), ['-', '-', 'getting the hang of it', '-', '-', '-', '-', 'good at it']);
  assert.match(runs[2].did, /I am getting the hang of it now\. I can tell\./);
}
ok('his big dream stays in front of him until he reaches it or lets it go; getting better is a joy of its own');

// ---- why he made it, what he thinks of it, and taking things apart
{
  const { findMade, setView, takeApart, takeable } = await import('../views.js');
  const { applyMade } = await import('../maker.js');
  const { brainPrompt } = await import('../brain.js');
  const { showInMuseum } = await import('../museum.js');
  const part = [{ shape: 'box', size: [0.3, 0.3, 0.3], pos: [0, 0.15, 0], rot: [0, 0, 0], color: '#a67' }];
  // his real reason stays; what the maker wrote about the making is a note beside it
  const made = applyMade({ action: 'draw', details: { what: 'a map of the night sky', why: 'I want to see where Orion stands above my field.' } }, { name: 'night map', why: 'I added more shapes because the check said it was too empty.', svg: '<svg/>' });
  assert.deepEqual([made.details.why, made.details.madeNote], ['I want to see where Orion stands above my field.', 'I added more shapes because the check said it was too empty.']);
  assert.equal(applyMade({ action: 'draw', details: { what: 'x' } }, { name: 'x', why: 'the maker knew why' }).details.why, 'the maker knew why', 'no reason of his own: the maker\'s is used');
  // what he thinks of it is kept with the thing, and he may change his mind
  const s = fresh({ art: [{ id: 'a1', name: 'night map', why: 'to see Orion', file: 'made/a1.svg' }], apps: [{ name: 'jumping_frog', title: 'Jumping Frog' }], decor: [{ id: 'd1', name: 'pendulum clock', why: 'for my hobby', parts: part, createdAt: new Date(now).toISOString() }], stored: [], museum: [], playthings: [] });
  assert.deepEqual([findMade(s, 'the night map').kind, findMade(s, 'Jumping Frog').kind, findMade(s, 'my pendulum clock').kind, findMade(s, 'a boat')], ['drawing', 'program', 'thing', null]);
  assert.equal(setView(s, 'night map', 'ok', now), null, 'a real sentence, or nothing');
  setView(s, 'night map', 'Orion came out lopsided. I like him better that way.', now);
  setView(s, 'night map', 'Seen again: the sky is too tidy. Real skies are messier.', now + 86_400_000);
  assert.deepEqual([s.art[0].thinks, s.art[0].views.length], ['Seen again: the sky is too tidy. Real skies are messier.', 2]);
  setView(s, 'pendulum clock', 'It ticks unevenly, which is the only honest thing about it.', now);
  showInMuseum(s, 'pendulum clock', 'It is my first clock.', now);
  assert.equal(s.museum[0].thinks, 'It ticks unevenly, which is the only honest thing about it.', 'what he thought goes with it to his museum');
  // his prompt asks him: right after making it, and when he sees it again
  const ctx = { soul: 'x', now: 'noon', doing: [], events: [], moves: [{ name: 'do', line: 'x' }], feelings: [], memories: [], projects: [], goals: [], room: [], fresh: [], lessons: [], messages: [], skills: '' };
  assert.match(brainPrompt({ ...ctx, ownWork: { name: 'night map', what: 'drawing', how: 'draw a new version', why: 'to see Orion' } }), /HOW MY DRAWING TURNED OUT.*I made it because: to see Orion\..*honestly think of it in own_view/s);
  assert.match(brainPrompt({ ...ctx, ownWork: { name: 'pendulum clock', what: 'thing', again: 'in my museum', why: 'for my hobby', thought: 'It ticks unevenly.' } }), /I SAW MY THING AGAIN \(in my museum\): "pendulum clock"\. I made it because: for my hobby\. What I thought of it before: "It ticks unevenly\."\s+What do I think of it now\?/);
  assert.equal(toAnswer({ moves: [{ move: 'quiet', details: {} }], reason: 'r', mood: 'calm', own_view: 'Too tidy. I would smudge it.' }).own_view, 'Too tidy. I would smudge it.');
  // taking apart: with a reason, really gone, and a record stays
  assert.match(takeApart(s, 'pendulum clock', '', now).failed, /without a reason/);
  assert.match(takeApart(s, 'a golden throne', 'it annoys me', now).failed, /no thing called/);
  const g = takeApart(s, 'pendulum clock', 'It never kept time and I am tired of pretending it does.', now).gone;
  assert.deepEqual([g.name, g.from, g.why, g.thinks, s.museum.length, s.gone.length], ['pendulum clock', 'museum', 'for my hobby', 'It ticks unevenly, which is the only honest thing about it.', 0, 1]);
  assert.ok(g.parts.length && g.said.startsWith('It never kept time'));
  assert.equal(Boolean(byName('take_apart').when(fresh({ decor: [{ id: 'x', name: 'stool', parts: part }] }), now)), true);
  assert.equal(takeable(fresh({ decor: [{ id: 'p', name: 'photo', image: 'photos/p.jpg' }, { id: 'o', name: 'tower', kind: 'outside', parts: part }] })).length, 0, 'not a picture, and not what stands outside');
}
ok('every thing keeps why he made it and what he thinks of it; he may take it apart, and a record stays');

// ---- a drawing and a thing with the same name: what he says about the thing stays with the thing
{
  const { setView, findMade } = await import('../views.js');
  const s = { art: [{ id: 'a1', name: 'Pendulum clock', file: 'made/a1.svg' }], decor: [{ id: 'd1', name: 'pendulum clock', parts: [{}] }] };
  assert.equal(setView(s, 'pendulum clock', 'It runs slow. I like that.', now, 'thing').kind, 'thing');
  assert.equal(s.decor[0].thinks, 'It runs slow. I like that.');
  assert.equal(s.art[0].thinks, undefined);
  assert.equal(setView(s, 'pendulum clock', 'The lines are too thick.', now, 'drawing').kind, 'drawing');
  assert.equal(findMade(s, 'pendulum clock', 'program').kind, 'drawing', 'a kind he has none of: the first one found');
}
ok('a drawing and a thing with the same name each keep their own view');

// ---- what he thinks of a thing is there the moment it is made; older things he catches up on
{
  const { makerPrompt, applyMade, FORMATS, THINKS_LINE } = await import('../maker.js');
  const { unviewed, setView } = await import('../views.js');
  const { brainPrompt } = await import('../brain.js');
  for (const k of ['decorate', 'draw', 'make_app', 'record_song', 'make_clothes', 'plaything', 'make_site']) assert.match(FORMATS[k], /"thinks"/, k);
  assert.ok(makerPrompt({ soul: 'I am Pip.', step: { action: 'decorate', details: { what: 'a lamp' } }, rules: '' }).includes(THINKS_LINE));
  assert.ok(!makerPrompt({ soul: 'I am Pip.', step: { action: 'extend_thing', details: { name: 'a lamp' } }, rules: '' }).includes(THINKS_LINE));
  assert.equal(applyMade({ action: 'decorate', details: { what: 'a lamp', why: 'my desk is dark' } }, { name: 'desk lamp', parts: [], thinks: 'Crooked. It works.' }).details.thinks, 'Crooked. It works.');
  const s = { art: [{ id: 'a1', name: 'Clock', at: '2026-11-20T10:00:00Z' }], decor: [{ id: 'd1', name: 'clock', parts: [{}], createdAt: '2026-11-22T10:00:00Z' }, { id: 'd2', name: 'bowl', parts: [{}], createdAt: '2026-11-21T10:00:00Z', thinks: 'Round.' }, { id: 'p', name: 'photo', image: 'x.jpg' }], apps: [], stored: [], museum: [], playthings: [] };
  assert.deepEqual(unviewed(s).map((u) => [u.kind, u.item.name]), [['thing', 'clock'], ['drawing', 'Clock']], 'newest first, not the one he spoke about, not a photo');
  setView(s, 'clock', 'It ticks too loud.', now, 'thing');
  assert.deepEqual(unviewed(s).map((u) => u.kind), ['drawing']);
  const p = brainPrompt({ soul: 'x', now: 'now', feelings: [], doing: [], events: [], messages: [], memories: [], projects: [], moves: [], unviewed: [{ name: 'Clock', what: 'drawing', why: 'to see the gears' }] });
  assert.match(p, /THINGS I MADE AND NEVER SAID WHAT I THINK OF\n- my drawing "Clock" \(I made it because: to see the gears\)/);
  assert.deepEqual(toAnswer({ moves: [{ move: 'quiet', details: {} }], reason: 'r', mood: 'calm', own_views: [{ name: 'Clock', says: 'The gears are wrong. I like it anyway.' }, { name: 'x', says: 'no' }] }).own_views, [{ name: 'Clock', says: 'The gears are wrong. I like it anyway.' }]);
}
ok('what he thinks of a thing comes with the making; older things he catches up on, three at a time');

// ---- what he is free to do all day stays on his list: going out and quiet time never drop off it
{
  const { availableMoves, byName: bn } = await import('../moves.js');
  const { goLine } = await import('../world.js');
  const { checkup } = await import('../checkup.js');
  const busy = fresh({ recent: { moves: Array.from({ length: 12 }, (_, i) => ({ move: i % 2 ? 'go_out' : 'quiet', kind: i % 2 ? 'out' : 'quiet' })), moods: [] }, today: { done: { go_out: 6, quiet: 7, do: 3 } }, weather: { kind: 'clear', temp: 8 } });
  for (let i = 0; i < 25; i++) { const names = availableMoves(busy, { now: now + i }).map((m) => m.name); assert.ok(names.includes('go_out') && names.includes('quiet'), names.join()); }
  assert.ok(['pond', 'field', 'square', 'library', 'museum', 'green stone', 'doorstep'].every((w) => goLine(busy, now).includes(w)) && goLine(busy, now).length <= 175, goLine(busy, now)); // every place he can go to is named, in a short line
  // wanting quiet all evening is no circle, and quiet time is no pretending
  const calm = fresh({ thoughts: Array.from({ length: 14 }, (_, i) => ({ at: new Date(now - (14 - i) * 600_000).toISOString(), text: ['My hands are quiet and I have made enough for today.', 'A quiet evening. The pond can wait.', 'I want a quiet walk before dark.', 'Quiet is what I am after, not another shelf.'][i % 4], action: 'do' })), today: { done: { do: 14, eat: 2, quiet: 14 } }, log: Array.from({ length: 14 }, (_, i) => ({ at: new Date(now - (14 - i) * 600_000).toISOString(), action: 'do', as: 'quiet', what: 'sit by the window' })) });
  const items = Object.fromEntries(checkup(calm, {}, now).items.map((x) => [x.id, x.ok]));
  assert.equal(items.circling, true);
  assert.equal(items.pretend, true);
}
ok('going out and quiet time never drop off his list; choosing quiet is no error');

// ---- his big dream and a wish for his world are two moves with two names (they shared one, and his dream became a wish)
{
  const names = (await import('../moves.js')).MOVES.map((m) => m.name);
  assert.equal(names.filter((n) => n === 'dream').length, 1);
  assert.ok(names.includes('wish_world'));
  const big = toAnswer({ moves: [{ move: 'dream', details: { what: 'Build a mechanical room that mirrors the real night sky', why: 'I want to bring the stars down where I can watch them move.' } }], reason: 'r', mood: 'calm' });
  assert.deepEqual([big.steps[0].as, big.steps[0].details.dream, big.asks_add.length], ['dream', 'Build a mechanical room that mirrors the real night sky', 0]);
  const wish = toAnswer({ moves: [{ move: 'wish_world', details: { what: 'a lighthouse', why: 'to see far' } }], reason: 'r', mood: 'calm' });
  assert.deepEqual([wish.steps[0].as, wish.asks_add[0].item], ['wish_world', 'Dream: a lighthouse']);
  const { CHANGES } = await import('../changes.js');
  const s = { asks: [{ id: 'a1', item: 'Dream: Build a mechanical room that mirrors the real night sky', why: 'I want to bring the stars down where I can watch them move day and night.', since: '2026-11-29T19:48:16.773Z', status: 'open', big: true }] };
  assert.match(CHANGES.find((c) => c.id === '2026-11-30 the dream I named is my dream').run(s, '2026-11-30T08:00:00Z'), /my one big dream, and now it is/);
  assert.equal(s.bigDream.text, 'Build a mechanical room that mirrors the real night sky');
  assert.equal(s.asks[0].status, 'open', 'the wish stays');
}
ok('his big dream and a wish for his world no longer share a name; the dream he named is his dream');
