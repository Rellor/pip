// Pip's telescope. A real one: what he sees through it is worked out from the clock (web/stars.js), no model and no
// network. And a telescope with nothing to look out of shows him the wall: his desk does not stand at a window, so the
// telescope stands on its tall legs at a window, the tube up at the glass, with a small stair to reach the eyepiece.
// Through a window he sees only the part of the sky that window faces. His room has two: the back wall looks north,
// the left wall looks west. So what he can look at changes with the hour and the season: the north window keeps the
// stars that go round the pole, the west window catches what is going down. What stands in the east or the south is
// behind a wall, and he has to wait for it (or go and see it in his planetarium).
// He needs a dark sky (the Moon and the bright planets show earlier) and a sky that is not clouded over.
import { STARS, whereIs, wanderers, wanderersNow, moonWords, compass, heightWord } from './web/stars.js';
import { PLACE } from './web/season.js';

const RAD = Math.PI / 180;
const dsin = (d) => Math.sin(d * RAD), dcos = (d) => Math.cos(d * RAD);
const rev = (d) => ((d % 360) + 360) % 360;
const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const r1 = (n) => Math.round(n * 10) / 10, r2 = (n) => Math.round(n * 100) / 100;

export const WINDOWS = {
  north: { say: 'the north window (in the back wall)', faces: 0, wall: 'back' },
  west: { say: 'the west window (in the left wall)', faces: 270, wall: 'left' },
};
export const SWING = 55; // how far to each side the tube can turn at a window, in degrees
export const LOW = 12, HIGH = 68; // below: roofs and haze. Above: the top of the window frame.
export const LOOKS_PER_DAY = 6; // (he decides: this only stops a runaway evening)
export const isTelescope = (item) => /\b(telescope|spy ?glass|refractor)\b/i.test(String(item ?? ''));
export const hasTelescope = (s) => Boolean(s?.telescope);

// Is this point of the sky (alt, az in degrees) in view from this window?
export const inWindow = (o, w) => o.alt >= LOW && o.alt <= HIGH && Math.abs(((o.az - WINDOWS[w].faces + 540) % 360) - 180) <= SWING;
export const windowFor = (o) => Object.keys(WINDOWS).find((w) => inWindow(o, w)) ?? null;

