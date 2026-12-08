// The real stars over Pip's world, for his planetarium.
// A short catalogue of bright stars (where each one stands among the others: right ascension in hours, declination in
// degrees, how bright it is, and its constellation), and the sums that say where each of them is in the sky at a given
// moment, seen from the place where Pip lives. No model and no network: the sky is worked out from the clock.
// (The positions are the well-known ones for the year 2000, rounded. Good to a fraction of a degree, which is far
// finer than a dome with painted dots can show.)
import { PLACE } from './season.js';

// [name, right ascension (hours), declination (degrees), magnitude (smaller is brighter), constellation]
export const STARS = [
  ['Sirius', 6.752, -16.72, -1.46, 'the Great Dog'], ['Canopus', 6.399, -52.7, -0.74, 'the Keel'], ['Arcturus', 14.261, 19.18, -0.05, 'the Herdsman'], ['Vega', 18.616, 38.78, 0.03, 'the Lyre'],
  ['Capella', 5.278, 46.0, 0.08, 'the Charioteer'], ['Rigel', 5.242, -8.2, 0.13, 'Orion'], ['Procyon', 7.655, 5.22, 0.34, 'the Little Dog'], ['Betelgeuse', 5.919, 7.41, 0.5, 'Orion'],
  ['Achernar', 1.629, -57.24, 0.46, 'the River'], ['Altair', 19.846, 8.87, 0.77, 'the Eagle'], ['Aldebaran', 4.599, 16.51, 0.86, 'the Bull'], ['Antares', 16.49, -26.43, 1.06, 'the Scorpion'],
  ['Spica', 13.42, -11.16, 0.97, 'the Maiden'], ['Pollux', 7.755, 28.03, 1.14, 'the Twins'], ['Fomalhaut', 22.961, -29.62, 1.16, 'the Southern Fish'], ['Deneb', 20.69, 45.28, 1.25, 'the Swan'],
  ['Regulus', 10.139, 11.97, 1.35, 'the Lion'], ['Adhara', 6.977, -28.97, 1.5, 'the Great Dog'], ['Castor', 7.577, 31.89, 1.58, 'the Twins'], ['Bellatrix', 5.419, 6.35, 1.64, 'Orion'],
  ['Elnath', 5.438, 28.61, 1.65, 'the Bull'], ['Alnilam', 5.604, -1.2, 1.69, 'Orion'], ['Alnitak', 5.679, -1.94, 1.77, 'Orion'], ['Mintaka', 5.533, -0.3, 2.23, 'Orion'], ['Saiph', 5.796, -9.67, 2.06, 'Orion'],
  ['Alioth', 12.9, 55.96, 1.77, 'the Great Bear'], ['Dubhe', 11.062, 61.75, 1.79, 'the Great Bear'], ['Alkaid', 13.792, 49.31, 1.86, 'the Great Bear'], ['Mizar', 13.399, 54.93, 2.04, 'the Great Bear'],
  ['Merak', 11.031, 56.38, 2.37, 'the Great Bear'], ['Phecda', 11.897, 53.69, 2.44, 'the Great Bear'], ['Megrez', 12.257, 57.03, 3.31, 'the Great Bear'],
  ['Mirfak', 3.405, 49.86, 1.79, 'Perseus'], ['Algol', 3.136, 40.96, 2.12, 'Perseus'], ['Menkalinan', 5.992, 44.95, 1.9, 'the Charioteer'], ['Alhena', 6.629, 16.4, 1.93, 'the Twins'],
  ['Mebsuta', 6.732, 25.13, 3.06, 'the Twins'], ['Tejat', 6.383, 22.51, 2.88, 'the Twins'], ['Polaris', 2.53, 89.26, 1.98, 'the Little Bear'], ['Kochab', 14.845, 74.16, 2.08, 'the Little Bear'],
  ['Pherkad', 15.345, 71.83, 3.05, 'the Little Bear'], ['Mirzam', 6.378, -17.96, 1.98, 'the Great Dog'], ['Wezen', 7.14, -26.39, 1.84, 'the Great Dog'], ['Alphard', 9.46, -8.66, 1.98, 'the Water Snake'],
  ['Hamal', 2.12, 23.46, 2.0, 'the Ram'], ['Diphda', 0.727, -17.99, 2.02, 'the Whale'], ['Alpheratz', 0.14, 29.09, 2.06, 'Andromeda'], ['Mirach', 1.163, 35.62, 2.05, 'Andromeda'],
  ['Almach', 2.065, 42.33, 2.17, 'Andromeda'], ['Rasalhague', 17.582, 12.56, 2.07, 'the Serpent Bearer'], ['Denebola', 11.818, 14.57, 2.13, 'the Lion'], ['Algieba', 10.333, 19.84, 2.08, 'the Lion'],
  ['Zosma', 11.235, 20.52, 2.56, 'the Lion'], ['Schedar', 0.675, 56.54, 2.23, 'Cassiopeia'], ['Caph', 0.153, 59.15, 2.27, 'Cassiopeia'], ['Navi', 0.945, 60.72, 2.47, 'Cassiopeia'],
  ['Ruchbah', 1.43, 60.24, 2.68, 'Cassiopeia'], ['Segin', 1.907, 63.67, 3.37, 'Cassiopeia'], ['Sadr', 20.37, 40.26, 2.2, 'the Swan'], ['Albireo', 19.512, 27.96, 3.08, 'the Swan'],
  ['Aljanah', 20.77, 33.97, 2.46, 'the Swan'], ['Fawaris', 19.75, 45.13, 2.87, 'the Swan'], ['Eltanin', 17.943, 51.49, 2.23, 'the Dragon'], ['Alphecca', 15.578, 26.71, 2.23, 'the Northern Crown'],
  ['Markab', 23.079, 15.21, 2.49, 'Pegasus'], ['Scheat', 23.063, 28.08, 2.42, 'Pegasus'], ['Algenib', 0.22, 15.18, 2.83, 'Pegasus'], ['Enif', 21.736, 9.88, 2.39, 'Pegasus'],
  ['Izar', 14.75, 27.07, 2.37, 'the Herdsman'], ['Muphrid', 13.911, 18.4, 2.68, 'the Herdsman'], ['Tarazed', 19.771, 10.61, 2.72, 'the Eagle'], ['Sheliak', 18.835, 33.36, 3.45, 'the Lyre'],
  ['Sulafat', 18.982, 32.69, 3.24, 'the Lyre'], ['Alcyone', 3.791, 24.11, 2.87, 'the Bull (the Seven Sisters)'], ['Alderamin', 21.31, 62.59, 2.51, 'Cepheus'], ['Vindemiatrix', 13.036, 10.96, 2.83, 'the Maiden'],
  ['Zubenelgenubi', 14.848, -16.04, 2.75, 'the Scales'], ['Zubeneschamali', 15.283, -9.38, 2.61, 'the Scales'], ['Unukalhai', 15.738, 6.43, 2.65, 'the Serpent'], ['Kornephoros', 16.504, 21.49, 2.77, 'Hercules'],
  ['Shaula', 17.56, -37.1, 1.63, 'the Scorpion'], ['Nunki', 18.921, -26.3, 2.02, 'the Archer'], ['Kaus Australis', 18.403, -34.38, 1.85, 'the Archer'], ['Thuban', 14.073, 64.38, 3.65, 'the Dragon'],
].map(([name, ra, dec, mag, group]) => ({ name, ra, dec, mag, group }));

