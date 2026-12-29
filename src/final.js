// The final challenge: the learner changes their own website and assesses it with a list.
const TASKS = [
  { title: 'A new category', text: 'Add one more category to the filter on your projects page, for example "Experiments", and leave it empty on purpose. When a visitor chooses it, a helpful message appears instead of an empty area. Also add a new project with a very long title to a category that already exists. On the home page, add a link that opens the projects page with one category already chosen, for example projects.html#css.',
    show: 'Open the link on the home page: which category is on, and how many projects do you see? Choose the empty category: which message appears? How do you get back to all projects?' },
  { title: 'News from the workshop', text: 'Add a "News" section to your projects page, with at least three entries from a data file. One entry has a very long title. Add a filter with buttons for three years in a row, and make sure that the year in the middle has no entries. That year shows a helpful message. Link to the section from the home page.',
    show: 'Choose each of the three years: how many entries do you see, and which message appears for the empty year? Where does the link on the home page lead?' },
  { title: 'Project search', text: 'Add a search field to your projects page, and a link to this page from the home page. The search looks at titles and texts, and small and capital letters make no difference. Add a project with a very long title. When nothing is found, show a helpful message and a button that clears the search.',
    show: 'Search for a word that exists, for the same word in capital letters, and for one that does not exist: what do you see each time? What happens after the clear button, and where is the focus then?' }
];
const AREAS = [
  ['structure', 'Structure', 'The headings make sense, at least three pages are linked with each other, and every picture, style and script loads.', 'What did the Network tab show when you opened each page?'],
  ['layout', 'Layout', 'Nothing scrolls sideways at 375px and at 1200px, the long title fits, and the page is usable at 200% zoom.', 'What happened to the long title at 375px, and at 200% zoom?'],
  ['interaction', 'Your request', 'What you were asked for works, and you can get back to the start.', null],
  ['access', 'Accessibility', 'Every control can be reached and used with the keyboard, the focus is visible, and names say what things do.', 'Which way did the focus take when you pressed Tab, and what happened with Enter or Space?'],
  ['form', 'Forms', 'A test message with invented details arrived where you read it. When sending fails, the text stays in the form. If the form is still in demo mode, that is at most "Partly".', 'What did you send, and where did it arrive? What happened without a connection?'],
  ['upkeep', 'Maintenance', 'In a copy on your own computer, you made one path wrong on purpose, found it in the Network tab and repaired it. Never do this on the public site.', 'Which request failed, what was wrong, and how do you know that the repair works?']
];
const LEVELS = [['0', 'Missing'], ['1', 'Partly'], ['2', 'I tested it, and it works']];
const HOW = [['public', 'It is online, and everybody can open it'], ['local', 'I can show it on my own computer'], ['recording', 'I made a private recording of it']];
const PARTS = ['points', 'seen', 'how', 'proof', 'why'];
export const TASK_COUNT = TASKS.length;
export const date = d => new Date(d).toLocaleDateString('en-US', { dateStyle: 'long' });
const copy = f => JSON.parse(JSON.stringify(Object.fromEntries(PARTS.map(k => [k, f[k]]))));
const sorted = x => x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== '').map(k => [k, sorted(x[k])])) : x;
const same = (a, b) => JSON.stringify(sorted(copy(a))) === JSON.stringify(sorted(copy(b)));
const sum = p => Object.values(p).reduce((a, b) => a + Number(b), 0);
// none, draft (never submitted), done, or changed (submitted, and changed after that)
export function status(f) {
  if (!f) return { state: 'none' };
  const at = f.submitted?.at || f.verified;
  if (!at) return { state: 'draft' };
  return { state: f.verified && !f.submitted || same(f, f.submitted) ? 'done' : 'changed', at, online: f.submitted?.how === 'public', review: !!f.review?.trim() };
}
export function final({ h, h1, mount, topbar, go, store, leave }) {
  const f = (store.get().final ??= { task: Math.floor(Math.random() * TASKS.length), points: {} });
  f.seen ??= {};
  // Version 2.0 kept only the day of the first result.
  if (f.verified && !f.submitted) f.submitted = { at: f.verified, ...copy(f) };
  delete f.verified; store.save();
  const t = TASKS[f.task], out = h('p.verdict', { role: 'status' }), state = h('p.tip');
  const paint = () => {
    const s = status(f); state.hidden = s.state === 'draft';
    state.textContent = s.state === 'done' ? `Self-assessed on ${date(s.at)}, with ${sum(f.submitted.points)} of 12 points. What you see here is what you submitted.`
      : s.state === 'changed' ? `Draft. You have changed something since you submitted this on ${date(s.at)}. The submitted version stays until you submit again.` : '';
  };
  const changed = () => { store.soon(); paint(); out.textContent = ''; };
  const field = (at, id, label, rows, hint, key = id) => {
    const e = rows ? h('textarea', { id, rows, 'aria-describedby': hint && `${id}-hint` }) : h('input', { id, autocomplete: 'off', 'aria-describedby': hint && `${id}-hint` });
    e.value = at[key] || '';
    e.addEventListener('input', () => { at[key] = e.value; changed(); });
    return h('p.field', {}, h('label', { for: id }, label), hint && h('span.small', { id: `${id}-hint` }, hint), e);
  };
  const judge = () => {
    const p = AREAS.map(([id]) => Number(f.points[id] ?? -1)), points = p.reduce((a, b) => a + Math.max(b, 0), 0);
    const open = p.filter(x => x < 0).length;
    if (open) return `${open} of 6 areas have no points yet.`;
    if (p.includes(0)) return `${points} of 12 points. No area may be missing, so work on the ones with "Missing" first.`;
    if (points < 10) return `${points} of 12 points. You need 10. Improve an area that works only partly.`;
    const empty = AREAS.filter(([id]) => !f.seen[id]?.trim()).map(x => x[1]);
    if (empty.length) return `${points} of 12 points. Please write what you saw for: ${empty.join(', ')}.`;
    if (!f.how) return `${points} of 12 points. Please choose how you can show the site.`;
    const lack = [!f.proof?.trim() && 'where the site can be seen', !f.why?.trim() && 'your explanation'].filter(Boolean);
    return lack.length ? `${points} of 12 points. Please add ${lack.join(' and ')}.` : '';
  };
  const radio = (name, value, text, on, set) => h('label.opt', {}, h('input', { type: 'radio', name, value, checked: on, onchange: () => { set(); changed(); } }), h('span', {}, text));
  mount(h('div', {}, topbar(), h('main.page.final', {},
    h('p.kicker', {}, 'Final project · you assess it yourself'), h1('Change your own website'),
    h('p.lead', {}, 'You know how to follow a lesson. Now work like a developer: you get a request that no lesson has prepared, and you decide how to do it.'),
    !store.isPassed(90) && h('p.small', {}, 'You are here early. That is fine, and the review of day 90 is still waiting for you.'),
    state,
    h('section.task', {}, h('h2', {}, `Your request: ${t.title}`), h('p', {}, t.text),
      h('p', {}, 'Start with your own project files. Test the change on your own computer first. You may read documentation and the lessons, but do not open a model solution. Be able to explain everything you copied.')),
    h('h2', {}, 'Assess your work'), h('p', {}, 'Nobody can see your site from here, so this is your own assessment and not a certificate. Give 2 points only for something you have really tested, and write down what you saw. You need 10 of 12, and no area may be missing.'),
    h('form.quiz', { novalidate: true, onsubmit: e => {
      e.preventDefault(); const m = judge(); if (m) { out.textContent = m; return; }
      f.submitted = { at: new Date().toISOString(), ...copy(f) };
      if (store.save()) go('#/'); else out.textContent = 'This could not be saved. Please try again.';
    } },
      AREAS.map(([id, name, what, ask]) => h('fieldset', {}, h('legend', {}, h('span', {}, h('strong', {}, `${name}. `), what)),
        LEVELS.map(([v, text]) => radio(id, v, `${v}: ${text}`, f.points[id] === v, () => { f.points[id] = v; })),
        field(f.seen, `seen-${id}`, 'What I saw', '2', ask || t.show, id))),
      h('fieldset', {}, h('legend', {}, h('strong', {}, 'How can you show the site?')), HOW.map(([v, text]) => radio('how', v, text, f.how === v, () => { f.how = v; }))),
      field(f, 'proof', 'Where the site can be seen', 0, 'The address of the site, the folder on your computer, or the name of the recording.'),
      field(f, 'why', 'Your explanation', '5', 'What did you change, in which files, and why did you do it this way?'),
      f.log && field(f, 'log', 'Your earlier test log', '5', 'From an older version of this page. It does not count here any more.'),
      h('p.small', {}, 'Everything you write here stays on this computer.'),
      h('button.btn.big', { type: 'submit' }, f.submitted ? 'Submit again' : 'Submit my assessment'), out),
    h('section.think', {}, h('h2', {}, 'A look from outside (optional)'), h('p', {}, 'This is separate from your own assessment and gives no points.'),
      (() => { const e = field(f, 'review', 'Who else tried the site, and what did they find?', '3', 'For example a friend who used it for five minutes. Write no private details.'); return e; })()))), 'Final project');
  paint(); leave.push(() => store.flush());
}
