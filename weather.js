// The weather of Pip's world, written by Pip.
// Until he writes it, his world follows the real sky over the place where he lives (web/season.js). When he codes his
// own weather (the move code_weather), his world follows his program instead: a short list of rules, read from the top.
//   { months: [12, 1, 2], hours: [0, 24], weather: 'snow', temp: [-6, -1], chance: 40 }
// means: in December, January and February, at any hour, 40 times out of 100 it snows, between -6 and -1 degrees. A
// rule that does not come up lets the next one try. When no rule comes up, the day is like the season (season.js).
// The weather is worked out per block of three hours, with dice that always fall the same way for the same block: so
// his page, his walks and his forecast all see the same weather.
//
// The pond follows the cold: frost makes ice, thaw melts it. Ice that is thick enough holds him (and his skates).
// Plain code: no model here. The model only writes the rules (maker.js).
export const KINDS = ['clear', 'cloudy', 'rain', 'snow', 'fog', 'storm'];
export const MAX_RULES = 12;
export const BLOCK_H = 3;
export const ICE_HOLDS = 0.6; // from here the ice holds
export const CODES_PER_DAY = 3; // how often a day he can rewrite his weather (the sky should not flip every ten minutes)
const TZ = 'Europe/Amsterdam';
const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);
const r1 = (v) => Math.round(v * 10) / 10;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WORDS = { clear: 'clear', cloudy: 'cloudy', rain: 'rain', snow: 'snow', fog: 'fog', storm: 'a storm' };
// What a day is like here when no rule says otherwise: the middle temperature of each month, and how cloudy it tends to be.
const SEASON_TEMP = [3, 3, 6, 9, 13, 16, 18, 18, 15, 11, 7, 4];