// The lines people draw between them: the figures that make the sky readable.
export const LINES = [
  ['Dubhe', 'Merak'], ['Merak', 'Phecda'], ['Phecda', 'Megrez'], ['Megrez', 'Dubhe'], ['Megrez', 'Alioth'], ['Alioth', 'Mizar'], ['Mizar', 'Alkaid'], // the Plough (the Big Dipper)
  ['Betelgeuse', 'Bellatrix'], ['Bellatrix', 'Mintaka'], ['Mintaka', 'Alnilam'], ['Alnilam', 'Alnitak'], ['Alnitak', 'Saiph'], ['Saiph', 'Rigel'], ['Rigel', 'Mintaka'], ['Betelgeuse', 'Alnitak'], // Orion
  ['Caph', 'Schedar'], ['Schedar', 'Navi'], ['Navi', 'Ruchbah'], ['Ruchbah', 'Segin'], // Cassiopeia: the W
  ['Deneb', 'Sadr'], ['Sadr', 'Albireo'], ['Aljanah', 'Sadr'], ['Sadr', 'Fawaris'], // the Swan: a cross
  ['Vega', 'Sheliak'], ['Sheliak', 'Sulafat'], ['Sulafat', 'Vega'], // the Lyre
  ['Regulus', 'Algieba'], ['Algieba', 'Zosma'], ['Zosma', 'Denebola'], ['Denebola', 'Regulus'], // the Lion
  ['Castor', 'Pollux'], ['Castor', 'Mebsuta'], ['Mebsuta', 'Tejat'], ['Pollux', 'Alhena'], // the Twins
  ['Markab', 'Scheat'], ['Scheat', 'Alpheratz'], ['Alpheratz', 'Algenib'], ['Algenib', 'Markab'], ['Alpheratz', 'Mirach'], ['Mirach', 'Almach'], // the square of Pegasus, and Andromeda
  ['Polaris', 'Kochab'], ['Kochab', 'Pherkad'], // the Little Bear (its two ends)
  ['Capella', 'Menkalinan'], ['Menkalinan', 'Elnath'], ['Elnath', 'Aldebaran'], // the Charioteer and the horn of the Bull
  ['Arcturus', 'Izar'], ['Arcturus', 'Muphrid'], ['Altair', 'Tarazed'], ['Sirius', 'Mirzam'], ['Sirius', 'Wezen'], ['Wezen', 'Adhara'],
];
const RAD = Math.PI / 180;
// The star time at this place and moment, in hours (how far the sky has turned).
export function starTime(date = new Date(), lon = PLACE.lon) {
  const days = date.getTime() / 86_400_000 + 2440587.5 - 2451545.0; // days since noon on 1 January 2000
  return (((18.697374558 + 24.06570982441908 * days + lon / 15) % 24) + 24) % 24;
}
// Where one star stands now: alt (degrees above the horizon; below zero it is under it) and az (degrees round from
// north through east).
export function whereIs(star, date = new Date(), lat = PLACE.lat, lon = PLACE.lon) {
  const h = (starTime(date, lon) - star.ra) * 15 * RAD, d = star.dec * RAD, p = lat * RAD;
  const alt = Math.asin(Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h));
  const az = Math.atan2(-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(h));
  return { alt: alt / RAD, az: ((az / RAD) % 360 + 360) % 360 };
}
// The whole sky now: every star with where it stands.
export const skyNow = (date = new Date(), lat = PLACE.lat, lon = PLACE.lon) => STARS.map((s) => ({ ...s, ...whereIs(s, date, lat, lon) }));
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass = (az) => COMPASS[Math.round((((az % 360) + 360) % 360) / 45) % 8];
export const heightWord = (alt) => (alt >= 65 ? 'almost overhead' : alt >= 35 ? 'high' : alt >= 15 ? 'halfway up' : 'low');
// "Vega, low in the north-west"
export const starWords = (s) => `${s.name}, ${heightWord(s.alt)} in the ${compass(s.az)}`;
// The brightest stars that are up now (at least a little above the horizon), brightest first.
export const brightUp = (date = new Date(), n = 6, lat = PLACE.lat, lon = PLACE.lon) => skyNow(date, lat, lon).filter((s) => s.alt > 6).sort((a, b) => a.mag - b.mag).slice(0, n);
// A point on a dome of radius r for a star (x to the east, y up, z to the south: north is -z, like the sun in season.js).
export const onDome = (s, r = 1) => { const a = s.alt * RAD, z = s.az * RAD; return [Math.sin(z) * Math.cos(a) * r, Math.sin(a) * r, -Math.cos(z) * Math.cos(a) * r]; };
// The angle between two stars in the catalogue (degrees): a check on the numbers.
export function apart(a, b) {
  const A = STARS.find((s) => s.name === a), B = STARS.find((s) => s.name === b);
  const c = Math.sin(A.dec * RAD) * Math.sin(B.dec * RAD) + Math.cos(A.dec * RAD) * Math.cos(B.dec * RAD) * Math.cos((A.ra - B.ra) * 15 * RAD);
  return Math.acos(Math.max(-1, Math.min(1, c))) / RAD;
}

