// The final challenge: the learner changes their own website and checks it with a list.
const TASKS = [
  { title: 'A new category', text: 'Add a new category to your projects page, and a link from the home page that leads to it. Put at least one project into it, with a very long title. When a filter finds nothing, show a helpful message instead of an empty area.' },
  { title: 'News from the workshop', text: 'Add a "News" section to your projects page, with at least three entries from a data file. One entry has a very long title. Add a filter by year, show a helpful message when a year has no entries, and link to the section from the home page.' },
  { title: 'Search and favourites', text: 'Add a search field to your projects page and a link to it from the home page. Add a project with a very long title. When the search finds nothing, show a helpful message and a button that clears the search.' }
];
const AREAS = [
  ['structure', 'Structure', 'The headings make sense, at least three pages are linked with each other, and every picture, style and script loads.'],
  ['layout', 'Layout', 'Nothing scrolls sideways at 375px and at 1200px, the long title fits, and the page is usable at 200% zoom.'],
  ['interaction', 'Interaction', 'The new data appears, and both filtering and clearing the filter work.'],
  ['access', 'Accessibility', 'Every control can be reached and used with the keyboard, the focus is visible, and names say what things do.'],
  ['form', 'Forms', 'A test message reached the place where you read it. When sending fails, the text stays in the form.'],
  ['upkeep', 'Maintenance', 'You published the change, broke a path on purpose, found it with the Network tab, and proved that your repair works.']
];
const LEVELS = [['0', 'Missing'], ['1', 'Partly'], ['2', 'I tested it, and it works']];
export function final({ h, h1, mount, topbar, go, store }) {
  const f = (store.get().final ??= { task: Math.floor(Math.random() * TASKS.length), points: {} });
  store.save();
  const t = TASKS[f.task], out = h('p.verdict', { role: 'status' });
  const field = (id, label, rows, hint) => {
    const e = rows ? h('textarea', { id, rows }) : h('input', { id, autocomplete: 'off' });
    e.value = f[id] || '';
    e.addEventListener('input', () => { f[id] = e.value; store.save(); });
    return h('p.field', {}, h('label', { for: id }, label), hint && h('span.small', { id: `${id}-hint` }, hint), e);
  };
  const judge = () => {
    const p = AREAS.map(([id]) => Number(f.points[id] ?? -1)), sum = p.reduce((a, b) => a + Math.max(b, 0), 0);
    const open = p.filter(x => x < 0).length;
    if (open) return `${open} of 6 areas have no points yet.`;
    const lack = [!f.proof?.trim() && 'the address of your site', !f.log?.trim() && 'your test log', !f.why?.trim() && 'your explanation'].filter(Boolean);
    if (p.includes(0)) return `${sum} of 12 points. No area may be missing, so work on the ones with "Missing" first.`;
    if (sum < 10) return `${sum} of 12 points. You need 10. Improve an area that works only partly.`;
    if (lack.length) return `${sum} of 12 points. Please add ${lack.join(' and ')}.`;
    f.verified = new Date().toISOString(); store.save();
    return '';
  };
  mount(h('div', {}, topbar(), h('main.page.final', {},
    h('p.kicker', {}, 'Final challenge'), h1('Change your own website'),
    h('p.lead', {}, 'You know how to follow a lesson. Now work like a developer: you get a request that no lesson has prepared, and you decide how to do it.'),
    f.verified && h('p.tip', {}, `Your website is verified since ${new Date(f.verified).toLocaleDateString('en-US', { dateStyle: 'long' })}. You can still change your notes.`),
    h('section.task', {}, h('h2', {}, `Your request: ${t.title}`), h('p', {}, t.text),
      h('p', {}, 'Start with your own project files. Publish the change, and explain how you checked it. You may read documentation and the lessons, but do not open a model solution.')),
    h('h2', {}, 'Give yourself points'), h('p', {}, 'Nobody can see your site from here, so you are the judge. Give 2 points only for something you have really tested. You need 10 of 12, and no area may be missing.'),
    h('form.quiz', { novalidate: true, onsubmit: e => { e.preventDefault(); const m = judge(); if (m) out.textContent = m; else go('#/'); } },
      AREAS.map(([id, name, what]) => h('fieldset', {}, h('legend', {}, h('span', {}, h('strong', {}, `${name}. `), what)),
        LEVELS.map(([v, text]) => h('label.opt', {}, h('input', { type: 'radio', name: id, value: v, checked: f.points[id] === v, onchange: () => { f.points[id] = v; store.save(); } }), h('span', {}, `${v}: ${text}`))))),
      field('proof', 'Address of your site', 0, 'If the site is private, write how and to whom you showed it.'),
      field('log', 'Test log', '5', 'What did you test, and what happened? One line for each test is enough.'),
      field('why', 'Your explanation', '5', 'What did you change, why did you do it this way, and what was difficult?'),
      h('p.small', {}, 'Your own domain and showing the site to other people are optional. Everything you write here stays on this computer.'),
      h('button.btn.big', { type: 'submit' }, 'Check my result'), out))), 'Final challenge');
}
