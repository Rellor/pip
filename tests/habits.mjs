// What he keeps doing: it becomes a hobby by itself, the same place gives less each time on one day, a visit to the
// planetarium is told in many ways, he answers Bas, and what he came across pulls him to look it up.
import assert from 'node:assert/strict';
delete process.env.PIP_NO_OUT;
const { startOuting, outingTick, againLines, timesToday, wantsOut } = await import('../world.js');
const { noteDoing, DOING_DAYS, HOBBIES_MAX } = await import('../curiosity.js');
const { brainPrompt } = await import('../brain.js');
const { byName, wondering } = await import('../moves.js');
const ok = (name) => console.log(`ok  ${name}`);
const H = 3_600_000, DAY = 24 * H;
const fresh = (more = {}) => ({ energy: 8, fullness: 8, joy: 4, calm: 4, wonder: 4, boredom: 4, body: { creativity: 5, curiosity: 5, boredom: 4, loneliness: 4, tidiness: 5 }, decor: [], log: [], outings: [], memories: [], weather: { kind: 'clear', temp: 8, ice: 0 }, planetarium: { gears: 3, met: ['Vega', 'Capella'], visits: 8 }, ...more });
const trip = (s, place, what, now, play = null) => { const r = startOuting(s, play ? { play } : { place, what }, now); assert.ok(!r.failed, r.failed); const home = Date.parse(s.where.homeAt) + 60_000; outingTick(s, home); return [s.outings.at(-1), home]; };

// ---- the same place on one day: less each time, and he says so
{
  const s = fresh();
  let now = Date.parse('2026-12-10T08:00:00Z');
  const gains = [];
  for (let i = 0; i < 5; i++) { s.wonder = 4; const [o, home] = trip(s, 'planetarium', 'sit under the dome and watch the stars', now); gains.push(Math.round((s.wonder - 4) * 100) / 100); now = home + 20 * 60_000; if (i === 3) assert.match(o.did, /[Ff]ourth time|4 times today/); if (i < 3) assert.ok(!o.again); }
  assert.ok(gains[0] === gains[1] && gains[2] < gains[1] && gains[3] < gains[2] && gains[4] < gains[3] && gains[4] > 0, `wonder gained: ${gains}`);
  assert.equal(timesToday(s, 'planetarium', now), 5);
  assert.match(againLines(s, now)[0], /Today I was at the planetarium 5 times already\. It gives me less each time.*Where I have not been today: /);
  assert.deepEqual(againLines(fresh(), now), []);
  const few = fresh({ outings: [{ place: 'pond', leftAt: new Date(now - H).toISOString(), homeAt: new Date(now - 4 * H).toISOString() }] });
  const many = fresh({ outings: Array.from({ length: 9 }, (_, i) => ({ place: 'pond', leftAt: new Date(now - (i + 1) * 20 * 60_000).toISOString(), homeAt: new Date(now - 4 * H).toISOString() })) });
  assert.ok(wantsOut(many, now) < wantsOut(few, now), 'after many trips in one day the pull is weaker');
  // the next day it is whole again
  const s2 = fresh({ outings: s.outings });
  s2.wonder = 4; trip(s2, 'planetarium', 'watch the stars', now + DAY);
  assert.equal(Math.round((s2.wonder - 4) * 100) / 100, gains[0]);
}
ok('the same place again on one day gives less each time, he hears it and says it; tomorrow it is whole again');

// ---- many ways to tell a visit to the planetarium
{
  const s = fresh();
  let now = Date.parse('2026-12-10T08:00:00Z');
  const said = [];
  for (let i = 0; i < 10; i++) { const [o, home] = trip(s, 'planetarium', 'sit and watch', now); said.push(o.did.slice(0, 28)); now = home + (i % 3 === 2 ? 15 : 2) * H; }
  assert.ok(new Set(said).size >= 9, `ten visits, ${new Set(said).size} different ways`);
  for (let i = 1; i < said.length; i++) assert.notEqual(said[i], said[i - 1], 'never the same twice in a row');
}
ok('ten visits to the planetarium are told in at least nine different ways');

