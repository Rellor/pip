// "While you were away" (web/away.js): a short summary of what he did and thought about since you last looked. And
// the Made overview: every kind of thing looks like what it is.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { awaySummary, awayDays, tidyThought, howLong } from '../web/away.js';

const at = (h, m = 0) => `2026-12-13T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00.000Z`;
const last = Date.parse(at(6));
const s = {
  log: [
    { at: '2026-12-12T20:00:00.000Z', action: 'draw', name: 'an old drawing' }, // before you left
    { at: at(7), action: 'go_out', place: 'stone', placeName: 'the green stone' },
    { at: at(7, 50), action: 'happened', what: 'A paper boat crosses the pond all by itself.' },
    { at: at(8), action: 'go_out', place: 'pond', placeName: 'the pond' },
    { at: at(8, 30), action: 'go_out', place: 'pond', placeName: 'the pond' },
    { at: at(8, 55), action: 'read_book', topic: 'how old astronomers mapped the moon' },
    { at: at(9, 9), action: 'make_app', name: 'shelf_drone' },
    { at: at(9, 18), action: 'update_app', name: 'shelf_drone', v: 2 },
    { at: at(9, 40), action: 'decorate', name: 'a small toy boat', failed: 'it would not fit' }, // it failed: not made
    { at: at(9, 46), action: 'record_song', name: 'Slow Drone Test' },
    { at: at(9, 54), action: 'do', as: 'quiet', what: 'by the window' },
    { at: at(10), action: 'do', what: 'Polish gear number 9.' },
    { at: at(10, 5), action: 'water', name: 'mint' },
    { at: at(10, 10), action: 'play_piano', notes: 'C4 E4' },
    { at: at(10, 10), action: 'play_piano', notes: 'C4 E4' }, // the same entry twice (state and archive): counted once
  ],
  thoughts: [
    { at: at(7), text: 'My legs want out after being inside for nine hours, and going to the green stone is better than sitting here.', mood: 'restless' },
    { at: at(9), text: 'I finished my goals for today, so I want to patch a slow drone on the synth to see how low it can rumble.', mood: 'restless' },
    { at: at(9, 5), text: 'I finished my goals for today and I want to patch a slow drone on the synth, to see how low it can rumble.', mood: 'restless' }, // nearly the same thought again
    { at: at(9, 54), text: 'I want to have a quiet moment by the window.', mood: 'calm' },
  ],
  opinions: [{ topic: 'Moon', how: 'dislike', says: 'It just gave me numbers and rocks.', at: at(8, 56) }, { topic: 'Old', how: 'love', says: 'x', at: '2026-12-01T10:00:00Z' }],
  ownIdeas: [{ id: 'i1', what: 'a toy boat for the boat race', at: at(11) }, { id: 'i0', what: 'a kite', at: '2026-12-10T10:00:00Z', madeAt: at(12) }, { id: 'old', what: 'a hat', at: '2026-12-01T10:00:00Z' }],
};
{
  const sum = awaySummary(s, last);
  assert.equal(sum.short, 'He made 2 things, went out 3 times and read once. Mostly restless, calm at the end.');
  assert.deepEqual(sum.made, ['🎵 Slow Drone Test (song)', '💻 shelf drone (a new program, changed once)']);
  assert.equal(sum.did[0], '🚶 Went out 3 times: the green stone and the pond (2x).');
  assert.ok(sum.did.includes('📚 Read or looked up: how old astronomers mapped the moon.'));
  assert.ok(sum.did.includes('🎹 Played music once.'), 'the same entry twice is counted once');
  assert.ok(sum.did.includes('🪟 Took 1 quiet moment.') && sum.did.includes('✋ Small things: Polish gear number 9.') && sum.did.includes('🌱 Looked after his garden once.'));
  assert.equal(sum.mind.filter((m) => /slow drone/.test(m)).length, 1, 'a thought he had twice is shown once');
  assert.ok(sum.mind.some((m) => m.startsWith('“I want to patch a slow drone')), 'without "I finished my goals for today, so"');
  assert.ok(sum.mind.some((m) => m.startsWith('“My legs want out')));
  assert.equal(sum.mind.at(-1), 'About Moon (he did not like it): “It just gave me numbers and rocks.”');
  assert.deepEqual(sum.ideas, ['✅ He made an idea of his own: a kite', '💡 a toy boat for the boat race']);
  assert.deepEqual(sum.happened, ['A paper boat crosses the pond all by itself.']);
  assert.equal(sum.empty, false);
}
{ // nothing happened
  const none = awaySummary({ log: [], thoughts: [] }, last);
  assert.ok(none.empty && none.short === 'Nothing new. He mostly slept.' && !none.made.length);
  const quiet = awaySummary({ log: [{ at: at(9), action: 'do', as: 'quiet', what: 'by the window' }], thoughts: [{ at: at(9), text: 'Sit and listen to the house for a bit, nothing else.', mood: 'calm' }] }, last);
  assert.equal(quiet.short, 'A quiet stretch: he made nothing new. Mostly calm.');
}
{ // older days come from the archive: the page asks for the days since you left
  assert.deepEqual(awayDays(Date.parse('2026-12-11T20:00:00Z'), Date.parse('2026-12-13T13:00:00Z')), ['2026-12-13', '2026-12-12', '2026-12-11']);
  assert.equal(awayDays(Date.parse('2026-11-01T20:00:00Z'), Date.parse('2026-12-13T13:00:00Z')).length, 4, 'at most four days');
  assert.equal(tidyThought('I am full of energy and my hands are quiet, so I want to step outside.'), 'I want to step outside.');
  assert.equal(tidyThought('Go to the planetarium'), 'Go to the planetarium');
  assert.deepEqual([howLong(40 * 60000), howLong(8 * 3600000), howLong(3 * 86400000)], ['40 minutes', '8 hours', '3 days']);
}
{ // on his real days it gives a short sentence and no empty lines
  const live = JSON.parse(fs.readFileSync(new URL('../web/state.json', import.meta.url), 'utf8'));
  const sum = awaySummary(live, Date.now() - 12 * 3_600_000);
  assert.ok(sum.short.length > 10 && sum.short.length < 160);
  for (const l of [...sum.made, ...sum.did, ...sum.mind, ...sum.ideas]) assert.ok(l.replace(/[^a-z]/gi, '').length > 2, `an empty line: "${l}"`);
}
{ // the page: the short version first, the rest behind a button; and every kind of thing has its own look
  const main = fs.readFileSync(new URL('../web/main.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  assert.ok(/While you were away/.test(main) && /Show more/.test(main) && /awayDays\(last\)/.test(main));
  for (const k of ['building', 'outside', 'thing', 'drawing', 'program', 'song', 'photo']) assert.ok(new RegExp(`${k}: '`).test(main.slice(main.indexOf('const BADGE'), main.indexOf('const BADGE') + 400)), `a badge for ${k}`);
  assert.ok(/\.mcell\.k-building \{ grid-column:span 2; \}/.test(html) && /\.mtile\.prog/.test(html) && /\.mtile\.song/.test(html));
  // the Made tab (Bas: "it's a lot to see now", then "add the 9 and 4 together"): a calendar and one thing per line,
  // one menu for the kind; a song shows what it is played on with its notes, a program only its icon
  assert.ok(/function madeCalendar\(list\)/.test(main) && /function madeRow\(x\)/.test(main) && /madepick/.test(main) && /All days/.test(main));
  assert.ok(!/chip\('all', 'Everything'/.test(main), 'the twelve buttons are one menu now');
  for (const c of ['.mcalday', '.mrow', '.madepick select', '.mtile.song .inst', '.mtile.song .notes']) assert.ok(html.includes(c), c);
  const art = main.slice(main.indexOf('const INSTRUMENT_ART'), main.indexOf('const INSTRUMENT_KIND'));
  const kinds = /const INSTRUMENT_KIND = (\{.*\});/.exec(main)[1];
  for (const i of ['flute', 'guitar', 'piano', 'drums', 'violin', 'choir', 'bells', 'harp', 'note']) assert.ok(new RegExp(`\\n  ${i}: '<`).test(art), `a picture of the ${i}`);
  for (const i of ['flute', 'guitar', 'drums', 'choir', 'piano', 'violin', 'cello', 'harp', 'kalimba']) assert.ok(new RegExp(`\\b${i}: '`).test(kinds), `${i} has a picture`);
  for (const k of [...kinds.matchAll(/: '(\w+)'/g)].map((m) => m[1])) assert.ok(art.includes(`\n  ${k}: '<`), `${k} is drawn`);
  assert.ok(!/mtile prog'\);\n  const bar/.test(main) && /d\.style\.background = look\.bg/.test(main), 'a program is only its icon');
  const words = /const BUILDING_WORDS = (\/.*\/i);/.exec(main)[1];
  const re = new RegExp(words.slice(1, -2), 'i');
  for (const n of ['night sky mechanical room', 'small wooden observatory', 'a garden shed']) assert.ok(re.test(n), n);
  for (const n of ['a simple paper kite with a tail', 'pair of ice skates', 'tiny clockwork rule box', 'mushroom lamp']) assert.ok(!re.test(n), n);
  // His texts: on the Made tab as a small page with the real first lines, the whole text on the card and in the day.
  assert.ok(/\['writing', '✍️', 'Texts'\]/.test(main) && /writing: 'Text'/.test(main), 'texts are a kind of their own on the Made tab');
  assert.ok(/function writingTile\(w\)/.test(main) && /tile: \(\) => writingTile\(w\)/.test(main), 'a text shows as its own small page');
  assert.ok(/sec\.text/.test(main) && /el\('div', e\.text, 'itext'\)/.test(main), 'the whole text can be read, on the card and in the day');
  assert.ok(/e\.as === 'write' && e\.name \? \['Wrote'/.test(main), 'the day line says he wrote it');
  for (const c of ['.mtile.paper', '.itext', '.k-writing']) assert.ok(html.includes(c), c);
  // His telescope: it stands at a window (never on his desk), where the floor is free; a look shows what he really saw.
  assert.ok(/const SCOPE_WALL = \{ north: .* west: /.test(main) && !/SCOPE_WALL = [^\n]*desk/.test(main), 'the telescope stands at the north or the west window');
  assert.ok(/function scopePlace\(w, s = lastState\)/.test(main) && /function scopeFits\(at, rects\)/.test(main), 'it stands where his own things leave the floor free');
  assert.ok(/syncTelescope\(s\); \/\/ \(after his things are in the room/.test(main), 'its place is chosen after his things are in the room');
  assert.ok(/last\.as === 'look_telescope' && lastState\?\.telescope/.test(main) && /y: SCOPE_STEP/.test(main), 'he climbs the stair to look');
  assert.ok(/e\.as === 'look_telescope' \? 'learn'/.test(main), 'a look is not folded away as a small thing');
  assert.ok(/'Looked through his telescope'/.test(main) && /kind === 'do' && e\.as === 'look_telescope'/.test(main), 'the day shows the look, with what he saw');
  assert.ok(html.includes('.eyepiece'), '.eyepiece');
  const src = main.slice(main.indexOf("function eyepieceSvg(view, name = '') {"), main.indexOf('function eyepiece(view, name)'));
  const eyepieceSvg = new Function(`${src}; return eyepieceSvg;`)();
  const views = [{ type: 'moon', lit: 0.27, growing: true }, { type: 'moon', lit: 1, growing: false }, { type: 'jupiter', moons: [{ n: 'Io', x: 5.6, h: null }, { n: 'Europa', x: -7.7, h: 'behind' }, { n: 'Callisto', x: 21, h: null }], wide: 40 },
    { type: 'saturn', tilt: -6.1, wide: 18 }, { type: 'saturn', tilt: 27, wide: 18 }, { type: 'venus', lit: 0.14, wide: 50 }, { type: 'mercury', lit: 0.6, wide: 7 }, { type: 'mars', wide: 9 },
    { type: 'double', colours: ['#ffcf7a', '#8fb8ff'], gap: 0.42 }, { type: 'double', colours: ['#ffffff', '#ffffff'], gap: 0.3, third: true }, { type: 'star', colour: '#ffb070' },
    { type: 'cluster', name: 'the Pleiades' }, { type: 'nebula', name: 'the Orion Nebula' }, { type: 'galaxy', name: 'the Andromeda Galaxy' }, { type: 'globular', name: 'the Great Cluster in Hercules' }, { type: 'something new' }, {}, null];
  for (const v of views) {
    const svg = eyepieceSvg(v, 'x');
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>') && !/NaN|undefined|Infinity/.test(svg), `eyepiece picture for ${v?.type}`);
  }
  assert.ok(!/<script|onload|javascript:/i.test(eyepieceSvg({ type: 'double', colours: ['"><script>x</script>', 'red'], gap: '<b>' }, '<script>')), 'a view from the state cannot put code on the page');
}
console.log('away: ok');
