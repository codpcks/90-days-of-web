import DAYS from 'virtual:days';
import * as store from './store.js';
import { makeQuiz, grade, isRight, NEED } from './quiz.js';
import { final } from './final.js';
import { run, runChecks } from './runner.js';
import { makeEditor } from './editor.js';

const PHASES = [
  { id: 'html', name: 'HTML', what: 'What is on the page', from: 1, to: 20 },
  { id: 'css', name: 'CSS', what: 'How it looks', from: 21, to: 50 },
  { id: 'js', name: 'JavaScript', what: 'What it does', from: 51, to: 80 },
  { id: 'site', name: 'Your website', what: 'Plan, build and publish it', from: 81, to: 90 }
];
const phaseOf = n => PHASES.find(p => n <= p.to);
const VERSION = __VERSION__;
const root = document.querySelector('#app');

// h('p.note', {onclick}, ...children) creates an element. Strings become text.
function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const e = document.createElement(tag || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'html') e.innerHTML = v; // only for lesson text that was built from our own files
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(x => x != null && x !== false));
  return e;
}
const sandbox = title => h('iframe', { sandbox: 'allow-scripts allow-forms allow-modals', title });

let leave = []; // clean-up work for the current screen
const cleanUp = () => { leave.forEach(f => f()); leave = []; };
function mount(node, title, focus = true) {
  root.replaceChildren(node);
  document.title = title ? `${title} | 90 Days of Web` : '90 Days of Web';
  scrollTo(0, 0);
  if (focus) root.querySelector('h1')?.focus({ preventScroll: true });
}
const h1 = (...k) => h('h1', { tabindex: '-1' }, ...k);
const setPhase = n => { document.documentElement.dataset.phase = phaseOf(n).id; };