// ---- The wanderers: the Moon and the five planets he can see without a glass. They do not stay put among the stars,
// so there is no list to look them up in: where each one is, is worked out from its orbit (how big, how stretched, how
// tilted, and where on it the planet was on a known day), then seen from the Earth. The numbers and the method are the
// well-known short ones of Paul Schlyter ("How to compute planetary positions"): good to a few hundredths of a degree
// for the planets and about a tenth for the Moon. His star machine carries them once it has all its gears.
const dsin = (x) => Math.sin(x * RAD), dcos = (x) => Math.cos(x * RAD);
const rev = (x) => ((x % 360) + 360) % 360;
// [where its path crosses ours, tilt, where it comes nearest the Sun, size (Earth = 1; the Moon: Earth radii), stretch, where on its path]: each "value on day 0" plus "change a day".
const ORBITS = {
  Sun: [[0, 0], [0, 0], [282.9404, 4.70935e-5], [1, 0], [0.016709, -1.151e-9], [356.047, 0.9856002585]],
  Moon: [[125.1228, -0.0529538083], [5.1454, 0], [318.0634, 0.1643573223], [60.2666, 0], [0.0549, 0], [115.3654, 13.0649929509]],
  Mercury: [[48.3313, 3.24587e-5], [7.0047, 5.0e-8], [29.1241, 1.01444e-5], [0.387098, 0], [0.205635, 5.59e-10], [168.6562, 4.0923344368]],
  Venus: [[76.6799, 2.4659e-5], [3.3946, 2.75e-8], [54.891, 1.38374e-5], [0.72333, 0], [0.006773, -1.302e-9], [48.0052, 1.6021302244]],
  Mars: [[49.5574, 2.11081e-5], [1.8497, -1.78e-8], [286.5016, 2.92961e-5], [1.523688, 0], [0.093405, 2.516e-9], [18.6021, 0.5240207766]],
  Jupiter: [[100.4542, 2.76854e-5], [1.303, -1.557e-7], [273.8777, 1.64505e-5], [5.20256, 0], [0.048498, 4.469e-9], [19.895, 0.0830853001]],
  Saturn: [[113.6634, 2.3898e-5], [2.4886, -1.081e-7], [339.3939, 2.97661e-5], [9.55475, 0], [0.055546, -9.499e-9], [316.967, 0.0334442282]],
};
const elementsOf = (name, d) => { const [N, i, w, a, e, M] = ORBITS[name].map(([at0, perDay]) => at0 + perDay * d); return { N: rev(N), i, w: rev(w), a, e, M: rev(M) }; };
// Where it is on its own path: in ecliptic longitude and latitude (degrees) and how far (r), from the middle of its orbit.
function onOrbit({ N, i, w, a, e, M }) {
  let E = M + (e / RAD) * dsin(M) * (1 + e * dcos(M));
  for (let k = 0; k < 6; k++) E -= (E - (e / RAD) * dsin(E) - M) / (1 - e * dcos(E)); // Kepler's equation, a few rounds
  const xv = a * (dcos(E) - e), yv = a * Math.sqrt(1 - e * e) * dsin(E);
  const v = Math.atan2(yv, xv) / RAD, r = Math.hypot(xv, yv);
  const x = r * (dcos(N) * dcos(v + w) - dsin(N) * dsin(v + w) * dcos(i)), y = r * (dsin(N) * dcos(v + w) + dcos(N) * dsin(v + w) * dcos(i)), z = r * dsin(v + w) * dsin(i);
  return { lon: rev(Math.atan2(y, x) / RAD), lat: Math.atan2(z, Math.hypot(x, y)) / RAD, r };
}
const xyz = ({ lon, lat, r }) => [r * dcos(lon) * dcos(lat), r * dsin(lon) * dcos(lat), r * dsin(lat)];
export const WANDERERS = ['Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
// Where the Sun, the Moon and the planets are among the stars at this moment, seen from the middle of the Earth:
// [{ name, ra (hours), dec (degrees), far (how far: Earth radii for the Moon, Earth-Sun distances for the rest),
//    fromSun (degrees away from the Sun in the sky), lit (the Moon: how much of it is lit, 0 to 1; growing: is it waxing) }].
export function wanderers(date = new Date()) {
  const d = date.getTime() / 86_400_000 - 10956; // days since the start of the year 2000 (midnight before 1 January)
  const tilt = 23.4393 - 3.563e-7 * d; // how far the Earth leans
  const sunEl = elementsOf('Sun', d), sun = onOrbit(sunEl);
  const sunXYZ = xyz(sun); // (worked out as if the Sun went round us: the same thing, seen from here)
  const toSky = ([x, y, z]) => { const ye = y * dcos(tilt) - z * dsin(tilt), ze = y * dsin(tilt) + z * dcos(tilt); return { ra: rev(Math.atan2(ye, x) / RAD) / 15, dec: Math.atan2(ze, Math.hypot(x, ye)) / RAD, far: Math.hypot(x, y, z) }; };
  const between = (a, b) => { const c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b)); return Math.acos(Math.max(-1, Math.min(1, c))) / RAD; };
  const out = [{ name: 'Sun', ...toSky(sunXYZ), fromSun: 0 }];
  const Mj = elementsOf('Jupiter', d).M, Ms = elementsOf('Saturn', d).M;
  for (const name of WANDERERS) {
    const el = elementsOf(name, d), p = onOrbit(el);
    if (name === 'Moon') { // the Sun pulls at the Moon too: the biggest of those pulls
      const Mm = el.M, Msun = sunEl.M, Ls = rev(Msun + sunEl.w), Lm = rev(Mm + el.w + el.N), D = Lm - Ls, F = Lm - el.N;
      p.lon += -1.274 * dsin(Mm - 2 * D) + 0.658 * dsin(2 * D) - 0.186 * dsin(Msun) - 0.059 * dsin(2 * Mm - 2 * D) - 0.057 * dsin(Mm - 2 * D + Msun) + 0.053 * dsin(Mm + 2 * D) + 0.046 * dsin(2 * D - Msun) + 0.041 * dsin(Mm - Msun) - 0.035 * dsin(D) - 0.031 * dsin(Mm + Msun) - 0.015 * dsin(2 * F - 2 * D) + 0.011 * dsin(Mm - 4 * D);
      p.lat += -0.173 * dsin(F - 2 * D) - 0.055 * dsin(Mm - F - 2 * D) - 0.046 * dsin(Mm + F - 2 * D) + 0.033 * dsin(F + 2 * D) + 0.017 * dsin(2 * Mm + F);
      p.r += -0.58 * dcos(Mm - 2 * D) - 0.46 * dcos(2 * D);
      const moon = xyz(p), away = between(moon, sunXYZ.map((v) => v * 23455)); // (the Sun is about 23 455 Earth radii away)
      const growing = rev(p.lon - sun.lon) < 180;
      out.push({ name, ...toSky(moon), fromSun: away, lit: (1 - dcos(away)) / 2, growing });
      continue;
    }
    if (name === 'Jupiter') p.lon += -0.332 * dsin(2 * Mj - 5 * Ms - 67.6) - 0.056 * dsin(2 * Mj - 2 * Ms + 21) + 0.042 * dsin(3 * Mj - 5 * Ms + 21) - 0.036 * dsin(Mj - 2 * Ms) + 0.022 * dcos(Mj - Ms) + 0.023 * dsin(2 * Mj - 3 * Ms + 52) - 0.016 * dsin(Mj - 5 * Ms - 69); // Jupiter and Saturn pull at each other
    if (name === 'Saturn') { p.lon += 0.812 * dsin(2 * Mj - 5 * Ms - 67.6) - 0.229 * dcos(2 * Mj - 4 * Ms - 2) + 0.119 * dsin(Mj - 2 * Ms - 3) + 0.046 * dsin(2 * Mj - 6 * Ms - 69) + 0.014 * dsin(Mj - 3 * Ms + 32); p.lat += -0.02 * dcos(2 * Mj - 4 * Ms - 2) + 0.018 * dsin(2 * Mj - 6 * Ms - 49); }
    const h = xyz(p), g = [h[0] + sunXYZ[0], h[1] + sunXYZ[1], h[2] + sunXYZ[2]]; // from the Sun, then from here
    out.push({ name, ...toSky(g), fromSun: between(g, sunXYZ) });
  }
  return out;
}
// The same, with where each one stands in his sky now (alt, az). The Moon is near enough that it matters where on the
// Earth he stands: it sits up to a degree lower than from the middle of the Earth.
export function wanderersNow(date = new Date(), lat = PLACE.lat, lon = PLACE.lon) {
  return wanderers(date).map((w) => { const at = whereIs(w, date, lat, lon); if (w.name === 'Moon') at.alt -= (Math.asin(1 / w.far) / RAD) * dcos(at.alt); return { ...w, ...at }; });
}
// The Moon in a few words: "a thin growing moon", "an almost full moon".
export const moonWords = (m) => (m.lit < 0.03 ? 'a new moon, dark' : m.lit > 0.97 ? 'a full moon' : `${m.lit < 0.35 ? 'a thin' : m.lit < 0.65 ? 'a half' : 'an almost full'} ${m.growing ? 'growing' : 'shrinking'} moon`);
// What a planet looks like to him.
export const LOOKS = { Mercury: ['small and grey, never far from the Sun', '#c9c4bb'], Venus: ['the brightest thing in the sky after the Moon', '#fff7e0'], Mars: ['a steady orange-red dot', '#ff8a5c'], Jupiter: ['big, calm and cream-white', '#ffe9c4'], Saturn: ['pale gold, slow', '#e8d28a'], Moon: ['', '#f4f1e6'] };
