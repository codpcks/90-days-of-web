import DAYS from 'virtual:days';
import * as store from './store.js';
import { makeQuiz, grade, again, NEED } from './quiz.js';
import { format, matches, nearMiss } from './answers.js';
import { final, status, date } from './final.js';
import { practice } from './practice.js';
import { run } from './runner.js';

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

const leave = []; // clean-up work for the current screen
const cleanUp = () => { leave.forEach(f => f()); leave.length = 0; };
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
  if (location.hash === '#/final' && store.isPassed(89)) { setPhase(90); return final({ h, h1, mount, topbar, go, store, leave }); }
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
  const now = store.current(DAYS.length), done = store.passedCount(), all = done === DAYS.length, site = status(store.get().final), sent = site.state === 'done' || site.state === 'changed';
  setPhase(now);
  const d = DAYS[now - 1], rec = store.get().days[now] || {};
  const scores = Object.values(store.get().days).filter(x => x.passed).map(x => x.best);
  const hint = h('p.map-hint', {}, 'Point at a square to see its lesson.');
  const cell = x => {
    const open = store.isOpen(x.n), ok = store.isPassed(x.n);
    const state = ok ? `passed with ${store.get().days[x.n].best}%` : open ? 'open' : 'locked';
    const proved = !!store.get().days[x.n]?.practised;
    const text = `Day ${x.n}: ${x.title} (${state}${proved ? ', practice completed' : ''})`;
    const say = () => { hint.textContent = text; };
    return h(`button.cell.${phaseOf(x.n).id}${ok ? '.ok' : ''}${proved ? '.proved' : ''}${x.n === now && !all ? '.now' : ''}${x.n % 10 === 0 ? '.project' : ''}`,
      { type: 'button', 'aria-label': text, 'aria-disabled': open ? null : 'true', onmouseenter: say, onfocus: say, onclick: () => open ? go(`#/day/${x.n}/overview`) : say() }, String(x.n));
  };
  const rows = Array.from({ length: 9 }, (_, r) => h('div.map-row', {}, DAYS.slice(r * 10, r * 10 + 10).map(cell)));
  mount(h('div.home', {},
    topbar(),
    h('main.home-main', {},
      h('section.today', {},
        all ? sent ? [h('p.kicker', {}, 'All 90 reviews passed · final project self-assessed'), h1('You did it.'), h('p.lead', {}, 'You started with a heading and a paragraph. Now you have changed a website of your own and tested it yourself. Every lesson stays open for you.'),
          h('button.btn.quiet', { type: 'button', onclick: () => go('#/final') }, 'Look at my final project')]
          : [h('p.kicker', {}, 'All 90 reviews passed'), h1('One thing left: your website'), h('p.lead', {}, 'The quizzes show what you know. The final project shows what you can do: change your own site, test it, and assess it with a list.'),
            h('button.btn.big', { type: 'button', onclick: () => go('#/final') }, site.state === 'draft' ? 'Continue the final project' : 'Start the final project')]
          : [h('p.kicker', {}, `${phaseOf(now).name} · day ${now} of ${DAYS.length}`), h1(d.title), h('p.lead', { html: d.intro }),
            h('button.btn.big', { type: 'button', onclick: () => go(`#/day/${now}/overview`) }, now === 1 && !rec.tries ? 'Start day 1' : `Continue with day ${now}`),
            h('p.small', {}, `About ${d.min} minutes`, rec.tries && !rec.passed ? `. Your best quiz score so far is ${rec.best}%. ${needText(d.n)}` : '.')]),
      h('section.map', { 'aria-label': 'All 90 days' }, rows, hint,
        h('div.legend', {}, PHASES.map(p => h(`span.key.${p.id}`, {}, h('i'), p.name)), h('span.key.dot', {}, h('i'), 'Practice completed')),
        h('dl.tally', {},
          h('div', {}, h('dt', {}, 'Reviews passed'), h('dd', {}, `${done} of ${DAYS.length}`, scores.length ? h('small', {}, ` ${Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)}% on average`) : null)),
          h('div', {}, h('dt', {}, 'Practice completed'), h('dd', {}, `${store.practisedCount()} of ${DAYS.length - 1}`)),
          h('div', {}, h('dt', {}, 'Blank-page projects'), h('dd', {}, `${store.rebuiltCount()} of ${DAYS.filter(d => d.rebuild).length}`)),
          h('div', {}, h('dt', {}, 'Final project'), h('dd', {}, finalText(site)))))),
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

// Three things that say nothing about each other: your own assessment, whether the site is online, and a look from outside.
const finalText = f => {
  const text = { none: 'Not started', draft: 'Draft', done: `Self-assessed, ${f.at && date(f.at)}`, changed: `Self-assessed, ${f.at && date(f.at)}` }[f.state];
  const extra = [f.state === 'changed' && 'changed since then', f.at && (f.online ? 'published online' : 'not published'), f.review && 'tried by somebody else'].filter(Boolean).join(', ');
  return [store.isPassed(89) ? h('a', { href: '#/final' }, text) : text, extra && h('small', {}, ` ${extra}`)];
};
const needText = n => n % 10 ? `You need ${store.PASS}%.` : `You need ${NEED} right answers from today and ${NEED} from earlier days.`;
function topbar(day, step) {
  const steps = [['overview', 'Overview'], ['lesson', 'Lesson'], ['quiz', 'Quiz']];
  return h('header.top', {},
    h('a.brand', { href: '#/' }, h('span.brand-mark', { 'aria-hidden': 'true' }, '90'), h('span', {}, day ? 'All days' : '90 Days of Web')),
    day && h('p.top-title', {}, h('strong', {}, `Day ${day.n}`), h('span', {}, day.title)),
    day && h('nav.steps', { 'aria-label': 'Parts of this lesson' }, steps.map(([id, t], i) =>
      h('a', { href: `#/day/${day.n}/${id}`, 'aria-current': id === step ? 'step' : null }, h('b', {}, String(i + 1)), t)),
      step === 'lesson' && h('button.link', { type: 'button', onclick: () => toPractice() }, 'To the practice')));
}

function settings() {
  const msg = h('p.small', { role: 'status' });
  const theme = h('select', { id: 'theme', onchange: e => { store.get().theme = e.target.value; store.save(); applyTheme(); } },
    [['auto', 'Same as Windows'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => h('option', { value: v, selected: store.get().theme === v }, t)));
  const say = (...x) => msg.replaceChildren(...x.flat().filter(Boolean));
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    let data; try { data = JSON.parse(await f.text()); } catch { data = null; }
    file.value = '';
    const wrong = store.problem(data);
    if (wrong) return say(`${wrong} Your progress has not changed.`);
    preview(data, data.savedAt && !isNaN(new Date(data.savedAt)) ? new Date(data.savedAt) : new Date(f.lastModified), f.name);
  } });
  const count = s => `${s.days} ${s.days === 1 ? 'day' : 'days'} passed, ${s.drafts} ${s.drafts === 1 ? 'draft' : 'drafts'} of practice code${s.final ? ', and notes for the final project' : ''}`;
  // A question before something replaces the progress. `yes` does it.
  const ask = (title, text, no, yes, act) => {
    const dlg = h('dialog.ask', { 'aria-labelledby': 'ask-title' }, h('h2', { id: 'ask-title' }, title), text.map(t => h('p', {}, t)),
      h('form', { method: 'dialog' }, h('button.btn', { value: 'no' }, no), h('button.btn.quiet', { value: 'yes' }, yes)));
    dlg.addEventListener('close', () => {
      const go = dlg.returnValue === 'yes'; dlg.remove(); if (!go) return;
      try { act(); } catch (e) { console.error(e); say('There is not enough space to keep a copy of your progress, so nothing was changed. Save a backup first.'); return; }
      applyTheme(); home();
    });
    root.append(dlg); dlg.showModal();
  };
  const now = store.summary(store.get());
  const preview = (data, when, name) => ask('Load this backup?', [
    `The file "${name}" is from ${when.toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}. It has ${count(store.summary(data))}.`,
    `It replaces what you have now: ${count(store.summary(store.get()))}. A copy of that is kept, and you can bring it back below.`], 'Keep what I have', 'Load the backup', () => store.replace(data));
  const old = store.before();
  return h('footer.settings', {},
    h('div.set', {}, h('label', { for: 'theme' }, 'Colours'), theme),
    h('div.set', {}, h('button.btn.quiet', { type: 'button', onclick: () => saveBackup().then(r => say(r.text, r.show && [' ', h('button.link', { type: 'button', onclick: r.show }, 'Show in folder')])) }, 'Save a backup'),
      h('button.btn.quiet', { type: 'button', onclick: () => file.click() }, 'Load a backup'), file,
      h('button.btn.quiet', { type: 'button', onclick: () => ask('Start again from day 1?', [`This removes ${count(store.summary(store.get()))}.`, 'One copy is kept on this computer until you load a backup or start again another time. Save a backup too if you want to be sure.'], 'Keep my progress', 'Start again', () => store.reset()) }, 'Start again'),
      old && h('button.btn.quiet', { type: 'button', onclick: () => ask('Bring back your earlier progress?', [`The copy is from ${new Date(old.at).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}. It has ${count(store.summary(old.old))}.`, `It takes the place of what you have now: ${count(now)}. You can switch back in the same way.`], 'Keep what I have', 'Bring it back', () => store.bringBack()) }, 'Bring back earlier progress')),
    h('p.small', {}, 'Your progress is saved on this computer.'), msg, updates(),
    window.web90App ? h('p.small.hints', {}, h('kbd', {}, 'Ctrl'), ' and ', h('kbd', {}, '+'), ' or ', h('kbd', {}, '−'), ' changes the size of everything, and ', h('kbd', {}, 'Ctrl + 0'), ' brings it back. ', h('kbd', {}, 'F12'), ' opens the developer tools for this app. To inspect a page that you exported, open it in Edge and press ', h('kbd', {}, 'F12'), ' there.') : null);
}
/* ---------- files ---------- */
// The newer Windows app says what happened to the file. Everywhere else, the browser takes over.
async function saveFile(name, data) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: name.endsWith('.json') ? 'application/json' : 'text/html' }), api = window.web90App;
  if (api?.saveFile) {
    const r = await api.saveFile(name, new Uint8Array(await blob.arrayBuffer())).catch(() => null);
    if (r?.state === 'saved') return { ok: true, text: `Saved: ${r.path}`, show: () => api.showFile() };
    if (r?.state === 'cancelled') return { ok: false, text: 'Nothing was saved.' };
    return { ok: false, text: 'Windows could not save the file. Choose another folder, and check whether the disk is full.' };
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return { ok: null };
}
const saveBackup = async () => {
  store.flush(); const name = `90-days-backup-${new Date().toISOString().slice(0, 10)}.json`, r = await saveFile(name, store.backup());
  return r.text ? r : { ...r, text: `The file "${name}" is on its way. If a window asks for a place, choose one. Then look in this folder (usually Downloads) and check that the file is there.` };
};
// If progress cannot be saved, a line stays on the screen until it works again.
const alarm = document.createElement('div');
store.onSave(ok => {
  if (ok) return alarm.remove();
  if (alarm.isConnected) return;
  alarm.className = 'alarm'; alarm.setAttribute('role', 'alert');
  const more = h('span', {}, 'Could not save progress. Do not close the app yet.');
  alarm.replaceChildren(more, h('button.btn.sm', { type: 'button', onclick: () => { if (!store.save()) more.textContent = 'It still does not work. Save a backup, and then make space on the disk.'; } }, 'Retry'),
    h('button.btn.quiet.sm', { type: 'button', onclick: () => saveBackup().then(r => { more.textContent = r.text; }) }, 'Save a backup'));
  document.body.prepend(alarm);
});
for (const e of ['pagehide', 'beforeunload', 'blur']) addEventListener(e, () => store.flush());
document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(); });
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
      h('section', {}, h('h2', {}, 'In this lesson'), h('ol.toc', {}, d.sections.map(s => h('li', { html: s.name })), h('li', { html: `<b>Practice:</b> ${d.practice.title}` }), d.rebuild && h('li', { html: `<b>Blank page:</b> ${d.rebuild.title}` }), d.milestone && h('li', { html: `<b>On your computer:</b> ${d.milestone.title}` })))),
    h('p.small', {}, `About ${d.min} minutes. The quiz has ${d.n % 10 ? 5 : 10} questions. ${needText(d.n)} ${d.n < DAYS.length ? `Then day ${d.n + 1} opens.` : ''}`, rec.passed ? ` You passed this day with ${rec.best}%.` : ''),
    h('div.act', {}, h('button.btn.big', { type: 'button', onclick: () => go(`#/day/${d.n}/lesson`) }, 'Start the lesson'),
      (rec.code || rec.rebuild?.code) && h('button.btn.quiet', { type: 'button', onclick: () => { jump = 'practice'; go(`#/day/${d.n}/lesson`); } }, 'Go on with my practice')))), `Day ${d.n}: ${d.title}`);
}

