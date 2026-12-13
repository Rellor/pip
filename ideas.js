// His own ideas (kept in s.ownIdeas; s.notebook is his research notebook, growth.js).
// His ideas notebook. In two days of thoughts he had ideas like "think about making a toy boat" and nothing kept them:
// the next wake-up they were gone, and he said "I finished my goals" 44 times out of 160 and drifted. Now an idea of
// his own for something to make or try is written down, shown back to him (a few at a time), and crossed off when he
// makes it. Old ideas fade by themselves. Plain code, no model.
export const IDEAS_KEEP = 6; // ideas kept at once
export const IDEAS_SHOWN = 3; // shown to him per thought
export const IDEA_DAYS = 10; // an idea he did nothing with for this long is let go

const STOP = new Set('a an the my own some one little small tiny big new old for with from and or to of in on at by that this it its into out about make making build building code coding draw drawing write writing try trying thing things something would like want maybe later time day today tomorrow again more very just really also then first next mine myself'.split(' '));
// The words that carry an idea: "a toy boat for the boat race" -> toy, boat, race.
export const ideaWords = (t) => [...new Set(String(t ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).map((w) => (w.length > 4 ? w.replace(/(ing|es|s)$/, '') : w)).filter((w) => w.length >= 3 && !STOP.has(w)))];
// Is this text about that idea? Two of its words (or its only word).
export function sameIdea(idea, other) {
  const a = ideaWords(idea);
  const b = new Set(ideaWords(other));
  if (!a.length) return false;
  return a.filter((w) => b.has(w)).length >= Math.min(2, a.length);
}
const NOT_AN_IDEA = /^(null|none|no|nothing|n\/?a|-+|\?+|not now|no idea)\.?$/i;

// Write an idea down. Returns the idea, or null (empty, or he has it already).
export function noteIdea(s, what, { now = Date.now(), from = '' } = {}) {
  const t = String(what ?? '').replace(/\s+/g, ' ').trim().replace(/^(i (want|would like|could|should|might) (to )?|maybe |some ?time |one day )/i, '').replace(/[.!]+$/, '').slice(0, 90);
  if (t.length < 4 || NOT_AN_IDEA.test(t) || !ideaWords(t).length) return null;
  s.ownIdeas ??= [];
  const open = s.ownIdeas.filter((i) => !i.madeAt);
  const same = open.find((i) => sameIdea(i.what, t) || sameIdea(t, i.what));
  if (same) { same.again = (same.again ?? 0) + 1; same.lastAt = new Date(now).toISOString(); return null; } // it came back: it stays longer
  const idea = { id: `idea${now.toString(36)}`, what: t, at: new Date(now).toISOString(), ...(from ? { from: String(from).slice(0, 60) } : {}) };
  s.ownIdeas.push(idea);
  const keep = s.ownIdeas.filter((i) => !i.madeAt).slice(-IDEAS_KEEP);
  s.ownIdeas = [...s.ownIdeas.filter((i) => i.madeAt).slice(-12), ...keep];
  return idea;
}

// Ideas he did nothing with for a long time are let go.
export function fadeIdeas(s, now = Date.now()) {
  if (!s.ownIdeas) return [];
  const gone = s.ownIdeas.filter((i) => !i.madeAt && now - Date.parse(i.lastAt ?? i.at) > IDEA_DAYS * 86_400_000);
  if (gone.length) s.ownIdeas = s.ownIdeas.filter((i) => !gone.includes(i));
  return gone;
}

export const openIdeas = (s) => (s.ownIdeas ?? []).filter((i) => !i.madeAt);

const dayWord = (at, now) => { const d = Math.floor((now - Date.parse(at)) / 86_400_000); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
// For his prompt: the newest few, in his own words.
export function ideaLines(s, now = Date.now()) {
  return openIdeas(s).slice(-IDEAS_SHOWN).reverse().map((i) => `${i.what} (I thought of it ${dayWord(i.at, now)}${i.again ? ', and it came back' : ''})`);
}

// He made something: is it one of his ideas? Then it is crossed off. Returns that idea, or null.
export function ideaMade(s, made, now = Date.now()) {
  const idea = openIdeas(s).find((i) => sameIdea(i.what, made));
  if (!idea) return null;
  idea.madeAt = new Date(now).toISOString();
  idea.made = String(made).replace(/\s+/g, ' ').trim().slice(0, 80);
  return idea;
}
