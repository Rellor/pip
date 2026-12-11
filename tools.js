import { HELD } from './instruments.js';
// Tools: to do some things Pip needs the right tool, like a person needs pencils to draw.
// A tool is any thing he names: pencils, a hammer, a telescope. He can make it himself (decorate with "tool": "its name"),
// ask for it, or be given it. It must be in his inventory to be used. A step can say what it needs ("needs": "a ladder").
// TOOL_KINDS / NEEDS are only the fixed rules for a few actions; for everything else Pip himself says what a step needs.

export const TOOL_KINDS = {
  'drawing supplies': { words: /pencil|marker|crayon|paint|brush|\bpens?\b|drawing|sketch|paper|art suppl|\bink\b|easel/i, hint: 'pencils, markers, paint, paper', for: 'drawing with draw' },
  'sewing kit': { words: /\bsew|needle|thread|fabric|yarn|knit|stitch|tailor/i, hint: 'needle, thread, fabric', for: 'making clothes with make_clothes' },
  ruler: { words: /\bruler|tape measure|measuring|yardstick|meter ?stick|\bmeasure\b/i, hint: 'a ruler or tape measure', for: 'measuring things with measure' },
  'light meter': { words: /light ?meter|lux|luminance|photometer|brightness meter|glow-?o/i, hint: 'a light meter, like the Lux-O-Matic 3000', for: 'checking how bright a place is with check_light' },
  shovel: { words: /shovel|trowel|spade|\bhovel\b|garden tool/i, hint: 'a little shovel or trowel', for: 'planting seeds with plant' },
  'watering can': { words: /watering|gieter|sprinkl|water can/i, hint: 'a watering can', for: 'watering plants with water' },
  synthesizer: { words: /synth|synthesi[sz]er|moog|keytar|drum machine|sampler/i, hint: 'a synthesizer, for the synth sounds in a recording', for: 'synth and synthbass sounds in record_song and play_piano' },
  toolbox: { words: /hammer|\bsaw\b|tool|screw|\bnails?\b|glue|drill|wrench|carpent|workbench|pliers/i, hint: 'hammer, saw, screws, glue', for: 'building big things step by step with extend_thing' },
};
// What needs which tool.
export const NEEDS = { draw: 'drawing supplies', make_clothes: 'sewing kit', extend_thing: 'toolbox', measure: 'ruler', check_light: 'light meter', plant: 'shovel', water: 'watering can' };

const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// "a cup of pencils" -> "drawing supplies". null when it is not a tool kind we know.
export function toolKind(name) {
  const n = clip(name, 80).toLowerCase();
  if (!n) return null;
  if (Object.hasOwn(TOOL_KINDS, n)) return n;
  return Object.entries(TOOL_KINDS).find(([, k]) => k.words.test(n))?.[0] ?? null;
}

// What a tool is called: its known kind ("drawing supplies") or, for anything else, its own name.
export function toolLabel(v) {
  const n = clip(typeof v === 'string' ? v : '', 40).toLowerCase();
  if (!n || ['no', 'none', 'false', 'null', 'n/a'].includes(n)) return null;
  return toolKind(n) ?? n;
}

export function ensureTools(s) {
  s.tools = (Array.isArray(s.tools) ? s.tools : []).filter((t) => t && typeof t.name === 'string' && t.name).map((t) => ({ ...t, kind: t.kind || toolLabel(t.name) || t.name.toLowerCase() }));
}

const stem = (w) => w.replace(/(es|s)$/, '');
const words = (x) => (String(x).toLowerCase().match(/[a-z]{4,}/g) ?? []).map(stem).filter((w) => !['some', 'with', 'from', 'that', 'this', 'for', 'tool', 'tools', 'kit', 'supplies'].includes(w));
// Does this inventory item fit what a step needs? "pencils" fits "a cup of pencils", "drawing supplies" fits "markers".
export function fits(item, needs) {
  const a = `${item.name} ${item.kind}`.toLowerCase();
  const n = clip(needs, 60).toLowerCase();
  if (!n) return true;
  if (a.includes(n) || n.includes(item.name.toLowerCase())) return true;
  const k = toolKind(n);
  if (k && (item.kind === k || toolKind(item.name) === k)) return true;
  const have = new Set(words(a));
  return words(n).some((w) => have.has(w));
}

export const MAX_TOOLS = 20; // (it was 12: with a toolbox, wood and a guitar it was full, and a gift from Bas could not be put in)