/* ---------- part 2: lesson ---------- */
function lesson(d) {
  const main = h('main.page.lesson', {}, h('p.kicker', {}, 'Part 2 of 3 · Lesson'), h1(d.title),
    d.sections.map((s, i) => h('section', { id: `s${i}` }, h('h2', { html: s.name, tabindex: '-1' }), s.blocks.map(block))),
    practice(kit, d, d.practice, 'practice'), d.rebuild && practice(kit, d, d.rebuild, 'rebuild'), d.milestone && practice(kit, d, d.milestone, 'milestone'),
    h('div.next', {}, h('p', {}, 'Ready? The quiz shows what stayed with you.'), h('button.btn.big', { type: 'button', onclick: () => go(`#/day/${d.n}/quiz`) }, 'Go to the quiz')));
  mount(h('div', {}, topbar(d, 'lesson'), main), `Day ${d.n}: ${d.title}`);
  // A link from the quiz result leads straight to one section.
  if (jump != null) { const to = jump === 'practice' ? '#practice' : `#s${jump}`; jump = null; toPart(to); }
}
let jump = null;
const toPart = sel => { const s = root.querySelector(sel); s?.scrollIntoView(); s?.querySelector('h2').focus({ preventScroll: true }); };
const toPractice = () => toPart('#practice');
const kit = { h, sandbox, consoleBox: () => consoleBox(), saveFile: (...a) => saveFile(...a), leave };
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

