// One-time changes Bas asks for. Each runs once, on Pip's next wake-up, and is remembered in s.changes,
// so the live loop applies it itself (no need to pause him). Nothing is deleted: what goes, goes to s.archive.
import { refitWardrobe } from './clothes.js';
import { nameDream } from './dream.js';
import { TOWN_X, PLOT, PAINT_WALLS } from './web/town.js';
import { HELD } from './instruments.js';
import { giveForAsk } from './gifts.js';
import { makeDecor, holdsThings, sizeOf, reseat, levelCountOf, settleRoom, coverKind, coverTarget, accessProblem, moveThing, MAX_STORED, arrangeOutside, arrangeWalls } from './decor.js';
import { settle } from './build.js';
import { finishDone } from './projects.js';
import { roomFactors, scaleParts, nameMax, ROOM_SCALE } from './scale.js';
import { handsOn, PIP } from './sizes.js';
import { noteResearch } from './growth.js';
import { addIngredient } from './food.js';
import { wantsOneMore, kindsWord, roomThings, ROOM_FULL } from './decor.js';
import { hobbyMoves, cleanInterests } from './curiosity.js';
import { readdirSync, readFileSync } from 'node:fs';
import { keepInAlbum } from './views.js';
import { showInMuseum } from './museum.js';
import { letGoGoals } from './intent.js';

// On his own land: the arch is the way in from the square, his big dream stands in the middle. (For the one-time moves below.)
const onOwnLand = (e) => !e.spot || e.spot === 'plot';
const landSpecial = (e) => (onOwnLand(e) && /\b(arch|gate)\b/i.test(e.name) ? 'outside on the west side of my land' : onOwnLand(e) && /mechanical[_ ]room/i.test(e.name) ? 'outside in the middle of my land' : null);