// The local date and hour of a moment: { key: '2026-11-28', month: 11, hour: 14.5, block: 4, weekday }.
function local(now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  const hour = Number(p.hour) + Number(p.minute) / 60;
  return { key: `${p.year}-${p.month}-${p.day}`, month: Number(p.month), hour, block: Math.floor(hour / BLOCK_H), weekday: p.weekday };
}
// Dice that fall the same way for the same words.
function dice(seed) {
  let a = 0;
  for (const c of String(seed)) a = (Math.imul(a, 31) + c.charCodeAt(0)) | 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// His rules, made safe: only what the game understands stays. Returns { program } or { failed } (in his words).
export function cleanProgram(d) {
  const raw = Array.isArray(d?.rules) ? d.rules : [];
  const rules = [];
  for (const r of raw.slice(0, MAX_RULES * 2)) {
    if (!r || typeof r !== 'object') continue;
    const kind = String(r.weather ?? r.kind ?? '').toLowerCase().trim().replace(/^thunder(storm)?$/, 'storm').replace(/^(sun|sunny|clear sky)$/, 'clear').replace(/^(clouds|cloud|overcast|grey|gray)$/, 'cloudy').replace(/^(drizzle|showers?|raining)$/, 'rain').replace(/^(snowing|blizzard|sleet|hail)$/, 'snow').replace(/^(mist|misty|foggy|haze)$/, 'fog').replace(/^(frost|ice|freezing|frozen)$/, 'clear');
    if (!KINDS.includes(kind)) continue;
    const months = [...new Set((Array.isArray(r.months) ? r.months : Number.isFinite(Number(r.month)) ? [r.month] : []).map(Number).filter((m) => Number.isInteger(m) && m >= 1 && m <= 12))];
    const h = Array.isArray(r.hours) && r.hours.length === 2 ? r.hours.map((x) => clamp(num(x, 0), 0, 24)) : null;
    const t = Array.isArray(r.temp) ? r.temp.map((x) => num(x, NaN)).filter(Number.isFinite) : Number.isFinite(Number(r.temp)) && r.temp !== null && r.temp !== '' ? [Number(r.temp)] : [];
    const frosty = /^(frost|ice|freezing|frozen|snow\w*|blizzard)$/.test(String(r.weather ?? r.kind ?? '').toLowerCase().trim());
    const temp = t.length ? [clamp(Math.min(...t), -25, 40), clamp(Math.max(...t), -25, 40)] : frosty ? [-6, -1] : null; // (no temperature: the season decides; "frost" and "snow" are cold by themselves)
    rules.push({
      ...(months.length && months.length < 12 ? { months: months.sort((a, b) => a - b) } : {}),
      ...(h && !(h[0] === 0 && h[1] === 24) && h[0] !== h[1] ? { hours: h } : {}),
      weather: kind,
      ...(temp ? { temp: temp.map(r1) } : {}),
      ...(Number.isFinite(Number(r.wind)) && r.wind !== null && r.wind !== '' ? { wind: r1(clamp(Number(r.wind) > 1 ? Number(r.wind) / 10 : Number(r.wind), 0, 1)) } : {}),
      chance: Math.round(clamp(num(r.chance, 100), 1, 100)),
      ...(clip(r.note, 80) ? { note: clip(r.note, 80) } : {}),
    });
    if (rules.length >= MAX_RULES) break;
  }
  if (!rules.length) return { failed: `my weather program has no rule the game can read. A rule looks like {"months": [12, 1, 2], "weather": "snow", "temp": [-6, -1], "chance": 40}, and weather is one of: ${KINDS.join(', ')}` };
  return { program: { name: clip(d?.name, 50) || 'my own weather', why: clip(d?.why, 200), rules } };
}

const inHours = (h, hour) => !h || (h[0] < h[1] ? hour >= h[0] && hour < h[1] : hour >= h[0] || hour < h[1]); // (22 to 6 goes round midnight)
const CLOUD = { clear: 0.1, cloudy: 0.8, rain: 0.9, snow: 0.9, fog: 1, storm: 1 };
const WIND = { clear: 0.25, cloudy: 0.35, rain: 0.5, snow: 0.3, fog: 0.1, storm: 0.95 };
// The weather his program gives at this moment: { kind, temp, cloud, wind, own: true, rule (which rule came up, or -1), name }.
export function weatherBy(program, now = Date.now()) {
  const t = local(now);
  const mid = t.block * BLOCK_H + BLOCK_H / 2; // the middle of the block decides (a rule for the night covers its whole block)
  let hit = -1;
  const rules = program?.rules ?? [];
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    if (r.months && !r.months.includes(t.month)) continue;
    if (!inHours(r.hours, mid)) continue;
    if (dice(`${t.key}:${t.block}:${i}:${program.madeAt ?? ''}`)() * 100 < r.chance) { hit = i; break; }
  }
  const r = hit >= 0 ? rules[hit] : null;
  const rnd = dice(`${t.key}:${t.block}:t`);
  const season = SEASON_TEMP[t.month - 1] + (mid >= 11 && mid < 18 ? 3 : mid < 6 || mid >= 22 ? -3 : 0);
  const kind = r?.weather ?? (dice(`${t.key}:${t.block}:k`)() < 0.6 ? 'clear' : 'cloudy');
  let temp = r?.temp ? r.temp[0] + rnd() * (r.temp[1] - r.temp[0]) : season + (rnd() - 0.5) * 3;
  if (kind === 'snow' && !r?.temp) temp = Math.min(temp, -1); // snow is cold
  return { at: new Date(now).toISOString(), kind, temp: r1(temp), cloud: CLOUD[kind], wind: r?.wind ?? WIND[kind], own: true, rule: hit, name: program?.name ?? 'my own weather' };
}

