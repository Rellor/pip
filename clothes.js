// Clothes Pip can make and wear.
// A piece of clothing is a garment that is shaped on his real body by the page (web/wear.js): a sweater follows his
// egg-shaped body and its sleeves reach to his hands, boots are on his feet and go where they go. He chooses the
// garment, its colours, its pattern, and up to six small things of his own to put on it (a bell, a badge, a feather).
// The code checks everything: the place on his body, the garment, the colours, how many he can have.
import { cleanParts } from './decor.js';
import { isToday } from './days.js';

export const MAX_CLOTHES = 24;
export const MAX_CLOTHES_PER_DAY = 6;
export const MAX_EXTRAS = 6;
// Where on his body, and what can be worn there.
export const SLOTS = {
  head: { label: 'on his head', garments: ['beanie', 'cap', 'hat', 'top_hat', 'crown', 'party_hat', 'wizard_hat', 'bow', 'headband', 'earmuffs', 'flower'] },
  face: { label: 'on his face', garments: ['glasses', 'sunglasses', 'monocle', 'mask', 'moustache'] },
  neck: { label: 'round him, just under his face', garments: ['scarf', 'bow_tie', 'tie', 'necklace', 'bandana'] },
  body: { label: 'round his body', garments: ['sweater', 't_shirt', 'vest', 'coat', 'apron'] },
  legs: { label: 'round his lower half', garments: ['trousers', 'shorts', 'skirt'] },
  back: { label: 'on his back', garments: ['cape', 'backpack', 'wings'] },
  hands: { label: 'on both his hands', garments: ['mittens', 'gloves', 'bracelets'] },
  feet: { label: 'on both his feet', garments: ['boots', 'shoes', 'socks', 'slippers', 'skates'] },
};
export const GARMENTS = Object.fromEntries(Object.entries(SLOTS).flatMap(([slot, v]) => v.garments.map((g) => [g, slot])));
export const PATTERNS = ['plain', 'stripes', 'dots'];
const SIDES = ['top', 'front', 'back', 'left', 'right'];
// Words he may use for a garment, and the garment the game knows them as.
const ALIASES = [
  [/\b(bobble ?hat|woolly hat|wool(len)? (hat|cap)|knit(ted)? (hat|cap)|beanie|toque|nightcap)\b/, 'beanie'], [/\b(baseball cap|flat cap|cap)\b/, 'cap'], [/\b(top ?hat|cylinder hat)\b/, 'top_hat'], [/\b(crown|tiara)\b/, 'crown'], [/\bparty ?hat\b/, 'party_hat'], [/\b(wizard|witch|pointed|pointy) ?hat\b/, 'wizard_hat'],
  [/\b(sun ?hat|straw hat|cowboy hat|bowler|fedora|helmet|hat)\b/, 'hat'], [/\b(hair ?bow|ribbon)\b/, 'bow'], [/\b(head ?band|hair ?band|bandeau|wreath)\b/, 'headband'], [/\b(ear ?muffs|headphones)\b/, 'earmuffs'], [/\bflower\b/, 'flower'],
  [/\b(sun ?glasses|shades)\b/, 'sunglasses'], [/\bmonocle\b/, 'monocle'], [/\b(glasses|spectacles|goggles)\b/, 'glasses'], [/\b(eye ?mask|mask|blindfold)\b/, 'mask'], [/\b(moustache|mustache|beard)\b/, 'moustache'],
  [/\b(scarf|shawl|muffler)\b/, 'scarf'], [/\bbow ?tie\b/, 'bow_tie'], [/\b(neck ?tie|tie)\b/, 'tie'], [/\b(necklace|pendant|medal|chain|pouch|amulet|locket)\b/, 'necklace'], [/\b(bandana|kerchief|neckerchief|bib)\b/, 'bandana'],
  [/\b(sweater|jumper|pullover|hoodie|cardigan|jersey)\b/, 'sweater'], [/\b(t-?shirt|shirt|top|blouse)\b/, 't_shirt'], [/\b(vest|waistcoat|gilet)\b/, 'vest'], [/\b(coat|jacket|raincoat|parka|robe|overall|anorak)\b/, 'coat'], [/\b(apron|smock|pinafore)\b/, 'apron'],
  [/\b(trousers|pants|jeans|leggings|dungarees)\b/, 'trousers'], [/\b(shorts|trunks)\b/, 'shorts'], [/\b(skirt|kilt|tutu|dress)\b/, 'skirt'],
  [/\b(cape|cloak|mantle|blanket|poncho)\b/, 'cape'], [/\b(back ?pack|rucksack|satchel|knapsack|bag)\b/, 'backpack'], [/\bwings?\b/, 'wings'],
  [/\b(mittens?|mitts?)\b/, 'mittens'], [/\bgloves?\b/, 'gloves'], [/\b(bracelets?|bangles?|wrist ?bands?|watch)\b/, 'bracelets'],
  [/\b(ice ?)?skates?\b/, 'skates'], [/\b(boots?|wellies|wellingtons)\b/, 'boots'], [/\b(slippers?|clogs?)\b/, 'slippers'], [/\bsocks?\b/, 'socks'], [/\b(shoes?|sneakers|trainers|sandals)\b/, 'shoes'],
];
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const hex = (v) => (/^#[0-9a-f]{6}$/i.test(String(v ?? '').trim()) ? String(v).trim().toLowerCase() : /^#[0-9a-f]{3}$/i.test(String(v ?? '').trim()) ? `#${String(v).trim().slice(1).split('').map((x) => x + x).join('')}`.toLowerCase() : null);
// The garment he means: the word itself when the game knows it, else what his words sound like (name and what he asked for).
export function garmentOf(word, ...more) {
  const w = str(word, 40).toLowerCase().replace(/[\s-]+/g, '_');
  if (GARMENTS[w]) return w;
  const text = [word, ...more].map((x) => str(x, 120).toLowerCase().replace(/_/g, ' ')).join(' | ');
  for (const [re, g] of ALIASES) if (re.test(text)) return g;
  return null;
}
// The small things of his own on a garment: a simple shape, small, on a side of it.
function cleanExtras(list) {
  const out = [];
  for (const e of Array.isArray(list) ? list : []) {
    if (!e || typeof e !== 'object') continue;
    const p = cleanParts([{ shape: e.shape, size: Array.isArray(e.size) ? e.size : [e.size], pos: [0, 0, 0], color: e.color, glow: e.glow }])?.[0];
    if (!p) continue;
    const big = Math.max(...p.size.map(Number).filter(Number.isFinite), 0.01);
    const k = Math.min(1, 0.2 / big); // never bigger than his hand
    out.push({ shape: p.shape, size: p.size.map((v) => Math.round(Math.max(0.008, v * k) * 1000) / 1000), color: p.color, ...(p.glow ? { glow: true } : {}), on: SIDES.includes(e.on) ? e.on : 'top' });
    if (out.length >= MAX_EXTRAS) break;
  }
  return out;
}

const find = (wardrobe, name) => {
  const n = str(name, 60).toLowerCase();
  if (!n) return null;
  return wardrobe.find((x) => x.name.toLowerCase() === n) ?? wardrobe.find((x) => x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())) ?? null;
};