/* ---------- routes ---------- */
const go = hash => { if (location.hash === hash) route(); else location.hash = hash; };
function route(first) {
  cleanUp();
  if (location.hash === '#/final' && store.isPassed(89)) { setPhase(90); return final({ h, h1, mount, topbar, go, store }); }
  const m = location.hash.match(/^#\/day\/(\d+)\/(overview|lesson|quiz)$/);
  const n = m && +m[1];
  if (m && n >= 1 && n <= DAYS.length && store.isOpen(n)) {
    setPhase(n); store.get().last = n; store.save();
    ({ overview: overview, lesson, quiz })[m[2]](DAYS[n - 1]);
  } else home(first !== true);
}
addEventListener('hashchange', () => route());

/* ---------- home ---------- */
function home(focus) {
  cleanUp();
  const now = store.current(DAYS.length), done = store.passedCount(), all = done === DAYS.length, site = store.siteVerified();
  setPhase(now);
  const d = DAYS[now - 1], rec = store.get().days[now] || {};
  const scores = Object.values(store.get().days).filter(x => x.passed).map(x => x.best);
  const hint = h('p.map-hint', {}, 'Point at a square to see its lesson.');
  const cell = x => {
    const open = store.isOpen(x.n), ok = store.isPassed(x.n);
    const state = ok ? `passed with ${store.get().days[x.n].best}%` : open ? 'open' : 'locked';
    const proved = !!store.get().days[x.n]?.practised;
    const text = `Day ${x.n}: ${x.title} (${state}${proved ? ', practice verified' : ''})`;
    const say = () => { hint.textContent = text; };
    return h(`button.cell.${phaseOf(x.n).id}${ok ? '.ok' : ''}${proved ? '.proved' : ''}${x.n === now && !all ? '.now' : ''}${x.n % 10 === 0 ? '.project' : ''}`,
      { type: 'button', 'aria-label': text, 'aria-disabled': open ? null : 'true', onmouseenter: say, onfocus: say, onclick: () => open ? go(`#/day/${x.n}/overview`) : say() }, String(x.n));
  };
  const rows = Array.from({ length: 9 }, (_, r) => h('div.map-row', {}, DAYS.slice(r * 10, r * 10 + 10).map(cell)));
  mount(h('div.home', {},
    topbar(),
    h('main.home-main', {},
      h('section.today', {},
        all ? site ? [h('p.kicker', {}, 'All 90 reviews passed · website verified'), h1('You did it.'), h('p.lead', {}, 'You started with a heading and a paragraph, and now you have published a website, changed it and checked it yourself. Every lesson stays open for you.'),
          h('button.btn.quiet', { type: 'button', onclick: () => go('#/final') }, 'Look at my final challenge')]
          : [h('p.kicker', {}, 'All 90 reviews passed'), h1('One thing left: your website'), h('p.lead', {}, 'The quizzes show what you know. The final challenge shows what you can do: change your own site, publish it and check it with a list.'),
            h('button.btn.big', { type: 'button', onclick: () => go('#/final') }, store.get().final ? 'Continue the final challenge' : 'Start the final challenge')]
          : [h('p.kicker', {}, `${phaseOf(now).name} · day ${now} of ${DAYS.length}`), h1(d.title), h('p.lead', { html: d.intro }),
            h('button.btn.big', { type: 'button', onclick: () => go(`#/day/${now}/overview`) }, now === 1 && !rec.tries ? 'Start day 1' : `Continue with day ${now}`),
            h('p.small', {}, `About ${d.min} minutes`, rec.tries && !rec.passed ? `. Your best quiz score so far is ${rec.best}%. ${needText(d.n)}` : '.')]),
      h('section.map', { 'aria-label': 'All 90 days' }, rows, hint,
        h('div.legend', {}, PHASES.map(p => h(`span.key.${p.id}`, {}, h('i'), p.name)), h('span.key.dot', {}, h('i'), 'Practice verified')),
        h('dl.tally', {},
          h('div', {}, h('dt', {}, 'Reviews passed'), h('dd', {}, `${done} of ${DAYS.length}`, scores.length ? h('small', {}, ` ${Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)}% on average`) : null)),
          h('div', {}, h('dt', {}, 'Practices verified'), h('dd', {}, `${store.verifiedCount()} of ${DAYS.length}`)),
          h('div', {}, h('dt', {}, 'Your website'), h('dd', {}, site ? 'Verified' : store.isPassed(89) ? h('a', { href: '#/final' }, 'Not verified yet') : 'Not verified yet'))))),
    h('section.list', {}, h('h2', {}, 'All lessons'),
      PHASES.map(p => h(`details.phase.${p.id}`, { open: now >= p.from && now <= p.to },
        h('summary', {}, h('strong', {}, p.name), h('span', {}, `${p.what}. Days ${p.from} to ${p.to}`)),
        h('ol', { start: p.from }, DAYS.slice(p.from - 1, p.to).map(x => {
          const open = store.isOpen(x.n), ok = store.isPassed(x.n);
          return h(`li${ok ? '.ok' : ''}`, {}, h('span.num', {}, String(x.n)),
            open ? h('a', { href: `#/day/${x.n}/overview` }, x.title) : h('span.locked', {}, x.title),
            h('span.mark', {}, ok ? `${store.get().days[x.n].best}%` : open ? 'Open' : 'Locked'));
        }))))),
    settings()), '', focus);
}

const needText = n => n % 10 ? `You need ${store.PASS}%.` : `You need ${NEED} right answers from today and ${NEED} from earlier days.`;
function topbar(day, step) {
  const steps = [['overview', 'Overview'], ['lesson', 'Lesson'], ['quiz', 'Quiz']];
  return h('header.top', {},
    h('a.brand', { href: '#/' }, h('span.brand-mark', { 'aria-hidden': 'true' }, '90'), h('span', {}, day ? 'All days' : '90 Days of Web')),
    day && h('p.top-title', {}, h('strong', {}, `Day ${day.n}`), h('span', {}, day.title)),
    day && h('nav.steps', { 'aria-label': 'Parts of this lesson' }, steps.map(([id, t], i) =>
      h('a', { href: `#/day/${day.n}/${id}`, 'aria-current': id === step ? 'step' : null }, h('b', {}, String(i + 1)), t))));
}

function settings() {
  const msg = h('p.small', { role: 'status' });
  const theme = h('select', { id: 'theme', onchange: e => { store.get().theme = e.target.value; store.save(); applyTheme(); } },
    [['auto', 'Same as Windows'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => h('option', { value: v, selected: store.get().theme === v }, t)));
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    try { store.replace(JSON.parse(await f.text())); applyTheme(); home(); }
    catch { msg.textContent = 'This file is not a backup from this app. Your progress has not changed.'; }
    file.value = '';
  } });
  const dlg = h('dialog.ask', { 'aria-labelledby': 'ask-title' }, h('h2', { id: 'ask-title' }, 'Start again from day 1?'),
    h('p', {}, 'This deletes your quiz results and all your practice code. It cannot be undone. Save a backup first if you are not sure.'),
    h('form', { method: 'dialog' }, h('button.btn', { value: 'no' }, 'Keep my progress'),
      h('button.btn.quiet', { value: 'yes' }, 'Delete everything')));
  dlg.addEventListener('close', () => { if (dlg.returnValue === 'yes') { store.reset(); home(); } dlg.returnValue = ''; });
  return h('footer.settings', {},
    h('div.set', {}, h('label', { for: 'theme' }, 'Colours'), theme),
    h('div.set', {}, h('button.btn.quiet', { type: 'button', onclick: () => { download(`90-days-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(store.get(), null, 2), 'application/json'); msg.textContent = 'The backup is in your downloads folder.'; } }, 'Save a backup'),
      h('button.btn.quiet', { type: 'button', onclick: () => file.click() }, 'Load a backup'), file,
      h('button.btn.quiet', { type: 'button', onclick: () => dlg.showModal() }, 'Start again')),
    h('p.small', {}, 'Your progress is saved on this computer.'), msg, updates(), dlg);
}
function download(name, text, type) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function applyTheme() {
  const t = store.get().theme;
  document.documentElement.dataset.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ---------- part 1: overview ---------- */
function overview(d) {
  const rec = store.get().days[d.n] || {};
  mount(h('div', {}, topbar(d, 'overview'), h('main.page', {},
    h('p.kicker', {}, `Part 1 of 3 · Overview`), h1(d.title), h('p.sub', {}, d.tag),
    h('p.lead', { html: d.intro }),
    h('div.two', {},
      h('section', {}, h('h2', {}, 'After today you can'), h('ul.goals', {}, d.goals.map(g => h('li', { html: g })))),
      h('section', {}, h('h2', {}, 'In this lesson'), h('ol.toc', {}, d.sections.map(s => h('li', { html: s.name })), h('li', { html: `<b>Practice:</b> ${d.practice.title}` }), d.rebuild && h('li', { html: `<b>Blank page:</b> ${d.rebuild.title}` })))),
    h('p.small', {}, `About ${d.min} minutes. The quiz has ${d.n % 10 ? 5 : 10} questions. ${needText(d.n)} ${d.n < DAYS.length ? `Then day ${d.n + 1} opens.` : ''}`, rec.passed ? ` You passed this day with ${rec.best}%.` : ''),
    h('button.btn.big', { type: 'button', onclick: () => go(`#/day/${d.n}/lesson`) }, 'Start the lesson'))), `Day ${d.n}: ${d.title}`);
}

/* ---------- part 2: lesson ---------- */
function lesson(d) {
  const main = h('main.page.lesson', {}, h('p.kicker', {}, 'Part 2 of 3 · Lesson'), h1(d.title),
    d.sections.map((s, i) => h('section', { id: `s${i}` }, h('h2', { html: s.name, tabindex: '-1' }), s.blocks.map(block))),
    practice(d, d.practice, 'practice'), d.rebuild && practice(d, d.rebuild, 'rebuild'),
    h('div.next', {}, h('p', {}, 'Ready? The quiz shows what stayed with you.'), h('button.btn.big', { type: 'button', onclick: () => go(`#/day/${d.n}/quiz`) }, 'Go to the quiz')));
  mount(h('div', {}, topbar(d, 'lesson'), main), `Day ${d.n}: ${d.title}`);
  // A link from the quiz result leads straight to one section.
  if (jump != null) { const s = main.querySelector(`#s${jump}`); jump = null; s?.scrollIntoView(); s?.querySelector('h2').focus({ preventScroll: true }); }
}
let jump = null;
function block(b) {
  if (b.t === 'html') return h('div.prose', { html: b.h });
  if (b.t === 'tip') return h('p.tip', { html: b.h });
  const pre = h('pre', { tabindex: '0' }, h('code', { html: b.h }));
  if (!b.run) return h('figure.code', {}, h('figcaption', {}, { html: 'HTML', css: 'CSS', js: 'JavaScript' }[b.lang] || 'Text'), pre);
  const frame = sandbox('Result of this example'), out = consoleBox();
  const onlyJs = b.lang === 'js';
  const start = () => { out.clear(); run(frame, onlyJs ? { js: b.code } : { html: b.code }, { storage: {}, onMessage: out.take }); };
  const fig = h(`figure.code.live${onlyJs ? '.only-js' : ''}`, {},
    h('div', {}, h('figcaption', {}, onlyJs ? 'JavaScript' : 'HTML'), pre),
    h('div.result', {}, h('figcaption', {}, onlyJs ? 'Console' : 'Result', h('button.link', { type: 'button', onclick: start }, 'Run again')), frame, out.el));
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '300px' });
  io.observe(fig); leave.push(() => io.disconnect());
  return fig;
}
function consoleBox() {
  const el = h('div.console', { role: 'log', 'aria-label': 'Console', hidden: true });
  const add = (cls, text) => { el.hidden = false; el.append(h(`div.${cls}`, {}, text)); el.scrollTop = el.scrollHeight; };
  return { el, clear: () => { el.replaceChildren(); el.hidden = true; }, take: m => {
    if (m.type === 'log') add(m.level === 'error' ? 'err' : m.level === 'warn' ? 'warn' : 'line', m.line ? `${m.text}  (line ${m.line})` : m.text);
    if (m.type === 'note') add('note', m.text);
  } };
}

function practice(d, p, id) {
  const main = id === 'practice', runKey = `${d.n}-${id}`;
  // The blank-page task keeps its own code and result.
  const rec = main ? store.day(d.n) : (store.day(d.n)[id] ??= {});
  const manual = c => { const i = p.checks.indexOf(c); rec.ticks ??= []; return h('label', {}, h('input', { type: 'checkbox', checked: !!rec.ticks[i], onchange: e => { rec.ticks[i] = e.target.checked; judge(); store.save(); } }), h('span', { html: c.t })); };
  // Verified means: the automatic checks passed and the own checks are ticked.
  const judge = () => { if (p.checks.every((c, i) => c.e ? rec.auto : rec.ticks?.[i])) rec.practised = true; };
  if (!p.checks.some(c => c.e)) judge();
  const box = h('section.practice', { id }, h('p.kicker', {}, main ? 'Practice' : 'Without a starter'), h('h2', { html: p.title }), h('p.prose', { html: p.text }));
  const langs = ['html', 'css', 'js'].filter(l => p.start[l] !== undefined);
  if (!langs.length) { // steps on the learner's own computer
    box.append(h('ul.ticks', {}, p.checks.map(c => h('li', {}, manual(c)))));
    return box;
  }
  const files = { ...p.start, ...rec.code };
  const hasJs = langs.includes('js');
  const names = { html: 'HTML', css: 'CSS', js: 'JavaScript' };
  const editors = {}, tabs = {}, panes = {};
  const frame = sandbox('Preview of your page'), out = consoleBox();
  const stage = h('div.stage', {}, frame);
  let width = 0, t;
  const fit = () => {
    const w = stage.clientWidth, W = width || w, k = Math.min(1, w / W);
    frame.style.cssText = `width:${W}px;height:${stage.clientHeight / k}px;transform:scale(${k});margin-left:${Math.max(0, (w - W) / 2)}px`;
  };
  const start = () => {
    clearTimeout(t); out.clear();
    if (hasJs) sessionStorage.setItem('web90-running', runKey);
    run(frame, { ...files }, { storage: rec.storage || {}, onMessage: m => {
      if (m.type === 'ready') sessionStorage.removeItem('web90-running');
      if (m.type === 'storage') { rec.storage = m.data; store.save(); }
      out.take(m);
    } });
  };
  const changed = (l, v) => {
    files[l] = v; (rec.code ??= {})[l] = v;
    clearTimeout(t); t = setTimeout(() => { store.save(); if (!hasJs) start(); }, 500);
  };
  const choose = l => { for (const x of langs) { tabs[x].setAttribute('aria-pressed', x === l); panes[x].hidden = x !== l; } editors[l]?.requestMeasure(); };
  for (const l of langs) {
    tabs[l] = h('button.tab', { type: 'button', onclick: () => choose(l) }, names[l]);
    panes[l] = h('div.pane');
    editors[l] = makeEditor(panes[l], l, files[l], { label: `${names[l]} code`, onChange: v => changed(l, v), onRun: start });
    leave.push(() => editors[l].destroy());
  }
  leave.push(() => { if (t) { clearTimeout(t); store.save(); } });
  const fill = src => { for (const l of langs) { const e = editors[l]; e.dispatch({ changes: { from: 0, to: e.state.doc.length, insert: src[l] ?? p.start[l] } }); } start(); };
  const widths = [[0, 'Fit'], [375, 'Phone'], [768, 'Tablet'], [1200, 'Desktop']].map(([w, name]) => {
    const b = h('button.tab', { type: 'button', 'aria-pressed': String(w === 0), onclick: () => { width = w; widths.forEach(x => x.setAttribute('aria-pressed', x === b)); fit(); } }, name); return b;
  });
  const auto = p.checks.filter(c => c.e), own = p.checks.filter(c => !c.e);
  const list = h('ul.checks', {}, auto.map(c => h('li', { html: c.t })));
  const verdict = h('p.verdict', { role: 'status' });
  const lab = h('div.lab', { 'aria-hidden': 'true', inert: true });
  const checkBtn = h('button.btn', { type: 'button', onclick: async () => {
    checkBtn.disabled = true; verdict.textContent = 'Checking your work.'; start(); store.save();
    const res = await runChecks({ ...files }, auto.map(c => c.e), lab);
    [...list.children].forEach((li, i) => { li.className = res[i].ok ? 'yes' : 'no'; li.dataset.state = res[i].ok ? 'Done' : 'Not yet'; });
    const left = res.filter(r => !r.ok).length;
    rec.auto = !left; judge(); store.save();
    verdict.textContent = left ? `${res.length - left} of ${res.length} done. Look at the points marked "Not yet".` : own.length && !rec.practised ? 'All automatic checks pass. Now check the last points yourself and tick them.' : 'Everything works. Well done!';
    checkBtn.disabled = false;
  } }, 'Check my work');
  const sol = main && h('details.solution', {}, h('summary', {}, 'Show a solution'),
    h('p.small', {}, 'Try by yourself for ten minutes first. There is always more than one right way.'),
    langs.filter(l => p.solution[l] !== undefined).map(l => h('figure.code', {}, h('figcaption', {}, names[l]), h('pre', { tabindex: '0' }, h('code', { html: p.solution[l + 'H'] })))));
  const editable = h('div.bench', {},
    h('div.side', {}, h('div.bar', {}, h('div.tabs', {}, langs.map(l => tabs[l])), h('div.tabs', {},
      h('button.link', { type: 'button', onclick: () => { rec.storage = {}; fill(p.start); } }, 'Reset'),
      h('button.btn.sm', { type: 'button', title: 'Ctrl + Enter', onclick: start }, 'Run'))), langs.map(l => panes[l])),
    h('div.side', {}, h('div.bar', {}, h('div.tabs', {}, widths), h('button.link', { type: 'button', onclick: () => download(`day-${d.n}${main ? '' : '-blank-page'}.html`, asPage(files), 'text/html') }, 'Save as file')), stage, out.el));
  box.append(editable, h('div.review', {}, h('div', {}, h('h3', {}, 'Checklist'), list, own.length > 0 && [h('h3', {}, 'Check these yourself'), h('ul.ticks', {}, own.map(c => h('li', {}, manual(c))))]), h('div.act', {}, checkBtn, verdict)), sol || h('p.small', {}, 'There is no solution here on purpose. If you get stuck, look things up in the lessons or in MDN Web Docs.'), lab);
  choose(!main || d.n < 21 ? 'html' : hasJs ? 'js' : p.start.html !== undefined && p.solution.css === undefined ? 'html' : 'css');
  if ([82, 83, 87, 90].includes(d.n)) choose('html');
  document.fonts.ready.then(() => langs.forEach(l => editors[l].requestMeasure()));
  const ro = new ResizeObserver(fit); ro.observe(stage); leave.push(() => ro.disconnect());
  // If the last run froze the app, do not run the same code again by itself.
  if (sessionStorage.getItem('web90-running') === runKey) { sessionStorage.removeItem('web90-running'); out.take({ type: 'note', text: 'Your code did not finish last time. Check your loops, then press Run.' }); }
  else setTimeout(() => { if (box.isConnected) start(); });
  return box;
}
function asPage({ html = '', css, js }) {
  const parts = (css ? `<style>\n${css}</style>\n` : ''), script = js ? `<script>\n${js.replace(/<\/script/gi, '<\\/script')}</script>\n` : '';
  if (/<html[\s>]/i.test(html)) {
    html = html.replace(/[ \t]*<link\b[^>]*style\.css[^>]*>\n?/i, '');
    return html.replace(/<\/head>/i, () => parts + '</head>').replace(/<\/body>/i, () => script + '</body>');
  }
  return `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>My practice page</title>\n${parts}</head>\n<body>\n${html}${script}</body>\n</html>\n`;
}

/* ---------- part 3: quiz ---------- */
function quiz(d) {
  const qs = makeQuiz(DAYS, d.n, store.get().missed), rec = store.get().days[d.n] || {}, own = qs.filter(q => q.from === d.n).length;
  const note = h('p.small', { role: 'status' });
  const form = h('form.quiz', { novalidate: true, onsubmit: e => {
    e.preventDefault();
    const picks = qs.map((_, i) => form.elements[`q${i}`].value.trim());
    const open = picks.findIndex(v => v === '');
    if (open >= 0) { note.textContent = `Question ${open + 1} has no answer yet.`; const f = form.querySelectorAll('fieldset')[open]; f.scrollIntoView({ block: 'center' }); f.querySelector('input').focus({ preventScroll: true }); return; }
    result(d, qs, picks);
  } },
    qs.map((q, i) => [i === own && h('h2', {}, 'From earlier days'), h('fieldset', {}, h('legend', {}, h('span.num', {}, String(i + 1)), h('span', { html: q.q }), q.from !== d.n && h('span.from', {}, `From day ${q.from}`)),
      q.typed ? h('label.typed', {}, h('span', {}, 'Type your answer'), h('input', { name: `q${i}`, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }))
        : q.options.map((o, k) => h('label.opt', {}, h('input', { type: 'radio', name: `q${i}`, value: String(k) }), h('span', { html: o.h }))))]),
    h('button.btn.big', { type: 'submit' }, 'See my result'), note);
  mount(h('div', {}, topbar(d, 'quiz'), h('main.page', {}, h('p.kicker', {}, 'Part 3 of 3 · Review quiz'), h1(d.title),
    h('p.lead', {}, `Answer ${qs.length} questions. ${d.n % 10 ? `You need ${NEED} right answers (${store.PASS}%).` : needText(d.n)} ${d.n < DAYS.length ? `Then day ${d.n + 1} opens.` : ''}`),
    h('p.small', {}, 'In typed answers, spaces and the kind of quotes do not matter.'),
    rec.tries ? h('p.small', {}, rec.passed ? `You have already passed this quiz. Your best score is ${rec.best}%.` : `Your best score so far is ${rec.best}%.`) : null, form)), `Quiz for day ${d.n}`);
}
function result(d, qs, picks) {
  const g = grade(qs, picks, d.n), before = store.isPassed(d.n), ok = g.passed, last = d.n === DAYS.length;
  store.record(d.n, g.percent, ok, qs.map((q, i) => [q.id, g.ok[i]]));
  const answer = (q, pick) => q.typed ? h('code', {}, pick) : h('span', { html: q.options[pick].h });
  const section = q => DAYS[q.from - 1].sections[q.sec];
  const item = (q, i) => {
    const good = g.ok[i];
    return h(`li.${good ? 'yes' : 'no'}`, {}, h('p', {}, h('strong', { html: q.q })),
      h('p', {}, h('span.state', {}, good ? 'Right: ' : 'Your answer: '), answer(q, picks[i])),
      ok && !good && h('p', {}, h('span.state', {}, 'Right answer: '), q.typed ? h('code', {}, q.typed[0]) : h('span', { html: q.a[0] })),
      h('p', {}, !good && h('span.state', {}, 'Why: '), h('span', { html: q.why })),
      !good && h('p', {}, h('span.state', {}, 'Another example: '), h('span', { html: q.ex })),
      !good && h('p.small', {}, h('a', { href: `#/day/${q.from}/lesson`, onclick: () => { jump = q.sec; } }, 'Read again: ', h('span', { html: section(q).name })), q.from !== d.n && ` (day ${q.from})`));
  };
  const shown = qs.map((q, i) => [q, i]).filter(([, i]) => ok || !g.ok[i]);
  const again = h(`button.btn${ok ? '.quiet' : ''}`, { type: 'button', onclick: () => quiz(d) }, 'Retake the quiz');
  const toLesson = h('button.btn.quiet', { type: 'button', onclick: () => go(`#/day/${d.n}/lesson`) }, 'Read the lesson again');
  const total = `${g.own + g.old} of ${qs.length} right, which is ${g.percent}%`;
  const own = qs.filter(q => q.from === d.n).length;
  const thought = h('textarea', { id: 'thought', rows: '3', oninput: e => { store.day(d.n).thought = e.target.value; store.save(); } });
  thought.value = store.day(d.n).thought || '';
  mount(h('div', {}, topbar(d, 'quiz'), h('main.page', {},
    h('p.kicker', {}, `Day ${d.n} · Result`),
    h1(ok ? (last ? 'All 90 reviews passed' : `Review passed`) : 'Not yet'),
    h(`div.score.${ok ? 'yes' : 'no'}`, { style: `--p:${g.percent}%`, role: 'img', 'aria-label': `${g.percent} percent, ${store.PASS} percent needed` }, h('i'), h('b', {}, '60%')),
    h('p.lead', {}, g.mixed ? `Today: ${g.own} of ${own}. Earlier days: ${g.old} of ${qs.length - own}. ` : `${total}. `,
      ok ? (last ? 'Now show what you can do, in the final challenge with your own website.' : `Day ${d.n + 1} is open.`) : before ? 'You passed this day earlier, so the next day stays open.' : `${needText(d.n)} Look at the questions below, read those parts of the lesson again, and retake the quiz.`),
    h('p.small', {}, store.day(d.n).practised ? "This day's practice is verified too." : "This day's practice is not verified yet. The quiz shows what you know, and the practice shows what you can do."),
    h('div.act', {}, ok ? [h('button.btn', { type: 'button', onclick: () => go(last ? '#/final' : `#/day/${d.n + 1}/overview`) }, last ? 'Go to the final challenge' : `Go to day ${d.n + 1}`), again] : [again, toLesson]),
    h('h2', {}, ok ? 'Your answers' : 'These answers were wrong'),
    h('ol.answers', {}, shown.map(([q, i]) => item(q, i))),
    ok && d.reflect && h('section.think', {}, h('h2', {}, 'Something to think about'), h('label', { for: 'thought', html: d.reflect }), thought, h('p.small', {}, 'This has no score and no right answer. Your notes are saved on this computer.')))), ok ? 'Passed' : 'Not yet');
}

/* ---------- updates (only in the Windows app) ---------- */
// Lessons arrive as one file. The app's main process downloads and checks it.
function updates() {
  const api = window.web90App;
  if (!api) return h('p.small', {}, `Version ${VERSION}. The Windows app updates itself. For this file, you need a new copy.`);
  const text = h('span', { role: 'status' }), list = h('ul'), news = h('details', { hidden: true }, h('summary', {}, 'What is new'), list);
  const check = h('button.btn.quiet', { type: 'button', onclick: () => api.check() }, 'Check for updates');
  const restart = h('button.btn', { type: 'button', hidden: true, onclick: () => { store.save(); api.apply(); } }, 'Update now');
  const say = { idle: '', checking: 'Looking for a new version.', current: 'You have the newest version.', downloading: 'Downloading the new version.',
    offline: 'Could not look for updates. The app tries again the next time it starts.', damaged: 'The download was not complete, so nothing was changed. Try again later.', shell: 'The newest version needs a new copy of the app itself.' };
  const show = s => {
    text.textContent = s.state === 'ready' ? `Version ${s.version} is ready. It starts the next time you open the app, or now.` : say[s.state] ?? '';
    restart.hidden = s.state !== 'ready'; check.hidden = s.state === 'ready'; check.disabled = s.state === 'checking' || s.state === 'downloading';
    news.hidden = !s.notes?.length; list.replaceChildren(...(s.notes || []).map(n => h('li', {}, n)));
  };
  leave.push(api.onStatus(show)); api.status().then(show);
  return h('div.updates', {}, h('p.small', {}, `Version ${VERSION}. `, text), news, h('div.set', {}, check, restart));
}

applyTheme();
route(true);
window.web90App?.ready(); // tells the app that this version works