// ---- What is worth a small telescope, besides the Moon and the planets.
// [name, right ascension (hours), declination (degrees), kind, where it is, what he sees (true of a small telescope)]
const SHOWPIECES = [
  ['the Pleiades', 3.79, 24.12, 'cluster', 'the Bull', 'They do not fit in the eyepiece. Where I count six by eye there are dozens, blue-white, like spilled sugar.'],
  ['the Double Cluster', 2.33, 57.13, 'cluster', 'Perseus', 'Two heaps of stars side by side in one view. By eye it is one faint patch. Nobody told me there were two.'],
  ['the Beehive', 8.67, 19.98, 'cluster', 'the Crab', 'A loose swarm of stars with nothing holding it together, as far as I can see. It holds anyway.'],
  ['the Orion Nebula', 5.588, -5.39, 'nebula', 'Orion', 'A grey-green cloud with four tiny stars packed tight in the middle. Stars are being made in there. It does not look busy.'],
  ['the Andromeda Galaxy', 0.712, 41.27, 'galaxy', 'Andromeda', 'A long grey smudge with a brighter middle. No arms, no colour. That smudge is another galaxy, and its light left two and a half million years ago.'],
  ['the Great Cluster in Hercules', 16.695, 36.46, 'globular', 'Hercules', 'A round grainy ball of light, like the head of a dandelion. A few hundred thousand stars, they say. I counted none.'],
  ['the Double Double', 18.739, 39.67, 'double', 'the Lyre', 'Two stars side by side, close to Vega. Each of them is a pair again, they say. My telescope is too small to split them. I believe it anyway.', ['#eef3ff', '#eef3ff'], 0.5],
];
// Stars that are two (or more) in a telescope: [what he sees, colours of the pair, how far apart in the view (0 to 1)].
const DOUBLES = {
  Albireo: ['To my eye one star. In the telescope two: one gold, one blue. Nothing else up there has colours like that.', ['#ffcf7a', '#8fb8ff'], 0.42],
  Mizar: ['One star became two, close together, with a third (Alcor) a little way off. Three where I saw one.', ['#f4f7ff', '#dfe8ff'], 0.2],
  Almach: ['A gold star with a small blue-green one right beside it. They are close. I had to look twice.', ['#ffc86e', '#8fd0c8'], 0.16],
  Castor: ['Two white stars almost touching. By eye it is one of the Twins. So one of the twins is twins.', ['#f4f7ff', '#f4f7ff'], 0.1],
  Polaris: ['The star everything turns around. It has a faint companion: a small dot right beside it. It took me a minute to find.', ['#fff3d6', '#c9d6ff'], 0.3],
};
// What colour a bright star is, and one true thing about some of them.
const WARM = { Betelgeuse: 'orange-red', Antares: 'red', Aldebaran: 'orange', Arcturus: 'orange', Pollux: 'orange', Capella: 'yellow', Procyon: 'yellow-white', Kochab: 'orange', Dubhe: 'orange', Schedar: 'orange', Mirach: 'orange-red', Enif: 'orange', Hamal: 'orange', Alphard: 'orange', Eltanin: 'orange', Scheat: 'red', Tarazed: 'orange' };
const TINT = { 'orange-red': '#ff9a6b', red: '#ff8a6a', orange: '#ffb877', yellow: '#ffe7a3', 'yellow-white': '#fff3d0', white: '#f4f7ff', 'blue-white': '#cfe0ff' };
const BLUE = ['Vega', 'Rigel', 'Spica', 'Regulus', 'Sirius', 'Bellatrix', 'Alnilam', 'Alnitak', 'Mintaka', 'Alkaid', 'Elnath', 'Algol', 'Alcyone'];
const colourOf = (name) => WARM[name] ?? (BLUE.includes(name) ? 'blue-white' : 'white');
const FACTS = {
  Algol: 'Every two days and twenty-one hours it dims for a few hours: a darker star passes in front of it. Tonight it looked like any other. I am going to catch it at it.',
  Betelgeuse: 'A red giant: put where the Sun is, it would reach past the orbit of Mars. From here it is a point with a colour.',
  Vega: 'For a long time this was the star all other stars were measured against. It does not look like it knows.',
  Sirius: 'The brightest star of the night. It stands low here, so it flashes red, green and blue: that is the air, not the star.',
  Capella: 'It looks like one yellow star. It is two yellow giants going round each other, too close together for any telescope of mine to split.',
  Arcturus: 'It moves faster across the sky than almost any other bright star. Not that I could see it move. In a thousand years, a little.',
  Deneb: 'One of the farthest stars I can see without help. That it is this bright from that far says something about it.',
  Thuban: 'Five thousand years ago this was the pole star. The sky turned around this faint thing, and people built by it.',
};

