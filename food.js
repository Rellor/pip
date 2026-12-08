// Pip's pantry and kitchen. A small daily stock of plain ingredients refills by itself, so he never starves.
// Dishes are cooked in a kitchen he builds himself. Eating a dish fills him more than a plain snack.
import { isToday } from './days.js';

export const BASICS = ['bread', 'rice', 'eggs', 'potatoes', 'carrots', 'apples', 'milk', 'cheese', 'flour', 'butter', 'onions', 'tomatoes'];
export const MAX_PANTRY = 24;
export const MAX_COOKS_PER_DAY = 4;
export const DISH_GAIN = 5;
export const INGREDIENT_GAIN = 2.5;
export const PLAIN_GAIN = 3; // something he just eats, not from his own pantry
// Something to eat when he did not say what: from his own pantry first, else something plain that is always in the house.
const ALWAYS = ['bread with cheese', 'an apple', 'a bowl of soup', 'porridge', 'a boiled egg', 'toast with jam', 'a pear', 'rice with vegetables', 'pancakes', 'a handful of nuts'];
export function anyFood(s, random = Math.random) {
  const own = (s.pantry ?? []).filter((p) => p.qty > 0).sort((a, b) => (b.kind === 'dish') - (a.kind === 'dish'))[0];
  return own ? own.name : ALWAYS[Math.floor(random() * ALWAYS.length)];
}

const clean = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const same = (a, b) => {
  const x = clean(a, 80).toLowerCase();
  const y = clean(b, 80).toLowerCase();
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
};
const find = (pantry, name, kind) => pantry.find((p) => p.qty > 0 && (!kind || p.kind === kind) && same(p.name, name));

// A new day: every plain ingredient is back to at least 2.
export function refillPantry(s, now = Date.now()) {
  s.pantry ??= [];
  const day = new Date(now).toISOString().slice(0, 10);
  const newDay = s.pantryDay !== day;
  s.pantryDay = day;
  for (const name of BASICS) {
    const have = s.pantry.find((p) => p.kind === 'ingredient' && p.name === name);
    if (!have) s.pantry.push({ name, kind: 'ingredient', qty: 2 }); // a new plain ingredient shows up right away
    else if (newDay) have.qty = Math.max(have.qty, 2);
  }
}

// A thing in his room that is a kitchen: judged by its name and by what he said it is for.
export function kitchenIn(decor) {
  return (decor ?? []).find((d) => !d.image && /kitchen|stove|oven|cooker|hob|cooking|kettle/i.test(`${d.name} ${(d.uses ?? []).map((u) => u.label).join(' ')}`)) ?? null;
}

export function pantryText(s) {
  const dishes = (s.pantry ?? []).filter((p) => p.kind === 'dish' && p.qty > 0).map((p) => `${p.name} x${p.qty} (${p.from === 'bas' ? 'a gift from Bas, I did not make it' : 'a dish I cooked'})`);
  const stuff = (s.pantry ?? []).filter((p) => p.kind === 'ingredient' && p.qty > 0).map((p) => `${p.name} x${p.qty}`);
  const kitchen = kitchenIn(s.decor);
  return `${[...dishes, ...stuff].map((x) => `- ${x}`).join('\n') || '- nothing right now'}\n${kitchen ? `My kitchen: ${kitchen.name}. I can cook with it.` : 'I have no kitchen yet. I can build one myself with decorate and then cook.'}`;
}

// What eating this would give, or null when it is not in the pantry (then it is a plain snack).
export function mealGain(pantry, food) {
  const dish = find(pantry ?? [], food, 'dish');
  if (dish) return { item: dish, gain: DISH_GAIN };
  const ing = find(pantry ?? [], food, 'ingredient');
  return ing ? { item: ing, gain: INGREDIENT_GAIN } : null;
}

// What a dish asks for that is not in his pantry now (he gets it at the grocery store on the way: pip.js).
export const missingFor = (s, d) => [...new Set((Array.isArray(d?.ingredients) ? d.ingredients : []).map((x) => clean(x, 40)).filter(Boolean).slice(0, 4).filter((w) => !find(s.pantry ?? [], w, 'ingredient')))];