// He makes something to wear (or makes an old one again, differently), and wears it unless he says not to.
// Returns { entry } or { failed }. Changes `wardrobe`.
export function makeClothes(wardrobe, details, atMs, now = Date.now()) {
  const d = details && typeof details === 'object' ? details : {};
  const name = str(d.name, 60).replace(/_/g, ' ');
  if (!name) return { failed: 'he did not give it a name' };
  const garment = garmentOf(d.garment, name, d.what);
  if (!garment) return { failed: `the game does not know that garment. I pick the one that comes closest: ${Object.entries(SLOTS).map(([slot, v]) => `${slot}: ${v.garments.join(', ')}`).join('; ')}. What makes it mine are its colours, its pattern and the small things I put on it` };
  const slot = GARMENTS[garment];
  const old = wardrobe.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!old && wardrobe.length >= MAX_CLOTHES) return { failed: 'his wardrobe is full' };
  if (wardrobe.filter((x) => isToday(x.madeAt || x.createdAt, now)).length >= MAX_CLOTHES_PER_DAY) return { failed: 'he has already made enough clothes for today' };
  const wear = d.wear !== false;
  const color = hex(d.color) ?? '#c9744a';
  const entry = {
    id: old?.id ?? `c${now.toString(36)}${wardrobe.length}`,
    name,
    slot,
    garment,
    color,
    ...(hex(d.color2) ? { color2: hex(d.color2) } : {}),
    ...(hex(d.color3) ? { color3: hex(d.color3) } : {}),
    pattern: PATTERNS.includes(d.pattern) ? d.pattern : 'plain',
    ...(d.glow === true ? { glow: true } : {}),
    extras: cleanExtras(d.extras),
    why: str(d.why, 200),
    worn: wear || (old?.worn ?? false),
    wornAt: new Date(atMs + 6000).toISOString(),
    createdAt: old?.createdAt ?? new Date(now).toISOString(),
    madeAt: new Date(now).toISOString(),
  };
  if (entry.worn) for (const x of wardrobe) if (x.slot === slot && x.id !== entry.id) x.worn = false;
  if (old) { for (const k of ['parts', 'scale', 'at', 'color2', 'color3', 'glow']) delete old[k]; Object.assign(old, entry); }
  else wardrobe.push(entry);
  return { entry: old ?? entry };
}

