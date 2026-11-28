// His clothes: garments that are shaped on his body. He chooses the garment, colours, pattern and small things on it.
import assert from 'node:assert/strict';
const { makeClothes, garmentOf, refitWardrobe, wear, takeOff, wornNow, SLOTS, GARMENTS, garmentList, MAX_EXTRAS } = await import('../clothes.js');
const { FORMATS, fakeMade, applyMade } = await import('../maker.js');
const { CHANGES } = await import('../changes.js');
const ok = (name) => console.log(`ok  ${name}`);
const now = Date.parse('2026-11-29T10:00:00Z');

// ---- every garment has its place on his body
{
  assert.deepEqual(Object.keys(SLOTS), ['head', 'face', 'neck', 'body', 'legs', 'back', 'hands', 'feet']);
  assert.deepEqual([GARMENTS.beanie, GARMENTS.glasses, GARMENTS.scarf, GARMENTS.sweater, GARMENTS.trousers, GARMENTS.cape, GARMENTS.mittens, GARMENTS.skates], ['head', 'face', 'neck', 'body', 'legs', 'back', 'hands', 'feet']);
  assert.ok(Object.keys(GARMENTS).length >= 38);
  assert.match(garmentList(), /- feet \(on both his feet\): boots, shoes, socks, slippers, skates/);
}
ok('eight places on his body, and what can be worn there');

// ---- his own words find the garment
{
  const pairs = { 'warm wool cap': 'beanie', 'a red bobble hat': 'beanie', 'baseball cap': 'cap', 'tall top hat': 'top_hat', 'wizard hat with stars': 'wizard_hat', 'straw hat': 'hat', 'round glasses': 'glasses', 'sunglasses': 'sunglasses', 'striped scarf': 'scarf', 'bow tie': 'bow_tie', 'a tie': 'tie', 'tiny fabric pouch': 'necklace', 'thick sweater': 'sweater', 'rain coat': 'coat', 'warm wool blanket': 'cape', 'little backpack': 'backpack', 'mittens': 'mittens', 'ice skates': 'skates', 'rubber boots': 'boots', 'bed socks': 'socks', 'dungarees': 'trousers' };
  for (const [words, g] of Object.entries(pairs)) assert.equal(garmentOf(null, words), g, words);
  assert.equal(garmentOf('top hat'), 'top_hat');
  assert.equal(garmentOf('party_hat', 'anything'), 'party_hat', 'the word itself wins');
  assert.equal(garmentOf('a snorkel'), null);
}
ok('his own words find the garment that comes closest');

// ---- he makes clothes: garment, colours, pattern, small things of his own
{
  const w = [];
  const a = makeClothes(w, { name: 'skating_boots', garment: 'skates', color: '#F4F4F4', color2: '#333', pattern: 'stripes', extras: [{ shape: 'sphere', size: [0.9], color: '#ff0000', on: 'top', glow: true }, { shape: 'lava', size: [1] }, ...Array.from({ length: 9 }, () => ({ shape: 'box', size: [0.05, 0.05, 0.05], color: '#00ff00', on: 'sideways' }))], why: 'for the ice' }, now, now);
  assert.equal(a.entry.name, 'skating boots');
  assert.deepEqual([a.entry.slot, a.entry.garment, a.entry.color, a.entry.color2, a.entry.pattern, a.entry.worn], ['feet', 'skates', '#f4f4f4', '#333333', 'stripes', true]);
  assert.equal(a.entry.extras.length, MAX_EXTRAS);
  assert.ok(a.entry.extras[0].size[0] <= 0.2 && a.entry.extras[0].glow && a.entry.extras[1].on === 'top', 'small things stay small, and sit on a side the game knows');
  assert.equal(a.entry.parts, undefined, 'no loose shapes any more');
  const b = makeClothes(w, { name: 'felt slippers', what: 'soft slippers for the evening', color: 'red' }, now, now);
  assert.deepEqual([b.entry.garment, b.entry.color, b.entry.pattern], ['slippers', '#c9744a', 'plain'], 'no garment given: his words decide; a colour the game cannot read becomes a default');
  assert.deepEqual(wornNow(w).map((c) => c.name), ['felt slippers'], 'one thing on his feet at a time');
  assert.match(makeClothes(w, { name: 'snorkel', garment: 'snorkel' }, now, now).failed, /does not know that garment.*feet: boots, shoes/);
  assert.match(makeClothes(w, { garment: 'scarf' }, now, now).failed, /name/);
  assert.equal(wear(w, 'skating boots', now).slot, 'feet');
  assert.deepEqual(wornNow(w).map((c) => c.name), ['skating boots']);
  assert.equal(takeOff(w, 'feet').name, 'skating boots');
  const again = makeClothes(w, { name: 'felt slippers', garment: 'slippers', color: '#112233' }, now, now);
  assert.equal(w.length, 2);
  assert.equal(again.entry.color, '#112233', 'made again: the same piece, new colours');
}
ok('he makes clothes: a garment, his colours, his pattern, and small things of his own');