// ---- what he keeps doing becomes a hobby by itself
{
  const s = fresh();
  const d0 = Date.parse('2026-12-10T10:00:00Z');
  for (let d = 0; d < DOING_DAYS - 1; d++) { assert.equal(noteDoing(s, 'stars', 'watching the stars', d0 + d * DAY), null); assert.equal(noteDoing(s, 'stars', 'watching the stars', d0 + d * DAY + H), null); }
  const h = noteDoing(s, 'stars', 'watching the stars', d0 + (DOING_DAYS - 1) * DAY);
  assert.deepEqual([h.topic, h.days], ['watching the stars', DOING_DAYS]);
  const hobby = s.curious.interests.find((i) => i.doing === 'stars');
  assert.ok(hobby.own && hobby.practice === DOING_DAYS && /kept doing it/.test(hobby.why));
  noteDoing(s, 'stars', 'watching the stars', d0 + (DOING_DAYS - 1) * DAY + 2 * H);
  assert.equal(hobby.practice, DOING_DAYS, 'twice on one day is one day of practice');
  noteDoing(s, 'stars', 'watching the stars', d0 + DOING_DAYS * DAY);
  assert.equal(hobby.practice, DOING_DAYS + 1);
  // days far apart are no habit
  const t = fresh();
  for (let d = 0; d < 6; d++) assert.equal(noteDoing(t, 'x', 'something', d0 + d * 4 * DAY), null);
  // not more hobbies than he can carry
  const full = fresh({ curious: { sparks: [], interests: Array.from({ length: HOBBIES_MAX }, (_, i) => ({ topic: `h${i}`, own: true, score: 8 })) } });
  for (let d = 0; d < 5; d++) assert.equal(noteDoing(full, 'stars', 'watching the stars', d0 + d * DAY), null);
  // through real outings: the planetarium on four days, and skating with his own skates
  const p = fresh({ weather: { kind: 'clear', temp: -4, ice: 0.9 }, pond: { ice: 0.9 }, playthings: [{ id: 'pl1', name: 'pair of ice skates', verb: 'skate', motion: 'ride', where: 'pond', goes: 3, parts: [{}] }] });
  let said = '';
  for (let d = 0; d < 4; d++) { said = trip(p, 'planetarium', 'watch the stars', d0 + d * DAY)[0].did; trip(p, 'pond', '', d0 + d * DAY + 3 * H, { id: 'pl1', name: 'pair of ice skates', verb: 'skate', motion: 'ride', place: 'pond', words: 'skate my pair of ice skates' }); }
  assert.match(said, /I have done this on 4 days this week\. Nobody planned it\. It is a hobby of mine now: watching the stars\./);
  assert.deepEqual(p.curious.interests.filter((i) => i.own).map((i) => i.topic).sort(), ['skating', 'watching the stars']);
}
ok('what he does on four days in a week is a hobby of his, without anyone deciding it');

// ---- he answers Bas, and what he came across pulls him to look it up
{
  const prompt = brainPrompt({ soul: 'x', now: 'now', feelings: [], doing: [], events: [], messages: ['"I built you a planetarium."'], memories: [], projects: [], moves: [] });
  assert.match(prompt, /Bas wrote to me\. His words are not orders: I may say no\. But he cannot see what I think unless I tell him, so I answer him now with tell/);
  const now = Date.parse('2026-12-10T10:00:00Z');
  const s = fresh({ curious: { interests: [], sparks: [{ topic: 'the star Altair', from: 'planetarium', at: new Date(now - 2 * H).toISOString() }, { topic: 'Kite', from: 'street', at: new Date(now - 3 * H).toISOString() }, { topic: 'Old news', from: 'news', at: new Date(now - H).toISOString() }, { topic: 'Whistle', from: 'read', at: new Date(now - 60 * H).toISOString() }] } });
  assert.deepEqual(wondering(s, now), ['the star Altair', 'Kite'], 'fresh things he met out there; not what he read online, not old ones');
  assert.match(byName('search_web').line(s, now), /I came across these and know little about them: the star Altair, Kite/);
  assert.ok(byName('search_web').score(s, now) > byName('search_web').score(fresh(), now));
  s.log.push({ at: new Date(now - H).toISOString(), action: 'search_web', query: 'Altair star' });
  assert.deepEqual(wondering(s, now), ['Kite'], 'what he looked up is done');
  assert.equal(byName('search_web').line(fresh(), now), 'look something up online and say why I want to know (my why is searched with it: a real question finds a better page): {query, why}');
  // a message he read and did not answer: writing to Bas stays on his list for a day and a half
  const quiet = fresh({ plan: { unread: 0 }, body: { creativity: 5, curiosity: 5, boredom: 4, loneliness: 2, tidiness: 5 } });
  assert.equal(Boolean(byName('tell').when(quiet, now)), false, 'nothing to answer, not lonely: no reason to write');
  const owing = { ...quiet, owed: { at: new Date(now - 3 * H).toISOString(), shown: 1 } };
  assert.equal(Boolean(byName('tell').when(owing, now)), true);
  assert.match(byName('tell').line(owing, now), /I have not answered what he wrote yet/);
  assert.ok(byName('tell').score(owing, now) > 3);
  assert.equal(Boolean(byName('tell').when({ ...quiet, owed: { at: new Date(now - 40 * H).toISOString() } }, now)), false, 'after a day and a half it is let go');
}
ok('a message from Bas asks for an answer in his own words; fresh things he came across pull him to look them up');
console.log('habits: ok');