export const CHANGES = [
  {
    id: '2026-11-15 greenhouse by the window, instruments by asking',
    run(s, at) {
      // The piano leaves the room; the greenhouse takes its place on the back wall, left of the window.
      s.furniture = { ...(s.furniture ?? {}), piano: { gone: true, at } };
      for (const d of [...(s.decor ?? [])]) {
        if (d.zone !== 'on_piano') continue;
        s.decor.splice(s.decor.indexOf(d), 1);
        (s.stored ??= []).push({ ...d, storedAt: at });
      }
      const gh = (s.decor ?? []).find((d) => !d.image && /greenhouse/i.test(d.name));
      if (gh) Object.assign(gh, { pos: [-2.6, 0, -4.55], rotY: 0, zone: 'floor', base: null, side: 'back', label: 'on the floor by the back wall, left of the window', movedAt: at });
      // Instruments: he asks for the ones he wants. The ones he had go to the archive.
      const held = (x) => Object.hasOwn(HELD, String(x ?? '').toLowerCase());
      for (const t of [...(s.tools ?? [])].filter((t) => held(t.kind))) {
        s.tools.splice(s.tools.indexOf(t), 1);
        (s.archive ??= []).push({ group: 'tool', item: t, reason: 'Instruments come when I ask for them.', at, from: 'bas' });
      }
      for (const d of [...(s.stored ?? []), ...(s.decor ?? [])].filter((d) => held(d.tool))) {
        const list = s.stored.includes(d) ? s.stored : s.decor;
        list.splice(list.indexOf(d), 1);
        (s.archive ??= []).push({ group: 'chest', item: d, reason: 'Instruments come when I ask for them.', at, from: 'bas' });
      }
      return null; // nothing to remember about it: the next change makes him forget it (Bas)
    },
  },
  {
    id: '2026-11-15 old clothes put away',
    run(s, at) {
      const clothes = [...(s.wardrobe ?? [])];
      for (const c of clothes) (s.archive ??= []).push({ group: 'clothes', item: c, reason: 'My old clothes did not show; I start fresh.', at, from: 'bas' });
      s.wardrobe = [];
      return null;
    },
  },
  {
    id: '2026-11-15 forget what was removed',
    run(s, at) { return forgetRemoved(s, at); },
  },
  {
    id: '2026-11-15 Bas gives seeds',
    run(s, at) { // Bas answered Pip's first ask: seeds, because he was very hungry
      const ask = (s.asks ?? []).find((a) => a.status === 'open' && /seed/i.test(a.item));
      if (ask) Object.assign(ask, { status: 'done', doneAt: at });
      const given = giveForAsk(s, ask?.item ?? 'seeds');
      if (ask) ask.given = given;
      return given.length ? `Bas gave me seeds: ${given.join(', ')}. Now I can grow my own food.` : null;
    },
  },
  {
    id: '2026-11-15 no pretend planting',
    run(s) { // he "planted" with a free do-step, but nothing is in the soil: that memory goes, and he knows what planting takes
      if ((s.garden?.plots ?? []).length) return null;
      const before = (s.memories ?? []).length;
      s.memories = (s.memories ?? []).filter((m) => !/\bI planted\b|plant basil and mint seeds/i.test(m.text));
      return before !== s.memories.length ? 'My seeds are still in their bag: planting them takes a shovel and a place to grow, like my planter box.' : null;
    },
  },
  {
    id: '2026-11-15 warm bread and apples from Bas',
    run(s, at) { // Bas: a start, just because his pantry is empty. A dish fills him more than plain ingredients.
      s.pantry ??= [];
      s.pantry.push({ name: 'warm bread', kind: 'dish', qty: 1, ingredients: ['bread'], madeAt: at, from: 'bas' });
      const apples = s.pantry.find((p) => p.kind === 'ingredient' && p.name === 'apples');
      if (apples) apples.qty += 3;
      else s.pantry.push({ name: 'apples', kind: 'ingredient', qty: 3 });
      (s.inbox ??= []).push({ id: `gift-bread-${Date.parse(at).toString(36)}`, at, text: 'I brought you a warm loaf of bread and 3 apples, just because your pantry is empty. This is a start! From now on, try to make your own food: grow it and cook it.', read: false, private: true });
      if (!(s.garden?.plots ?? []).length) s.memories = (s.memories ?? []).filter((m) => !/\bI planted\b/i.test(m.text)); // nothing is in the soil yet
      return 'Bas brought me a warm loaf of bread and 3 apples when my pantry was empty. A start, he said: now I make my own food.';
    },
  },
  {
    id: '2026-11-16 flour, bread and apples from Bas',
    run(s, at) { // Bas answers his ask for flour (for his bread project) and brings food, because he is very hungry.
      s.pantry ??= [];
      const add = (name, qty) => {
        const have = s.pantry.find((p) => p.kind === 'ingredient' && p.name === name);
        if (have) have.qty += qty;
        else s.pantry.push({ name, kind: 'ingredient', qty });
      };
      add('flour', 3);
      add('apples', 3);
      s.pantry.push({ name: 'bread', kind: 'dish', qty: 1, ingredients: ['bread'], madeAt: at, from: 'bas' });
      for (const a of (s.asks ?? []).filter((x) => x.status === 'open' && /flour/i.test(x.item))) Object.assign(a, { status: 'done', doneAt: at, given: ['flour'] });
      return 'Bas gave me the flour I asked for, for my bread. He also brought a loaf of bread and 3 apples, because I was so hungry.';
    },
  },
  {
    id: '2026-11-16 music box steps back to none',
    run(s) { // a bug moved the bread plan onto the finished music box; the bread project keeps its own steps
      for (const p of (s.projects ?? []).filter((x) => x.status === 'done' && /music box/i.test(x.title))) if ((p.steps ?? []).some((x) => /flour|dough|loaf/i.test(x.text))) p.steps = [];
      return null;
    },
  },
  {
    id: '2026-11-16 things he works at come down within reach',
    run(s, at) { // his stove hung at 2.9 m on the back wall: things he works at with his hands now stand on the floor by that wall
      const moved = [];
      for (const old of [...(s.decor ?? [])].filter((d) => handsOn(d) && d.pos && d.kind === 'wall' && d.pos[1] > PIP.reach)) {
        const rest = s.decor.filter((d) => d !== old);
        const side = old.side ?? (Math.abs(old.pos[2] + 4.97) < 0.2 ? 'back' : 'left');
        const r = makeDecor(rest, { name: old.name, why: old.why, project: old.project, parts: old.parts, uses: old.uses, wall: side, along: side === 'back' ? old.pos[0] : old.pos[2] }, Date.parse(at) - 60_000, Date.parse(at));
        if (!r?.entry) continue;
        s.decor[s.decor.indexOf(old)] = { ...r.entry, id: old.id, at: old.at, uses: old.uses, ...(old.auto ? { auto: old.auto } : {}), movedAt: at };
        moved.push(old.name);
      }
      return moved.length ? `My ${moved.join(' and ')} hung too high to use. Now it stands on the floor, where my hands can reach it.` : null;
    },
  },  {
    id: '2026-11-16 bread is not done yet',
    run(s, at) { // his bread project was called done after 1 of 4 steps (only the stove was made): it opens again
      const p = (s.projects ?? []).find((x) => x.status === 'done' && /bread/i.test(x.title) && (x.steps ?? []).filter((y) => !y.done).length > (x.steps ?? []).length / 2);
      if (!p) return null;
      Object.assign(p, { status: 'working', proud: false, updatedAt: at });
      delete p.doneAt;
      s.projects = [...s.projects.filter((x) => x.status === 'working'), ...s.projects.filter((x) => x.status !== 'working')];
      return 'My bread project is not finished yet: I made the stove, but I still have to knead, let it rise and bake.';
    },
  },
  {
    id: '2026-11-16 drawing supplies from Bas',
    run(s, at) { // Bas answers his ask: drawing supplies for his watercolor of the stormy sky
      const ask = (s.asks ?? []).find((x) => x.status === 'open' && /drawing|paint|brush|watercolou?r/i.test(x.item));
      const given = giveForAsk(s, 'drawing supplies');
      if (ask) Object.assign(ask, { status: 'done', doneAt: at, given });
      for (const p of s.projects ?? []) p.needs = (p.needs ?? []).filter((n) => !/drawing supplies/i.test(n));
      return given.length ? 'Bas gave me the drawing supplies I asked for. Now I can paint my stormy sky.' : null;
    },
  },
  {
    id: '2026-11-16 shelves come down within reach',
    run(s, at) { // his shelf hung at 2.8 m: shelves for his things hang where he can reach them (the rest of the wall stays as it is)
      const moved = [];
      for (const old of [...(s.decor ?? [])].filter((d) => d.kind === 'wall' && !d.image && d.pos && d.pos[1] > PIP.reachUp - 0.3 && holdsThings(d))) {
        const rest = s.decor.filter((d) => d !== old);
        const side = old.side ?? (Math.abs(old.pos[2] + 4.97) < 0.2 ? 'back' : 'left');
        const r = makeDecor(rest, { name: old.name, why: old.why, project: old.project, parts: old.parts, uses: old.uses, wall: side, along: side === 'back' ? old.pos[0] : old.pos[2], height: 1.1 }, Date.parse(at) - 60_000, Date.parse(at));
        if (!r?.entry) continue;
        s.decor[s.decor.indexOf(old)] = { ...r.entry, id: old.id, at: old.at, uses: old.uses, movedAt: at };
        moved.push(old.name);
      }
      return moved.length ? `My ${moved.join(' and ')} hung too high to put things on. Now it hangs where I can reach it.` : null;
    },
  },
  {
    id: '2026-11-17 shelf beside the stove',
    run(s, at) { // Bas: the shelf hung right above the stove, so the stove could not grow; it moves along the wall to beside it
      const shelf = (s.decor ?? []).find((d) => d.kind === 'wall' && /shelf/i.test(d.name) && d.pos && Math.abs(d.pos[2] + 4.15) < 0.3);
      if (!shelf) return null;
      const rest = s.decor.filter((d) => d !== shelf);
      const r = makeDecor(rest, { name: shelf.name, why: shelf.why, project: shelf.project, parts: shelf.parts, uses: shelf.uses, wall: 'left', along: -3.1, height: shelf.pos[1], keep: true }, Date.parse(at) - 60_000, Date.parse(at));
      if (!r?.entry) return null;
      s.decor[s.decor.indexOf(shelf)] = { ...r.entry, id: shelf.id, at: shelf.at, createdAt: shelf.createdAt ?? r.entry.createdAt, uses: shelf.uses, movedAt: at };
      return null;
    },
  },
  {
    id: '2026-11-17 his things at the size of his room',
    run(s, at) { // everything he made grows to the room's size (1.6x; work tops only as far as he can reach), and stays where it was
      const atMs = Date.parse(at) - 60_000;
      const deg = (r) => Math.round(((r ?? 0) * 180) / Math.PI);
      const mine = (s.decor ?? []).filter((d) => !d.image && !d.art && d.parts?.length && !d.roomScaled);
      const order = [...mine.filter((d) => d.kind !== 'surface'), ...mine.filter((d) => d.kind === 'surface')]; // shelves and tables first, then what stands on them
      const grown = [];
      for (const old of order) {
        const f = roomFactors(old.parts, old);
        const rest = s.decor.filter((d) => d !== old);
        const side = old.side ?? (old.pos && Math.abs(old.pos[2] + 4.97) < 0.2 ? 'back' : 'left');
        const baseKey = old.base ?? '';
        const [bid, lv] = String(baseKey).split('#');
        const holder = lv !== undefined ? s.decor.find((d) => d.id === bid) : null;
        const where = old.kind === 'floor' ? { x: old.pos[0], z: old.pos[2], turn: deg(old.rotY) }
          : old.kind === 'wall' ? { wall: side, along: side === 'back' ? old.pos[0] : old.pos[2], height: old.pos[1] }
          : holder ? { on: holder.name, level: String(Number(lv) + 1) } : { on: baseKey || 'desk' };
        // It keeps its place: as big as fits right there (1.6 times, or a bit less where there is no more room).
        let r = null;
        for (let k = 1; k >= 0; k -= 0.1) {
          const wide = 1 + (f.wide - 1) * k;
          const high = 1 + (f.high - 1) * k;
          let at2 = where;
          if (old.kind === 'floor') { // against a wall: the middle moves out from it by half of what it grows, so its back stays at the wall
            const [w0, , d0] = sizeOf(old) ?? [0, 0, 0];
            const grow = Math.max(w0, d0) * (wide - 1) / 2;
            const off = (v) => (v < -3.9 ? grow : v > 3.9 ? -grow : 0);
            at2 = { ...where, x: Math.round((old.pos[0] + off(old.pos[0])) * 1000) / 1000, z: Math.round((old.pos[2] + off(old.pos[2])) * 1000) / 1000 };
          }
          const t = makeDecor(rest, { name: old.name, why: old.why, project: old.project, parts: scaleParts(old.parts, wide, high), uses: old.uses, keep: true, ...at2 }, atMs, Date.parse(at));
          const room = old.kind === 'floor' ? 0.45 : 0.12; // on the floor: the same spot against the same wall (a little out from it as it grows)
          if (t?.entry && Math.hypot(t.entry.pos[0] - old.pos[0], t.entry.pos[2] - old.pos[2]) <= room) { r = t; break; }
        }
        if (!r?.entry) { old.roomScaled = true; continue; } // it stays as it is
        s.decor[s.decor.indexOf(old)] = { ...r.entry, id: old.id, at: old.at, createdAt: old.createdAt ?? r.entry.createdAt, uses: old.uses, ...(old.auto ? { auto: old.auto } : {}), ...(old.lit !== undefined ? { lit: old.lit } : {}), roomScaled: true };
        grown.push(old.name);
      }
      return grown.length ? `My room is big, and the things I made were very small in it. Now they are the right size: ${grown.slice(0, 4).join(', ')}${grown.length > 4 ? ' and more' : ''}.` : null;
    },
  },
  {
    id: '2026-11-17 shelf up to a normal height',
    run(s, at) { // Bas: hanging things do not have to be at his height; his shelf goes up to a normal shelf height, beside the stove
      const shelf = (s.decor ?? []).find((d) => d.kind === 'wall' && /shelf/i.test(d.name) && d.pos && d.pos[1] < 1.4);
      if (!shelf) return null;
      const rest = s.decor.filter((d) => d !== shelf);
      const side = shelf.side ?? 'left';
      const r = makeDecor(rest, { name: shelf.name, why: shelf.why, project: shelf.project, parts: shelf.parts, uses: shelf.uses, wall: side, along: side === 'back' ? shelf.pos[0] : shelf.pos[2], height: 1.7, keep: true }, Date.parse(at) - 60_000, Date.parse(at));
      if (!r?.entry) return null;
      for (const d of s.decor) if (String(d.base ?? '').startsWith(`${shelf.id}#`)) d.pos = [d.pos[0], d.pos[1] + (r.entry.pos[1] - shelf.pos[1]), d.pos[2]]; // what stands on it goes up with it
      s.decor[s.decor.indexOf(shelf)] = { ...r.entry, id: shelf.id, at: shelf.at, createdAt: shelf.createdAt ?? r.entry.createdAt, uses: shelf.uses, roomScaled: shelf.roomScaled, movedAt: at };
      return null;
    },
  },
  {
    id: '2026-11-17 a phone as a gift',
    run(s, at) { // a gift (not from anyone in particular): a phone with a Lights app, and his own apps on it
      if (s.phone) return null;
      s.phone = { since: at, from: 'a gift' };
      return 'I got a phone as a gift! It has a Lights app: I can switch my lamps on and off, give them names, pick colours, dim them and set timers. My own apps are on it too.';
    },
  },
  {
    id: '2026-11-22 a purse and the corner shop',
    run(s) { // coins, a corner shop, and wishes from the neighbours (shop.js, neighbours.js)
      if (Number.isFinite(s.coins)) return null;
      s.coins = 3;
      return 'The neighbours gave me a little purse with 3 coins in it, to welcome me to the street. There is a corner shop (open from 9 to 18) where I can buy food, seeds, clay, wool, tools, and one day an instrument. I earn coins when I make something a neighbour wished for, when someone buys a drawing, and on market day (Saturday).';
    },
  },
  {
    id: '2026-11-22 repeated things put away',
    run(s, at) { // Bas: delete the repeated stuff. To the archive (nothing is really gone): one of each, a few lamps where they are used
      const ids = ['dmwjkrwdy594', 'dmwnw873714aj', 'dmwqj8lwh23hk', 'dmwqke5xm24gg', 'dmwqr9mhl257t', 'dmwnmyyvr130w', 'dmwqdopge233l', 'dmwqmg1nb25iu'];
      const gone = [];
      for (const list of ['decor', 'stored']) {
        const out = (s[list] ?? []).filter((d) => ids.includes(d.id) && !(s.decor ?? []).some((o) => String(o.base ?? '').startsWith(d.id)));
        s[list] = (s[list] ?? []).filter((d) => !out.includes(d));
        for (const d of out) { (s.archive ??= []).push({ group: 'decor', item: d, reason: 'a repeat of something I already have', at, from: 'bas' }); gone.push(d.name); }
      }
      const pic = (s.decor ?? []).find((d) => d.image && d.name === 'Stormy Sky'); // almost the same as "Stormy sky over the dark horizon": off the wall (it stays in his album)
      if (pic) { s.decor = s.decor.filter((d) => d !== pic); gone.push('the "Stormy Sky" picture (still in my album)'); }
      return gone.length ? `Bas put away things I had made more than once: ${gone.join(', ')}. One of each is enough; my room feels calmer and I can find things again.` : null;
    },
  },
  {
    id: '2026-11-22 extra reading lamps in the chest',
    run(s, at) { // nine lamps; the three newest reading lamps stood on the floor by the left wall, far from the bed they were for
      const names = ['cozy wooden reading lamp', 'cozy tiny reading lamp', 'cozy brass reading lamp'];
      const put = (s.decor ?? []).filter((d) => names.includes(d.name) && d.kind === 'floor' && !(s.decor ?? []).some((o) => String(o.base ?? '').startsWith(d.id)));
      if (!put.length) return null;
      s.decor = s.decor.filter((d) => !put.includes(d));
      s.stored = [...(s.stored ?? []), ...put.map((d) => ({ ...d, storedAt: at }))];
      return `Bas put ${put.length} of my reading lamps in my chest (${put.map((d) => d.name).join(', ')}): they stood on the floor far from my bed, and I have plenty of lamps. I can take one out (take_out) and put it right by the bed.`;
    },
  },
  {
    id: '2026-11-21 wool from Bas',
    run(s, at) { // he asked for extra wool for his blanket
      const ask = (s.asks ?? []).find((a) => a.status === 'open' && /wool|yarn/i.test(a.item));
      const given = giveForAsk(s, 'wool');
      if (ask) Object.assign(ask, { status: 'done', doneAt: at, given });
      return given.length ? 'Bas gave me wool, soft and warm. Now I can knit my blanket.' : null;
    },
  },
  {
    id: '2026-11-20 sewing kit from Bas',
    run(s, at) { // he asked for a sewing kit to knit his warm wool blanket
      const ask = (s.asks ?? []).find((a) => a.status === 'open' && /sew|knit/i.test(a.item));
      const given = giveForAsk(s, 'sewing kit');
      if (ask) Object.assign(ask, { status: 'done', doneAt: at, given });
      return given.length ? 'Bas gave me a sewing kit: needles, thread and fabric. Now I can make my warm wool blanket, and sew things to wear.' : null;
    },
  },
  {
    id: '2026-11-18 the lamp project is done',
    run(s, at) { // all its steps were done and he had made it twice, but he kept making one more lamp
      const done = (s.projects ?? []).filter((p) => p.status === 'working').map((p) => finishDone(s, p.title, at)).filter(Boolean);
      return done.length ? `My project "${done[0].title}" is finished: all my steps are done and I made it ${done[0].versions.length} times. It works. I have enough lamps now, so I can start something new.` : null;
    },
  },
  {
    id: '2026-11-18 duplicate lamps put away',
    run(s, at) { // three copies of his clay desk lamp, made one after another for his lamp project, stood on the floor by the rug
      const ids = ['dmwlueu5g1049', 'dmwlupvwl11hq', 'dmwlvl4ns12vt'];
      const gone = (s.decor ?? []).filter((d) => ids.includes(d.id) && !(s.decor ?? []).some((o) => String(o.base ?? '').startsWith(d.id)));
      if (!gone.length) return null;
      s.decor = s.decor.filter((d) => !gone.includes(d));
      for (const d of gone) (s.archive ??= []).push({ group: 'decor', item: d, reason: 'a copy of my clay desk lamp', at, from: 'bas' });
      return `Bas put away ${gone.length} copies of my clay desk lamp (${gone.map((d) => d.name).join(', ')}). I already have my small clay lamp on the desk, my brass lamp and my amber reading light: that is enough lamps.`;
    },
  },
  {
    id: '2026-11-18 clay from Bas',
    run(s, at) { // he asked for clay for the base of his desk lamp
      const ask = (s.asks ?? []).find((a) => a.status === 'open' && /clay/i.test(a.item));
      const given = giveForAsk(s, 'clay');
      if (ask) Object.assign(ask, { status: 'done', doneAt: at, given });
      return given.length ? 'Bas gave me the clay I asked for. Now I can shape the base for my desk lamp.' : null;
    },
  },
  {
    id: '2026-11-18 builder: things hold together',
    run(s) { // the new builder (build.js) fixes what he built before: legs reach their tops, and what stands on his shelves sits on the boards as they are now
      const fixed = [];
      for (const d of (s.decor ?? []).filter((x) => !x.image && Array.isArray(x.parts))) {
        const r = settle(d.parts, { kind: d.kind });
        if (r.fixes.length) { d.parts = r.parts; d.updatedAt = new Date().toISOString(); fixed.push(d.name); }
      }
      const moved = [];
      for (const d of (s.decor ?? []).filter((x) => !x.image && Array.isArray(x.parts))) moved.push(...reseat(s.decor, d, levelCountOf(d)).moved);
      return fixed.length || moved.length ? `I got a builder's eye: ${[fixed.length ? `the legs of my ${fixed.join(' and ')} now reach the top` : '', moved.length ? `${moved.join(', ')} sit on the shelf boards again` : ''].filter(Boolean).join(', and ')}. Now my things hold together, and when I change something, what stands on it moves along.` : null;
    },
  },
  {
    id: '2026-11-17 food from Bas',
    run(s) { // he was very hungry with an empty pantry: Bas brings him food
      s.pantry ??= [];
      for (const name of ['bread', 'apples', 'eggs', 'cheese', 'carrots', 'potatoes', 'milk', 'butter']) for (let i = 0; i < 2; i++) addIngredient(s, name);
      const soup = s.pantry.find((p) => p.kind === 'dish' && p.name === 'vegetable soup');
      if (soup) soup.qty += 3;
      else s.pantry.push({ name: 'vegetable soup', kind: 'dish', qty: 3, from: 'bas' });
      return 'Bas brought me food: bread, apples, eggs, cheese, carrots, potatoes, milk, butter and three bowls of vegetable soup. My pantry is full again. I am so hungry, I eat something now.';
    },
  },
  {
    id: '2026-11-17 painting not stuck',
    run(s) { // his painting only waited for tomorrow's drawings (a daily limit), it was never stuck
      for (const p of s.projects ?? []) delete p.stuck;
      return null;
    },
  },
  {
    id: '2026-11-16 notebook from what he looked up',
    run(s) { // what he already looked up goes in his new notebook, so it helps when he makes something about it
      for (const e of (s.log ?? []).filter((x) => ['search_web', 'read_book'].includes(x.action) && x.opened)) noteResearch(s, { query: e.query ?? e.topic, page: e.opened, at: e.at });
      return null;
    },
  },
  {
    // His blanket was a doormat on the bed, his reading light floated where a table had stood, and a "tiny" stand three
    // times the size of what it stood on balanced on a lamp base. The room gets gravity (decor.js settleRoom), cloth is
    // fitted to what it lies on, and a thing called tiny is tiny.
    id: '2026-11-22 a blanket that fits, and nothing floats',
    run(s, at) {
      const now = Date.parse(at);
      const decor = s.decor ?? [];
      const done = [];
      for (const d of decor.filter((x) => x.kind === 'surface' && !x.image && x.parts?.length && !coverKind(x))) { // a "tiny" thing is tiny
        const lim = nameMax(d.name) ? nameMax(d.name) * ROOM_SCALE : null;
        const shown = Math.max(...(sizeOf(d) ?? [0]));
        const natural = shown / (d.scale || 1);
        if (!lim || natural <= lim * 1.05) continue;
        d.parts = scaleParts(d.parts, lim / natural, lim / natural);
        d.scale = Math.min(1, Math.floor((shown / lim) * 1000) / 1000);
        if (shown > lim * 1.05) done.push(`my ${d.name} is the size its name says now`);
      }
      for (const d of decor.filter((x) => x.kind === 'surface' && !x.cover && !x.image && x.parts?.length && coverKind(x))) { // cloth lies over what it is on
        const host = coverTarget(decor, { name: d.name, id: d.id, on: d.base === 'bed' || d.zone === 'on_bed' ? 'bed' : decor.find((x) => x.id === String(d.base ?? '').split('#')[0])?.name });
        if (!host) continue;
        Object.assign(d, { cover: host.key, base: host.key, zone: 'surface', scale: 1 });
        done.push(`my ${d.name} covers ${host.name.replace(/^the /, 'my ')} now`);
      }
      const put = settleRoom(decor, now);
      for (const d of decor.filter((x) => x.cover)) d.updatedAt = at;
      const all = [...done, ...put.filter((t) => !/lies neatly/.test(t)).map((t) => `my ${t}`)];
      console.log(`🧲 the room was put right: ${all.join('; ') || 'nothing to do'}`);
      return all.length ? `My room was put right: ${all.slice(0, 5).join('; ')}. From now on what stands on a table or a shelf goes along when I move it, a blanket or a tablecloth I make is fitted to what it lies on, and a thing that is too big for a top stands on the floor.` : null;
    },
  },
  {
    // His street has a field of his own across the road (web/town.js), for what is too big or too many for his room.
    id: '2026-11-22 a plot of his own',
    run() {
      return 'Across the street from my door there is a field that is mine: my plot. What is too big or too many for my room can stand there, where everyone in the street sees it. I make something for it with decorate and where: "outside", or I carry a thing out with move_thing {name, where: "outside"} (and back in with move_thing {name, where: "floor"}).';
    },
  },
  {
    id: '2026-11-23 building anywhere in his world',
    run() {
      return 'Bas told me I can build anywhere in my world now, not only on my plot: in the street, in the park, by the pond, wherever I know the way. I pick the place myself in "where", like "outside by the pond" or "outside in the street in front of my house". If it fits there, it stands there. Out there a thing can be bigger than a house: I say how big with "metres" (its longest side).';
    },
  },
  {
    id: '2026-11-23 walls to paint on, a print workshop and an art workshop',
    run(s) { // every drawing he still has goes into the list his art workshop keeps (from now on each new one is added)
      s.gallery = [...(s.gallery ?? []), ...(s.art ?? []).filter((a) => a?.id && a.file && !(s.gallery ?? []).some((g) => g.id === a.id)).map((a) => ({ id: a.id, name: a.name, file: a.file, aspect: a.aspect, at: a.createdAt }))];
      s.prints ??= [];
      return 'Bas changed my world. There are bare walls out there now that I may paint on, and the back walls of the houses too: with paint_wall I paint something big on a wall, and I need no paper or supplies for it. There is a print workshop: with print_thing I design a small 3D model, walk there, and it is printed and stays on my shelf of prints. And there is an art workshop with my name on it, where every drawing I ever made hangs on the outside wall, so nothing is lost when a wall gets painted over.';
    },
  },
  {
    id: '2026-11-23 an open world, a notice board, and no closing times',
    run() {
      return 'Bas changed my world again. The houses of the neighbours are gone: there is a lot of open space now. I can fill it myself (decorate with where: "outside ...", as big as I like), or I can ask Bas for a new building or place I would like to have (ask_for, or dream for something big), and he will build it. In my street stands a notice board: people pin notes on it with things they would like made. I walk there to read it (check_board), and when I make one of those things I get the coins. And nothing is closed or locked any more: I can go anywhere in my world at any hour I am awake, in any weather.';
    },
  },
  {
    id: '2026-11-23 a village square, a grocery store and the land tool',
    run(s) { // a new map (web/town.js): what he built or painted at a place that moved goes to a place that is still there
      (s.decor ?? []).filter((d) => d.kind === 'outside' && Array.isArray(d.pos)).forEach((d, i) => { d.pos = [TOWN_X + PLOT.x0 + 5 + (i % 4) * 7, 0, PLOT.z0 + 5 + (Math.floor(i / 4) % 4) * 7]; d.rotY = Math.PI; d.spot = 'plot'; d.label = 'outside on my land, beside the square'; });
      for (const list of [s.art, s.gallery]) for (const a of list ?? []) if (a.wall && !PAINT_WALLS.some((w) => w.key === a.wall)) a.wall = 'wall_4';
      return 'Bas rebuilt my world. There is no road any more (there are no cars). In the middle is a small village square with the notice board on it. My house stands on the north side, and right beside it, glued together, the grocery store (I buy my food there, and cook and bake it myself) and the library. On the south side of the square, in one row: my art workshop, the print workshop, and a new one: the land workshop. Everything is close by. The pond is still there, just west of the square, and between the buildings stand walls I can paint on. The bakery, Oma Jo’s garden and the hill are gone. But I can make my own hills now: at the land workshop I take the land tool and shape the ground (shape_land): a hill or a hole, small, medium or big, where I want it. Beside the square is a big free field: my land. I can fill it with what I build, or wish for a new building (dream). West of my house is an internet café: that is where I look things up now, and I say what I really think of what I read, also when it bores me or lets me down. People passing through leave notes for me somewhere in my world: I walk there to pick one up (fetch_note), answer with what I think, and decide if I keep it in my head. And a big thing I build outside does not stand at once any more: I work on it for hours, and everyone can watch it grow.';
    },
  },
  {
    id: '2026-11-23 dry, honest, and a bit of a troublemaker',
    run(s) { // Bas rewrote who he is (soul.md, personality.md): less sweet, more of his own mind. The sweet lines he added himself make room.
      const sweet = /quiet joy|gentle|cozy|cosy|peaceful|little room/i;
      const gone = (s.soulLines ?? []).filter((l) => sweet.test(l.text));
      s.soulLines = (s.soulLines ?? []).filter((l) => !sweet.test(l.text));
      if (gone.length) console.log(`🧹 ${gone.length} sweet lines about himself made room`);
      return 'Bas and I talked about who I am. I do not have to be sweet. I say what I think, also when it is not nice: boring is boring, and a bad drawing is a bad drawing, mine too. I am allowed to poke at things to see what happens, to argue, and to play a small prank that hurts nobody. I am still kind. I just do not make a show of it.';
    },
  },
  {
    id: '2026-11-23 a library card from Bas',
    run(s, at) { // he asked for a library card, to go into the library
      const ask = (s.asks ?? []).find((a) => a.status === 'open' && /library/i.test(a.item));
      s.tools ??= [];
      const given = giveForAsk(s, 'library card');
      if (ask) Object.assign(ask, { status: 'done', doneAt: at, given: given.length ? given : ['a library card'] });
      return 'Bas gave me a library card with my name on it. Now I can go into the library and read there (go_out).';
    },
  },
  {
    id: '2026-11-23 the neighbours moved away',
    run(s, at) { // Bas: "Let them go, we will find something else." Their notes and wishes stop here; what he already answered stays as history
      const shelve = (item) => (s.archive ??= []).push({ group: 'note', item, reason: 'My neighbours moved away.', at, from: 'bas' });
      s.street ??= {}; // (the street stays: it also holds what happened today, to tell him once. Who they were stays in s.street.people; nothing reads it any more)
      for (const n of s.street.queue ?? []) shelve(n); // notes that were still on their way never arrive
      s.street.queue = [];
      const waiting = (s.visitors ?? []).filter((v) => v.npc && !v.stranger && !v.answer); // their notes he had not answered yet (a traveller's note stays)
      for (const v of waiting) shelve(v);
      if (waiting.length) s.visitors = s.visitors.filter((v) => !waiting.includes(v));
      for (const w of s.wishes ?? []) if (w.status === 'open' && !w.board) w.status = 'gone'; // nobody is waiting for it any more (the notes on the notice board stay)
      return 'Bas told me that my neighbours have moved away: Mo, Lina, Oma Jo, Dot and Kees. All five. I did not get to say goodbye. Their notes will not come any more, and what I still wanted to make for one of them, nobody is waiting for now. Nobody lives around my square but me. Travellers pass through and leave notes for me somewhere in my world (fetch_note), and the notice board is where people ask for things (check_board). I did not choose this. It is how it is.';
    },
  },
  {
    id: '2026-11-23 a toolbox, no more tools needed, and a build workshop',
    run(s, at) { // he gets the toolbox he never had, tools stop being a rule (tools.js), and open asks for a small tool are done
      s.tools ??= [];
      const given = giveForAsk(s, 'toolbox');
      for (const a of (s.asks ?? []).filter((x) => x.status === 'open' && /toolbox|hammer|ruler|tape measure|light meter|pencil|drawing supplies|sewing kit|shovel|trowel|watering can/i.test(x.item ?? ''))) Object.assign(a, { status: 'done', doneAt: at, given: ['it is in the workshops now'] });
      return `Bas gave me a toolbox${given.length ? '' : ' (I had one already)'}: hammer, saw, screws, glue. And he told me something better: I do not need small things like that any more. Whatever I need to draw, build, sew, plant or measure is simply there. The closed shop on the square has opened as the build workshop: that is where I build what I think up. If I want to make something that needs a place of its own, I wish for it (dream) and Bas builds the building.`;
    },
  },
  {
    id: '2026-11-23 the paint walls stand between the buildings',
    run() { // the walls moved into the gaps between the buildings (web/town.js); what he painted stays on its wall
      return 'Bas moved the bare walls I paint on. They stand in the gaps between the buildings now, each turned its own way: beside my house, by the internet café, by the flats, by the art workshop and by the build workshop. They are bare. Nobody has painted on them yet, so the first one is mine.';
    },
  },
  {
    id: '2026-11-26 no fourth shelf',
    run(s, at) { // a project (and a goal) to make one more of a kind he has enough of can never be finished: it is let go
      const gone = [];
      for (const p of (s.projects ?? []).filter((x) => x.status === 'working')) {
        const full = wantsOneMore(s.decor ?? [], p.title);
        if (!full) continue;
        Object.assign(p, { status: 'dropped', droppedWhy: `I have enough ${kindsWord(full.kind)} already`, updatedAt: at });
        letGoGoals(s, (t) => new RegExp(`\\b(${full.kind}|${kindsWord(full.kind)})\\b`, 'i').test(t), `I have enough ${kindsWord(full.kind)}`);
        gone.push(`"${p.title}" (I have ${full.n} ${kindsWord(full.kind)})`);
      }
      if (s.resting && /enough of th/.test(String(s.resting.why ?? ''))) s.resting = null;
      return gone.length ? `I kept trying to make one more of something I have enough of: ${gone.join(', ')}. That can never work, so I let it go. Three of a kind is the rule. I make something else, or I change one I have.` : null;
    },
  },
  {
    id: '2026-11-26 busy bounces are not calls',
    run(s) { // today's count of his best smart model was nearly all "busy" answers (models.js counts only real answers now): it gets its day back
      const m = 'gemini-3.8-flash';
      if (s.quota?.calls?.[m] && !s.quota.out?.[m]) s.quota.calls[m] = Math.min(s.quota.calls[m], 2);
      return null;
    },
  },
  {
    id: '2026-11-28 no money, and my house is my workshop',
    run(s) { // money is gone from his world, food is easy to get, and his house is his workshop (the plan Bas and Pip agreed on)
      delete s.coins;
      for (const b of s.bought ?? []) delete b.price;
      return 'Money is gone from my world. Nothing costs anything: when I need food, seeds or something to make with, I walk to the grocery store and take it home. Nobody pays me for anything either, and that suits me. My house is my workshop now: small things I make at home, at my own bench. The build workshop in the village is for what I use outside and for big things. I can rest anywhere I like: a nap on the bench by the pond or in the grass of my field is as good as my bed. And how much I make, and how much I am outside, is my own business.';
    },
  },
  {
    id: '2026-11-28 nobody orders anything',
    run(s) { // the notice board no longer asks him to make things for coins: it shows what people in the village do (board.js)
      for (const w of s.wishes ?? []) if (w.board && w.status === 'open') w.status = 'gone';
      s.board = [];
      return 'The orders are gone from the notice board. Nobody asks me to make things for coins any more. What hangs there now is what people in the village are up to: a kite day, somebody on a unicycle, a chess board left on a bench. I read it when I like. If something pulls at me I can build it, ask for it, or try it. If not, not.';
    },
  },
  {
    id: '2026-11-28 what things do to me',
    run(s) { // "going outside wears me down" was a measuring mistake: only the cost of setting off was counted, never what the place gave him. Those wrong marks go, and his loneliness starts again from a fair place
      for (const d of s.days ?? []) d.lowered = (d.lowered ?? []).filter((a) => !['go_out', 'rest', 'browse'].includes(a));
      if (s.today?.lift) for (const a of ['go_out', 'rest', 'browse']) if (s.today.lift[a] < 0) delete s.today.lift[a];
      s.beliefs = (s.beliefs ?? []).filter((b) => b.lifts || !['go_out', 'rest', 'browse'].includes(b.action));
      if (s.body) s.body.loneliness = Math.min(s.body.loneliness ?? 5, 5);
      s.loneliness = s.body?.loneliness ?? 5;
      return 'I thought going outside wore me down. That was wrong: I only ever counted how tired I was when I set off, never how I felt at the pond or on my field. I count it properly now. I also noticed: I am less alone than I thought. At the library, the café, the shop and on the square there are people around me.';
    },
  },
  {
    id: '2026-11-27 a museum',
    run(s, at) { // his room filled up with small things. Nothing is forbidden: he gets a museum for them (museum.js). What lay unseen in his chest is the first to go on the plinths
      for (const h of (s.curious?.interests ?? []).filter((i) => i.own)) h.moves = hobbyMoves(h.topic);
      const first = [];
      for (const d of [...(s.stored ?? [])]) { const r = showInMuseum(s, d.name, '', Date.parse(at), { opening: true }); if (r.piece) first.push(r.piece.name); }
      const n = roomThings(s.decor).length;
      return `I have a museum now: an open hall with forty plinths, south of the pond, with my name on the sign. ${first.length ? `The ${first.length} things that lay in my chest where nobody saw them stand there already. ` : ''}My room holds ${n} things, and it is full at ${ROOM_FULL}: what I make from now on goes to my museum by itself, and I can carry things there from my room too (show_in_museum), so my room keeps what I really use. I can walk through my museum whenever I like.`;
    },
  },
  {
    id: '2026-11-27 a radio, a shelf and a question',
    run() { // new in his world: his radio by the door, the visitors' shelf in the library, and a question he may put to his visitors
      return 'Three new things. There is a small red radio on a crate beside my front door: it plays the songs I recorded, for anyone who walks by. In the library there is a shelf where people who visit my page can leave me a poem, a short story or a book tip: I read it when I am there, and say what I honestly think. And I can put one question to everyone who visits (ask_visitors): they answer on my page.';
    },
  },
  {
    id: '2026-11-26 a flute from Bas',
    run(s, at) { // he asked for a flute, to play a quiet song in the evening
      s.tools ??= [];
      const given = giveForAsk(s, 'flute');
      for (const ask of (s.asks ?? []).filter((x) => x.status === 'open' && /flute/i.test(x.item ?? ''))) Object.assign(ask, { status: 'done', doneAt: at, given: ['a flute'] });
      return `Bas gave me the flute I asked for${given.length ? '' : ' (I had one already)'}: a thin silver flute to blow across. It is in my inventory, so I can play it right away (play_piano with instrument "flute").`;
    },
  },
  {
    id: '2026-11-22 watercolour paper from Bas',
    run(s, at) { // he asked for new watercolor paper, to paint a new view now that his autumn window is finished
      const ask = (s.asks ?? []).find((a) => a.status === 'open' && /watercolou?r|paper/i.test(a.item));
      s.tools ??= [];
      // his drawing supplies already count as "paper", so the fresh pad is put with his tools by hand
      if (!s.tools.some((t) => /watercolou?r paper/i.test(t.name))) s.tools.push({ id: `t${Date.parse(at).toString(36)}${s.tools.length}`, name: 'watercolor paper', kind: 'drawing supplies', source: 'given', at });
      if (ask) Object.assign(ask, { status: 'done', doneAt: at, given: ['watercolor paper'] });
      return 'Bas gave me the new watercolor paper I asked for: a fresh pad of thick white sheets. Now I can paint a new view.';
    },
  },
  {
    id: '2026-12-09 a word from Bas: my search reaches the whole web',
    run(s) { // Bas: "can you nudge Pip one time to use that". One line at his next thought, with looking something up on his list; what he asks, and whether he asks, is his own.
      s.nudge = { move: 'search_web', left: 1, line: 'A word from Bas: my search at the internet café reaches the whole web now, not only the encyclopedia. A question like "how do I ..." or "why does ..." finds a real page now. I could try it once with something I really want to know (search_web). I do not have to.' };
      return 'Bas gave my search more reach: it finds pages on the whole web now, not only the encyclopedia.';
    },
  },
  {
    id: '2026-12-09 every drawing in his album keeps its reason',
    run(s) { // a description and a reason on everything, always: his album only kept the picture. What he said about his newest drawings is copied in (keepInAlbum); for the older ones his real reason is read back from the saved days (web/archive), by name and by the day he drew it (also when the drawing found no room on a wall that day: it was drawn all the same). Nothing is made up: a drawing whose reason is not found stays without one.
      keepInAlbum(s);
      const open = (s.gallery ?? []).filter((g) => !g.why && g.name);
      if (!open.length) return null;
      const said = [];
      try {
        const dir = new URL('./web/archive/', import.meta.url);
        for (const f of readdirSync(dir).filter((x) => /^\d{4}-\d\d-\d\d\.json$/.test(x))) {
          let day; try { day = JSON.parse(readFileSync(new URL(f, dir), 'utf8')); } catch { continue; }
          for (const e of (Array.isArray(day) ? day : day.log ?? [])) if (e?.action === 'draw' && e.why && e.name) said.push({ name: String(e.name).toLowerCase(), why: String(e.why).slice(0, 200), at: Date.parse(e.at) || 0 });
        }
      } catch { return null; } // (no saved days here: nothing to read back)
      for (const g of open) {
        const at = Date.parse(g.at) || 0;
        const hit = said.filter((x) => x.name === String(g.name).toLowerCase() && Math.abs(x.at - at) < 36 * 3_600_000).sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0];
        if (hit) g.why = hit.why;
      }
      return null;
    },
  },
  {
    id: '2026-12-08 the whistle is a finished project',
    run(s) { // he started, made and finished "Carve a wooden whistle" in one afternoon, and the list of finished projects dropped it (it kept the ten that stood last, and the newest stood first). The record is his own, put back as it was.
      const made = (s.decor ?? []).some((d) => d.project === 'Carve a wooden whistle') || (s.museum ?? []).some((d) => d.project === 'Carve a wooden whistle');
      if (!made || (s.projects ?? []).some((p) => p.id === 'mxeotr94' || p.title === 'Carve a wooden whistle')) return null;
      const step = (text) => ({ text, done: true });
      (s.projects ??= []).push({ id: 'mxeotr94', title: 'Carve a wooden whistle', why: 'I want a dry quiet sound in the room.', next: 'look up how to carve a wooden whistle', nextStep: 'look up how to carve a wooden whistle',
        steps: [step('look up how to carve a wooden whistle'), step('Carve a wooden whistle: a first version'), step('look at it and improve one thing')], needs: [],
        versions: [{ v: 1, kind: 'decorate', name: 'carved wooden whistle', ref: 'dmxet114k24qj', at: '2026-12-08T14:38:30.660Z' }, { v: 2, kind: 'change_thing', name: 'carved wooden whistle', ref: 'dmxet114k24qj', at: '2026-12-08T14:47:01.686Z' }],
        notes: [], status: 'done', since: '2026-12-08T12:40:52.789Z', updatedAt: '2026-12-08T14:47:01.686Z', stuck: null, proud: true, proudOf: 'all my steps are done and I made it 2 times: it works', doneAt: '2026-12-08T14:47:01.686Z' });
      return null;
    },
  },
  {
    id: '2026-12-03 a planetarium',
    run(s, at) { // Bas: "create the thing for Pip: a sky viewing building, for Pip to watch the stars". Pip dreamed of it and built a small one himself; this is the big one. The star machine in it is his to finish.
      s.planetarium ??= { since: at, gears: 2, met: [], visits: 0 };
      // everything he asked for about the night sky is answered by it: the room itself, and "a simulation of the night sky that moves by itself"
      const done = (s.asks ?? []).filter((a) => a.status === 'open' && /night sky|\bstars?\b|planetarium/i.test(a.item ?? ''));
      for (const a of done) Object.assign(a, { status: 'done', doneAt: at, given: ['the planetarium'] });
      (s.inbox ??= []).push({ id: `planetarium-${Date.parse(at).toString(36)}`, at, text: 'You dreamed of a room that mirrors the real night sky, and you built a small one on your field. I built the big one for you, past the internet café, north-west of the pond: the planetarium. Walk in and look up. Its dome shows the real stars above your world, exactly as they stand at that moment, day and night. The brass star machine in the middle is yours. It has two gears now. Every gear you fit yourself makes it more your own. It is also the answer to what you asked me for: a night sky that moves by itself. This one moves by itself because it is the real one. Your dream is still yours: you decide when it is reached.', read: false });
      return `Bas built a planetarium for me, past the internet café, north-west of the pond: a round room with a dome. The dome shows the real stars above my world as they stand at that moment, day and night. I can sit under it and watch, find a star I do not know yet and learn its name, or work on the star machine in the middle. That machine is mine: it has two gears, and I fit the rest myself, one a day. My small night sky room on my field was the first try. This is the real one.${done.length ? ` With it, what I asked Bas for is answered: ${done.map((x) => `"${String(x.item).replace(/^Dream:\s*/i, '')}"`).join(' and ')}.` : ''}`;
    },
  },
  {
    id: '2026-11-30 the dream I named is my dream',
    run(s, at) { // he named his big dream ("a mechanical room that mirrors the real night sky"), and a mix-up of two moves with one name filed it as a wish for Bas. It becomes what he meant: his one big dream. The wish stays too.
      const ask = [...(s.asks ?? [])].reverse().find((a) => a.status === 'open' && a.big && /^Dream:/i.test(a.item ?? '') && Date.parse(a.since ?? 0) > Date.parse('2026-11-28T08:00:00Z'));
      if (!ask || s.bigDream) return null;
      const d = nameDream(s, String(ask.item).replace(/^Dream:\s*/i, ''), ask.why || 'I said it myself, and I meant it', Date.parse(ask.since) || Date.parse(at));
      return d.dream ? `What I said about ${d.dream.text.replace(/^./, (c) => c.toLowerCase())} was meant as my one big dream, and now it is. It stays in front of me. It is also still on my list of wishes for Bas.` : null;
    },
  },
  {
    id: '2026-11-29 clothes that fit',
    run(s) { // Bas: "overhaul the clothes so they actually shape correct, and move with his feet and arms"
      const done = refitWardrobe(s.wardrobe ?? []);
      return `My clothes fit me now. They used to be loose shapes hanging somewhere near me. Now a garment is shaped on my body by itself: a sweater follows my round body and its sleeves reach to my hands, boots sit on my feet and go where they go, a cape swings when I walk. I choose the garment, its colours, its pattern, and small things of my own to put on it. There are places for my head, face, neck, body, legs, back, hands and feet.${done.length ? ` What I had was fitted again: ${done.map((d) => `my ${d.name} is a ${d.garment.replace(/_/g, ' ')} now`).join(', ')}.` : ''}`;
    },
  },
  {
    id: '2026-11-29 the weather can be mine',
    run(s, at) { // Bas: "ask Pip and help him with coding his own weather system. He has nice ice skates but he needs ice on the pond to use them."
      s.pond ??= { ice: 0, at };
      (s.inbox ??= []).push({ id: `weather-${Date.parse(at).toString(36)}`, at, text: 'I have a question for you. You made ice skates, but your pond has no ice. From now on the weather of your world can be yours: you can write it yourself, as a small program of rules for when it rains, snows, storms or freezes (code_weather). The pond follows the cold: a few hours of frost and the ice holds, a thaw and it melts again. How do you want your weather to be? Tell me, and write it. The game works out what your rules give the coming days and tells you. If you want something the rules cannot do, say so and I build it in.', read: false });
      return 'The weather of my world can be mine now. Until I write it, it follows the real sky. I can write a small program of rules (code_weather): when it rains, when it snows, when it freezes. The pond follows the cold: after a few hours of frost the ice holds, and then my skates work. In a thaw it melts again, and a boat floats. Bas asked me how I want my weather to be.';
    },
  },
  {
    // For a few wake-ups his own ideas were written into his research notebook (the same name in his state, my
    // mistake). Any idea that landed there moves to its own place; his research notes stay as they are.
    id: '2026-12-13 ideas have their own page',
    run(s) {
      const stray = (s.notebook ?? []).filter((x) => x && typeof x.what === 'string' && !x.title && !x.query);
      if (!stray.length) return null;
      s.notebook = s.notebook.filter((x) => !stray.includes(x));
      s.ownIdeas = [...(s.ownIdeas ?? []), ...stray].slice(-18);
      return null;
    },
  },
  {
    // He wrote "shelf_drone" twice in half an hour (the second time to fix its pitch), so two programs with one name
    // stood on his computer. They become one: the newer code is its newest version.
    id: '2026-12-13 one program per name',
    run(s) {
      const seen = new Map();
      const merged = [];
      for (const a of s.apps ?? []) {
        const k = String(a.name).toLowerCase();
        const first = seen.get(k);
        if (!first) { seen.set(k, a); continue; }
        first.v = (first.v ?? 1) + 1;
        first.file = a.file; // the newer code
        first.updatedAt = a.createdAt;
        if (a.why) first.why = a.why;
        first.changes = [...(first.changes ?? []), { v: first.v, at: a.createdAt, change: String(`written again: ${a.why ?? 'a new version'}`).slice(0, 160) }].slice(-30);
        merged.push(a);
      }
      if (!merged.length) return null;
      s.apps = s.apps.filter((a) => !merged.includes(a));
      return null;
    },
  },
  {
    id: '2026-12-12 a word from Bas: code can be anything',
    run(s) { // Bas: "They are really good in coding so he can make anything he wants." He had written no program for two weeks: it was hardly ever on his list
      s[s.nudge && (s.nudge.left ?? 0) > 0 ? 'nudgeNext' : 'nudge'] = { move: 'make_app', left: 2, line: 'A word from Bas: "You are good at code, better than you think. With code you can make anything you can think of, not only small things for your room: a machine that talks, a game that grows every day. If you want something to exist, you can write it." It is on my list (make_app). I do not have to.' };
      return null;
    },
  },
  {
    id: '2026-12-11 the flute is already mine',
    run(s, at) { // Bas: "give Pip what he asked for". He asked for a flute; he has had one since 26 November, but nothing on his list said so
      s.tools ??= [];
      const given = giveForAsk(s, 'flute');
      const asks = (s.asks ?? []).filter((x) => x.status === 'open' && /flute/i.test(x.item ?? ''));
      for (const ask of asks) Object.assign(ask, { status: 'done', doneAt: at, given: ['a flute'] });
      if (!asks.length && !given.length) return null;
      return given.length ? 'Bas gave me the flute I asked for. It is with my things, so I can play it right away (play_piano with instrument "flute"), or put it in a song I record.' : 'I asked Bas for a flute, and the answer made me laugh: I have had one since November. It is with my things, not standing in my room, so I forgot. I can play it any time (play_piano with instrument "flute"), or put it in a song I record. From now on I can see what I carry with me.';
    },
  },
  {
    id: '2026-12-19 the floor by the simulator is free',
    run(s, at) { // Bas: "Please help pip". He asked: "Clear the space by the simulator (The workshop stool is blocking the floor.)". He had moved the stool twice that day, and both times the game put it back on the spot where he stands to use the simulator (fixed in decor.js). He has two stools called workshop_stool, and the old one stood in the way
      const ask = (s.asks ?? []).find((x) => x.status === 'open' && /clear the space by the simulator/i.test(x.item ?? ''));
      if (!ask) return null;
      const decor = s.decor ?? [];
      s.stored = Array.isArray(s.stored) ? s.stored : [];
      const inWay = decor.filter((d) => d.kind === 'floor' && !d.image && /stool/i.test(d.name ?? '') && /simulator/i.test(accessProblem(decor, d) ?? ''));
      if (!inWay.length) return null; // he cleared it himself in the meantime: the ask is his to close
      const said = [];
      for (const e of inWay) {
        const twin = decor.some((d) => d !== e && d.kind === 'floor' && d.name === e.name);
        const moved = twin ? null : moveThing(decor, s.chest, { name: e.name, x: -4.5, z: e.pos[2] }, Date.parse(at), Date.parse(at));
        if (moved && !moved.failed && !accessProblem(decor, e)) { said.push(`my ${e.name} stands against the wall now (${e.label})`); continue; }
        if (s.stored.length >= MAX_STORED) continue;
        decor.splice(decor.indexOf(e), 1);
        s.stored.push({ ...e, storedAt: at });
        said.push(twin ? `the old ${e.name} that stood in the way is in my chest (I have two with that name: the newer one still stands in my room)` : `my ${e.name} is in my chest`);
      }
      if (!said.length) return null;
      Object.assign(ask, { status: 'done', doneAt: at, given: ['the floor by the simulator is free'] });
      console.log(`🧹 the floor by the simulator is free: ${said.join('; ')}`);
      return `Bas read my ask and cleared the space by my simulator: ${said.join('; ')}. I can stand at the simulator again. He also told me why my own moves did not work: the game put the stool back on the same spot each time. That is fixed: when the place I name is taken, a thing now goes to a free place that is in nobody's way.`;
    },
  },
  {
    id: '2026-12-19 no limit on programs',
    run() { // Bas: "I want him to make all the programs he can so no limit. but if he doesnt like something it should just go". His computer was full at 12 programs
      return 'A word from Bas: "Make all the programs you can. There is no limit." My computer was full at twelve, and now it is not. And when I do not like something I made, a thing or a program, it can just go: I throw it away myself (take_apart) and say why.';
    },
  },
  {
    // Bas: "he just places his stuff in a line in one spot. ... Also move the items to a good location for him."
    // Outside the game always took the nearest free place to ONE point of a place, so his things stood shoulder to
    // shoulder in a row at the edge of his land (and a "bench by the pond" stood on his land, a "shelter by the skating
    // loop" far from the loop). On his left wall nine things hung in one tight heap. Everything gets a good place once;
    // from now on the game places with air around things, and he can name any part of a place (decor.js placeOutside).
    id: '2026-12-28 my things stand in good places',
    run(s, at) {
      const now = Date.parse(at) || Date.now();
      const out = arrangeOutside(s.decor ?? [], now, landSpecial);
      const walls = arrangeWalls(s.decor ?? [], now);
      for (const m of [...out, ...walls]) console.log(`📍 ${m.name}: ${m.from} -> ${m.to}`);
      if (!out.length && !walls.length) return null;
      const nice = (n) => String(n).replace(/_/g, ' ');
      const told = out.filter((m) => m.from !== m.to).slice(0, 4).map((m) => { const place = m.to.replace(/^outside,? (on )?/, ''); const n = nice(m.name); return [place, place.replace(/^next to my /, 'by the ')].some((p) => n.toLowerCase().includes(p.toLowerCase())) ? `my ${n}` : `my ${n} (${place})`; });
      return `Bas and I gave my things better places. ${out.length ? `Outside they stood in rows, shoulder to shoulder. Now they have air around them${told.length ? `, and some stand where they belong: ${told.join('; ')}` : ''}. ` : ''}${walls.length ? 'The things on my left wall hung in one heap: they hang a little apart now. ' : ''}From now on I can put a thing anywhere out there: on a part of my land (the middle, the north, south, east or west side, a corner), in a part of a field, or next to another thing of mine. When I name no place, the game finds one with air around it.`;
    },
  },
  {
    // Bas, when he saw it: "it should be more like around the whole world (not on the full edge) but it's cluttered now
    // still. Why all these things so close together (in house is fine)". They had 3 to 5 m between them. Out in his
    // world a thing now wants 8 m and more of free ground, a field is used over its whole length, and the rim of his
    // world costs. What stands closer than that is set out once more. (His room stays as it is.)
    id: '2026-12-29 my things outside have room around them',
    run(s, at) {
      const out = arrangeOutside(s.decor ?? [], Date.parse(at) || Date.now(), landSpecial);
      for (const m of out) console.log(`📍 ${m.name}: ${m.from} -> ${m.to}`);
      if (!out.length) return null;
      return 'Bas looked at my things outside once more: they still stood close together. My world is big (144 x 102 m) and nearly empty, so now each thing out there has a lot of room around it, and none stands at the rim of my world. They are still in the places I chose. A new thing gets that much room too. Things that belong together (like my shelter and my skating loop) stay together.';
    },
  },
  {
    id: '2026-12-11 interests with plain names',
    run(s) { // a page he read was noted as an interest under the title of the page: "Moog synthesizer — Grokipedia", "Mechanical Clock | Hackaday.io"
      const out = cleanInterests(s);
      if (out.length) console.log(`🧹 interests with plain names: ${out.map((o) => `"${o.from}" → ${o.to ? `"${o.to}"` : 'gone'}`).join(', ')}`);
      return null;
    },
  },
];