/* ---------- part 3: quiz ---------- */
const typedField = (q, props) => h('label.typed', {}, h('span', {}, 'Type your answer'), h('input', { autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', ...props }), h('span.format', {}, format(q)));
function quiz(d) {
  const rec = store.get().days[d.n] || {}, qs = makeQuiz(DAYS, d.n, store.get().missed, rec.tries), own = qs.filter(q => q.from === d.n).length;
  const note = h('p.small', { role: 'status' });
  let composing = false;
  const compose = { oncompositionstart: () => { composing = true; }, oncompositionend: () => { setTimeout(() => { composing = false; }); }, onkeydown: e => { if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) e.preventDefault(); } };
  const form = h('form.quiz', { novalidate: true, onsubmit: e => {
    e.preventDefault();
    if (composing) return; // Enter only chose a Korean, Japanese or Chinese word
    const picks = qs.map((_, i) => form.elements[`q${i}`].value.trim());
    const open = picks.findIndex(v => v === '');
    if (open >= 0) { note.textContent = `Question ${open + 1} has no answer yet.`; const f = form.querySelectorAll('fieldset')[open]; f.scrollIntoView({ block: 'center' }); f.querySelector('input').focus({ preventScroll: true }); return; }
    result(d, qs, picks);
  } },
    qs.map((q, i) => [i === own && h('h2', {}, 'From earlier days'), h('fieldset', {}, h('legend', {}, h('span.num', {}, String(i + 1)), h('span', { html: q.q }), q.from !== d.n && h('span.from', {}, `From day ${q.from}`)),
      q.typed ? typedField(q, { name: `q${i}`, ...compose })
        : q.options.map((o, k) => h('label.opt', {}, h('input', { type: 'radio', name: `q${i}`, value: String(k) }), h('span', { html: o.h }))))]),
    h('button.btn.big', { type: 'submit' }, 'See my result'), note);
  mount(h('div', {}, topbar(d, 'quiz'), h('main.page', {}, h('p.kicker', {}, 'Part 3 of 3 · Review quiz'), h1(d.title),
    h('p.lead', {}, `Answer ${qs.length} questions. ${d.n % 10 ? `You need ${NEED} right answers (${store.PASS}%).` : needText(d.n)} ${d.n < DAYS.length ? `Then day ${d.n + 1} opens.` : ''}`),
    h('p.small', {}, 'Type code exactly as you would write it in a file. Spaces, quotes and capital letters can change what it means.'),
    rec.tries ? h('p.small', {}, rec.passed ? `You have already passed this quiz. Your best score is ${rec.best}%.` : `Your best score so far is ${rec.best}%.`) : null, form)), `Quiz for day ${d.n}`);
}
// One bar for each group, with the line that has to be reached.
function bar(name, right, of) {
  const ok = right >= NEED, lack = NEED - right, text = `${name}: ${right}/${of}. ${ok ? 'This is enough.' : `You need ${['', 'one', 'two', 'three'][lack]} more correct ${lack === 1 ? 'answer' : 'answers'} in this group.`}`;
  return h('div.group', {}, h('p', {}, text), h(`div.score.${ok ? 'yes' : 'no'}`, { style: `--p:${right / of * 100}%`, 'aria-hidden': 'true' }, h('i'), h('b', {}, `${NEED} of ${of}`)));
}
// After two failed attempts in a row: a worked example, and then another question on the same skill.
function secondTry(days, d, qs, g) {
  const wrong = qs.find((q, i) => q.typed && !g.ok[i]) || qs.find(q => q.typed && q.from === d.n), q = again(days[wrong.from - 1].quiz.find(x => x.id === wrong.id));
  const other = wrong.q === q.q ? days[wrong.from - 1].quiz.find(x => x.id === wrong.id) : q; // never the question they have just seen
  const say = h('p.verdict', { role: 'status' }), field = typedField(other, { name: 'again' });
  return h('section.think', {}, h('h2', {}, 'Take one step first'), h('p.tip', {}, h('strong', {}, 'Worked example. '), h('span', { html: q.work })),
    h('form.quiz', { novalidate: true, onsubmit: e => {
      e.preventDefault(); const v = field.querySelector('input').value; if (!v.trim()) return;
      const ok = matches(other, v), near = !ok && nearMiss(other, v);
      say.replaceChildren(ok ? 'Right. ' : 'Not yet. ', near ? near.h ? h('span', { html: near.h }) : near.t : h('span', { html: other.why }));
    } }, h('fieldset', {}, h('legend', {}, h('span', { html: other.q })), field, h('div.act', {}, h('button.btn.sm', { type: 'submit' }, 'Check'), say)), h('p.small', {}, 'This is practice and does not count.')));
}
function result(d, qs, picks) {
  const g = grade(qs, picks, d.n), before = store.isPassed(d.n), ok = g.passed, last = d.n === DAYS.length;
  store.record(d.n, g.percent, ok, qs.map((q, i) => [q.id, g.ok[i]]));
  const answer = (q, pick) => q.typed ? h('code', {}, pick) : h('span', { html: q.options[pick].h });
  const section = q => DAYS[q.from - 1].sections[q.sec];
  const stuck = !ok && store.day(d.n).fails >= 2; // the second failed attempt in a row
  const item = (q, i) => {
    const good = g.ok[i], near = !good && q.typed && nearMiss(q, picks[i]);
    return h(`li.${good ? 'yes' : 'no'}`, {}, h('p', {}, h('strong', { html: q.q })),
      h('p', {}, h('span.state', {}, good ? 'Right: ' : 'Your answer: '), answer(q, picks[i])),
      ok && !good && h('p', {}, h('span.state', {}, 'Right answer: '), q.typed ? h('code', {}, q.typed[0]) : h('span', { html: q.a[0] })),
      near && h('p.near', {}, near.h ? h('span', { html: near.h }) : near.t),
      !good && q.typed && h('details.solution', {}, h('summary', {}, 'Show the expected format'), h('p.small', {}, format(q))),
      h('p', {}, !good && h('span.state', {}, 'Why: '), h('span', { html: q.why })),
      !good && h('p', {}, h('span.state', {}, 'Another example: '), h('span', { html: q.ex })),
      !good && h('p.small', {}, h('a', { href: `#/day/${q.from}/lesson`, onclick: () => { jump = q.sec; } }, 'Read again: ', h('span', { html: section(q).name })), q.from !== d.n && ` (day ${q.from})`));
  };
  const shown = qs.map((q, i) => [q, i]).filter(([, i]) => ok || !g.ok[i]);
  const again_ = h(`button.btn${ok ? '.quiet' : ''}`, { type: 'button', onclick: () => quiz(d) }, 'Retake the quiz');
  const toLesson = h('button.btn.quiet', { type: 'button', onclick: () => go(`#/day/${d.n}/lesson`) }, 'Read the lesson again');
  const total = `${g.own + g.old} of ${qs.length} right, which is ${g.percent}%`;
  const own = qs.filter(q => q.from === d.n).length;
  const thought = h('textarea', { id: 'thought', rows: '3', oninput: e => { store.day(d.n).thought = e.target.value; store.save(); } });
  thought.value = store.day(d.n).thought || '';
  mount(h('div', {}, topbar(d, 'quiz'), h('main.page', {},
    h('p.kicker', {}, `Day ${d.n} · Result`),
    h1(ok ? (last ? 'All 90 reviews passed' : `Review passed`) : 'Not yet'),
    g.mixed ? [bar('Questions from today', g.own, own), bar('Earlier questions', g.old, qs.length - own)] : bar('Your answers', g.own, own),
    h('p.lead', {}, g.mixed ? '' : `${total}. `,
      ok ? (last ? 'Now show what you can do, in the final challenge with your own website.' : `Day ${d.n + 1} is open.`) : before ? 'You passed this day earlier, so the next day stays open.' : `${g.mixed ? 'Each group needs three right answers, so a good result in one cannot make up for the other. ' : `${needText(d.n)} `}Look at the questions below, read those parts of the lesson again, and retake the quiz.`),
    h('p.small', {}, d.n === DAYS.length ? 'The practice of this day is optional.' : store.day(d.n).practised ? "You have completed this day's practice too." : "This day's practice is not completed yet. The quiz shows what you know, and the practice shows what you can do."),
    h('div.act', {}, ok ? [h('button.btn', { type: 'button', onclick: () => go(last ? '#/final' : `#/day/${d.n + 1}/overview`) }, last ? 'Go to the final challenge' : `Go to day ${d.n + 1}`), again_] : [again_, toLesson]),
    stuck && secondTry(DAYS, d, qs, g),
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
  const restart = h('button.btn', { type: 'button', hidden: true, onclick: () => { if (store.save()) api.apply(); } }, 'Save and restart');
  const say = { checking: 'Looking for a new version.', current: 'You have the newest version.', downloading: 'Downloading the new version.',
    offline: 'Could not look for updates. Is this computer online? The app tries again the next time it starts.', disk: 'The new version could not be written to the disk, so nothing was changed. Is the disk full?',
    damaged: 'The download was not complete, so nothing was changed. Try again later.', shell: 'The newest version needs a new copy of the app itself.' };
  const show = s => {
    const ready = s.state === 'ready';
    text.textContent = ready ? `Downloaded version: ${s.version}. It starts the next time you open the app, or now.` : say[s.state] ?? '';
    restart.hidden = !ready; check.hidden = ready; check.disabled = s.state === 'checking' || s.state === 'downloading';
    news.hidden = !s.notes?.length; list.replaceChildren(...(s.notes || []).map(n => h('li', {}, n)));
  };
  leave.push(api.onStatus(show)); api.status().then(show);
  return h('div.updates', {}, h('p.small', {}, `Running version: ${VERSION}. `, text), news, h('div.set', {}, check, restart));
}

applyTheme();
route(true);
if (store.wasUnreadable()) store.save() && root.querySelector('.settings p[role=status]')?.append('Your saved progress could not be read, so the course starts empty. The damaged data was kept. Load a backup if you have one.');
window.web90App?.ready(); // tells the app that this version works
