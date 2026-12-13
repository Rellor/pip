// The weather of his world, written by him: rules, the pond that follows the cold, and skates that need ice.
import assert from 'node:assert/strict';
delete process.env.PIP_NO_OUT;
const { cleanProgram, weatherBy, stepPond, iceHolds, iceWord, needsIce, needsWater, forecast, forecastText, ruleText, codeWeather, ownWeatherNow, weatherLines, weatherPrompt, fakeWeather, CODES_PER_DAY, ICE_HOLDS } = await import('../weather.js');
const { byName, cannotPlay } = await import('../moves.js');
const { toAnswer } = await import('../brain.js');
const { isFrozen } = await import('../web/world.js');
const { playDone } = await import('../play.js');
const { CHANGES } = await import('../changes.js');

const ok = (name) => console.log(`ok  ${name}`);
const jan = Date.parse('2027-01-12T11:00:00Z'), jul = Date.parse('2027-07-12T11:00:00Z');
const H = 3_600_000;

// ---- his rules are made safe, and read back in plain words
{
  const c = cleanProgram({ name: 'Winter first', rules: [{ months: [12, 1, 2, 99], hours: [22, 6], weather: 'Frost', chance: 250 }, { weather: 'sunny', temp: 18 }, { weather: 'lava' }, 'nonsense', { months: [7], weather: 'thunderstorm', temp: [30, 22], chance: 0 }] });
  assert.deepEqual(c.program.rules, [{ months: [1, 2, 12], hours: [22, 6], weather: 'clear', temp: [-6, -1], chance: 100 }, { weather: 'clear', temp: [18, 18], chance: 100 }, { months: [7], weather: 'storm', temp: [22, 30], chance: 1 }]);
  assert.equal(ruleText(c.program.rules[0]), 'In January, February, December, from 22:00 to 6:00: clear, -6 to -1°, always');
  assert.match(cleanProgram({ rules: [{ weather: 'lava' }] }).failed, /no rule the game can read/);
  assert.equal(cleanProgram({ rules: Array.from({ length: 30 }, () => ({ weather: 'rain', chance: 10 })) }).program.rules.length, 12);
}
ok('his rules: only what the game understands stays, and they read back in plain words');

// ---- the same moment always has the same weather; rules are read from the top
{
  const p = { ...cleanProgram({ rules: [{ months: [1], weather: 'snow', temp: [-5, -2], chance: 100 }, { weather: 'rain', chance: 100 }] }).program, madeAt: 'x' };
  const a = weatherBy(p, jan), b = weatherBy(p, jan + 20 * 60_000);
  assert.deepEqual([a.kind, a.temp, a.own, a.rule], [b.kind, b.temp, true, 0]);
  assert.ok(a.kind === 'snow' && a.temp <= -2 && a.temp >= -5);
  assert.equal(weatherBy(p, jul).kind, 'rain', 'not January: the next rule');
  const night = { ...cleanProgram({ rules: [{ hours: [22, 6], weather: 'fog', chance: 100 }, { weather: 'clear', chance: 100 }] }).program, madeAt: 'x' };
  assert.equal(weatherBy(night, Date.parse('2027-01-12T23:30:00Z')).kind, 'fog'); // 00:30 in Amsterdam
  assert.equal(weatherBy(night, Date.parse('2027-01-12T11:00:00Z')).kind, 'clear');
  const none = weatherBy({ rules: [{ months: [3], weather: 'storm', chance: 100 }], madeAt: 'x' }, jul);
  assert.ok(['clear', 'cloudy'].includes(none.kind) && none.rule === -1 && none.temp > 12, 'no rule fits: a day like the season');
  const half = { ...cleanProgram({ rules: [{ weather: 'snow', chance: 50 }, { weather: 'rain', chance: 100 }] }).program, madeAt: 'x' };
  const kinds = Array.from({ length: 80 }, (_, i) => weatherBy(half, jan + i * 3 * H).kind);
  const snow = kinds.filter((k) => k === 'snow').length;
  assert.ok(snow > 25 && snow < 55 && kinds.every((k) => k === 'snow' || k === 'rain'), `about half snow (${snow} of 80)`);
}
ok('the weather: the same for the same three hours, rules from the top, a chance is a chance');

// ---- the pond follows the cold
{
  const s = { weather: { temp: -4 }, pond: { ice: 0, at: new Date(jan).toISOString() } };
  assert.equal(stepPond(s, jan + 1 * H), null);
  assert.ok(s.pond.ice > 0.2 && !iceHolds(s) && s.weather.ice === s.pond.ice);
  assert.equal(stepPond(s, jan + 3 * H), 'froze');
  assert.ok(iceHolds(s) && isFrozen(s.weather));
  s.weather = { temp: 5 };
  assert.equal(stepPond(s, jan + 4 * H), null, 'thick ice does not go in an hour');
  assert.equal(stepPond(s, jan + 9 * H), 'thawed');
  assert.ok(!isFrozen(s.weather));
  for (let i = 0; i < 20; i++) stepPond(s, jan + (10 + i * 12) * H);
  assert.equal(s.pond.ice, 0);
  assert.deepEqual([0, 0.1, 0.4, 0.7].map(iceWord), ['open water', 'a skin of ice at the edges', 'thin ice that does not hold yet', 'the ice holds']);
  assert.equal(isFrozen({ temp: -2 }), true, 'an old state without ice in it: frost still counts');
  assert.ok(ICE_HOLDS > 0.5);
}
ok('the pond: frost makes ice, thaw melts it, and the page reads it from the weather');

