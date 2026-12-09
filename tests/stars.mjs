// The real stars over his world: the catalogue holds together, and the sums put the sky where it is.
import assert from 'node:assert/strict';
const { STARS, LINES, starTime, whereIs, skyNow, brightUp, compass, heightWord, starWords, onDome, apart } = await import('../web/stars.js');
const ok = (name) => console.log(`ok  ${name}`);
const star = (n) => STARS.find((s) => s.name === n);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(2)} should be about ${b}`);

// ---- the catalogue: no star twice, every line joins two stars it knows, and the well-known distances come out
{
  assert.equal(new Set(STARS.map((s) => s.name)).size, STARS.length);
  assert.ok(STARS.length >= 80);
  for (const s of STARS) assert.ok(s.ra >= 0 && s.ra < 24 && s.dec >= -90 && s.dec <= 90 && s.mag > -2 && s.mag < 4 && s.group, s.name);
  for (const [a, b] of LINES) assert.ok(star(a) && star(b), `${a} - ${b}`);
  // distances on the sky that every star atlas gives (degrees)
  const known = [['Dubhe', 'Merak', 5.4], ['Mintaka', 'Alnitak', 2.7], ['Betelgeuse', 'Rigel', 18.6], ['Castor', 'Pollux', 4.5], ['Vega', 'Deneb', 23.8], ['Vega', 'Altair', 34.2], ['Deneb', 'Altair', 38.0],
    ['Arcturus', 'Spica', 32.8], ['Sirius', 'Procyon', 25.7], ['Sirius', 'Betelgeuse', 27.1], ['Aldebaran', 'Alcyone', 13.9], ['Mizar', 'Alkaid', 6.7], ['Schedar', 'Caph', 4.8], ['Polaris', 'Kochab', 16.5], ['Capella', 'Aldebaran', 30.7], ['Regulus', 'Denebola', 24.6]];
  for (const [a, b, deg] of known) near(apart(a, b), deg, 0.6, `${a} to ${b}`);
  // the two "pointers" of the Plough aim at the Pole Star: five times their own distance on
  near(apart('Dubhe', 'Polaris'), 28.7, 1, 'Dubhe to Polaris');
  near(apart('Merak', 'Polaris') - apart('Dubhe', 'Polaris'), apart('Dubhe', 'Merak'), 0.4, 'the pointers lie on one line to the Pole Star');
  // the square of Pegasus is a square, more or less
  for (const [a, b] of [['Markab', 'Scheat'], ['Scheat', 'Alpheratz'], ['Alpheratz', 'Algenib'], ['Algenib', 'Markab']]) assert.ok(apart(a, b) > 12 && apart(a, b) < 17.5, `${a}-${b} ${apart(a, b)}`);
}
ok('the catalogue: every star once, every line between two stars, and the known distances come out');

// ---- the sums: the Pole Star stands still at the height of his latitude, and a star is highest in the south
{
  const lat = 52.505, lon = 4.959;
  for (const iso of ['2026-12-02T22:00:00Z', '2026-06-21T01:00:00Z', '2027-03-10T12:00:00Z']) { const p = whereIs(star('Polaris'), new Date(iso), lat, lon); near(p.alt, lat, 1, `the Pole Star at ${iso}`); assert.ok(p.az < 3 || p.az > 357); }
  // star time at Greenwich at the start of 2000 (noon on 1 January) was 18.697 hours; a star day is 4 minutes shorter than a day
  near(starTime(new Date('2000-01-01T12:00:00Z'), 0), 18.697, 0.01, 'star time at the start of 2000');
  near((starTime(new Date('2026-12-03T22:00:00Z'), lon) - starTime(new Date('2026-12-02T22:00:00Z'), lon) + 24) % 24, 0.0657, 0.001, 'one day later the sky is about four minutes further');
  // when the star time equals a star's right ascension, it stands due south at 90 - latitude + declination
  const sirius = star('Sirius');
  let t = Date.parse('2026-12-02T12:00:00Z');
  while (Math.abs(((starTime(new Date(t), lon) - sirius.ra + 36) % 24) - 12) > 0.002) t += 20_000;
  const top = whereIs(sirius, new Date(t), lat, lon);
  near(top.alt, 90 - lat + sirius.dec, 0.2, 'Sirius at its highest');
  near(top.az, 180, 1, 'Sirius at its highest stands in the south');
  // six hours earlier it was in the east and below or near the horizon
  const rise = whereIs(sirius, new Date(t - 6 * 3_600_000), lat, lon);
  assert.ok(rise.az > 80 && rise.az < 130 && rise.alt < 5, JSON.stringify(rise));
  // what never sets here, and what never rises
  for (const n of ['Dubhe', 'Polaris', 'Capella', 'Schedar']) for (let h = 0; h < 24; h += 3) assert.ok(whereIs(star(n), new Date(t + h * 3_600_000), lat, lon).alt > 0, `${n} never sets`);
  for (const n of ['Canopus', 'Achernar']) for (let h = 0; h < 24; h += 3) assert.ok(whereIs(star(n), new Date(t + h * 3_600_000), lat, lon).alt < 0, `${n} never rises here`);
}
ok('the sums: the Pole Star stands at his latitude, Sirius peaks in the south, the Plough never sets');

// ---- a real evening: 2 December 2026, 22:00 in Purmerend. Orion is up in the south-east, Vega is low in the north-west, Arcturus is down.
{
  const at = new Date('2026-12-02T21:00:00Z');
  const sky = Object.fromEntries(skyNow(at).map((s) => [s.name, s]));
  assert.ok(sky.Betelgeuse.alt > 20 && sky.Betelgeuse.az > 100 && sky.Betelgeuse.az < 160, JSON.stringify(sky.Betelgeuse));
  assert.ok(sky.Vega.alt > 5 && sky.Vega.alt < 30 && sky.Vega.az > 290 && sky.Vega.az < 340, JSON.stringify(sky.Vega));
  assert.ok(sky.Arcturus.alt < 0 && sky.Capella.alt > 55);
  const up = brightUp(at, 5);
  assert.equal(up.length, 5);
  assert.ok(up.every((s) => s.alt > 6) && up[0].mag <= up[1].mag);
  assert.match(starWords(sky.Capella), /^Capella, (high|almost overhead) in the (east|south-east|north-east)$/);
  assert.deepEqual([compass(0), compass(92), compass(181), compass(271), compass(359)], ['north', 'east', 'south', 'west', 'north']);
  assert.deepEqual([heightWord(80), heightWord(40), heightWord(20), heightWord(8)], ['almost overhead', 'high', 'halfway up', 'low']);
  // on the dome: north is -z, east is +x, up is +y
  const [x, y, z] = onDome({ alt: 0, az: 0 }, 5); near(z, -5, 1e-9, 'north'); near(x, 0, 1e-9, 'north x'); near(y, 0, 1e-9, 'north y');
  near(onDome({ alt: 0, az: 90 }, 5)[0], 5, 1e-9, 'east'); near(onDome({ alt: 90, az: 0 }, 5)[1], 5, 1e-9, 'straight up');
}
ok('a real evening: Orion in the south-east, Vega low in the north-west, the words say where to look');
console.log('stars: ok');

// ---- the planetarium: a place he goes to, with the real sky of that moment in what he tells
{
  delete process.env.PIP_NO_OUT;
  const { startOuting, outingTick, canGo, goOptions, MAX_GEARS } = await import('../world.js');
  const { PLACES, findPlace } = await import('../web/world.js');
  const { TOWN_SPOTS, TOWN_FOR, ROUTES, PLANETARIUM, townBlocked, TOWN_X } = await import('../web/town.js');
  const { CHANGES } = await import('../changes.js');
  assert.ok(PLACES.some((p) => p.key === 'planetarium'));
  assert.equal(findPlace('walk to the planetarium').key, 'planetarium');
  // the building: you can walk in at the door, not through the wall, and not through the star machine
  const X = TOWN_X + PLANETARIUM.x, Z = PLANETARIUM.z;
  assert.equal(townBlocked(X + PLANETARIUM.r, Z, 0.3), false, 'the door is open');
  assert.equal(townBlocked(X - PLANETARIUM.r, Z, 0.3), true);
  assert.equal(townBlocked(X, Z + PLANETARIUM.r, 0.3), true);
  assert.equal(townBlocked(X, Z, 0.3), true, 'the star machine stands in the middle');
  assert.equal(townBlocked(TOWN_X + TOWN_SPOTS.planetarium.x, TOWN_SPOTS.planetarium.z, 0.3), false, 'where he sits is free');
  // his way there goes round the pond, never through it
  const way = [...ROUTES.planetarium.map((k) => TOWN_SPOTS[k]), TOWN_SPOTS[TOWN_FOR.planetarium[0]]];
  for (let i = 1; i < way.length; i++) for (let k = 0; k <= 20; k++) { const x = way[i - 1].x + ((way[i].x - way[i - 1].x) * k) / 20, z = way[i - 1].z + ((way[i].z - way[i - 1].z) * k) / 20; assert.equal(townBlocked(TOWN_X + x, z, 0.2), false, `the way is free at ${x.toFixed(1)}, ${z.toFixed(1)} (leg ${i})`); }
  const s = { energy: 8, fullness: 8, joy: 5, calm: 5, wonder: 5, boredom: 4, body: { creativity: 5, curiosity: 5, boredom: 4, loneliness: 4, tidiness: 5 }, decor: [], log: [], outings: [], memories: [], weather: { kind: 'clear', temp: 8 }, bigDream: { text: 'Build a mechanical room that mirrors the real night sky', why: 'stars', steps: [] }, asks: [{ id: 'a', item: 'Dream: Build a mechanical room that mirrors the real night sky', status: 'open', big: true }, { id: 'b', item: 'Build a little simulation of night sky: something that moves by itself', status: 'open' }, { id: 'c', item: 'toolbox', status: 'open' }], inbox: [] };
  const note = CHANGES.find((c) => c.id === '2026-12-03 a planetarium').run(s, '2026-12-03T08:00:00Z');
  assert.match(note, /Bas built a planetarium for me/);
  assert.deepEqual([s.planetarium.gears, s.asks.map((a) => a.status), s.inbox.length, Boolean(s.bigDream)], [2, ['done', 'done', 'open'], 1, true], 'both asks about the night sky are answered, another ask is left alone; the dream stays his');
  assert.match(note, /what I asked Bas for is answered: "Build a mechanical room that mirrors the real night sky" and "Build a little simulation of night sky: something that moves by itself"/);
  assert.match(s.inbox[0].text, /a night sky that moves by itself/);
  { const eve = Date.parse('2026-12-03T20:00:00Z'); assert.ok(canGo(s, 'planetarium', eve).ok && goOptions(s, eve).some((o) => o.key === 'planetarium'), 'also at nine in the evening, when the stars are out'); }
  let now = Date.parse('2026-12-03T20:00:00Z'); // nine in the evening: Orion is rising, Vega is in the west
  process.env.PIP_AWAKE = '1'; // (visit after visit, into the night: bedtime is not what this is about)
  const go = (what) => { const r = startOuting(s, { place: 'planetarium', what }, now); assert.ok(!r.failed, r.failed); const w = s.where; now = Date.parse(w.homeAt) + 60_000; outingTick(s, now); now += 3_600_000; return [w.thing, s.outings.at(-1).did]; };
  const [t1, d1] = go('sit under the dome and watch the stars turn');
  assert.equal(t1, 'watch');
  assert.match(d1, /dome|planetarium|star machine/);
  const [t2, d2] = go('find one star I do not know yet and learn its name');
  assert.equal(t2, 'find');
  const met = s.planetarium.met[0];
  assert.ok(STARS.some((x) => x.name === met) && d2.includes(met), d2);
  assert.ok(whereIs(star(met), new Date(now - 3_600_000 - 60_000 - 20 * 60_000)).alt > 0, 'the star he found was really up');
  const [t3, d3] = go('work on my star machine: fit one more gear');
  assert.deepEqual([t3, s.planetarium.gears, s.bigDream.steps.length], ['gear', 3, 1]);
  assert.match(d3, /gear number 3/i);
  assert.match(go('fit another gear')[1], /already fitted a gear to my star machine today/);
  assert.equal(s.planetarium.gears, 3, 'one gear a day');
  now += 30 * 3_600_000;
  go('fit a gear');
  assert.equal(s.planetarium.gears, 4);
  s.planetarium.gears = MAX_GEARS; now += 30 * 3_600_000;
  assert.match(go('fit a gear')[1], /all the gears it can hold/);
}
ok('the planetarium: a walk-in building, a way round the pond, and three things to do under the real sky');
// ---- the wanderers: the Moon and the planets, worked out from their orbits, checked against things that really happened
{
  const { wanderers, wanderersNow, moonWords, WANDERERS, LOOKS } = await import('../web/stars.js');
  const at = (iso) => Object.fromEntries(wanderers(new Date(iso)).map((w) => [w.name, w]));
  const R = Math.PI / 180;
  const sep = (a, b) => Math.acos(Math.max(-1, Math.min(1, Math.sin(a.dec * R) * Math.sin(b.dec * R) + Math.cos(a.dec * R) * Math.cos(b.dec * R) * Math.cos((a.ra - b.ra) * 15 * R)))) / R;
  const near = (x, want, by, what) => assert.ok(Math.abs(x - want) <= by, `${what}: ${x.toFixed(4)}, should be ${want} (within ${by})`);
  { const w = at('1990-04-19T00:00:00Z'); // the worked example of the method itself
    near(w.Sun.ra * 15, 26.658, 0.01, 'Sun RA'); near(w.Sun.dec, 11.0084, 0.01, 'Sun Dec'); near(w.Moon.ra * 15, 309.5011, 0.02, 'Moon RA'); near(w.Moon.dec, -19.1032, 0.02, 'Moon Dec'); }
  near(sep(at('2020-12-21T18:20:00Z').Jupiter, at('2020-12-21T18:20:00Z').Saturn), 0.1, 0.05, 'Jupiter and Saturn on 21 December 2020: a tenth of a degree apart');
  near(sep(at('2004-06-08T08:20:00Z').Venus, at('2004-06-08T08:20:00Z').Sun), 0.17, 0.05, 'Venus crossing the Sun in 2004');
  near(sep(at('2012-06-06T01:30:00Z').Venus, at('2012-06-06T01:30:00Z').Sun), 0.15, 0.05, 'Venus crossing the Sun in 2012');
  near(sep(at('2016-05-09T14:57:00Z').Mercury, at('2016-05-09T14:57:00Z').Sun), 0.09, 0.05, 'Mercury crossing the Sun in 2016');
  assert.ok(sep(at('2017-08-21T18:26:00Z').Moon, at('2017-08-21T18:26:00Z').Sun) < 0.5 && at('2017-08-21T18:26:00Z').Moon.lit < 0.001, 'the solar eclipse of 21 August 2017: the Moon in front of the Sun');
  assert.ok(at('2000-01-21T04:44:00Z').Moon.fromSun > 179.4 && at('2000-01-21T04:44:00Z').Moon.lit > 0.999, 'the lunar eclipse of 21 January 2000: the Moon right across from the Sun');
  near(at('2003-08-27T10:00:00Z').Mars.far, 0.3727, 0.001, 'Mars in August 2003: nearer than it had been in sixty thousand years');
  assert.ok(at('2026-12-16T12:00:00Z').Moon.growing && !at('2026-12-30T12:00:00Z').Moon.growing, 'growing before full, shrinking after');
  assert.match(moonWords(at('2026-12-24T01:28:00Z').Moon), /full moon/);
  assert.match(moonWords(at('2026-12-09T00:52:00Z').Moon), /new moon/);
  for (let i = 0; i < 400; i++) { const w = at(new Date(Date.parse('2026-01-01T00:00:00Z') + i * 37 * 3_600_000).toISOString()); assert.ok(w.Mercury.fromSun < 29 && w.Venus.fromSun < 48, 'Mercury and Venus never stray far from the Sun'); for (const n of WANDERERS) assert.ok(Math.abs(w[n].dec) < 30 && w[n].ra >= 0 && w[n].ra < 24 && LOOKS[n], n); }
  const here = wanderersNow(new Date('2026-12-20T20:00:00Z'));
  assert.ok(here.find((w) => w.name === 'Moon').alt > 50 && here.find((w) => w.name === 'Saturn').alt > 25 && here.find((w) => w.name === 'Sun').alt < -30, 'a December evening: the Moon high, Saturn up, the Sun far down');
  ok('the Moon and the planets: where they are is worked out from their orbits, and it matches eclipses, transits and a great conjunction');
}

// ---- the twelfth gear: his star machine carries the Moon and the planets, and he can find and watch them
{
  process.env.PIP_AWAKE = '1';
  const { startOuting, outingTick } = await import('../world.js');
  const s = { energy: 8, fullness: 8, joy: 5, calm: 5, wonder: 5, boredom: 5, loneliness: 5, body: { creativity: 6, curiosity: 5 }, weather: { kind: 'clear', temp: 8 }, tools: [], pantry: [], decor: [], log: [], outings: [], visitors: [], curious: { sparks: [], interests: [] }, planetarium: { since: '2026-12-03T10:00:00Z', gears: 9, met: ['Vega'], visits: 5 } };
  let now = Date.parse('2026-12-17T19:00:00Z');
  const go = (what) => { const r = startOuting(s, { place: 'planetarium', what }, now); assert.ok(!r.failed, r.failed); now = Date.parse(s.where.homeAt) + 60_000; outingTick(s, now); const o = s.outings.at(-1); now += 26 * 3_600_000; return o; };
  const before = [1, 2, 3, 4, 5].map(() => go('sit under the dome and watch').did).join(' ') + go('find a star that is new to me').did;
  assert.ok(!/Moon was on my dome|Jupiter|Saturn|Mars|Venus|Mercury|wanderers/.test(before), `not before the machine is full: ${before}`);
  assert.match(go('fit a gear').did, /2 to go\. With all twelve it can carry the Moon and the planets too/);
  assert.match(go('fit a gear').did, /1 to go/);
  const last = go('fit a gear');
  assert.match(last.did, /twelfth gear.*carries the Moon and the five planets now.*wanderers/);
  assert.ok(s.planetarium.gears === 12 && s.planetarium.fullAt && /Moon and the planets on my dome/.test(last.saw) && s.curious.sparks.some((x) => x.topic === 'Classical planet'));
  assert.match(go('fit a gear').did, /oiled the 12 gears/);
  assert.equal(s.planetarium.gears, 12);
  const finds = Array.from({ length: 12 }, () => go('find a star that is new to me').did);
  assert.ok(finds.some((d) => /^Not a star this time: (the Moon|Saturn|Jupiter|Mars|Venus|Mercury)/.test(d)), finds.join(' | '));
  assert.ok(s.planetarium.met.some((n) => ['Moon', 'Saturn', 'Jupiter', 'Mars', 'Venus', 'Mercury'].includes(n)) && new Set(s.planetarium.met).size === s.planetarium.met.length, 'each one is met once');
  const watched = Array.from({ length: 90 }, () => go('sit under the dome and watch').did);
  assert.ok(watched.some((d) => /The Moon was on my dome: (a|an) /.test(d)) && watched.some((d) => /\b(Saturn|Jupiter|Mars|Venus|Mercury)\b/.test(d)), `the Moon and a planet turn up in what he tells: ${watched.filter((d) => /Moon|Saturn|Jupiter|Mars|Venus/.test(d)).length}`);
  assert.ok(watched.filter((d) => /\b(Moon|Saturn|Jupiter|Mars|Venus|Mercury)\b/.test(d)).length < 60, 'and the stars are still most of it');
  assert.ok(watched.every((d) => d.length < 700 && !/undefined|NaN|null/.test(d)));
  delete process.env.PIP_AWAKE;
  ok('with all twelve gears his star machine carries the Moon and the planets: he is told before, sees it happen, finds them and watches them');
}
console.log('planetarium: ok');
