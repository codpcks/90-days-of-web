// Checks the choice of questions for mixed reviews and the comparison of typed answers.
import { parseAll } from '../scripts/parse.mjs'; import { makeQuiz, isRight, grade } from '../src/quiz.js';
const days = parseAll('content'); let bad = 0; const A = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
for (let n = 10; n <= 90; n += 10) for (let k = 0; k < 200; k++) {
  const missed = { [`${n - 3}.2`]: 1 }, qs = makeQuiz(days, n, missed), old = qs.slice(5);
  A(qs.length === 10 && new Set(qs.map(q => q.id)).size === 10, `day ${n}: ten different questions`);
  A(qs.slice(0, 5).every(q => q.from === n) && old.every(q => q.from < n), `day ${n}: own first`);
  A(old.some(q => q.id === `${n - 3}.2`), `day ${n}: a missed question comes back`);
  A(old.filter(q => q.from <= n - 10).length === (n > 10 ? 1 : 0), `day ${n}: one older question`);
}
for (const d of days) for (const q of makeQuiz(days, d.n, {}).filter(q => q.typed)) { for (const t of q.typed) A(isRight(q, t) && isRight(q, `  ${t.replaceAll('"', "'")} `), q.id); A(!isRight(q, 'zzz') && !isRight(q, ''), q.id + ' wrong'); }
const q = i => ({ id: 'x' + i, from: i < 5 ? 10 : 3, typed: ['a'] }), qs = Array.from({ length: 10 }, (_, i) => q(i)), g = f => grade(qs, qs.map((_, i) => f(i) ? 'a' : 'b'), 10);
A(!g(i => i < 6).passed && !g(i => i > 3).passed && g(i => i % 5 < 3).passed, 'three and three');
console.log(bad ? bad + ' failures' : 'quiz rules good');
