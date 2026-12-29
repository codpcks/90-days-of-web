import fs from 'node:fs'; import { chromium } from 'playwright-core'; import { build } from 'esbuild';
const days = JSON.parse(fs.readFileSync('dist/days.json')); const only = process.argv[2]?.includes("/") ? (([k, m]) => Array.from({ length: 90 }, (_, i) => i + 1).filter(i => i % m === k))(process.argv[2].split("/").map(Number)) : process.argv.slice(2).map(Number); let bad = 0;
const fail = (...a) => { bad++; console.log('FAIL', ...a); };
days.forEach((d, i) => {
  if (d.n !== i + 1) fail('order', d.n);
  if (d.goals.length !== 3 || !d.intro || d.sections.length < 3 || !d.practice || d.practice.checks.length < 1) fail('shape', d.n, d.goals.length, d.sections.length);
  if (d.quiz.length !== 5) fail('quiz count', d.n, d.quiz.length);
  d.quiz.forEach((q, k) => { if (q.typed ? !q.typed[0] || q.a.length : q.a.length !== 4 || new Set(q.a).size !== 4) fail('question', d.n, k + 1, q.a.length); if (!q.why || !q.ex || !d.sections[q.sec]) fail('feedback', d.n, k + 1); });
});
const r = await build({ stdin: { contents: `import {run,runChecks} from './src/runner.js'; Object.assign(window,{run,runChecks});`, resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife', minify: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' }).catch(e => { console.log(e.message); process.exit(1); });
const pg = await b.newPage({ viewport: { width: 1300, height: 900 } });
fs.writeFileSync(`/tmp/lab-${process.pid}.html`,'<!DOCTYPE html><div id=lab style="position:relative"></div>'); await pg.goto(`file:///tmp/lab-${process.pid}.html`); await pg.addScriptTag({ content: r.outputFiles[0].text });
for (const d of days) {
  if (only.length && !only.includes(d.n)) continue;
  for (const p of [d.practice, d.rebuild].filter(Boolean)) {
  const S = f => { const o = {}; for (const l of ['html', 'css', 'js']) if (p.start[l] !== undefined) o[l] = f[l] ?? p.start[l]; return o; };
  if (Object.keys(p.start).length) {
    const go = f => pg.evaluate(([f, c]) => runChecks(f, c, document.querySelector('#lab')), [f, p.checks.filter(c => c.e).map(c => c.e)]);
    const names = p.checks.filter(c => c.e);
    const a = await go(S(p.solution)); a.forEach((x, i) => { if (!x.ok) fail(`day ${d.n} solution check ${i + 1}: ${names[i].t} ${x.err}`); });
    const s = await go(S(p.start)); if (s.every(x => x.ok)) fail(`day ${d.n} starter passes everything`);
    if (process.env.V) s.forEach((x, i) => console.log(' start', i + 1, x.ok, x.err));
  }
  }
  for (const [i, sec] of d.sections.entries()) for (const c of sec.blocks) if (c.run) {
    const m = await pg.evaluate(([lang, code]) => new Promise(res => { const f = document.createElement('iframe'); f.sandbox = 'allow-scripts allow-forms'; f.style.cssText = 'width:420px;height:300px'; document.body.append(f); const o = [];
      const h = run(f, { [lang]: code }, { storage: {}, onMessage: m => { if (m.type === 'log') o.push(m); if (m.type === 'ready') setTimeout(() => { h.stop(); f.remove(); res(o); }, /await|setTimeout|fetch/.test(code) ? 1300 : 60); } }); }), [c.lang, c.code]);
    const errs = m.filter(x => x.level === 'error');
    if (errs.length) console.log(`note day ${d.n} "${sec.name}":`, errs.map(e => `${e.text} @${e.line}`).join(' | '));
    if (c.lang === 'js' && !m.length) fail(`day ${d.n} "${sec.name}": no output`);
    if (process.env.OUT && c.lang === 'js') console.log(`-- ${d.n} ${sec.name}\n` + m.map(x => '   ' + x.text).join('\n'));
  }
}
await b.close(); console.log(bad ? bad + ' failures' : 'all good');