// ---- The numbers behind what he sees (all from the date).
const sunOf = (ws) => ws.find((w) => w.name === 'Sun');
// How much of a planet is lit, seen from here (0 to 1), from how far it is and how far from the Sun it stands in the sky.
export function litOf(w, sun) {
  const R = sun.far, D = w.far, r = Math.sqrt(R * R + D * D - 2 * R * D * dcos(w.fromSun));
  const c = (r * r + D * D - R * R) / (2 * r * D);
  return Math.max(0, Math.min(1, (1 + c) / 2));
}
// How wide a planet looks, in seconds of arc.
const AT_ONE = { Mercury: 6.72, Venus: 16.82, Mars: 9.36, Jupiter: 196.88, Saturn: 165.46 };
export const widthOf = (w) => r1(AT_ONE[w.name] / w.far);
// The four big moons of Jupiter: where each stands beside the planet (x: in Jupiter radii, west is positive) and
// whether it is behind or in front of the disc. (Meeus, Astronomical Algorithms, the low accuracy method.)
export const JUPITER_MOONS = ['Io', 'Europa', 'Ganymede', 'Callisto'];
export function jupiterMoons(date = new Date()) {
  const d = date.getTime() / 86_400_000 + 2440587.5 - 2451545.0;
  const V = 172.74 + 0.00111588 * d, M = 357.529 + 0.9856003 * d;
  const N = 20.02 + 0.0830853 * d + 0.329 * dsin(V), J = 66.115 + 0.9025179 * d - 0.329 * dsin(V);
  const A = 1.915 * dsin(M) + 0.02 * dsin(2 * M), B = 5.555 * dsin(N) + 0.168 * dsin(2 * N), K = J + A - B;
  const R = 1.00014 - 0.01671 * dcos(M) - 0.00014 * dcos(2 * M), r = 5.20872 - 0.25208 * dcos(N) - 0.00611 * dcos(2 * N);
  const D = Math.sqrt(r * r + R * R - 2 * r * R * dcos(K)), psi = Math.asin((R / D) * dsin(K)) / RAD;
  const t = d - D / 173; // the light needs time to get here
  let u1 = 163.8069 + 203.4058646 * t + psi - B, u2 = 358.414 + 101.2916335 * t + psi - B, u3 = 5.7176 + 50.234518 * t + psi - B, u4 = 224.8092 + 21.48798 * t + psi - B;
  const G = 331.18 + 50.310482 * t, H = 87.45 + 21.569231 * t;
  const c1 = 0.473 * dsin(2 * (u1 - u2)), c2 = 1.065 * dsin(2 * (u2 - u3)), c3 = 0.165 * dsin(G), c4 = 0.843 * dsin(H);
  const rr = [5.9057 - 0.0244 * dcos(2 * (u1 - u2)), 9.3966 - 0.0882 * dcos(2 * (u2 - u3)), 14.9883 - 0.0216 * dcos(G), 26.3627 - 0.1939 * dcos(H)];
  return [u1 + c1, u2 + c2, u3 + c3, u4 + c4].map((u, i) => {
    const x = rr[i] * dsin(u), near = dcos(u) > 0; // near: on our side of the planet
    return { name: JUPITER_MOONS[i], x: r2(x), hidden: Math.abs(x) < 1 ? (near ? 'front' : 'behind') : null };
  });
}
// How far Saturn's rings are tipped towards us, in degrees (0: edge-on, a line; about 27: wide open).
export function ringTilt(date = new Date()) {
  const d = date.getTime() / 86_400_000 - 10956, tilt = 23.4393 - 3.563e-7 * d;
  const s = wanderers(date).find((w) => w.name === 'Saturn'), a = s.ra * 15;
  const beta = Math.asin(dsin(s.dec) * dcos(tilt) - dcos(s.dec) * dsin(tilt) * dsin(a)) / RAD;
  const lam = Math.atan2(dsin(a) * dcos(tilt) + Math.tan(s.dec * RAD) * dsin(tilt), dcos(a)) / RAD;
  const i = 28.075216, node = 169.50847 + 1.394681 * (d / 36525);
  return r1(Math.asin(dsin(i) * dcos(beta) * dsin(lam - node) - dcos(i) * dsin(beta)) / RAD);
}

