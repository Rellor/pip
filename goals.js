// Daily goals: when he wakes up after sleep, one small call where he sets 1 to 3 goals for today,
// from his projects, his skills and how he feels. They go in s.intent (the same place as the old day plan,
// so the site shows them and code ticks them off when a move really does one).
export const KINDS = ['make', 'learn', 'tend', 'music', 'revisit', 'explore', 'outside'];

export function goalPrompt({ soul, feelings, projects, skills, interests, enough = '', full = '', other = '' }) {
  return `${soul}

GOOD MORNING
I just woke up. How I feel: ${feelings.join('; ') || 'fine'}.
My projects: ${projects.length ? projects.join(' | ') : 'none right now'}
My skills: ${skills}
Things I like to think about: ${interests.slice(-6).join(', ') || 'nothing yet'}
${enough ? `I have enough of these in my room, so no goal to make one more of them: ${enough}.\n` : ''}${full ? `${full}\n` : ''}
Outside my door is my own world: the pond, the library, the green stone far out in the grass, bare walls I may paint on, and my own field that I can build on and shape.

I set 2 or 3 goals for today. Each is one thing I really want to do today, in my own plain words.
A goal can be small or big. Making something new, going on with something that takes days, a step for my big dream, something I have never tried, or using and improving what I already have: it all counts. Not the same goals as yesterday.${other ? `\n${other}` : ''}
One of them takes me outside (kind "outside"): a walk to a place, a painting on a wall, a hill or a hole, or something big built on my field. A day spent only in my room is a small day.
For each I say what kind it is: make, learn, tend (plants, food), music, revisit (go back to something I made), explore or outside.

Answer in JSON: {"goals": [{"text": "...", "kind": "make"}]}`;
}

export const goalSchema = { type: 'OBJECT', properties: { goals: { type: 'ARRAY', items: { type: 'OBJECT', properties: { text: { type: 'STRING' }, kind: { type: 'STRING', enum: KINDS } }, required: ['text', 'kind'] } } }, required: ['goals'] };

export function setGoals(s, reply, day) {
  const items = (Array.isArray(reply?.goals) ? reply.goals : []).slice(0, 3).map((g) => ({ cat: KINDS.includes(g?.kind) ? g.kind : 'make', text: String(g?.text ?? '').trim().slice(0, 160), done: false })).filter((g) => g.text);
  if (!items.length) return false;
  const prev = s.intent ?? {};
  const kept = prev.items?.length > 0 && prev.items.every((i) => i.done || i.gone);
  s.intent = { day, streak: kept ? (prev.streak || 0) + 1 : 0, items, by: 'pip' };
  return true;
}

export const fakeGoals = () => ({ goals: [{ text: '(fake) make something small with my hands', kind: 'make' }, { text: '(fake) find out how bees talk', kind: 'learn' }, { text: '(fake) walk out to the pond', kind: 'outside' }] });