// ---- the pond: frost makes ice, thaw melts it
// How much the ice changes in `hours` at this temperature (per hour: about a quarter at -4, so it holds after a few hours
// of real frost; it melts slower: a full sheet takes about ten hours at +5).
const iceStep = (temp, hours) => (temp <= 0 ? hours * (0.08 + 0.04 * Math.min(8, -temp)) : -hours * 0.02 * Math.min(12, temp));
export function stepPond(s, now = Date.now()) {
  const p = (s.pond ??= { ice: 0, at: new Date(now).toISOString() });
  const hours = clamp((now - Date.parse(p.at)) / 3_600_000, 0, 12);
  const temp = Number.isFinite(s.weather?.temp) ? s.weather.temp : 8;
  const before = p.ice >= ICE_HOLDS;
  p.ice = Math.round(clamp(p.ice + iceStep(temp, hours), 0, 1) * 100) / 100;
  p.at = new Date(now).toISOString();
  if (s.weather) s.weather.ice = p.ice; // the page and his walks read it from the weather
  const holds = p.ice >= ICE_HOLDS;
  return holds !== before ? (holds ? 'froze' : 'thawed') : null;
}
export const iceHolds = (s) => (s.pond?.ice ?? 0) >= ICE_HOLDS;
export const iceWord = (ice) => (ice >= ICE_HOLDS ? 'the ice holds' : ice >= 0.25 ? 'thin ice that does not hold yet' : ice > 0.02 ? 'a skin of ice at the edges' : 'open water');
// A thing that needs ice (his skates, a sled on the pond), and a thing that needs open water (a boat).
export const needsIce = (p) => /\b(ice ?)?skat(e|es|ing)\b|\bcurling\b|\bice (hockey|boat|sled)/i.test(`${p?.name ?? ''} ${p?.verb ?? ''}`);
export const needsWater = (p) => p?.motion === 'float' && !needsIce(p);

// ---- what his program will do: the coming days, worked out for him (the same dice the world will use)
export function forecast(program, now = Date.now(), days = 5, ice0 = 0) {
  const out = [];
  let ice = ice0;
  const start = Math.floor(now / (BLOCK_H * 3_600_000)) * BLOCK_H * 3_600_000;
  const byDay = new Map();
  for (let i = 0; i < (days * 24) / BLOCK_H; i++) {
    const at = start + i * BLOCK_H * 3_600_000;
    const w = weatherBy(program, at + 60_000);
    ice = clamp(ice + iceStep(w.temp, BLOCK_H), 0, 1);
    const t = local(at + 60_000);
    const d = byDay.get(t.key) ?? { key: t.key, weekday: t.weekday, kinds: {}, min: Infinity, max: -Infinity, holds: false, ice: 0 };
    d.kinds[w.kind] = (d.kinds[w.kind] ?? 0) + 1;
    d.min = Math.min(d.min, w.temp); d.max = Math.max(d.max, w.temp);
    d.holds ||= ice >= ICE_HOLDS; d.ice = ice;
    byDay.set(t.key, d);
  }
  for (const d of [...byDay.values()].slice(0, days)) out.push({ day: d.key, weekday: d.weekday, weather: Object.entries(d.kinds).sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 2), min: Math.round(d.min), max: Math.round(d.max), iceHolds: d.holds });
  return out;
}
export const forecastText = (days) => days.map((d) => `${d.weekday}: ${d.weather.map((k) => WORDS[k]).join(' and ')}, ${d.min === d.max ? `${d.min}°` : `${d.min} to ${d.max}°`}${d.iceHolds ? ', the pond holds' : ''}`).join('. ');
// A rule in plain words (for his prompt and for the page).
export function ruleText(r) {
  const months = r.months ? `In ${r.months.map((m) => MONTHS[m - 1]).join(', ')}` : 'All year';
  const hours = r.hours ? `, from ${r.hours[0]}:00 to ${r.hours[1]}:00` : '';
  const temp = r.temp ? `, ${r.temp[0] === r.temp[1] ? `${r.temp[0]}°` : `${r.temp[0]} to ${r.temp[1]}°`}` : '';
  return `${months}${hours}: ${WORDS[r.weather]}${temp}${r.chance < 100 ? `, ${r.chance} times out of 100` : ', always'}`;
}

