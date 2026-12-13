// His own plan for each day: three or four small things he wants to do today, picked from what is true in his life (his project, a thing to learn,
// something to look after, music, an old thing to go back to, a place to explore). The game ticks them off when a step really did one.
// It is a plan he can ignore, never an order. Ticking one off gives a small lift, a few times a day at most, so it cannot be farmed.
import { saidMaking } from './said.js';
const MAKE = ['decorate', 'extend_thing', 'change_thing', 'draw', 'make_app', 'update_app', 'make_clothes', 'make_move', 'blueprint'];
const MAKE_NEW = ['decorate', 'draw', 'make_app', 'make_clothes', 'make_move', 'blueprint', 'record_song', 'build_outside', 'print_thing', 'make_plaything', 'paint_wall', 'write'];
const NEW_THING = /^\s*(?:(?:build|carve|sculpt|craft|draw|paint|sew|knit|compose|record|print)\b|(?:make|write)\s+(?:a|an|one|some|something)\b)/i; // a goal that names a new thing to make
const namesNew = (text) => NEW_THING.test(text ?? '') || Boolean(saidMaking(text)); // ("saw some scrap pine and hammer together a tray" names a new thing as well)
const OUT_NEEDS = [
  [/\bpaint\w*\b.*\bwall\b|\bwall\b.*\bpaint\w*\b|\bmural\b/i, ['paint_wall']],
  [/\b(?:dig|heap|pile up|shape|raise)\b.*\b(?:hill|hole|mound|pit|land|ground|earth)\b/i, ['shape_land']],
  [/\bprint(?:ing)?\b/i, ['print_thing']],
  [/\b(?:build|put up|raise)\b/i, ['build_outside', 'make_plaything', 'print_thing']],
];
const MATCH = {
  make: (e, s, i) => (i.big ? (s.projects ?? []).some((p) => Date.parse(p.since ?? 0) >= Date.parse(`${s.intent.day}T00:00:00Z`)) : namesNew(i.text) ? MAKE_NEW.includes(e.action) || MAKE_NEW.includes(e.as) : MAKE.includes(e.action)), // ("build a rack" was ticked off when he moved another thing to the bench)
  learn: (e) => ['search_web', 'read_book'].includes(e.action),
  tend: (e) => ['water', 'plant', 'harvest', 'cook'].includes(e.action),
  music: (e, s, i) => ['play_piano', 'record_song', 'compose'].includes(e.action) || (saidMaking(i?.text)?.move === 'decorate' && (MAKE_NEW.includes(e.action) || MAKE_NEW.includes(e.as))), // (a goal to build something that sounds, "stretch a wire across a box": the thing really made counts too)
  revisit: (e) => ['use', 'add_use', 'change_thing', 'place_picture', 'take_out', 'move_thing', 'extend_thing'].includes(e.action),
  outside: (e, s, i) => { // really out: not a quick errand. A goal that names what he does out there needs that very thing ("paint a wall" was ticked off by a walk)
    const must = /\bor\b/i.test(i?.text ?? '') ? null : OUT_NEEDS.find(([re]) => re.test(i?.text ?? ''))?.[1]; // (a goal that leaves the choice open, "a walk, a painting on a wall, or a hill", is done by any of them)
    if (must) return must.includes(e.as);
    return (e.action === 'go_out' && !['fetch_note', 'check_board'].includes(e.as) && e.place !== 'shop') || ['paint_wall', 'shape_land', 'print_thing', 'build_outside'].includes(e.as);
  },
  fresh: (e, s, i) => (i.moves ?? []).includes(e.as ?? e.action) || (i.moves ?? []).includes(e.action), // a kind of thing he had not touched for a week (week.js): done when one of its moves really happened
  explore: (e) => (e.action === 'walk_to' && /hall|door|window/i.test(String(e.object ?? ''))) || e.action === 'take_photo' || e.action === 'check_light',
};
const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
const hash = (t) => [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

function candidates(s, now) {
  const c = {};
  const proj = (s.projects ?? []).find((p) => p.status === 'working' && p.next);
  c.make = proj ? `go on with my project "${proj.title}": ${proj.next}` : 'start something bigger than a small thing: a project with steps (projects_add)';
  const ints = s.interests ?? [];
  c.learn = `find something out about ${ints.length ? ints[(hash(dayOf(now)) % ints.length)] : 'how music is made'} (or how music works)`;
  c.tend = 'look after my plants, my pantry or my kitchen';
  const owned = (s.tools ?? []).map((t) => t.kind);
  const fresh = ['guitar', 'violin', 'flute', 'clarinet', 'kalimba', 'harp'].find((i) => owned.includes(i));
  c.music = fresh ? `make music a new way: the ${fresh} in a new tune, or a recording` : 'make music, or ask for something to play on';
  const old = (s.decor ?? []).filter((d) => !d.image && d.pos && now - Date.parse(d.usedAt || d.createdAt) > 36 * 3_600_000).sort(() => 0);
  const pick = old.length ? old[hash(dayOf(now)) % old.length] : null;
  c.revisit = pick ? `go back to my "${pick.name}": use it, change it, give it a new use or a better place` : 'go back to something I made earlier';
  c.explore = 'go somewhere in my house I have not been today, or look at something through a window';
  c.outside = 'go outside: a walk to the pond, my field or the green stone, a painting on a wall, or a hill or a hole on my land';
  return c;
}

export function ensureIntentions(s, now = Date.now()) {
  s.intent ??= { day: null, streak: 0, items: [] };
  const d = dayOf(now);
  if (s.intent.day === d) return false;
  const prev = s.intent;
  const kept = prev.items.length > 0 && prev.items.every((i) => i.done || i.gone);
  const c = candidates(s, now);
  const h = hash(d);
  const second = ['music', 'tend', 'revisit'][h % 3];
  const cats = [h % 3 === 0 ? 'make' : 'revisit', 'learn', second === 'revisit' && h % 3 !== 0 ? 'music' : second, 'outside']; // every day one thing takes him out of his room; a new thing to make only every third day
  s.intent = { day: d, streak: prev.day && kept ? (prev.streak || 0) + 1 : 0, items: cats.map((cat) => ({ cat, text: c[cat], done: false, ...(cat === 'make' && !(s.projects ?? []).some((p) => p.status === 'working' && p.next) ? { big: true } : {}) })) };
  return true;
}

// Ticks off what the new log entries did. Returns the intentions that just got done.
export function markIntentions(s, entries) {
  const out = [];
  for (const e of entries) {
    if (e.failed || e.fallback) continue;
    for (const i of s.intent?.items ?? []) if (!i.done && !i.gone && MATCH[i.cat]?.(e, s, i)) { i.done = true; out.push(i); }
  }
  return out;
}

export function intentionsText(s) {
  const it = s.intent?.items ?? [];
  if (!it.length) return '';
  return `TODAY I WANT TO (my own plan for today. I can change it, ignore it or do it in any order)\n${it.map((i) => (i.gone ? `- [-] ${i.text} (I let this one go: ${i.gone})` : `- [${i.done ? 'x' : ' '}] ${i.text}`)).join('\n')}${s.intent.streak ? `\nI kept all my plans ${s.intent.streak} day${s.intent.streak === 1 ? '' : 's'} in a row.` : ''}`;
}

// A goal that can never work today (one more of a kind he has enough of) is let go: it stops pulling at him.
export function letGoGoals(s, test, why) {
  const out = [];
  for (const i of s.intent?.items ?? []) if (!i.done && !i.gone && test(i.text)) { i.gone = String(why).slice(0, 80); out.push(i); }
  return out;
}
