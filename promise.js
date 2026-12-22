// A yes is a promise. Bas: "if he says something that he was doing he should do it", "it should have prio".
// Pip said yes to a Christmas tree and then, for three days, chose other things at every thought (he built a lamp and
// an arch with a bell meanwhile). So from his next thought on, what he said yes to is the first thing he does, as soon
// as it can be done: the game puts that step in front of his other steps. He can still change his mind and say no
// (tasks_answer), and then nothing is put in front.
import { yesMoveOf } from './growth.js';
import { roomHasPlenty } from './decor.js';

const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
// The words of a question that say what it is about (the same words decide whether a step of his did it).
const SMALL = ['please', 'could', 'would', 'make', 'put', 'your', 'that', 'this', 'with', 'from', 'room', 'next', 'move', 'have', 'right', 'left', 'wall', 'like', 'want', 'only', 'almost', 'about', 'some', 'something', 'thing', 'things', 'little', 'small', 'also', 'just', 'when', 'what', 'will', 'does', 'very', 'much', 'more', 'them', 'they', 'there', 'here', 'into', 'then', 'than'];
export const taskWords = (t) => (String(t).toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !SMALL.includes(w));
// Is this step about what the task names (the thing, or what it goes on / next to)?
export const stepDoes = (st, task) => { const want = new Set(taskWords(task?.text)); return taskWords(`${st?.details?.name ?? ''} ${st?.details?.what ?? ''} ${st?.details?.on ?? ''} ${st?.details?.next_to ?? ''}`).some((w) => want.has(w)); };

// What he was asked to make, in a few words: "Would you like to make a Christmas tree? Only if..." -> "a Christmas tree".
const VERBS = 'make|build|craft|carve|sew|knit|draw|sketch|paint|write|code|program|compose|put up|set up';
export function askedThing(textOf) {
  const m = new RegExp(`\\b(?:${VERBS})\\s+(?:me\\s+|us\\s+|him\\s+|her\\s+)?((?:a|an|the|some|your|my|one|two|three)\\s+[^.?!,;:()\\n]{2,60})`, 'i').exec(String(textOf ?? ''));
  if (!m) return '';
  return clip(m[1].replace(/\s+(for|with|in|on|at|by|to|if|when|because|so|and then|please)\s.*$/i, '').replace(/^(your|my)\s+/i, 'a '), 60);
}

const CAN_STEP = ['decorate', 'build_outside', 'draw', 'make_app']; // the moves the game can start for him from a few words (what, why)
const MAKING = ['decorate', 'draw', 'make_clothes', 'record_song', 'make_app', 'update_app', 'change_thing', 'extend_thing']; // one thing is made per wake-up
export const PROMISE_AFTER_MS = 5 * 60_000; // not in the same thought as the yes: he may do it himself right then
export const PROMISE_TRIES = 3; // put in front at most this often in 20 hours (a step that keeps failing is no promise kept)
const TRY_WINDOW_MS = 20 * 3_600_000;

// The step for the oldest yes he can do now, or null. offered: the names of the moves that can work now.
// build: (move, details, thought) => a step, in the shape his own steps have (brain.js makes it).
export function promiseStep(s, offered, build, { now = Date.now(), saidNo = [] } = {}) {
  for (const t of (s.tasks ?? []).filter((x) => x.status === 'accepted').sort((a, b) => Date.parse(a.answeredAt ?? a.at) - Date.parse(b.answeredAt ?? b.at))) {
    if (saidNo.includes(t.id)) continue;
    if (now - Date.parse(t.answeredAt ?? t.at ?? 0) < PROMISE_AFTER_MS) continue;
    if ((t.pushed ?? 0) >= PROMISE_TRIES && now - Date.parse(t.pushedAt ?? 0) < TRY_WINDOW_MS) continue;
    const what = askedThing(t.text);
    const moves = yesMoveOf(t).filter((m) => offered.includes(m) && CAN_STEP.includes(m));
    if (!what || !moves.length) continue;
    const move = moves.includes('build_outside') && (moves.length === 1 || roomHasPlenty(s.decor)) ? 'build_outside' : moves[0]; // a room with plenty in it: it stands outside, by his house
    const why = `I said yes when Bas asked me${clip(t.note, 120) ? ` ("${clip(t.note, 120)}")` : ''}, and a yes is a promise.`;
    const step = build(move, { what, why, ...(move === 'build_outside' ? { where: 'in front of my house' } : {}) }, 'I said yes to this, so it comes first.');
    if (!step) continue;
    return { task: t, move, what, step: { ...step, promise: t.id } };
  }
  return null;
}

// His steps with the promise in front. A step of his own that already does it just moves to the front; other making of
// this wake-up waits (one thing is made at a time). Returns { steps, kept: { task, move, what, own } | null }.
export function promiseFirst(s, steps, offered, build, opts = {}) {
  const now = opts.now ?? Date.now();
  const open = (s.tasks ?? []).filter((t) => t.status === 'accepted' && !(opts.saidNo ?? []).includes(t.id));
  const mine = steps.findIndex((st) => (MAKING.includes(st.action)) && open.some((t) => stepDoes(st, t)));
  if (mine >= 0) return { steps: mine === 0 ? steps : [steps[mine], ...steps.filter((_, i) => i !== mine)], kept: mine === 0 ? null : { own: true, task: open.find((t) => stepDoes(steps[mine], t)), move: steps[mine].as ?? steps[mine].action, what: steps[mine].details?.what ?? steps[mine].details?.name ?? '' } };
  const p = promiseStep(s, offered, build, { ...opts, now });
  if (!p) return { steps, kept: null };
  if ((p.task.pushed ?? 0) >= PROMISE_TRIES) p.task.pushed = 0; // (a new day of tries)
  p.task.pushed = (p.task.pushed ?? 0) + 1;
  p.task.pushedAt = new Date(now).toISOString();
  return { steps: [p.step, ...steps.filter((st) => !MAKING.includes(st.action))], kept: { own: false, task: p.task, move: p.move, what: p.what } };
}
