// Takes a practice out of the app: as one file to look at, or as a project folder.
import IMAGES from './images.js';
import DATA from './data.js';
const LINK = /[ \t]*<link\b(?=[^>]*rel=["']?stylesheet)(?=[^>]*href=["']?(?:\.\/)?style\.css)[^>]*>\n?/i;
const SCRIPT = /[ \t]*<script\b[^>]*\bsrc=["']?[^"'>\s]*\.js["']?[^>]*>\s*<\/script>\n?/i;
const PRACTICE = /https:\/\/practice\.example(\/[^\s"'`<>)]*)?/g;
const FORM = 'https://formspree.io/f/YOUR-CODE';
const svg = name => decodeURIComponent(IMAGES[name].slice(IMAGES[name].indexOf(',') + 1));

// Puts the parts for the head and for the end of the body into the learner's page.
function page(html, head, end) {
  html = html.replace(LINK, '').replace(SCRIPT, '');
  if (/<html[\s>]/i.test(html)) {
    html = /<\/head>/i.test(html) ? html.replace(/[ \t]*<\/head>/i, m => head + m) : html.replace(/<html[^>]*>/i, m => `${m}\n<head>\n${head}</head>`);
    return /<\/body>/i.test(html) ? html.replace(/[ \t]*<\/body>/i, m => end + m) : html + end;
  }
  return `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>My practice page</title>\n${head}</head>\n<body>\n${html}${end}</body>\n</html>\n`;
}
const all = f => [f.html, f.css, f.js].join('\n');

/* ---------- one file ---------- */
function pretend(DATA) { // runs inside the snapshot
  const real = window.fetch.bind(window), note = text => {
    let p = document.querySelector('#practice-note');
    if (!p) { p = document.createElement('p'); p.id = 'practice-note'; p.setAttribute('role', 'status'); p.style.cssText = 'margin:0;padding:8px 16px;background:#fff3c4;color:#222;font:16px sans-serif'; document.body.prepend(p); }
    p.textContent = text;
  };
  const sent = 'Demo mode: nothing was sent. You see what visitors will see after a real message.';
  window.fetch = async (input, init = {}) => {
    const u = new URL(typeof input === 'string' ? input : input.url || String(input), location.href);
    if (!u.hostname.endsWith('.example')) return real(input, init);
    await new Promise(r => setTimeout(r, 350));
    if (u.hostname !== 'practice.example') throw new TypeError('Failed to fetch');
    const [, name, id] = u.pathname.split('/'), send = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
    if (name === 'contact') { note(sent); return send({ ok: true }); }
    const list = Object.hasOwn(DATA, name) && DATA[name], one = list && id ? list.find(x => x.id === Number(id)) : list;
    return one ? send(one) : send({ error: 'Not found' }, name === 'broken' ? 500 : 404);
  };
  addEventListener('submit', e => { if (!e.defaultPrevented && e.target.action.includes('practice.example')) { e.preventDefault(); note(sent); } });
  addEventListener('DOMContentLoaded', () => note('Practice snapshot: the answers from practice.example are made up inside this file. Forms send nothing.'));
}
export function snapshot(files) {
  const { css, js } = files, html = files.html || '';
  const inline = s => s.replace(/(?:\.\/)?images\/(cat|mountain|coffee)\.svg/g, (_, n) => IMAGES[n]);
  const head = (/practice\.example|offline\.example/.test(all(files)) ? `<!-- This script stands in for the practice server of the course. -->\n<script>(${pretend})(${JSON.stringify(DATA).replace(/</g, '\\u003c')})</script>\n` : '') + (css ? `<style>\n${css}</style>\n` : '');
  return inline(page(html, head, js ? `<script>\n${js.replace(/<\/script/gi, '<\\/script')}</script>\n` : ''));
}

/* ---------- a folder ---------- */
const DEMO = `// Demo mode for the contact form. As long as the address of the form contains
// YOUR-CODE, nothing is sent, and a line at the top of the page says so.
// Put your own address into index.html, and this file does nothing any more.
(() => {
  const open = (address) => String(address).includes("YOUR-CODE");
  const note = document.createElement("p");
  note.setAttribute("role", "status");
  note.style.cssText = "margin:0;padding:8px 16px;background:#fff3c4;color:#222;font:16px sans-serif";
  const say = (text) => { note.textContent = "Demo mode: " + text; };

  document.addEventListener("DOMContentLoaded", () => {
    if ([...document.forms].some((form) => open(form.action))) {
      say("this form is not connected yet. It sends nothing.");
      document.body.prepend(note);
    }
  });
  const sent = "nothing was sent. You see what visitors will see after a real message.";
  const realFetch = window.fetch.bind(window);
  window.fetch = async (address, options) => {
    if (!open(address)) {
      return realFetch(address, options);
    }
    say(sent);
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  window.addEventListener("submit", (event) => {
    if (!event.defaultPrevented && open(event.target.action)) {
      event.preventDefault();
      say(sent);
    }
  });
})();
`;
export function project(files, { day, title }) {
  const out = {}, text = all(files), used = new Set(), byId = new Set(); let contact = false, base = false;
  const move = s => s.replace(PRACTICE, (_, path = '') => {
    const name = path.replace(/^\/|\/$/g, '');
    if (name === 'contact') { contact = true; return FORM; }
    if (!name) { base = true; Object.keys(DATA).forEach(k => used.add(k)); return 'data' + path; }
    const [list, id] = name.split('/');
    if (Object.hasOwn(DATA, list)) (id ? byId : used).add(list);
    if (/^\$\{/.test(list)) Object.keys(DATA).forEach(k => used.add(k));
    return `data/${name}.json`;
  });
  const css = files.css ?? (LINK.test(files.html || '') ? '/* Your styles */\n' : undefined);
  const html = move(files.html || ''), js = files.js === undefined ? undefined : move(files.js);
  out['index.html'] = page(html, css === undefined ? '' : '<link rel="stylesheet" href="style.css">\n', (contact ? '<script src="js/demo.js"></script>\n' : '') + (js === undefined ? '' : '<script src="js/main.js"></script>\n'));
  if (css !== undefined) out['style.css'] = css;
  if (js !== undefined) out['js/main.js'] = js;
  if (contact) out['js/demo.js'] = DEMO;
  for (const n of Object.keys(IMAGES)) if (text.includes(`images/${n}.svg`)) out[`images/${n}.svg`] = svg(n);
  for (const n of used) out[`data/${n}.json`] = JSON.stringify(DATA[n], null, 2) + '\n';
  for (const n of byId) for (const x of DATA[n]) out[`data/${n}/${x.id}.json`] = JSON.stringify(x, null, 2) + '\n';
  const loads = Object.keys(out).some(n => n.startsWith('data/')) || !contact && /\bfetch\s*\(/.test(js || html);
  // Local addresses in the page that have no file yet.
  const missing = [...new Set([...out['index.html'].matchAll(/\b(?:src|href)=["']([^"'#?]+)/g)].map(m => m[1].replace(/^\.\//, '')))].filter(a => !/^[a-z][a-z0-9+.-]*:|^\/\//i.test(a) && !out[a]);
  out['README.txt'] = '\ufeff' + [
    `Day ${day}: ${title}`, '', 'HOW TO OPEN IT', '',
    '1. In File Explorer, right-click the zip file and choose "Extract All". Work in the new folder, not in the zip file.',
    '2. To see the ends of the file names, choose View > Show > File name extensions.',
    ...(loads ? ['3. This page loads data. That does not work with a double-click. Open the folder in VS Code, open index.html and click "Go Live" (day 31).'] : ['3. Double-click index.html, or open the folder in VS Code and click "Go Live" (day 31).']),
    '4. Press F12 in Edge to look for mistakes. F12 inside the course app shows the app and not this page.', '',
    'WHAT IS IN IT', '', ...Object.keys(out).map(n => `- ${n}`), '- README.txt', '',
    ...(used.size || byId.size ? ['The practice address of the course does not exist outside the app. Your code now loads the same data from the folder "data".', ''] : []),
    ...(base ? ['Your code puts addresses together from parts. The files end in .json, so add this ending in js/main.js.', ''] : []),
    ...(/data\/(wrong|broken|nothing-here)\.json/.test(html + (js || '')) ? ['Some data files are missing on purpose, because your page shows what happens when something is not found.', ''] : []),
    ...(text.includes('offline.example') ? ['The address offline.example does not exist on purpose. It shows what happens without a connection.', ''] : []),
    ...(contact ? ['THE FORM IS IN DEMO MODE. Nothing is sent. To receive messages, create a form at formspree.io (day 85), and put its address into index.html in place of', `${FORM}`, 'Then send yourself a test message with invented details.', ''] : []),
    ...(missing.length ? ['Your page also names these files, which are not here yet:', ...missing.map(m => `- ${m}`), ''] : []),
    'Use the same folder names on the web and in Windows: images\\cat.svg in File Explorer is images/cat.svg in your HTML.', ''
  ].join('\r\n');
  return out;
}

/* ---------- zip without compression ---------- */
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0, size = 0;
  const now = new Date(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
  const head = (n, w) => { const v = new DataView(new ArrayBuffer(n)); let i = 0; for (const [b, x] of w) { b === 2 ? v.setUint16(i, x, true) : v.setUint32(i, x, true); i += b; } return new Uint8Array(v.buffer); };
  const entries = Object.entries(files);
  for (const [name, text] of entries) {
    const n = enc.encode(name), d = enc.encode(text), c = crc(d);
    const common = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, date], [4, c], [4, d.length], [4, d.length], [2, n.length], [2, 0]];
    parts.push(head(30, [[4, 0x04034b50], ...common]), n, d);
    const e = head(46, [[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]);
    dir.push(e, n); size += e.length + n.length; at += 30 + n.length + d.length;
  }
  return new Blob([...parts, ...dir, head(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, size], [4, at], [2, 0]])], { type: 'application/zip' });
}