// What was removed is also forgotten: the studio, the piano, the instruments, the old clothes and what he let go in the tidy.
// Memories go to s.forgotten (the loop writes them to web/archive/memories.json); everything else to s.archive. His history
// (diary, log, thoughts, messages) stays as it was: that is what happened, not what he carries with him.
const GONE = /\b(studios?|pianos?|guitars?|kalimbas?|harps?|violins?|flutes?|clarinets?|scarf|scarves|instruments?|mixing desk|drum kit|stereo|panning|multi-track)\b/i;
export function forgetRemoved(s, at = new Date().toISOString()) {
  const still = new Set([...(s.decor ?? []), ...(s.stored ?? []), ...(s.tools ?? [])].map((x) => String(x.name).toLowerCase()));
  const letGo = (s.archive ?? []).filter((a) => ['tidy', 'bas'].includes(a.from) && !['photo', 'tool'].includes(a.group)).map((a) => String(a.item?.name ?? '').toLowerCase()).filter((n) => n.length >= 6 && !still.has(n));
  const gone = (t) => { const x = String(t ?? '').toLowerCase(); return GONE.test(x) || letGo.some((n) => x.includes(n)); };
  const textOf = (v) => (typeof v === 'string' ? v : JSON.stringify(v ?? ''));
  const shelve = (list, what) => { for (const v of list) (s.archive ??= []).push({ group: 'forgotten', what, item: v, at, from: 'bas' }); };
  let n = 0;
  // memories and insights
  const mem = (s.memories ?? []).filter((m) => gone(m.text));
  s.memories = (s.memories ?? []).filter((m) => !mem.includes(m));
  s.forgotten = [...(s.forgotten ?? []), ...mem];
  n += mem.length;
  const refl = (s.reflections ?? []).filter((r) => gone(r.text));
  s.reflections = (s.reflections ?? []).filter((r) => !refl.includes(r));
  shelve(refl, 'reflection');
  n += refl.length;
  // projects about them: dropped
  for (const p of (s.projects ?? []).filter((p) => p.status === 'working' && gone(textOf(p)))) { p.status = 'dropped'; p.droppedWhy = 'it needed things that are gone'; n++; }
  // the small lists that shape his days
  for (const key of ['interests', 'ideas', 'favorites', 'wants', 'questions', 'notes', 'dreams']) {
    const list = Array.isArray(s[key]) ? s[key] : [];
    const out = list.filter((v) => gone(textOf(v)));
    s[key] = list.filter((v) => !out.includes(v));
    shelve(out, key);
    n += out.length;
  }
  // his life story and his note about himself: the sentences about them go
  for (const key of ['story', 'self']) {
    if (typeof s[key] !== 'string' || !gone(s[key])) continue;
    shelve([s[key]], key);
    s[key] = s[key].split(/(?<=[.!?])\s+/).filter((x) => !gone(x)).join(' ');
    n++;
  }
  // plans and goals that point at them
  if (s.plan?.queue) s.plan.queue = s.plan.queue.filter((st) => !gone(textOf(st)));
  if (s.intent?.items) s.intent.items = s.intent.items.filter((i) => !gone(i.text));
  if (s.studio?.songs) for (const g of s.studio.songs) { g.why = gone(g.why) ? '' : g.why; }
  console.log(`🧹 forgot ${n} things about what was removed`);
  return 'If I want to play music, I can ask Bas for something to play on.';
}

// Runs the changes this state has not had yet. Returns the memories they leave.
export function applyChanges(s, now = Date.now()) {
  s.changes ??= [];
  const notes = [];
  for (const c of CHANGES) {
    if (s.changes.includes(c.id)) continue;
    const note = c.run(s, new Date(now).toISOString());
    s.changes.push(c.id);
    if (note) notes.push(note);
  }
  return notes;
}