// What a plain dish of that name is made of, when he names no ingredients and has none (all of it is at the grocery store).
const PLAIN = [[/soup|stew|broth/, ['potatoes', 'carrots', 'onions']], [/bread|loaf|bun|roll/, ['flour', 'butter']], [/pancake|cake|pie|tart|crumble/, ['flour', 'eggs', 'milk']], [/omelet|egg/, ['eggs', 'cheese']], [/rice|risotto/, ['rice', 'tomatoes']], [/toast|sandwich/, ['bread', 'cheese']], [/apple/, ['apples', 'butter']], [/potato|mash|chips|fries/, ['potatoes', 'butter']]];
export const plainRecipe = (dish, other = ['bread', 'cheese']) => (PLAIN.find(([re]) => re.test(String(dish ?? '').toLowerCase())) ?? [null, other])[1];

// Cooks a dish from ingredients in the pantry. Needs a kitchen. Returns { ok, dish } or { failed }.
export function cook(s, d, now = Date.now()) {
  s.pantry ??= [];
  s.cookedAt ??= [];
  const dish = clean(d?.dish ?? d?.name, 60);
  const wanted = (Array.isArray(d?.ingredients) ? d.ingredients : []).map((x) => clean(x, 40)).filter(Boolean).slice(0, 4);
  if (!dish || !wanted.length) return { failed: 'a dish needs a name and 1 to 4 ingredients' };
  if (!kitchenIn(s.decor)) return { failed: 'I have no kitchen in my room yet. I can build one myself first: a small stove or oven, with decorate (name it a stove, oven or kitchen), and then cook' };
  if (s.cookedAt.filter((t) => isToday(t, now)).length >= MAX_COOKS_PER_DAY) return { failed: `I already cooked ${MAX_COOKS_PER_DAY} times today` };
  const used = [];
  for (const w of wanted) {
    const hit = find(s.pantry, w, 'ingredient');
    if (!hit || used.includes(hit)) {
      const have = s.pantry.filter((p) => p.kind === 'ingredient' && p.qty > 0).map((p) => p.name).join(', ');
      return { failed: `I have no ${w} in my pantry. A dish like a loaf is cooked, not an ingredient. Right now I can cook with: ${have || 'nothing'}` };
    }
    used.push(hit);
  }
  const have = s.pantry.find((p) => p.kind === 'dish' && p.name.toLowerCase() === dish.toLowerCase());
  if (!have && s.pantry.length >= MAX_PANTRY) return { failed: 'my pantry is full' };
  for (const u of used) u.qty -= 1;
  if (have) have.qty = Math.min(3, have.qty + 1);
  else s.pantry.push({ name: dish, kind: 'dish', qty: 1, ingredients: wanted, madeAt: new Date(now).toISOString() });
  s.pantry = s.pantry.filter((p) => p.qty > 0 || p.kind === 'ingredient');
  s.cookedAt = [...s.cookedAt, new Date(now).toISOString()].slice(-10);
  return { ok: true, dish };
}

// Something Bas gave him that he asked for is added as an ingredient (at most 2 each).
export function addIngredient(s, name) {
  s.pantry ??= [];
  const n = clean(name, 40);
  if (!n) return false;
  const have = s.pantry.find((p) => p.kind === 'ingredient' && same(p.name, n));
  if (have) have.qty = Math.min(6, have.qty + 2);
  else if (s.pantry.length < MAX_PANTRY) s.pantry.push({ name: n.toLowerCase(), kind: 'ingredient', qty: 2 });
  return true;
}

// Eating something from the pantry: takes one away. Returns the gain to use.
export function eatFromPantry(s, food) {
  const m = mealGain(s.pantry, food);
  if (!m) return null;
  m.item.qty -= 1;
  s.pantry = s.pantry.filter((p) => p.qty > 0 || p.kind === 'ingredient');
  return m.gain;
}

// Very hungry: his body takes over and he eats first (like anyone who forgot to eat all day).
export function hungerFirst(s, steps, offered) {
  if (!(s.fullness <= 2) || steps.some((x) => x.action === 'eat') || !offered.some((m) => m.name === 'eat')) return steps;
  return [{ action: 'eat', details: { food: anyFood(s) }, thought: 'My tummy is rumbling. I eat something first.', enjoyment: 7 }, ...steps];
}