// ---- his old clothes (loose shapes) become garments once
{
  const w = [
    { id: 'c1', name: 'warm wool cap', slot: 'head', worn: true, scale: 1, at: [0, 1.05, 0], parts: [{ shape: 'roundbox', size: [0.35, 0.25, 0.35], pos: [0, 0.1, 0], rot: [0, 0, 0], color: '#d4a373' }, { shape: 'sphere', size: [0.06], pos: [0, 0.3, 0], rot: [0, 0, 0], color: '#fefae0' }], createdAt: '2026-11-20T10:00:00Z' },
    { id: 'c2', name: 'warm wool blanket', slot: 'body', worn: true, parts: [{ shape: 'roundbox', size: [0.8, 0.08, 0.7], pos: [0, 0, 0], rot: [0, 0, 0], color: '#d4a373' }], createdAt: '2026-11-21T10:00:00Z' },
    { id: 'c3', name: 'tiny fabric pouch', slot: 'neck', worn: true, parts: [{ shape: 'roundbox', size: [0.2, 0.2, 0.1], pos: [0, 0, 0], rot: [0, 0, 0], color: '#dda15e' }], createdAt: '2026-11-22T10:00:00Z' },
    { id: 'c4', name: 'thing with no name for it', slot: 'back', worn: false, parts: [{ shape: 'box', size: [0.2, 0.2, 0.1], pos: [0, 0, 0], rot: [0, 0, 0], color: '#000000' }] },
  ];
  const done = refitWardrobe(w);
  assert.deepEqual(done.map((d) => [d.name, d.garment, d.slot]), [['warm wool cap', 'beanie', 'head'], ['warm wool blanket', 'cape', 'back'], ['tiny fabric pouch', 'necklace', 'neck']]);
  assert.deepEqual([w[0].color, w[0].color2, w[0].parts, w[0].worn], ['#d4a373', '#fefae0', undefined, true]);
  assert.ok(w[3].parts && !w[3].garment, 'what no garment fits keeps its old shapes');
  assert.equal(refitWardrobe(w).length, 0, 'only once');
  const s = { wardrobe: [{ id: 'c9', name: 'red scarf', slot: 'neck', worn: true, parts: [{ shape: 'box', size: [0.2, 0.2, 0.1], pos: [0, 0, 0], rot: [0, 0, 0], color: '#cc0000' }] }] };
  assert.match(CHANGES.find((c) => c.id === '2026-11-29 clothes that fit').run(s), /My clothes fit me now.*my red scarf is a scarf now/);
}
ok('his old clothes are fitted again: the garment their name sounds like, in their own colours');

// ---- the maker knows the garments
{
  assert.match(FORMATS.make_clothes, /"garment".*"color".*"pattern".*"extras".*"thinks"/);
  assert.ok(!/"parts"/.test(FORMATS.make_clothes));
  const made = applyMade({ action: 'make_clothes', details: { what: 'a scarf', why: 'cold ears' } }, fakeMade({ action: 'make_clothes', details: { name: 'long scarf' } }));
  const r = makeClothes([], made.details, now, now);
  assert.deepEqual([r.entry.garment, r.entry.slot, r.entry.pattern], ['scarf', 'neck', 'stripes']);
}
ok('the maker gets the list of garments, and what it answers becomes real clothes');
console.log('clothes: ok');