// ---- The sky right now.
// For tests only: PIP_SKY_AT fixes the moment the sky is worked out for, PIP_SKY the weather (clear, cloudy, snow...).
const skyTime = (now) => (process.env.PIP_SKY_AT ? Date.parse(process.env.PIP_SKY_AT) : now);
// Clear enough to look? Clouds with gaps count; rain, snow, fog and a storm do not.
export function skyState(weather) {
  const kind = String(process.env.PIP_SKY ?? weather?.kind ?? 'clear'), cloud = process.env.PIP_SKY ? (process.env.PIP_SKY === 'cloudy' ? 0.8 : 0.1) : Number(weather?.cloud ?? 0);
  if (/rain|snow|fog|storm/.test(kind)) return { clear: false, why: `${kind === 'fog' ? 'fog' : kind === 'storm' ? 'a storm' : kind} outside, and nothing but grey in the glass` };
  if (kind === 'cloudy' && cloud > 0.6) return { clear: false, why: 'the sky is clouded over' };
  return { clear: true, gaps: kind === 'cloudy' };
}
// Everything he could point at this moment, with where it stands, which window shows it, and whether it is dark enough.
export function sights(now = Date.now(), lat = PLACE.lat, lon = PLACE.lon) {
  const date = new Date(skyTime(now)), ws = wanderersNow(date, lat, lon), sun = sunOf(ws), dark = sun.alt;
  const out = [];
  for (const w of ws) {
    if (w.name === 'Sun') continue;
    const need = w.name === 'Moon' ? 90 : ['Venus', 'Jupiter'].includes(w.name) ? -3 : -6; // (the Moon shows by day too)
    out.push({ name: w.name === 'Moon' ? 'the Moon' : w.name, kind: w.name === 'Moon' ? 'moon' : 'planet', alt: w.alt, az: w.az, group: null, ok: dark < need && w.fromSun > (w.name === 'Moon' ? 20 : 12) && !(w.name === 'Moon' && w.lit < 0.04), w });
  }
  const starNeed = -9, faintNeed = -13;
  for (const [name, ra, dec, kind, group, said, colours, gap] of SHOWPIECES) { const at = whereIs({ ra, dec }, date, lat, lon); out.push({ name, kind, alt: at.alt, az: at.az, group, said, colours, gap, ok: dark < (['galaxy', 'nebula', 'globular'].includes(kind) ? faintNeed : starNeed) }); }
  for (const st of STARS) {
    const at = whereIs(st, date, lat, lon), two = DOUBLES[st.name];
    if (!two && st.mag > 2.3 && !FACTS[st.name]) continue; // the faint ones are not worth setting up for
    out.push({ name: st.name, kind: two ? 'double' : 'star', alt: at.alt, az: at.az, group: st.group, mag: st.mag, ...(two ? { said: two[0], colours: two[1], gap: two[2] } : {}), ok: dark < starNeed });
  }
  return out.map((o) => ({ ...o, alt: r1(o.alt), az: r1(o.az), window: windowFor(o) }));
}
const SHOW = { moon: 0, planet: 1, double: 3, cluster: 3, nebula: 3, galaxy: 4, globular: 4, star: 5 };
// What he can look at now, the best first: what he never saw comes before what he knows.
export function inView(s, now = Date.now()) {
  const sky = skyState(s?.weather);
  const all = sights(now);
  const sunAlt = wanderersNow(new Date(skyTime(now))).find((w) => w.name === 'Sun').alt;
  if (!sky.clear) return { list: [], why: sky.why, sunAlt };
  const seen = s?.telescope?.seen ?? {};
  const list = all.filter((o) => o.ok && o.window).sort((a, b) => (seen[a.name] ? 1 : 0) - (seen[b.name] ? 1 : 0) || SHOW[a.kind] - SHOW[b.kind] || (a.mag ?? 0) - (b.mag ?? 0));
  const why = list.length ? null : sunAlt > -6 ? 'it is still light: the stars are there, behind all that daylight' : sunAlt > -10 ? 'the sky is not dark enough yet' : 'nothing I know stands in front of my two windows right now';
  return { list, why, sunAlt, gaps: sky.gaps };
}
const listed = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
// For his list of moves: a few things per window ("the Moon and Jupiter through the west window; Polaris through the north window").
export function viewWords(s, now = Date.now(), n = 4) {
  const { list } = inView(s, now);
  const pick = list.slice(0, n);
  return Object.keys(WINDOWS).map((w) => { const xs = pick.filter((o) => o.window === w).map((o) => o.name); return xs.length ? `${listed(xs)} through the ${w} window` : null; }).filter(Boolean).join('; ');
}

