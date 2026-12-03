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
