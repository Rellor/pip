// Phase 6: music patterns and revisions, sculpture limits, photo angles.
// Run: node tests/makers.mjs
import './_many.mjs';
import assert from 'node:assert/strict';
import { cleanPattern, patternToTracks, reviseSection } from '../music.js';
import { finishSong, fakeMade, makerPrompt } from '../maker.js';
import { cleanTracks } from '../songs.js';
import { cleanParts } from '../decor.js';
import { toAnswer } from '../brain.js';

const ok = (name, fn) => { fn(); console.log(`ok  ${name}`); };
const raw = { name: 'Bee waltz', tempo: 96, instruments: ['piano', 'guitar', 'drums', 'kazoo'], form: ['A', 'A', 'B', 'A'], sections: [{ name: 'A', bars: [{ piano: 'C4 E4 G4 E4', guitar: 'C3+E3+G3:4', drums: 'kick hat snare hat' }, { piano: 'F4 A4 C5:2' }] }, { name: 'B', bars: [{ piano: 'G4:4', guitar: 'G2+B2+D3:4' }] }] };

ok('a pattern becomes tracks the site can play, in the order of the form', () => {
  const p = cleanPattern(raw);
  assert.deepEqual(p.instruments, ['piano', 'guitar', 'drums']);
  const tracks = patternToTracks(p);
  assert.equal(tracks.length, 3);
  assert.ok(cleanTracks({ tempo: p.tempo, tracks }), 'the old track checker accepts it');
  assert.match(tracks[0].notes, /^C4 E4 G4 E4 F4 A4 C5:2 C4 E4 G4 E4/);
  assert.match(tracks[2].notes, /^kick hat snare hat -:4 kick/, "a bar without drums is a rest");
});

ok('his skill sets how long a song can be', () => {
  const p = cleanPattern(raw, 4);
  assert.ok(p.form.length < 4);
});

ok('revising changes one section and makes a new version', () => {
  const p = cleanPattern(raw);
  const song = { id: 'song1', name: 'Bee waltz', pattern: p, v: 1 };
  const st = finishSong({ action: 'record_song', details: { revise: 'bee waltz' } }, { section: 'B', bars: [{ piano: 'A4 G4 F4 E4' }], why: 'a falling end' }, { songs: [song] });
  assert.equal(st.details.v, 2);
  assert.equal(st.details.of, 'song1');
  assert.equal(st.details.name, 'Bee waltz');
  assert.deepEqual(st.details.pattern.sections[0], p.sections[0], 'section A is kept');
  assert.equal(st.details.pattern.sections[1].bars[0].piano, 'A4 G4 F4 E4');
  assert.equal(reviseSection(p, 'Z', [{ piano: 'C4' }]).sections[0].bars[0].piano, 'C4', 'an unknown section name means the first one');
  assert.equal(reviseSection(p, 'A', []), null);
});

ok('the brain can ask to revise a song; the maker sees the song as it is', () => {
  const a = toAnswer({ moves: [{ move: 'revise_song', details: { name: 'Bee waltz', section: 'B', why: 'too plain' } }] }, ['revise_song']);
  assert.equal(a.steps[0].action, 'record_song');
  assert.equal(a.steps[0].make, true);
  const prompt = makerPrompt({ soul: 'me', step: a.steps[0], rules: 'rules', current: 'section A ...' });
  assert.match(prompt, /I rewrite ONE section/);
  assert.match(prompt, /"section"/);
});

ok('sculpture: shapes with position, rotation, scale and colour; at most 40', () => {
  const parts = cleanParts([{ shape: 'torus', size: [0.2, 0.05], pos: [0, 0.3, 0], rot: [90, 0, 0], scale: 2, color: '#ff8800' }, ...Array.from({ length: 50 }, () => ({ shape: 'box', size: [0.1, 0.1, 0.1] }))]);
  assert.equal(parts.length, 40);
  assert.deepEqual(parts[0].size, [0.4, 0.1]);
  assert.deepEqual(parts[0].rot, [90, 0, 0]);
});

ok('fake makers give valid designs', () => {
  assert.ok(cleanParts(fakeMade({ action: 'decorate', details: { what: 'x' } }).parts));
  const song = finishSong({ action: 'record_song', details: { what: 'hum' } }, fakeMade({ action: 'record_song', details: { what: 'hum' } }));
  assert.ok(song.details.tracks.length);
});