// Every tool of his. Only the ones in his inventory can be used. One he put in his room or chest must be taken back first.
export function toolList(s) {
  return [
    ...s.tools.map((t) => ({ kind: t.kind, name: t.name, where: 'in his inventory', usable: true })),
    ...s.decor.filter((d) => d.tool).map((d) => ({ kind: d.tool, name: d.name, where: 'in his room', usable: false })),
    ...(s.stored ?? []).filter((d) => d.tool).map((d) => ({ kind: d.tool, name: d.name, where: 'in his chest', usable: false })),
  ];
}
export const hasTool = (s, kind) => s.tools.some((t) => t.kind === kind || toolKind(t.name) === kind);

// null when he can do it, otherwise why not.
// (He used to need the right tool for some things: pencils to draw, a toolbox to build on, a watering can to water.
// Bas, 2026-11-23: "make it so that he doesn't need small stuff like that anymore". So nothing is ever missing: what
// he needs to make something is there, in the workshops of his village. His inventory is simply what he owns.)
export function missingTool() {
  return null;
}

// Something he asked for was given to him. Returns the new inventory tool or null.
export function addTool(s, name, at = new Date().toISOString()) {
  const kind = toolLabel(name);
  if (!kind || s.tools.length >= MAX_TOOLS || s.tools.some((x) => fits(x, name))) return null;
  const t = { id: `t${Date.now().toString(36)}${s.tools.length}`, name: clip(name, 40) || kind, kind, source: 'given', at };
  s.tools.push(t);
  return t;
}

export function toolsText(s) {
  const mine = toolList(s);
  const inv = mine.filter((x) => x.usable);
  const away = mine.filter((x) => !x.usable);
  const fixed = Object.entries(TOOL_KINDS).map(([kind, k]) => `${k.for} needs ${kind} (${k.hint})`).join('; ');
  return `MY INVENTORY (what I can use; at most ${MAX_TOOLS} tools)
${inv.length ? inv.map((x) => `- ${x.name}`).join('\n') : '- nothing yet'}
${away.length ? `Tools I put away (I cannot use them there, take_tool brings them back): ${away.map((x) => `${x.name} (${x.where})`).join(', ')}\n` : ''}(How tools work is explained in my instructions.)
`;
}


// A tool he makes goes straight into his inventory. Returns { tool } or { failed }.
export function craftTool(s, d, kind, parts, at = new Date().toISOString()) {
  const name = clip(d.name, 40);
  if (!name) return { failed: 'he did not give it a name' };
  if (s.tools.length >= MAX_TOOLS) return { failed: 'his inventory is full' };
  if (s.tools.some((x) => x.kind === kind)) return { failed: `he already has ${kind} in his inventory` };
  const t = { id: `t${Date.now().toString(36)}${s.tools.length}`, name, kind, source: 'made', why: clip(d.why, 200), parts: parts ?? null, at };
  s.tools.push(t);
  return { tool: t };
}

// The rules for tools never change, so they are part of the fixed instructions.
export const toolsGuide = () => `TOOLS\nI do not need a tool for anything I do. What I need to draw, build, sew, plant, water or measure is always there: the workshops in my village have it. My inventory is simply what I own. I never ask for a small tool, and I never write "needs" on a step for one.\n`;

// He wrote "tool": "..." on something he makes. It only counts when the thing really is that tool (pencils are drawing supplies, a car is not).
export function toolFor(d) {
  const kind = toolLabel(d?.tool);
  if (!kind) return null;
  const name = clip(d.name, 60).toLowerCase();
  if (toolKind(name) === kind || name.includes(kind) || kind.includes(name)) return kind;
  const have = new Set(words(name));
  return words(`${kind} ${clip(d.tool, 40)}`).some((w) => have.has(w)) ? kind : null;
}

// He wants something he already has ("flute", when a flute has been with his things for weeks): { a, how }, or null.
// More of a material ("more wool", "another ball of wire") is a real want.
export function alreadyMine(s, item) {
  const t = String(item ?? '').toLowerCase();
  if (!t || /\b(more|extra|another|new|second|bigger|better|other|spare)\b/.test(t)) return null;
  const have = (s.tools ?? []).find((x) => new RegExp(`\\b${String(x.name).toLowerCase().replace(/[^a-z0-9 ]/g, '')}\\b`).test(t));
  if (!have) return null;
  const plays = Object.keys(HELD).includes(String(have.kind).toLowerCase());
  return { a: `${/^[aeiou]/.test(have.name) ? 'an' : 'a'} ${have.name}`.replace(/^an? (wool|wire|wood|clay|drawing supplies)$/, '$1'), how: plays ? `I play it with play_piano (instrument "${have.kind}"), or in a song I record.` : 'I can use it right away.' };
}
