// The small helper every program of Pip's gets: "pip". His programs run in a locked box (no internet, no way out). The
// helper is the one door in it, and it only passes three things to the page around it:
//   pip.save(key, value) / pip.load(key, fallback): a small memory, kept on the visitor's own device
//   pip.say(text, { pitch, rate }) / pip.hush(): talk out loud (the page does the talking)
//   pip.picked: true when a visitor picked up while this program was ringing
// The page (main.js) checks every message: only from the program that is open, and only these, in small sizes.
// Used by the website and by the game's own test run of a program (photo.js), so a program is tested with it.
export const MEMORY_KEYS = 24; // things one program can remember
export const MEMORY_CHARS = 2000; // per thing (as JSON)
export const SAY_CHARS = 300; // one thing said out loud
export const SAY_QUEUE = 6; // sentences waiting to be said

// The script put in front of a program when it is opened.
export function bridgeScript(id, memory = {}, picked = false) {
  const safe = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  return `<script>(() => {
  const mem = ${safe(memory ?? {})};
  const send = (m) => { try { parent.postMessage(Object.assign({ pipApp: ${safe(String(id))} }, m), '*'); } catch (e) {} };
  window.pip = {
    picked: ${picked ? 'true' : 'false'},
    load: (key, fallback) => (Object.prototype.hasOwnProperty.call(mem, String(key)) ? mem[String(key)] : (fallback === undefined ? null : fallback)),
    save: (key, value) => { mem[String(key)] = value; send({ save: String(key), value: value }); },
    say: (text, how) => send({ say: String(text), pitch: how && how.pitch, rate: how && how.rate }),
    hush: () => send({ hush: true }),
  };
})();</script>`;
}

// What the page keeps of a "save": the new memory of that program, or null when it is not kept (too many, too big).
export function remember(memory, key, value) {
  const k = String(key ?? '').slice(0, 40);
  let json;
  try { json = JSON.stringify(value); } catch { return null; }
  if (!k || json === undefined || json.length > MEMORY_CHARS) return null;
  const next = { ...(memory ?? {}) };
  if (!(k in next) && Object.keys(next).length >= MEMORY_KEYS) return null;
  next[k] = JSON.parse(json);
  return next;
}

// What is said out loud: plain text, short, at a pitch and speed a voice can do.
export function sayable(msg) {
  const text = String(msg?.say ?? '').replace(/\s+/g, ' ').trim().slice(0, SAY_CHARS);
  if (!text) return null;
  const num = (v, lo, hi, d) => (Number.isFinite(Number(v)) && v !== null && v !== undefined ? Math.max(lo, Math.min(hi, Number(v))) : d);
  return { text, pitch: num(msg.pitch, 0.3, 2, 1), rate: num(msg.rate, 0.5, 1.8, 1) };
}

// Which program rings a visitor: the newest one that calls people (app.calls is the line the visitor sees).
export const ringing = (apps = []) => [...apps].reverse().find((a) => typeof a?.calls === 'string' && a.calls.trim()) ?? null;
