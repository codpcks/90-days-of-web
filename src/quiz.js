const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const NEED = 3; // right answers needed in each group of five
// Every tenth day adds five earlier questions: one that was missed before, one from
// an older unit, and recent ones. Units are blocks of ten days.
export function earlier(days, n, missed = {}) {
  const all = days.slice(0, n - 1).flatMap(d => d.quiz.map(q => ({ ...q, from: d.n })));
  const recent = q => q.from > n - 10, picked = [];
  const take = (test, count) => { for (const q of shuffle(all.filter(q => test(q) && !picked.includes(q))).slice(0, count)) picked.push(q); };
  take(q => missed[q.id] && recent(q), 1);
  if (!picked.length) take(q => missed[q.id], 1);
  take(q => !recent(q), 1);
  take(recent, 5 - picked.length);
  return shuffle(picked);
}
export function makeQuiz(days, n, missed) {
  const own = shuffle(days[n - 1].quiz.map(q => ({ ...q, from: n })));
  const old = n % 10 === 0 ? earlier(days, n, missed) : [];
  return [...own, ...old].map(q => q.typed ? q : { ...q, options: shuffle(q.a.map((h, i) => ({ h, right: i === 0 }))) });
}
// Typed answers: spaces, the kind of quotes and a last semicolon do not matter.
// Capital letters matter from day 51 on, because they do in JavaScript.
const tidy = (s, n) => { s = s.trim().replace(/^`+|`+$/g, '').replace(/[“”‘’']/g, '"').replace(/\s+/g, '').replace(/;$/, ''); return n < 51 ? s.toLowerCase() : s; };
export const isRight = (q, pick) => q.typed ? q.typed.some(t => tidy(t, q.from) === tidy(pick, q.from)) : q.options[pick].right;
export function grade(qs, picks, n) {
  const ok = qs.map((q, i) => isRight(q, picks[i]));
  const count = f => qs.filter((q, i) => f(q) && ok[i]).length;
  const own = count(q => q.from === n), old = count(q => q.from !== n), mixed = qs.some(q => q.from !== n);
  return { ok, own, old, mixed, percent: Math.round((own + old) / qs.length * 100), passed: own >= NEED && (!mixed || old >= NEED) };
}
