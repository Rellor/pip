// What he says in a free step ("do") when he really means to make something: "build a plain wooden rack", "carve a
// wooden whistle", "draw the pond". Saying it makes nothing, so the game turns it into the real move (pip.js).
const SAID = '(?:i\\s+)?(?:(?:will|want to|start(?:\\s+to)?|begin(?:\\s+to)?|finally|now)\\s+){0,3}';
const THING = '((?:a|an|my own|my|the|another|one|some|two|three)\\s+.{3,})';
const SAID_MAKING = [
  [new RegExp(`^${SAID}(?:build(?:ing)?|carv(?:e|ing)|sculpt(?:ing)?|craft(?:ing)?|construct(?:ing)?|assembl(?:e|ing)|whittl(?:e|ing)|weld(?:ing)?|forg(?:e|ing))\\s+${THING}`, 'i'), 'decorate'],
  [new RegExp(`^${SAID}(?:draw(?:ing)?|sketch(?:ing)?|paint(?:ing)?)\\s+(?!.{0,12}\\b(?:curtains?|blinds?|bath|breath|wall|line|attention|water)\\b)${THING}`, 'i'), 'draw'],
  [new RegExp(`^${SAID}(?:sew(?:ing)?|knit(?:ting)?|stitch(?:ing)?)\\s+${THING}`, 'i'), 'make_clothes'],
  [new RegExp(`^${SAID}(?:compos(?:e|ing)|record(?:ing)?|writ(?:e|ing))\\s+((?:a|an|my|the|one)\\s+(?:\\w+\\s+){0,3}(?:song|tune|melody)\\b.*)`, 'i'), 'record_song'],
];
const NOT_A_THING = /^(?:a|an|my|the|some)\s+(?:plan|list|note|fire|mess|noise|face|decision|choice|wish|habit|routine|start|point|case|bit|little|moment|while|break)\b/i;
export function saidMaking(what) {
  const t = String(what ?? '').trim();
  for (const [re, move] of SAID_MAKING) { const m = re.exec(t); if (m && !NOT_A_THING.test(m[1])) return { move, what: m[1].replace(/[.!]+$/, '') }; }
  return null;
}
