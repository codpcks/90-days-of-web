// The practice area: editor, preview and checks for one task.
import * as store from './store.js';
import { run, runChecks } from './runner.js';
import { makeEditor } from './editor.js';
import { snapshot, project, zip } from './export.js';
const NAMES = { html: 'HTML', css: 'CSS', js: 'JavaScript' };
const hash = s => { let a = 5381; for (let i = 0; i < s.length; i++) a = (a * 33 ^ s.charCodeAt(i)) >>> 0; return `${s.length}.${a.toString(36)}`; };
const plain = s => { const e = document.createElement('p'); e.innerHTML = s; return e.textContent; }; // only for titles from our own files
const LABEL = { practice: 'Practice', rebuild: 'Without a starter', milestone: 'Milestone on your own computer · not scored' };

export function practice({ h, sandbox, consoleBox, saveFile, leave }, d, p, id) {
  const main = id === 'practice', runKey = `${d.n}-${id}`;
  // The blank-page task and the milestone keep their own work and result.
  const rec = main ? store.day(d.n) : (store.day(d.n)[id] ??= {});
  const langs = ['html', 'css', 'js'].filter(l => p.start[l] !== undefined);
  const files = { ...p.start, ...rec.code }, rev = () => hash(JSON.stringify(langs.map(l => files[l])));
  const auto = p.checks.filter(c => c.e), own = p.checks.filter(c => !c.e);
  const box = h('section.practice', { id }, h('p.kicker', {}, main && d.n === 90 ? 'Practice · optional' : LABEL[id]), h('h2', { html: p.title, tabindex: '-1' }), h('p.prose', { html: p.text }));
  const verdict = h('p.verdict', { role: 'status' });

  /* The result belongs to one state of the code. "practised" is the achievement
     and stays. "checked" is the last result, and it counts only while the code is the same. */
  const ticked = () => own.every(c => rec.ticks?.[p.checks.indexOf(c)]);
  const boxes = [], list = h('ul.checks', {}, auto.map(c => h('li', { html: c.t })));
  let message = '';
  const paint = () => {
    const last = rec.checked?.rev === rev() ? rec.checked : null, left = last ? last.ok.filter(x => !x).length : 0, all = (!auto.length || last && !left) && ticked();
    if (all && !rec.practised) rec.practised = new Date().toISOString();
    [...list.children].forEach((li, i) => { li.className = last ? last.ok[i] ? 'yes' : 'no' : ''; if (last) li.dataset.state = last.ok[i] ? 'Done' : 'Not yet'; else delete li.dataset.state; });
    const before = rec.practised && !all, done = `${last ? last.ok.length - left : 0} of ${auto.length} done.`;
    verdict.textContent = message || (!langs.length ? all ? 'All steps are ticked. Well done!' : before ? 'Completed earlier. Not all steps are ticked now.' : ''
      : all ? 'Everything works. Well done!'
        : !last ? rec.checked ? `${before ? 'Passed earlier | ' : ''}Changed since last check.` : before ? 'Passed earlier. The code here has not been checked since then.' : ''
          : left ? `${before ? 'Passed earlier | Current draft needs work. ' : ''}${done} Look at the points marked "Not yet".`
            : `${before ? 'Passed earlier | ' : ''}All automatic checks pass. Now check the last points yourself and tick them.`);
    verdict.dataset.state = all ? 'good' : last && left ? 'bad' : '';
    if (undoBtn) undoBtn.hidden = !rec.undo;
  };
  const manual = c => {
    const i = p.checks.indexOf(c), input = h('input', { type: 'checkbox', onchange: e => { rec.ticks ??= []; rec.ticks[i] = e.target.checked; rec.tickRev = rev(); message = ''; paint(); store.save(); } });
    input.checked = !!rec.ticks?.[i]; boxes.push(input);
    return h('li', {}, h('label', {}, input, h('span', { html: c.t })));
  };
  const drawTicks = () => own.forEach((c, k) => { boxes[k].checked = !!rec.ticks?.[p.checks.indexOf(c)]; });
  const manualList = h('ul.ticks', {}, own.map(manual));
  let undoBtn = null;
  if (!langs.length) { box.append(manualList, verdict); paint(); return box; }

  /* ---------- editor ---------- */
  const hasJs = langs.includes('js');
  const editors = {}, tabs = {}, panes = {}, tops = {};
  const frame = sandbox('Preview of your page'), out = consoleBox();
  const stage = h('div.stage', {}, frame), scale = h('span.scale', { role: 'status' });
  let width = 0, real = false, t, shown;
  const fit = () => {
    const w = stage.clientWidth; if (!w) return;
    const W = width || w, k = real ? 1 : Math.min(1, w / W);
    stage.classList.toggle('real', real && W > w);
    frame.style.cssText = `width:${W}px;height:${Math.floor(stage.clientHeight / k)}px;transform:scale(${k});margin-left:${real ? 0 : Math.max(0, (w - W) / 2)}px`;
    scale.textContent = `${Math.round(W)}px at ${Math.round(k * 100)}%`;
  };
  const start = () => {
    clearTimeout(t); t = 0; out.clear();
    if (hasJs) sessionStorage.setItem('web90-running', runKey);
    run(frame, { ...files }, { storage: rec.storage || {}, onMessage: m => {
      if (m.type === 'ready') sessionStorage.removeItem('web90-running');
      if (m.type === 'storage') { rec.storage = m.data; store.save(); }
      out.take(m);
    } });
  };
  const changed = (l, v) => {
    files[l] = v; (rec.code ??= {})[l] = v; message = ''; paint(); store.soon();
    clearTimeout(t); t = hasJs ? 0 : setTimeout(start, 500);
  };
  const choose = l => {
    if (shown && editors[shown]) tops[shown] = editors[shown].scrollDOM.scrollTop;
    for (const x of langs) { tabs[x].setAttribute('aria-pressed', x === l); panes[x].hidden = x !== l; }
    shown = l; editors[l].requestMeasure(); editors[l].scrollDOM.scrollTop = tops[l] || 0;
  };
  // On small screens, one of three views is visible at a time.
  const views = [['editor', 'Editor'], ['preview', 'Preview'], ['checks', 'Checks']].map(([v, name]) => h('button.tab', { type: 'button', 'data-to': v, onclick: () => view(v) }, name));
  const work = h('div.work');
  const view = v => { if (work.dataset.view === 'editor') tops[shown] = editors[shown].scrollDOM.scrollTop; work.dataset.view = v; views.forEach(b => b.setAttribute('aria-pressed', b.dataset.to === v)); if (v === 'editor') { editors[shown].requestMeasure(); editors[shown].scrollDOM.scrollTop = tops[shown] || 0; }
    if (work.isConnected && matchMedia('(max-width: 1000px)').matches && work.getBoundingClientRect().top < 0) work.scrollIntoView(); };
  const runNow = () => { view('preview'); start(); };
  for (const l of langs) {
    tabs[l] = h('button.tab', { type: 'button', onclick: () => { choose(l); view('editor'); } }, NAMES[l]);
    panes[l] = h('div.pane');
    editors[l] = makeEditor(panes[l], l, files[l], { label: `${NAMES[l]} code`, onChange: v => changed(l, v), onRun: runNow });
  }
  leave.push(() => { clearTimeout(t); store.flush(); langs.forEach(l => editors[l].destroy()); });
  const fill = src => { for (const l of langs) editors[l].dispatch({ changes: { from: 0, to: editors[l].state.doc.length, insert: src[l] ?? p.start[l] } }); };

  /* ---------- reset and undo ---------- */
  const state = () => JSON.parse(JSON.stringify({ code: { ...files }, storage: rec.storage || {}, ticks: rec.ticks || [], tickRev: rec.tickRev, checked: rec.checked }));
  const fromStart = () => langs.every(l => files[l] === p.start[l]);
  const load = s => { fill(s.code); rec.storage = s.storage; rec.ticks = s.ticks; rec.tickRev = s.tickRev; rec.checked = s.checked; drawTicks(); };
  const resetBtn = h('button.link', { type: 'button', onclick: () => {
    const old = state(), empty = fromStart() && !Object.keys(old.storage).length && !old.ticks.some(Boolean);
    load({ code: p.start, storage: {}, ticks: [] }); if (!empty) rec.undo = old;
    message = empty ? '' : 'The starter is back in all tabs. "Undo reset" brings your work back.'; paint(); store.save(); start();
  } }, 'Reset');
  undoBtn = h('button.link', { type: 'button', hidden: true, onclick: () => {
    const now = state(), old = rec.undo, keep = !fromStart();
    load(old); if (keep) rec.undo = now; else delete rec.undo;
    message = ''; paint(); store.save(); start(); if (undoBtn.hidden) resetBtn.focus();
  } }, 'Undo reset');

  /* ---------- checks ---------- */
  const lab = h('div.lab', { 'aria-hidden': 'true', inert: true });
  const checkBtn = h('button.btn.sm', { type: 'button', onclick: async () => {
    const at = rev(); checkBtn.disabled = true; message = 'Checking your work.'; paint(); start(); store.save(); view('checks');
    let res; try { res = await runChecks({ ...files }, auto.map(c => c.e), lab); } finally { checkBtn.disabled = false; }
    if (!box.isConnected) return;
    // A result for code that has changed in the meantime says nothing about the new code.
    if (rev() !== at) { message = 'You changed the code during the check, so this result does not count. Check again.'; paint(); return; }
    message = ''; rec.checked = { rev: at, ok: res.map(r => !!r.ok), at: new Date().toISOString() };
    if (rec.ticks?.some(Boolean) && rec.tickRev !== at) { rec.ticks = []; drawTicks(); if (res.every(r => r.ok)) message = 'All automatic checks pass. Your code has changed, so please test and tick your own points again.'; }
    paint(); store.save(); if (document.activeElement === document.body) checkBtn.focus();
  } }, 'Check my work');

  /* ---------- preview tools ---------- */
  const widths = [[0, 'Fit'], [375, 'Phone'], [768, 'Tablet'], [1200, 'Desktop']].map(([w, name]) => {
    const b = h('button.tab', { type: 'button', 'aria-pressed': String(w === 0), onclick: () => { width = w; widths.forEach(x => x.setAttribute('aria-pressed', x === b)); fit(); } }, name); return b;
  });
  const realBtn = h('button.tab', { type: 'button', 'aria-pressed': 'false', onclick: () => { real = !real; realBtn.setAttribute('aria-pressed', real); fit(); } }, 'Actual size');
  const big = on => { work.classList.toggle('big', on); bigBtn.setAttribute('aria-pressed', on); bigBtn.textContent = on ? 'Close large preview' : 'Large preview'; document.documentElement.classList.toggle('still', on); fit(); };
  const bigBtn = h('button.tab', { type: 'button', 'aria-pressed': 'false', onclick: () => { big(!work.classList.contains('big')); bigBtn.focus(); } }, 'Large preview');
  const esc = e => { if (e.key === 'Escape' && work.classList.contains('big')) { big(false); bigBtn.focus(); } };
  addEventListener('keydown', esc); leave.push(() => { removeEventListener('keydown', esc); document.documentElement.classList.remove('still'); });

  /* ---------- the border between editor and preview ---------- */
  const split = h('div.split', { role: 'separator', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': 'Width of the editor', 'aria-valuemin': '25', 'aria-valuemax': '75', title: 'Drag, or use the arrow keys' });
  const share = v => { v = Math.round(Math.min(75, Math.max(25, Number(v) || 50))); bench.style.setProperty('--split', `${v}fr`); bench.style.setProperty('--rest', `${100 - v}fr`); split.setAttribute('aria-valuenow', v); store.get().split = v; return v; };
  split.addEventListener('keydown', e => { const by = { ArrowLeft: -5, ArrowRight: 5 }[e.key]; if (by) { e.preventDefault(); share(store.get().split + by); store.soon(); } });
  split.addEventListener('pointerdown', e => { split.setPointerCapture(e.pointerId); bench.classList.add('drag'); });
  split.addEventListener('pointermove', e => { if (!split.hasPointerCapture(e.pointerId)) return; const r = bench.getBoundingClientRect(); share((e.clientX - r.left) / r.width * 100); });
  split.addEventListener('lostpointercapture', () => { bench.classList.remove('drag'); store.save(); });

  const bench = h('div.bench', {},
    h('div.side.edit', {}, langs.map(l => panes[l]), h('p.keys', {}, h('kbd', {}, 'Tab'), ' indents. To leave the editor with the keyboard, press ', h('kbd', {}, 'Esc'), ' and then ', h('kbd', {}, 'Tab'), '.')),
    split,
    h('div.side.show', {}, h('div.bar', {}, h('div.tabs', {}, widths), h('div.tabs', {}, scale, realBtn, bigBtn)), stage, out.el));
  const sol = main && h('details.solution', {}, h('summary', {}, 'Show a solution'),
    h('p.small', {}, 'Try by yourself for ten minutes first. There is always more than one right way.'),
    langs.filter(l => p.solution[l] !== undefined).map(l => h('figure.code', {}, h('figcaption', {}, NAMES[l]), h('pre', { tabindex: '0' }, h('code', { html: p.solution[l + 'H'] })))));
  const name = `day-${String(d.n).padStart(2, '0')}${main ? '' : '-blank-page'}`, saved = h('p.small', { role: 'status' });
  const give = (file, data, what) => saveFile(file, data).then(r => { saved.textContent = r.text || what; saved.append(...(r.show ? [' ', h('button.link', { type: 'button', onclick: r.show }, 'Show in folder')] : [])); });
  work.append(
    h('div.bar.tools', {}, h('div.tabs.langs', {}, langs.map(l => tabs[l])), h('div.tabs.views', { role: 'group', 'aria-label': 'What you see' }, views),
      h('div.tabs.do', {}, undoBtn, resetBtn, h('button.btn.quiet.sm', { type: 'button', onclick: runNow }, 'Run ', h('kbd', {}, 'Ctrl + Enter')), checkBtn)),
    bench, verdict,
    h('div.review', {}, h('h3', {}, 'Checklist'), list, own.length > 0 && [h('h3', {}, 'Check these yourself'), manualList]),
    h('div.export', {}, h('button.btn.quiet.sm', { type: 'button', onclick: () => give(`${name}-project.zip`, zip(project(files, { day: d.n, title: plain(p.title) })), 'Look for the zip file in your Downloads folder. Right-click it and choose Extract All.') }, 'Export project folder'),
      h('button.btn.quiet.sm', { type: 'button', onclick: () => give(`${name}-snapshot.html`, snapshot(files), 'Look for the file in your Downloads folder.') }, 'Save practice snapshot'),
      h('p.small', {}, 'The folder has separate files that you can keep working on. The snapshot is one file to look at, with the pictures and practice data inside.'), saved));
  box.append(work, sol || h('p.small', {}, 'There is no solution here on purpose. If you get stuck, look things up in the lessons or in MDN Web Docs.'), lab);
  share(store.get().split);
  choose(!main || d.n < 21 || [82, 83, 87, 90].includes(d.n) ? 'html' : hasJs ? 'js' : p.start.html !== undefined && p.solution.css === undefined ? 'html' : 'css'); view('editor');
  document.fonts.ready.then(() => box.isConnected && langs.forEach(l => editors[l].requestMeasure()));
  const ro = new ResizeObserver(fit); ro.observe(stage); leave.push(() => ro.disconnect());
  paint();
  // If the last run froze the app, do not run the same code again by itself.
  if (sessionStorage.getItem('web90-running') === runKey) { sessionStorage.removeItem('web90-running'); out.take({ type: 'note', text: 'Your code did not finish last time. Check your loops, then press Run.' }); }
  else setTimeout(() => { if (box.isConnected) start(); });
  return box;
}