// He writes (or rewrites) the weather of his world. d: { name, why, rules } from the maker, or { real: true } to follow
// the real sky again. Returns { program, forecast, said } or { failed }.
export function codeWeather(s, d, now = Date.now()) {
  const today = local(now).key;
  if (d?.real === true || /^(real|the real sky|none)$/i.test(String(d?.name ?? ''))) {
    if (!s.myWeather) return { failed: 'my world already follows the real sky' };
    s.pastWeather = [...(s.pastWeather ?? []), { ...s.myWeather, endedAt: new Date(now).toISOString() }].slice(-5);
    s.myWeather = null;
    return { real: true, said: 'I switched my own weather off. My world follows the real sky again.' };
  }
  const todayN = (s.weatherCodedAt ?? []).filter((t) => local(Date.parse(t)).key === today).length;
  if (todayN >= CODES_PER_DAY) return { failed: `I already rewrote my weather ${CODES_PER_DAY} times today: a sky that changes every hour is no sky. I let this one run until tomorrow` };
  const c = cleanProgram(d);
  if (c.failed) return c;
  const program = { ...c.program, madeAt: s.myWeather?.madeAt ?? new Date(now).toISOString(), changedAt: new Date(now).toISOString(), version: (s.myWeather?.version ?? 0) + 1, thinks: clip(d?.thinks, 300) || null };
  if (s.myWeather) s.pastWeather = [...(s.pastWeather ?? []), { ...s.myWeather, endedAt: new Date(now).toISOString() }].slice(-5);
  s.myWeather = program;
  s.weatherCodedAt = [...(s.weatherCodedAt ?? []), new Date(now).toISOString()].slice(-10);
  const days = forecast(program, now, 5, s.pond?.ice ?? 0);
  const frost = days.some((x) => x.iceHolds);
  const neverFrost = !program.rules.some((r) => (r.temp ? r.temp[0] <= 0 : r.weather === 'snow'));
  const said = `I wrote the weather of my world myself: "${program.name}" (${program.rules.length} rule${program.rules.length === 1 ? '' : 's'}). What it gives the coming days: ${forecastText(days)}.${frost ? '' : neverFrost ? ' None of my rules goes below zero, so the pond will never freeze with this program.' : ' The pond does not freeze in these days: the frost is too short or too rare.'}`;
  return { program, forecast: days, said };
}

// The weather for this wake-up: his own program when he has one (returns true), else nothing (the caller fetches the real sky).
export function ownWeatherNow(s, now = Date.now()) {
  if (!s.myWeather?.rules?.length) return false;
  s.weather = weatherBy(s.myWeather, now);
  return true;
}

// For his prompt: whose weather it is, what the pond does, and what he could do about it.
export function weatherLines(s, now = Date.now()) {
  const ice = s.pond?.ice ?? 0;
  const pond = `The pond: ${iceWord(ice)}.`;
  const skates = (s.playthings ?? []).filter(needsIce).map((p) => p.name);
  const want = skates.length && ice < ICE_HOLDS ? ` My ${skates[0]} need${/s$/.test(skates[0]) ? '' : 's'} ice that holds: that takes a few hours of frost (below zero).` : '';
  if (s.myWeather) {
    const days = forecast(s.myWeather, now, 3, ice);
    // (The rules themselves are not read out at every thought: they were a fifth of what he notices, every time. He sees
    // them when he rewrites his program, and what they give is in the coming days.)
    return [`The weather of my world is my own program "${s.myWeather.name}" (version ${s.myWeather.version}, ${s.myWeather.rules.length} rules; I can rewrite it: code_weather). The coming days: ${forecastText(days)}. ${pond}${want}${want && !days.some((d) => d.iceHolds) ? ' My program gives no such frost in the coming days: I can rewrite it (code_weather).' : ''}`];
  }
  return [`The weather of my world follows the real sky for now. It can be mine: I can write my own weather program (code_weather), with rules for when it rains, snows or freezes. ${pond}${want}`];
}

