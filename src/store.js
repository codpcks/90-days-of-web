const KEY = 'web90';
const fresh = () => ({ v: 1, theme: 'auto', days: {}, last: 1 });
const valid = s => s && s.v === 1 && s.days && typeof s.days === 'object';
let state;
try { const s = JSON.parse(localStorage.getItem(KEY)); state = valid(s) ? { ...fresh(), ...s } : fresh(); } catch { state = fresh(); }
export const PASS = 60;
export const get = () => state;
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error(e); } };
export const day = n => (state.days[n] ??= {});
export const isPassed = n => !!state.days[n]?.passed;
export const isOpen = n => n === 1 || isPassed(n - 1);
export const passedCount = () => Object.values(state.days).filter(d => d.passed).length;
export const current = total => { let n = 1; while (n < total && isPassed(n)) n++; return n; };
export const reset = () => { const { theme } = state; state = { ...fresh(), theme }; save(); };
export const replace = s => { if (!valid(s)) throw Error('Not a backup of this app'); state = { ...fresh(), ...s }; save(); };
export const verifiedCount = () => Object.values(state.days).filter(d => d.practised).length;
export const siteVerified = () => !!state.final?.verified;
// Records a finished quiz. A day that was passed once stays passed. Missed
// questions are remembered, so that a later mixed review can ask them again.
export function record(n, percent, passed, results) {
  const d = day(n), missed = (state.missed ??= {});
  d.tries = (d.tries || 0) + 1;
  d.best = Math.max(d.best || 0, percent);
  if (passed && !d.passed) d.passed = new Date().toISOString();
  for (const [id, ok] of results) if (ok) delete missed[id]; else missed[id] = 1;
  save();
}