ok('revising a drum song with a sung line keeps the voice (and odd names still work)', () => {
  const old = cleanPattern({ name: 'Beat', tempo: 80, instruments: ['drums'], form: ['A'], sections: [{ name: 'A', bars: [{ drums: 'kick hat snare hat' }] }] }, 16);
  const songs = [{ id: 's1', name: 'Beat', pattern: old }];
  for (const reply of [{ section: 'A', bars: [{ piano: 'C4 E4 G4:2' }] }, { section: 'chorus', bars: [{ vocals: 'C4 E4 G4:2', drums: 'kick hat snare hat' }] }]) {
    const song = finishSong({ action: 'record_song', details: { revise: 'Beat' } }, reply, { songs, allowed: ['voice', 'drums'] });
    assert.ok(cleanTracks({ tempo: song.details.tempo, tracks: song.details.tracks }), `no playable song for ${JSON.stringify(reply)}`);
    assert.ok(song.details.tracks.some((t) => t.instrument === 'voice'), 'the voice was thrown away');
  }
});

ok('things he works at with his hands stand within reach, not high on a wall', async () => {
  const { makeDecor } = await import('../decor.js');
  const parts = [{ shape: 'box', size: [0.6, 0.8, 0.5], pos: [0, 0.4, 0], color: '#9e4e31' }, { shape: 'box', size: [0.3, 0.2, 0.02], pos: [0, 0.4, 0.26], color: '#ff4500', glow: true }];
  const stove = makeDecor([], { name: 'small stove', parts, uses: [{ label: 'Bake a loaf', text: 'warm' }], wall: 'back', along: 1, height: 2.9 }, Date.now());
  assert.equal(stove.entry?.kind, 'floor', JSON.stringify(stove).slice(0, 200));
  assert.equal(stove.entry.pos[1], 0);
});

ok('surfaces have a limit and must be within reach; shelves for things hang within reach', async () => {
  const { makeDecor, moveThing } = await import('../decor.js');
  const small = (name) => ({ name, parts: [{ shape: 'box', size: [0.1, 0.1, 0.1], pos: [0, 0.05, 0], color: '#fff' }], on: 'desk' });
  const decor = [];
  for (let i = 0; i < 2; i++) { const r = makeDecor(decor, small(`cup ${i}`), Date.now()); assert.ok(r.entry, r.failed); decor.push(r.entry); } // the desk: his computer, keyboard, mug and printer, and 2 of his things
  assert.match(makeDecor(decor, small('cup 3'), Date.now()).failed ?? '', /desk is full/);
  const high = makeDecor(decor, { ...small('book'), on: 'bookshelf' }, Date.now()); // the top of the bookshelf is 3 m up: a new thing is not refused for it, it lands where he can reach
  assert.ok(high.entry && !high.failed, high.failed);
  assert.ok(high.entry.pos[1] <= 1.6 && high.entry.base !== 'bookshelf', JSON.stringify(high.entry));
  assert.match(high.warn ?? '', /can only reach/);
  const cupOnDesk = decor[0];
  assert.match(moveThing(decor, [], { name: cupOnDesk.name, on: 'bookshelf' }, Date.now()).failed ?? '', /can only reach/); // moving a thing up there is still a clear no
  const shelf = makeDecor(decor, { name: 'wooden shelf', why: 'to put my cups on', parts: [{ shape: 'box', size: [0.6, 0.04, 0.2], pos: [0, 0, 0], color: '#a0522d' }], wall: 'left', along: -1, height: 2.8 }, Date.now());
  assert.ok(shelf.entry && shelf.entry.pos[1] <= 1.4, JSON.stringify(shelf.entry?.pos ?? shelf.failed));
});

