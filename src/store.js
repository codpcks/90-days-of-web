const KEY = 'web90', BEFORE = 'web90-before'; // BEFORE holds the progress from before a backup was loaded or everything was deleted
const fresh = () => ({ v: 1, theme: 'auto', days: {}, last: 1 });
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const code = x => x === undefined || isObj(x) && Object.entries(x).every(([k, v]) => ['html', 'css', 'js'].includes(k) && typeof v === 'string');
const work = r => isObj(r) && code(r.code) && (r.storage === undefined || isObj(r.storage) && Object.values(r.storage).every(v => typeof v === 'string')) && (r.ticks === undefined || Array.isArray(r.ticks));
const undo = r => r.undo === undefined || work(r.undo);
// Says what is wrong with saved progress, or '' if it can be used.
export function problem(s) {
  if (!isObj(s) || s.v !== 1 || !isObj(s.days)) return 'This file is not a backup from this app.';
  for (const [n, d] of Object.entries(s.days)) {
    if (!/^([1-9]|[1-8]\d|90)$/.test(n) || !work(d) || !undo(d)) return `The entry for day ${n.slice(0, 9)} is damaged.`;
    for (const k of ['best', 'tries', 'fails']) if (d[k] !== undefined && !(Number.isInteger(d[k]) && d[k] >= 0 && (k !== 'best' || d[k] <= 100))) return `The quiz result of day ${n} is damaged.`;
    if (d.passed !== undefined && typeof d.passed !== 'string') return `The quiz result of day ${n} is damaged.`;
    if (d.thought !== undefined && typeof d.thought !== 'string') return `The notes of day ${n} are damaged.`;
    for (const k of ['rebuild', 'milestone']) if (d[k] !== undefined && (!work(d[k]) || !undo(d[k]))) return `The entry for day ${n} is damaged.`;
  }
  if (s.missed !== undefined && !isObj(s.missed) || s.theme !== undefined && !['auto', 'light', 'dark'].includes(s.theme)) return 'A part of this backup is damaged.';
  const f = s.final;
  if (f !== undefined && (!isObj(f) || !isObj(f.points) || !(Number.isInteger(f.task) && f.task >= 0 && f.task < 3) || f.seen !== undefined && !isObj(f.seen) || f.submitted !== undefined && !isObj(f.submitted) || ['proof', 'log', 'why', 'review'].some(k => f[k] !== undefined && typeof f[k] !== 'string'))) return 'The final project in this backup is damaged.';
  return '';
}
let state, unreadable = false;
try {
  const text = localStorage.getItem(KEY), s = text && JSON.parse(text);
  // Damaged progress is put aside, not thrown away.
  if (s && (s.v !== 1 || !isObj(s.days))) throw Error('damaged');
  state = { ...fresh(), ...s };
} catch { unreadable = true; state = fresh(); try { const t = localStorage.getItem(KEY); if (t) localStorage.setItem('web90-damaged', t); } catch { /* no storage at all */ } }
export const PASS = 60;
export const get = () => state;
export const wasUnreadable = () => unreadable;
// Work that waits for a pause in typing. flush() saves it at once.
let timer, watch = () => {};
export const onSave = f => { watch = f; };
export function save() {
  clearTimeout(timer); timer = 0;
  try { localStorage.setItem(KEY, JSON.stringify(state)); watch(true); return true; } catch (e) { console.error(e); watch(false); return false; }
}
export const soon = () => { clearTimeout(timer); timer = setTimeout(save, 500); };
export const flush = () => timer ? save() : true;
export const day = n => (state.days[n] ??= {});
export const isPassed = n => !!state.days[n]?.passed;
export const isOpen = n => n === 1 || isPassed(n - 1);
export const passedCount = () => Object.values(state.days).filter(d => d.passed).length;
export const current = total => { let n = 1; while (n < total && isPassed(n)) n++; return n; };
const keep = () => { const old = JSON.stringify(state); localStorage.setItem(BEFORE, JSON.stringify({ at: new Date().toISOString(), old: JSON.parse(old) })); if (JSON.stringify(JSON.parse(localStorage.getItem(BEFORE)).old) !== old) throw Error('copy failed'); };
const put = next => { const old = state; state = next; if (!save()) { state = old; save(); throw Error('no space'); } };
// Both throw before anything has changed if the copy or the new progress cannot be stored.
export const reset = () => { keep(); put({ ...fresh(), theme: state.theme }); };
export const replace = s => { const p = problem(s); if (p) throw Error(p); keep(); put({ ...fresh(), ...s, savedAt: undefined }); };
export const before = () => { try { const b = JSON.parse(localStorage.getItem(BEFORE)); return b && !problem(b.old) ? b : null; } catch { return null; } };
export const bringBack = () => replace(before().old); // swaps the two, so it can be undone as well
export const backup = () => JSON.stringify({ ...state, savedAt: new Date().toISOString() }, null, 2);
export const summary = s => ({ days: Object.values(s.days).filter(d => d.passed).length, drafts: Object.values(s.days).reduce((n, d) => n + (d.code ? 1 : 0) + (d.rebuild?.code ? 1 : 0), 0), final: !!s.final });
// Day 90 is an optional reflection and does not count.
export const practisedCount = () => Object.entries(state.days).filter(([n, d]) => n !== '90' && d.practised).length;
export const rebuiltCount = () => Object.values(state.days).filter(d => d.rebuild?.practised).length;
// Records a finished quiz. A day that was passed once stays passed. Missed
// questions are remembered, so that a later mixed review can ask them again.
export function record(n, percent, passed, results) {
  const d = day(n), missed = (state.missed ??= {});
  d.tries = (d.tries || 0) + 1;
  d.fails = passed ? 0 : (d.fails || 0) + 1; // failed attempts in a row
  d.best = Math.max(d.best || 0, percent);
  if (passed && !d.passed) d.passed = new Date().toISOString();
  for (const [id, ok] of results) if (ok) delete missed[id]; else missed[id] = 1;
  save();
}
