// Skill cards for coding (like the skills of a coding assistant): a short how-to for one kind of program, put in front
// of him only when he writes that kind. And the tricks he wrote down himself after programs that worked: those are his
// own cards, and they grow. Plain code picks the cards, no model.
export const CARDS = [
  { id: 'talk', title: 'A PROGRAM THAT TALKS OR CALLS', when: /\b(talk\w*|speak\w*|voice|call\w*|phone|ring\w*|announc\w*|answering machine|hotline)\b/i, lines: [
    'pip.say(text, {pitch, rate}) talks out loud: one short sentence per say. pip.hush() stops it. I also show every line as text, for who has the sound off.',
    'A call is a list of lines, said one after the other with a pause between them (setTimeout, about 2.5 seconds a line).',
    'When I give the program "calls" (one short line), it rings on my page. If pip.picked is true a visitor picked up: I start a call at once.',
    'pip.save(key, value) and pip.load(key, fallback) remember small things on the visitor\'s device (how many calls they took). A "Hang up" button calls pip.hush().',
  ] },
  { id: 'game', title: 'A GAME', when: /\b(game|score|jump|catch|dodge|maze|race|puzzle|pong|snake|shoot|level|win|lose)\b/i, lines: [
    'One state object (positions, score, over) and one loop: update(dt), draw(), requestAnimationFrame(loop).',
    'Input both ways: keydown/keyup for arrows and space, pointerdown for a tap. I keep which keys are down in an object.',
    'It starts slow and gets harder. Score is always on screen. When it is over: one clear line and a tap or key starts again.',
    'I keep things inside the canvas (clamp positions), and I test the hit check with simple rectangles first.',
  ] },
  { id: 'sound', title: 'A SOUND MACHINE', when: /\b(sound|synth|drone|tone|note|beat|drum|rumble|hum|noise|music|instrument|sequencer|chord|bell)\b/i, lines: [
    'One AudioContext, made on the first click (a browser stays silent before that). I show a clear "Start" button.',
    'A sound is oscillator -> gain -> destination. I never switch a gain hard: gain.setTargetAtTime(value, ctx.currentTime, 0.05), or it clicks.',
    'Low is 40 to 120 Hz, a voice 200 to 800 Hz. Two oscillators a few Hz apart beat slowly. A filter (BiquadFilter, lowpass) makes it warm.',
    'Sliders (input type=range) for pitch and volume, and I show the number next to each. A "Stop" button always works.',
  ] },
  { id: 'world', title: 'A LITTLE WORLD OR SIMULATION', when: /\b(simulat\w*|world|sky|stars?|planet|orbit|weather|rain|snow|fish|ants?|birds?|flock|grow\w*|garden|clock|gears?|pendulum|particles?|life|moves? by itself)\b/i, lines: [
    'A list of things, each with x, y and a speed. Every frame: move each one by speed * dt, apply one simple rule, draw.',
    'One rule that is true to the real thing beats ten fake ones (gravity pulls down, a gear turns the other way and slower when bigger).',
    'I give the visitor one control that changes the rule (a slider or a click that adds a thing), so they can play with it.',
    'I clear the canvas each frame, or leave a faint trail with a half-transparent fill: both look good, I choose one on purpose.',
  ] },
  { id: 'tool', title: 'A TOOL', when: /\b(tool|timer|stopwatch|counter|calculator|convert\w*|list|planner|tracker|calendar|measure|tuner|metronome|alarm)\b/i, lines: [
    'One job, done well. What goes in is at the top, the answer is big and readable below it.',
    'It answers at once when something changes (the "input" event), without a submit button where it can.',
    'Wrong or empty input does not break it: I show a plain hint instead of NaN.',
    'For time I use Date.now() differences, never a counter of ticks (ticks drift).',
  ] },
  { id: 'story', title: 'A STORY WITH CHOICES', when: /\b(story|adventure|choices?|tale|quest|mystery|riddle|quiz|questions?)\b/i, lines: [
    'All scenes in one object: { start: { text, choices: [{ label, to }] }, ... }. One function show(id) draws a scene and its buttons.',
    'Short scenes (2 or 3 sentences), 2 or 3 choices each, and at least two different endings. Every "to" names a scene that exists.',
    'A "Start again" button on every ending. I keep what the reader picked in a small object when the story needs to remember.',
  ] },
  { id: 'toy', title: 'A DRAWING OR TOUCH TOY', when: /\b(paint\w*|sketch\w*|doodle|scribble|brush|canvas toy|kaleidoscope|pattern|spirograph|mosaic|pixel)\b/i, lines: [
    'pointerdown starts, pointermove draws while down, pointerup stops. I use the canvas position (getBoundingClientRect) so the line is under the finger.',
    'touch-action: none on the canvas, or the page scrolls instead of drawing.',
    'Round line caps and joins. A few colours to pick, one "Clear" button. Mirroring a stroke 4 or 6 times makes a pattern from anything.',
  ] },
  { id: 'machine', title: 'A MACHINE THAT MAKES THINGS UP', when: /\b(generator|machine|random|prank|joke|excuses?|names?|fortune|oracle|poems?|insult|compliment|nonsense|horoscope|invent\w*)\b/i, lines: [
    'Lists of parts (starts, middles, ends) and one function that picks one of each and glues them together.',
    'Many parts make it good: 8 or more per list, in my own dry voice. The same result twice in a row is skipped.',
    'One big button ("Again"), the result large in the middle, and a small count of how many it made.',
    'A surprise now and then (one time in ten something odd happens) keeps people pressing.',
  ] },
];

// The cards that fit what he is writing now (at most two).
export function cardsFor(what, n = 2) {
  const t = String(what ?? '');
  return CARDS.filter((c) => c.when.test(t)).slice(0, n);
}
export const cardText = (cards) => cards.map((c) => `${c.title}\n${c.lines.map((l) => `- ${l}`).join('\n')}`).join('\n');

// ---- His own cards: one trick he wrote down after a program that worked.
export const LEARNED_KEEP = 8;
const words = (t) => new Set(String(t).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3));
// kind: 'program' (the default), 'drawing', 'thing' or 'song': each kind of making has its own short list.
const listOf = (s, kind) => (kind === 'program' ? (s.codeTricks ??= []) : ((s.tricks ??= {})[kind] ??= []));
export function noteLearned(s, text, { name = '', now = Date.now(), kind = 'program' } = {}) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
  if (t.length < 12 || /^(null|none|nothing|n\/?a)\.?$/i.test(t)) return null;
  const have = listOf(s, kind);
  const w = words(t);
  if (have.some((x) => { const o = words(x.text); const both = [...w].filter((k) => o.has(k)).length; return both >= Math.min(w.size, o.size) * 0.6; })) return null; // he knows that one
  const trick = { text: t, from: String(name ?? '').slice(0, 60), at: new Date(now).toISOString() };
  have.push(trick);
  have.splice(0, Math.max(0, have.length - LEARNED_KEEP));
  return trick;
}
export const learnedLines = (s, n = 5, kind = 'program') => (kind === 'program' ? s.codeTricks ?? [] : s.tricks?.[kind] ?? []).slice(-n).map((x) => `${x.text}${x.from ? ` (from "${x.from}")` : ''}`);