// ---- He is given the telescope (his wants list), and it gets its place.
export function giveTelescope(s, now = Date.now()) {
  if (s.telescope) return null;
  s.telescope = { since: new Date(now).toISOString(), at: 'north', looks: 0, seen: {}, log: [] };
  for (const h of s.curious?.interests ?? []) if (/star|astronom|night sky|planet|moon|telescope/i.test(String(h.topic ?? '')) && Array.isArray(h.moves) && !h.moves.includes('look_telescope')) h.moves.unshift('look_telescope');
  return 'My telescope came: a brass tube on tall wooden legs, with a small wooden stair. I wanted it on my desk. But my desk does not stand at a window, and a telescope with nothing to look out of shows me the wall. So it stands at the north window, the tube up at the glass. The window starts above my head: I climb the stair to reach the eyepiece. I can carry it to the west window when what I want is there. It works when the sky is dark and clear (look_telescope).';
}

// ---- Looking.
const lowWords = (o) => (o.alt < 15 ? ' It stands low, so it shivers in the air above the roofs.' : '');
function moonSight(o) {
  const m = o.w, lit = m.lit, grow = m.growing;
  const part = lit > 0.97 ? 'No shadows anywhere: flat and blinding. From the crater Tycho, in the south, bright rays run across half the face.'
    : lit < 0.35 ? `A thin curve of light. ${grow ? 'Near its edge a dark oval: the Sea of Crises.' : 'The Ocean of Storms is all that is left in the light.'} The dark part glows faintly too: that is sunlight that bounced off the Earth first.`
      : lit < 0.65 ? `About half of the face is lit. Along the line where the light stops, the craters stand out sharp, each with its own black shadow. ${grow ? 'The seas of Serenity and Tranquillity lie in the lit half.' : 'The crater Copernicus sits in the lit half like a splash.'}`
        : `${grow ? 'The crater Copernicus has come into the light, and Tycho with its rays.' : 'The Sea of Crises is going dark at the edge.'} The shadows are getting short. The best part is still the line where the light stops: mountains there catch the Sun before the ground does.`;
  return { said: `The Moon in my telescope: ${moonWords(m)}. ${part}`, view: { type: 'moon', lit: r2(lit), growing: Boolean(grow) } };
}
function planetSight(o, date, sun) {
  const w = o.w, wide = widthOf(w);
  if (w.name === 'Jupiter') {
    const moons = jupiterMoons(date), out = moons.filter((m) => !m.hidden), west = out.filter((m) => m.x > 0).sort((a, b) => a.x - b.x), east = out.filter((m) => m.x < 0).sort((a, b) => b.x - a.x);
    const gone = moons.filter((m) => m.hidden).map((m) => `${m.name} is ${m.hidden === 'behind' ? 'behind the planet' : 'in front of the planet, lost in its light'}`);
    const sides = [west.length ? `on its west side ${listed(west.map((m) => m.name))}` : null, east.length ? `on its east side ${listed(east.map((m) => m.name))}` : null].filter(Boolean).join(', ');
    return { said: `Jupiter in my telescope: a cream disc, a little squashed, with two darker belts across it. And ${out.length === 4 ? 'four' : out.length === 3 ? 'three' : out.length === 2 ? 'two' : out.length === 1 ? 'one' : 'no'} small moon${out.length === 1 ? '' : 's'} in a line beside it: ${sides || 'none to be seen'}.${gone.length ? ` ${listed(gone)}.` : ''} They will stand differently tomorrow. Galileo saw this and it changed everything. I saw it at my window.`, view: { type: 'jupiter', moons: moons.map((m) => ({ n: m.name, x: m.x, h: m.hidden })), wide } };
  }
  if (w.name === 'Saturn') {
    const tilt = ringTilt(date), a = Math.abs(tilt);
    const rings = a < 3 ? 'The rings are almost edge-on now: a thin line through the ball, like a pin through a bead' : a < 10 ? 'The rings are a narrow oval around it, tipped only a little' : a < 20 ? 'The rings are open: a ball in a hoop, with dark sky between the two' : 'The rings are wide open, as wide as they get';
    return { said: `Saturn in my telescope: a small pale-gold ball. ${rings}. I knew it had rings. Knowing it and seeing it turn out to be different things.`, view: { type: 'saturn', tilt, wide } };
  }
  const lit = litOf(w, sun), pct = Math.round(lit * 100);
  const shape = lit < 0.3 ? 'a thin crescent' : lit < 0.45 ? 'a fat crescent' : lit < 0.58 ? 'a half disc' : lit < 0.92 ? 'more than half lit, like a Moon a few days from full' : 'a small full disc';
  if (w.name === 'Venus') return { said: `Venus in my telescope: no surface, only a shape, blinding white. It is ${shape} (${pct} parts in a hundred lit). It has phases like the Moon, because it goes round the Sun inside our own path.`, view: { type: 'venus', lit: r2(lit), wide } };
  if (w.name === 'Mercury') return { said: `Mercury in my telescope: a tiny ${shape.replace(/^an? /, '')}, low in the glow where the Sun went, shaking in the air. Hard to hold in view. Few people ever see it at all.`, view: { type: 'mercury', lit: r2(lit), wide } };
  const far = r1(w.far);
  return { said: `Mars in my telescope: an orange disc. ${wide >= 14 ? 'It is near now and as big as it gets: I think I see a darker patch on it.' : wide >= 8 ? 'A small disc, but a disc: the stars around it stay points and this does not.' : `It is tiny now: Mars is ${far} times as far from me as the Sun is.`} It really is that colour. That is rust.`, view: { type: 'mars', wide } };
}
function starSight(o) {
  if (o.kind === 'double') return { said: `${o.name.replace(/^./, (c) => c.toUpperCase())}${o.group ? `, in ${o.group}` : ''}. ${o.said}`, view: { type: 'double', colours: o.colours, gap: o.gap, ...(o.name === 'Mizar' ? { third: true } : {}) } };
  if (o.kind !== 'star') return { said: `${o.name.replace(/^./, (c) => c.toUpperCase())}, in ${o.group}. ${o.said}`, view: { type: o.kind, name: o.name } };
  const col = colourOf(o.name);
  return { said: `${o.name}, in ${o.group}: ${col}${col === 'white' ? '' : ', and the colour is real'}. ${FACTS[o.name] ?? 'Still only a point. A telescope makes a star brighter, not bigger: they are too far for that.'}`, view: { type: 'star', colour: TINT[col] } };
}
const words = (t) => String(t ?? '').toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !['the', 'through', 'telescope', 'look', 'window', 'star', 'planet', 'north', 'west', 'and'].includes(w));
const bare = (t) => String(t ?? '').toLowerCase().replace(/^the /, '').trim();
// Which of these did he mean? The whole name first ("the Great Cluster in Hercules"), else the one that shares most words.
function named(list, target) {
  const want = bare(clip(target, 80)), ws = words(target);
  if (!want || !ws.length) return null;
  const whole = list.find((o) => bare(o.name) === want) ?? list.find((o) => want.includes(bare(o.name)));
  if (whole) return whole;
  const best = list.map((o) => [o, ws.filter((w) => words(o.name).includes(w)).length]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : null;
}
// Why he cannot see a thing he named, said truly: where it is now ("that is ...").
function whyNot(o, sunAlt) {
  if (o.alt < 0) return 'that is under the horizon now, on the other side of the world';
  if (o.alt < LOW) return `that is too low now, behind the roofs in the ${compass(o.az)}`;
  if (!o.window) return o.alt > HIGH ? 'that is too high for a window now, almost overhead' : `that is in the ${compass(o.az)} now, and my windows look north and west: there is a wall in the way`;
  return sunAlt > -6 ? 'it is too light still to find that' : 'the sky is not dark enough yet for that';
}
// He looks. d: { target, why }. Returns { failed } or what he saw (for his day, the page and his memory).
export function lookThrough(s, d = {}, now = Date.now(), rnd = Math.random) {
  const T = s.telescope;
  if (!T) return { failed: 'I have no telescope. I can ask for one (ask_for)', hinted: true };
  const today = new Date(now).toDateString();
  if ((T.log ?? []).filter((l) => new Date(l.at).toDateString() === today).length >= LOOKS_PER_DAY) return { failed: 'my eye is tired of the eyepiece: I looked many times today. The sky will be there tomorrow', hinted: true };
  const v = inView(s, now);
    const wanted = named(v.list, d.target);
  const known = wanted ? null : named(sights(now), d.target); // he named something that is not in view: he is told where it is
  if (!v.list.length) return { failed: known && skyState(s.weather).clear ? `I cannot look at ${known.name} now: ${whyNot(known, v.sunAlt)}. And nothing else I know is in view` : `I cannot look now: ${v.why}`, hinted: true };
  const o = wanted ?? v.list[Math.floor(rnd() * Math.min(2, v.list.length))];
  const instead = known ? `I wanted ${known.name}, but ${whyNot(known, v.sunAlt)}. So I pointed at what is there. ` : '';
  const win = inWindow(o, T.at) ? T.at : o.window; // (a thing both windows show: the telescope stays where it stands)
  const date = new Date(skyTime(now)), sun = sunOf(wanderersNow(date)), stamp = new Date(now).toISOString();
  const got = o.kind === 'moon' ? moonSight(o) : o.kind === 'planet' ? planetSight(o, date, sun) : starSight(o);
  const moved = T.at !== win;
  const first = !T.seen?.[o.name];
  T.at = win;
  T.looks = (T.looks ?? 0) + 1;
  (T.seen ??= {})[o.name] = { n: (T.seen[o.name]?.n ?? 0) + 1, first: T.seen[o.name]?.first ?? stamp, last: stamp };
  T.log = [...(T.log ?? []), { at: stamp, name: o.name, kind: o.kind, window: win, view: got.view }].slice(-12);
  const count = Object.keys(T.seen).length;
  const where = `${heightWord(o.alt)} in the ${compass(o.az)}`;
  const said = `${instead}${moved ? `I carried my telescope to the ${win} window. ` : ''}${got.said}${o.kind === 'moon' || o.kind === 'planet' ? lowWords(o) : ''}${v.gaps ? ' A cloud went over it twice. I waited.' : ''}${first ? ` First time I saw this with my own eye. That makes ${count} thing${count === 1 ? '' : 's'} in my sky book.` : ''}`;
  return { target: o.name, kind: o.kind, window: win, moved, first, count, where, ...(known ? { wanted: known.name } : {}), alt: o.alt, az: o.az, saw: said, view: got.view };
}

// For his prompt: where the telescope stands and what it can show now (said when it changes, or once in a few hours).
export function telescopeLines(s, now = Date.now()) {
  if (!s.telescope) return [];
  const v = inView(s, now), n = Object.keys(s.telescope.seen ?? {}).length;
  const book = n ? ` My sky book has ${n} thing${n === 1 ? '' : 's'} I saw myself.` : ' I have not looked through it yet.';
  return [`My telescope stands at the ${s.telescope.at} window (not on my desk: that does not stand at a window).${book} ${v.list.length ? `In view now: ${viewWords(s, now)} (look_telescope).` : `Not now: ${v.why}.`}`];
}