// Clothes from before (a few loose shapes in a box) become real garments: the garment its name sounds like, in the
// colours it had. Returns what changed, in words. What no garment fits keeps its old shapes.
export function refitWardrobe(wardrobe) {
  const out = [];
  for (const c of wardrobe ?? []) {
    if (c.garment) continue;
    const garment = garmentOf(null, c.name);
    if (!garment) continue;
    const colors = [...new Set((c.parts ?? []).map((p) => hex(p.color)).filter(Boolean))];
    const was = c.slot;
    c.garment = garment;
    c.slot = GARMENTS[garment];
    c.color = colors[0] ?? '#c9744a';
    if (colors[1]) c.color2 = colors[1];
    if (colors[2]) c.color3 = colors[2];
    c.pattern = 'plain';
    c.extras = [];
    for (const k of ['parts', 'scale', 'at']) delete c[k];
    c.madeAt = c.madeAt ?? c.createdAt;
    c.refitAt = new Date().toISOString();
    out.push({ name: c.name, garment, slot: c.slot, was });
  }
  // two things in one place: the newest stays on
  for (const slot of Object.keys(SLOTS)) { const on = (wardrobe ?? []).filter((c) => c.worn && c.slot === slot); for (const c of on.slice(0, -1)) c.worn = false; }
  return out;
}

// He puts something on (what he wore in that place before comes off).
export function wear(wardrobe, name, atMs) {
  const e = find(wardrobe, name);
  if (!e) return { failed: 'he does not have clothes with that name' };
  for (const x of wardrobe) if (x.slot === e.slot) x.worn = false;
  e.worn = true;
  e.wornAt = new Date(atMs + 3000).toISOString();
  return { name: e.name, slot: e.slot };
}

// He takes something off: by name, or by place on his body ("head").
export function takeOff(wardrobe, nameOrSlot) {
  const key = str(nameOrSlot, 60).toLowerCase();
  const e = (Object.hasOwn(SLOTS, key) ? wardrobe.find((x) => x.slot === key && x.worn) : null) ?? find(wardrobe, key);
  if (!e) return { failed: 'he does not have clothes with that name' };
  if (!e.worn) return { failed: 'he is not wearing that' };
  e.worn = false;
  return { name: e.name, slot: e.slot };
}

export const wornNow = (wardrobe) => wardrobe.filter((x) => x.worn);
// For the maker: every garment, by its place on his body.
export const garmentList = () => Object.entries(SLOTS).map(([slot, v]) => `- ${slot} (${v.label}): ${v.garments.join(', ')}`).join('\n');