ok('a too-full desk feels messy, and moving a thing onto his shelf is offered', async () => {
  const { availableMoves } = await import('../moves.js');
  const { clutter } = await import('../body.js');
  const thing = (name, i) => ({ id: `t${i}`, name, kind: 'surface', base: 'desk', pos: [-4.3, 0.85, 0.4 + i * 0.3], parts: [{ shape: 'box', size: [0.1, 0.1, 0.1], pos: [0, 0.05, 0], rot: [0, 0, 0], color: '#fff' }] });
  const shelf = { id: 'sh', name: 'small wooden shelf', kind: 'wall', side: 'left', pos: [-4.97, 1.1, -3], rotY: Math.PI / 2, why: 'to put things on', parts: [{ shape: 'box', size: [0.6, 0.04, 0.2], pos: [0, 0, 0], rot: [0, 0, 0], color: '#a0522d' }] };
  const s = { found: [], art: [], apps: [], wardrobe: [], moves: [], studio: { songs: [] }, log: [], stored: [], pictures: [], body: { creativity: 3, curiosity: 3, boredom: 3, loneliness: 3, tidiness: 5, coziness: 5 }, calm: 5, energy: 6, joy: 5, wonder: 5, fullness: 6, tools: [], projects: [], recent: { moves: [] }, today: { done: {} }, furniture: {}, decor: [...['a', 'b', 'c', 'd'].map(thing), shelf] };
  assert.ok(clutter(s) >= 1.5);
  const mv = availableMoves(s, { random: () => 0.5 });
  assert.ok(mv.slice(0, 6).some((m) => m.name === 'move_thing'), mv.map((m) => m.name).join()); // (near the top: what else is up there depends on the hour)
  assert.match(mv.find((m) => m.name === 'move_thing').line, /too full.*small wooden shelf/);
});

ok('a bookshelf he builds works: every board within reach holds things, things fit under the board above', async () => {
  const { makeDecor, supportsInfo } = await import('../decor.js');
  const board = (y) => ({ shape: 'box', size: [0.8, 0.03, 0.3], pos: [0, y, 0], rot: [0, 0, 0], color: '#8b5a2b' });
  const side = (x) => ({ shape: 'box', size: [0.03, 1.8, 0.3], pos: [x, 0.9, 0], rot: [0, 0, 0], color: '#6b4423' });
  const decor = [];
  const bs = makeDecor(decor, { name: 'tall bookshelf', why: 'for my things', parts: [board(0.05), board(0.45), board(0.85), board(1.25), board(1.79), side(-0.4), side(0.4)], x: 2, z: -3 }, Date.now());
  decor.push(bs.entry);
  const levels = supportsInfo(decor).filter((b) => /tall bookshelf/.test(b.label));
  assert.equal(levels.length, 5);
  assert.equal(levels.filter((b) => !b.high).length, 4, 'the 1.8 m top is out of reach');
  const vase = makeDecor(decor, { name: 'tall vase', parts: [{ shape: 'box', size: [0.12, 0.6, 0.12], pos: [0, 0.3, 0], rot: [0, 0, 0], color: '#ccc' }], on: 'tall bookshelf' }, Date.now());
  assert.ok(vase.entry && vase.entry.pos[1] > 0.5 && vase.entry.pos[1] < 1.3, JSON.stringify(vase.entry?.pos ?? vase.failed));
  assert.ok(0.6 * vase.entry.scale <= 0.52 && vase.entry.scale >= 0.6, `it stands on the board with enough room above it, and is not shrunk to a toy (${vase.entry.label}, scale ${vase.entry.scale})`);
});

ok('things go where they belong when he does not say; somewhere else is allowed, and he notices it', async () => {
  const { makeDecor } = await import('../decor.js');
  const { designate, misplaced, rightPlace } = await import('../placement.js');
  const box = (h = 0.3) => [{ shape: 'box', size: [0.25, h, 0.25], pos: [0, h / 2, 0], rot: [0, 0, 0], color: '#888' }];
  const s = { decor: [], furniture: {} };
  assert.equal(rightPlace({ name: 'floor lamp' }).kind, 'floor');
  assert.equal(rightPlace({ name: 'reading lamp' }).kind, 'surface');
  const ceil = makeDecor(s.decor, { name: 'paper ceiling lamp', parts: box(), ...designate(s, { name: 'paper ceiling lamp' }) }, Date.now());
  assert.equal(ceil.entry?.kind, 'ceiling', JSON.stringify(ceil).slice(0, 200));
  assert.ok(ceil.entry.pos[1] > 4, 'it hangs high, top against the ceiling');
  const chair = makeDecor(s.decor, { name: 'wooden chair', parts: box(0.5), ...designate(s, { name: 'wooden chair' }) }, Date.now());
  assert.equal(chair.entry?.kind, 'floor');
  assert.equal(misplaced(s, chair.entry), null, 'a thing in its right place is fine');
  const odd = makeDecor(s.decor, { name: 'paper ceiling lamp 2', parts: box(), on: 'desk' }, Date.now()); // his own choice: on the desk
  assert.equal(odd.entry?.kind, 'surface');
  assert.match(misplaced(s, odd.entry)?.better ?? '', /ceiling/);
  assert.deepEqual(designate(s, { name: 'clock', wall: 'back' }), {}, 'when he says where, his choice is used');
});