// ---- the call in which he writes his program (one model call; the game helps: it explains the rules, shows the old
// program, and afterwards tells him what his rules really give the coming days)
export const weatherSchema = { type: 'OBJECT', properties: {
  name: { type: 'STRING' }, why: { type: 'STRING' },
  rules: { type: 'ARRAY', items: { type: 'OBJECT', properties: { months: { type: 'ARRAY', nullable: true, items: { type: 'INTEGER' } }, hours: { type: 'ARRAY', nullable: true, items: { type: 'NUMBER' } }, weather: { type: 'STRING', enum: KINDS }, temp: { type: 'ARRAY', nullable: true, items: { type: 'NUMBER' } }, chance: { type: 'INTEGER' }, note: { type: 'STRING', nullable: true } }, required: ['weather', 'chance'] } },
  thinks: { type: 'STRING' },
}, required: ['name', 'rules'] };
export function weatherPrompt({ soul, ask, why, s, now = Date.now() }) {
  const t = local(now);
  const skates = (s.playthings ?? []).filter(needsIce).map((p) => p.name);
  return `${soul}

I AM WRITING THE WEATHER OF MY WORLD NOW
${ask || 'my own weather'}${why ? `\nWhy: ${why}` : ''}

HOW MY WEATHER PROGRAM WORKS
It is a short list of rules (at most ${MAX_RULES}). For every three hours my world reads the rules from the top. The first rule that fits the month and the hour, and whose chance comes up, makes the weather. If none comes up, the day is like the season.
A rule: {"months": [12, 1, 2], "hours": [0, 24], "weather": "snow", "temp": [-6, -1], "chance": 40, "note": "a few words"}
- months: which months it is for (1 = January ... 12 = December). Left out: all year. It is ${MONTHS[t.month - 1]} now.
- hours: from which hour to which hour (0 to 24; [22, 6] goes through the night). Left out: all day.
- weather: one of ${KINDS.join(', ')}.
- temp: the lowest and the highest temperature in °C. Left out: like the season.
- chance: how many times out of 100 this rule comes up when it fits. A rule with 100 always comes up, and no rule under it is ever read.
The order matters: rare things first, the everyday weather last.

WHAT THE WEATHER DOES IN MY WORLD
- I see it from my window and when I am outside. Rain makes me wet, a storm keeps me in, snow lies on the land.
- The pond: below zero it grows ice (a few hours of real frost and the ice holds), above zero the ice melts again. Now: ${iceWord(s.pond?.ice ?? 0)}.${skates.length ? ` My ${skates[0]} only work on ice that holds.` : ''} A boat needs open water.
- Weather that never changes gets dull, and always frost means no boat and no green. I may want both.
${s.myWeather ? `\nMY PROGRAM AS IT IS NOW ("${s.myWeather.name}", version ${s.myWeather.version})\n${s.myWeather.rules.map((r, i) => `${i + 1}. ${ruleText(r)}`).join('\n')}\nI may keep what works and change the rest.\n` : ''}
After I write it, the game works out what my rules really give the coming days, and tells me.

I answer in JSON: {"name": "a name for my weather", "why": "why I want it like this", "rules": [...], "thinks": "what I honestly think of it, 1 or 2 short sentences"}`;
}
// For tests and the pretend brain: a winter with real frost.
export const fakeWeather = () => ({ name: '(fake) a proper winter', why: '(fake) my skates need ice', rules: [{ months: [11, 12, 1, 2], hours: [18, 9], weather: 'clear', temp: [-8, -3], chance: 70, note: 'frost at night' }, { months: [11, 12, 1, 2], weather: 'snow', temp: [-4, -1], chance: 35 }, { weather: 'rain', chance: 20 }, { weather: 'cloudy', chance: 50 }], thinks: '(fake) Cold enough to skate. That was the point.' });