// ---- skates need ice, a boat needs water
{
  const skates = { id: 'p1', name: 'pair of ice skates', verb: 'skate', motion: 'ride', where: 'pond', goes: 0 }, boat = { id: 'p2', name: 'little boat', verb: 'sail', motion: 'float', where: 'pond', goes: 0 }, bike = { id: 'p3', name: 'bike', verb: 'ride', motion: 'ride', where: 'square', goes: 0 };
  assert.deepEqual([skates, boat, bike].map(needsIce), [true, false, false]);
  assert.deepEqual([skates, boat, bike].map(needsWater), [false, true, false]);
  const s = { energy: 8, fullness: 8, joy: 5, calm: 5, wonder: 5, boredom: 4, body: { creativity: 5, boredom: 4, loneliness: 4, tidiness: 5 }, decor: [], log: [], outings: [], playthings: [skates], pond: { ice: 0 }, weather: { kind: 'clear', temp: 6 } };
  assert.match(cannotPlay(s, skates), /not frozen: open water/);
  assert.equal(Boolean(byName('play').when(s, jan)), false, 'only skates, no ice: nothing to go out with');
  s.playthings.push(bike);
  assert.equal(Boolean(byName('play').when(s, jan)), true);
  assert.match(byName('play').line(s, jan), /"bike".*not now: my pair of ice skates \(the pond is not frozen/);
  assert.ok(byName('code_weather').score(s, jan) > 3, 'skates that wait make him want to write the weather');
  s.pond.ice = 0.8;
  assert.equal(cannotPlay(s, skates), null);
  assert.match(cannotPlay(s, boat), /frozen over/);
  assert.match(playDone({ playthings: [skates] }, { id: 'p1', name: 'pair of ice skates', verb: 'skate', motion: 'ride', place: 'pond' }, () => 0, { frozen: true }).did, /ice/);
}
ok('skates need ice that holds, a boat needs open water, and waiting skates pull him to his weather');

// ---- he writes it: the program is kept, the forecast comes back, and it is not rewritten all day
{
  const s = { pond: { ice: 0, at: new Date(jan).toISOString() }, playthings: [{ name: 'pair of ice skates', verb: 'skate', motion: 'ride' }] };
  assert.match(weatherLines(s, jan)[0], /follows the real sky.*code_weather.*open water.*need ice that holds/);
  const a = toAnswer({ moves: [{ move: 'code_weather', details: { what: 'frost at night so the pond holds', why: 'my skates' } }], reason: 'r', mood: 'calm' });
  assert.deepEqual([a.steps[0].action, a.steps[0].as, a.steps[0].details.ask], ['do', 'code_weather', 'frost at night so the pond holds']);
  const p = weatherPrompt({ soul: 'I am Pip.', ask: 'frost at night', why: 'my skates', s, now: jan });
  assert.match(p, /HOW MY WEATHER PROGRAM WORKS[\s\S]*It is January now[\s\S]*My pair of ice skates only work on ice that holds/);
  const w = codeWeather(s, fakeWeather(), jan);
  assert.ok(w.program && s.myWeather.version === 1 && s.myWeather.thinks);
  assert.match(w.said, /I wrote the weather of my world myself: "\(fake\) a proper winter" \(4 rules\)\. What it gives the coming days: \w+: /);
  assert.ok(w.forecast.length === 5 && w.forecast.some((d) => d.iceHolds), `a winter with frost freezes the pond: ${forecastText(w.forecast)}`);
  assert.equal(ownWeatherNow(s, jan), true);
  assert.ok(s.weather.own && Number.isFinite(s.weather.temp));
  assert.match(weatherLines(s, jan)[0], /my own program "\(fake\) a proper winter" \(version 1, 4 rules; I can rewrite it: code_weather\)\. The coming days: /);
  assert.match(weatherPrompt({ soul: 'x', ask: 'warmer', s, now: jan }), /MY PROGRAM AS IT IS NOW/);
  const warm = codeWeather(s, { name: 'Always summer', rules: [{ weather: 'clear', temp: [20, 26], chance: 100 }] }, jan + H);
  assert.match(warm.said, /None of my rules goes below zero, so the pond will never freeze/);
  assert.equal(s.myWeather.version, 2);
  assert.equal(s.pastWeather.length, 1);
  codeWeather(s, fakeWeather(), jan + 2 * H);
  assert.match(codeWeather(s, fakeWeather(), jan + 3 * H).failed, new RegExp(`rewrote my weather ${CODES_PER_DAY} times today`));
  assert.equal(Boolean(byName('code_weather').when({ ...s, body: { creativity: 5 } }, jan + 3 * H)), false);
  const real = toAnswer({ moves: [{ move: 'code_weather', details: { real: true } }], reason: 'r', mood: 'calm' });
  assert.equal(real.steps[0].details.real, true);
  assert.ok(codeWeather(s, { real: true }, jan + 30 * H).real && s.myWeather === null && ownWeatherNow(s, jan) === false);
}
ok('he writes his weather: it is kept, he hears what it gives, and he can go back to the real sky');

// ---- Bas asks him (one time)
{
  const s = { inbox: [] };
  const c = CHANGES.find((x) => x.id === '2026-11-29 the weather can be mine');
  const note = c.run(s, new Date(jan).toISOString());
  assert.match(note, /weather of my world can be mine/);
  assert.match(s.inbox[0].text, /How do you want your weather to be\?/);
  assert.ok(!s.inbox[0].private && s.pond.ice === 0);
}
ok('Bas asks him how he wants his weather');
console.log('weather: ok');
