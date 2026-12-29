// Cases from the course audit: work that must pass, and work that must not.
import fs from 'node:fs'; import { chromium } from 'playwright-core'; import { build } from 'esbuild';
const days = JSON.parse(fs.readFileSync('dist/days.json')); let bad = 0;
const r = await build({ stdin: { contents: `import {runChecks} from './src/runner.js'; Object.assign(window,{runChecks});`, resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife' });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); const pg = await b.newPage({ viewport: { width: 1300, height: 900 } });
fs.writeFileSync(`/tmp/lab-${process.pid}.html`, '<!DOCTYPE html><div id=lab style="position:relative"></div>'); await pg.goto(`file:///tmp/lab-${process.pid}.html`); await pg.addScriptTag({ content: r.outputFiles[0].text });
// Changes the solution of a day and says which checks fail.
async function t(n, name, change, fails, kind = 'practice') {
  const p = days[n - 1][kind], f = { ...p.start, ...p.solution }; for (const k in f) if (!(k in p.start)) delete f[k];
  const before = JSON.stringify(f); change(f); if (before === JSON.stringify(f)) { bad++; return console.log('FAIL nothing changed', n, name); }
  const c = p.checks.filter(c => c.e), res = await pg.evaluate(([f, c]) => runChecks(f, c, document.querySelector('#lab')), [f, c.map(c => c.e)]);
  const got = res.map((x, i) => x.ok ? 0 : i + 1).filter(Boolean).join(); const ok = got === fails.join(); if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', n, name, ok ? '' : `failed checks: ${got || 'none'}, expected ${fails}`);
}
const s = (k, a, c) => f => { f[k] = f[k].replace(a, () => c); };
const cases = [
  () => t(12, 'implicit submit button', s('html', '<button type="submit">', '<button>'), []),
  () => t(12, 'type=button is refused', s('html', 'type="submit"', 'type="button"'), [4]),
  () => t(12, 'labels that wrap', f => { f.html = '<form><label>Name <input name="n"></label><label>Mail <input type="email" name="m"></label><button>Go</button></form>'; }, []),
  () => t(72, 'Math.round is refused', s('js', 'Math.floor', 'Math.round'), [1, 2]),
  () => t(70, 'rebuilding on a tick loses the focus', s('js', 'row.classList.toggle("done", task.done);\n    updateCount();', 'render();'), [6]),
  () => t(70, 'no focus after deleting', s('js', 'next.focus();', ''), [7]),
  () => t(80, 'empty catch', s('js', 'state.status = "error";', ''), [7, 8, 10]),
  () => t(80, 'no check of ok', s('js', /if \(!response\.ok\) \{.*?\n    \}/s, ''), [8]),
  () => t(80, 'damaged storage', s('js', /try \{\s*const saved = (.*?);\s*return.*?\} catch \(error\) \{\s*return \[\];\s*\}/s, 'return JSON.parse(localStorage.getItem("favourites")) || [];'), [11]),
  () => t(80, 'cards rebuilt without focus', s('js', 'moveFocusFrom(card);', ''), [5]),
  () => t(82, 'no skip link', s('html', /<a class="skip-link".*?<\/a>/, ''), [3, 4, 5]),
  () => t(82, 'no footer', s('html', /<footer.*?<\/footer>/s, ''), [6]),
  () => t(82, 'main without tabindex', s('html', ' tabindex="-1"', ''), [5]),
  () => t(82, 'main without a link', s('html', '<p><a href="projects.html">See my projects</a></p>', ''), [5]),
  () => t(70, 'guest list: half seats', s('js', '!Number.isInteger(seats) || ', ''), [5], 'rebuild'),
  () => t(70, 'guest list: a name of spaces', s('js', 'nameField.value.trim()', 'nameField.value'), [4], 'rebuild'),
  () => t(70, 'guest list: removing by name', s('js', 'g !== guest', 'g.name !== guest.name'), [6], 'rebuild'),
  () => t(70, 'guest list: focus lost', s('js', '(buttons[position] || buttons[position - 1] || nameField).focus();', ''), [9], 'rebuild'),
  () => t(82, 'always a column', s('css', '.site-header { display: flex; justify', '.site-header { justify'), [7]),
  () => t(82, 'grid is accepted', s('css', 'display: flex; justify-content: space-between;', 'display: grid; grid-template-columns: 1fr auto;'), []),
  () => t(82, 'wrong breakpoint', s('css', 'min-width: 600px', 'min-width: 640px'), [7]),
  () => t(41, 'wrong breakpoint', s('css', 'min-width: 768px', 'min-width: 800px'), [4]),
  () => t(41, 'max-width written the other way is accepted', f => { f.css = 'body{margin:16px}h1{font-size:2.5rem}aside{padding:16px}.layout{display:grid;gap:24px;grid-template-columns:1fr 220px}@media (width < 768px){h1{font-size:1.75rem}.layout{grid-template-columns:1fr}}'; }, []),
  () => t(84, 'filters built again', f => { f.js = f.js.replace('  const visible =', '  document.querySelector("#filters").replaceChildren(...tags.map((t) => { const b = createButton(t); b.setAttribute("aria-pressed", String(t === activeTag)); return b; }));\n  const visible ='); }, [5]),
  () => t(87, 'dead button', s('html', 'type="submit"', 'type="button"'), [8]),
  () => t(87, 'empty lang', s('html', 'lang="en"', 'lang=""'), [1]),
  () => t(88, 'searching text for alt= is refused', s('js', 'doc.querySelector("img:not([alt])")', 'html.split("<img").slice(1).some((x) => !x.split(">")[0].includes("alt="))'), [4, 5]),
  () => t(7, 'short name is enough', s('html', 'Orange cat sitting on a windowsill', 'Miso'), []),
  () => t(7, 'missing alt attribute', s('html', ' alt=""', ''), [3])
];
for (let i = 0; i < cases.length; i += 5) await Promise.all(cases.slice(i, i + 5).map(f => f()));
await b.close(); console.log(bad ? bad + ' failures' : 'audit cases good');
