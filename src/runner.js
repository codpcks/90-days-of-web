// Builds the document that runs a learner's code inside a sandboxed iframe.
import IMAGES from './images.js';
import { guardJs, guardHtml } from './guard.js';

// This function is turned into text and runs INSIDE the sandbox.
function harness(cfg) {
  const post = m => parent.postMessage({ web90: cfg.id, ...m }, '*');
  const logs = [], errors = [];
  const show = (v, d = 0, seen = []) => {
    if (typeof v === 'string') return d ? JSON.stringify(v) : v;
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? `ƒ ${v.name || 'anonymous'}()` : Object.is(v, -0) ? '-0' : typeof v === 'bigint' ? v + 'n' : String(v);
    if (v instanceof Error) return `${v.name}: ${v.message}`;
    if (v instanceof Element) return `<${v.tagName.toLowerCase()}${v.id ? ' id="' + v.id + '"' : ''}>`;
    if (v instanceof Date) return v.toString();
    if (v instanceof Promise) return 'Promise {}';
    if (seen.includes(v)) return '[Circular]';
    const s = [...seen, v];
    if (v instanceof Set) return `Set(${v.size}) {${[...v].map(x => show(x, 1, s)).join(', ')}}`;
    if (v instanceof Map) return `Map(${v.size}) {${[...v].map(([k, x]) => show(k, 1, s) + ' => ' + show(x, 1, s)).join(', ')}}`;
    if (Array.isArray(v) || v instanceof NodeList) return `[${[...v].map(x => show(x, 1, s)).join(', ')}]`;
    const n = v.constructor && v.constructor !== Object ? v.constructor.name + ' ' : '';
    const k = Object.keys(v);
    return n + (k.length ? `{ ${k.map(x => (/^[\w$]+$/.test(x) ? x : JSON.stringify(x)) + ': ' + show(v[x], 1, s)).join(', ')} }` : '{}');
  };
  for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
    console[level] = (...a) => { const text = a.map(x => show(x)).join(' '); logs.push(text); if (logs.length < 500) post({ type: 'log', level, text }); };
  }
  const fail = (text, line) => { errors.push(text); post({ type: 'log', level: 'error', text, line }); };
  addEventListener('error', e => { if (e.message) fail(e.message.replace(/^Uncaught /, ''), e.lineno); });
  addEventListener('unhandledrejection', e => fail(e.reason instanceof Error ? `${e.reason.name}: ${e.reason.message}` : show(e.reason)));

  // Every loop calls this. It stops code that keeps one task busy for too long.
  let begun = 0, count = 0;
  Object.defineProperty(window, '__loop', { value: () => {
    if (!begun) { begun = Date.now(); setTimeout(() => { begun = 0; }); }
    if (++count % 256 === 0 && Date.now() - begun > 2500) throw new RangeError('This loop does not end. Check its condition.');
  } });

  // A small storage of its own: the sandbox has no real localStorage.
  const store = new Map(Object.entries(cfg.storage));
  const saved = () => post({ type: 'storage', data: Object.fromEntries(store) });
  const api = {
    getItem: k => store.has(String(k)) ? store.get(String(k)) : null,
    setItem: (k, v) => { store.set(String(k), String(v)); saved(); },
    removeItem: k => { store.delete(String(k)); saved(); },
    clear: () => { store.clear(); saved(); },
    key: i => [...store.keys()][i] ?? null,
    get length() { return store.size; }
  };
  for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, { value: api, configurable: true });

  // The practice server from day 73 on. It works offline.
  const DATA = {
    products: [[1, 'Blue mug', 12, 'kitchen', true], [2, 'Oak board', 24, 'kitchen', true], [3, 'Wool blanket', 48, 'home', false], [4, 'Green mug', 10, 'kitchen', true], [5, 'Desk lamp', 35, 'home', true], [6, 'Notebook', 6, 'office', true]]
      .map(([id, name, price, category, inStock]) => ({ id, name, price, category, inStock })),
    users: [[1, 'Mina', 'Busan'], [2, 'Leo', 'Lisbon'], [3, 'Ana', 'Oakville'], [4, 'Ben', 'Leeds'], [5, 'Cleo', 'Athens']].map(([id, name, city]) => ({ id, name, city })),
    quotes: [{ id: 1, text: 'Practice a little every day.', author: 'Anonymous' }, { id: 2, text: 'Try it and see.', author: 'Anonymous' }],
    empty: []
  };
  let serverMode = 'ok'; // checks can change it
  // In a check, answers wait until the check has started, also on a slow computer.
  let begin; const started = cfg.check ? new Promise(r => { begin = r; }) : null;
  let pending = 0;
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    let u; try { u = new URL(typeof input === 'string' ? input : input.url ?? String(input)); } catch { return realFetch(input, init); }
    if (!u.hostname.endsWith('.example')) return realFetch(input, init);
    pending++;
    await started;
    await new Promise(r => setTimeout(r, 350));
    pending--;
    if (serverMode === 'offline') throw new TypeError('Failed to fetch');
    if (u.hostname !== 'practice.example') throw new TypeError('Failed to fetch');
    const [, name, id] = u.pathname.split('/');
    const send = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    if (serverMode === 'broken') return send([], 500);
    if (serverMode === 'empty') return send([]);
    if (name === 'contact') return (init.method || 'GET').toUpperCase() === 'POST' ? send({ ok: true }) : send({ error: 'Use POST' }, 405);
    if (name === 'broken') return send({ error: 'Server problem' }, 500);
    if (!Object.hasOwn(DATA, name)) return send({ error: 'Not found' }, 404);
    if (!id) return send(DATA[name]);
    const one = DATA[name].find(x => x.id === Number(id));
    return one ? send(one) : send({ error: 'Not found' }, 404);
  };

  // As in a real browser, the next Tab goes on from the target of a link.
  const moveFocus = t => {
    t.focus({ preventScroll: true });
    if (document.activeElement === t) return;
    t.setAttribute('tabindex', '-1'); t.style.outline = 'none'; t.focus({ preventScroll: true });
    t.addEventListener('blur', () => { t.removeAttribute('tabindex'); t.style.outline = ''; }, { once: true });
  };
  // Links and forms must not leave the preview.
  addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    const stopped = e.defaultPrevented;
    e.preventDefault();
    if (stopped) return;
    if (href.startsWith('#')) { if (href.length > 1) { const t = document.getElementById(decodeURIComponent(href.slice(1))); if (t) { t.scrollIntoView(); moveFocus(t); } else post({ type: 'note', text: `There is no element with id="${href.slice(1)}".` }); } }
    else post({ type: 'note', text: `This link leads to: ${href}` });
  });
  addEventListener('submit', e => {
    if (e.defaultPrevented) return;
    if ((e.submitter?.getAttribute('formmethod') || e.target.getAttribute('method')) === 'dialog') return;
    e.preventDefault();
    const d = [...new FormData(e.target)].map(([k, v]) => `${k}=${typeof v === 'string' ? v : v.name}`).join('  ');
    post({ type: 'note', text: d ? `The form would send: ${d}` : 'The form would send nothing. Do the fields have a name?' });
  });

  // Checks run in hidden frames, where the browser refuses to move the focus.
  // There, a small model follows it instead: a removed or hidden element loses it.
  if (cfg.check) {
    let has = null;
    const can = e => e.isConnected && e.checkVisibility() && !e.disabled && (e.tabIndex >= 0 || e.hasAttribute('tabindex'));
    HTMLElement.prototype.focus = function () { if (can(this)) has = this; };
    HTMLElement.prototype.blur = function () { if (has === this) has = null; };
    Object.defineProperty(document, 'activeElement', { get: () => { if (has && !can(has)) has = null; return has || document.body; } });
  }
  // Helpers for "Check my work".
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const el = s => typeof s === 'string' ? $(s) : s;
  const css = (s, p) => getComputedStyle(el(s)).getPropertyValue(p);
  const pause = ms => new Promise(r => setTimeout(r, ms));
  // Also lets answers from the practice server arrive, however slow the computer is.
  const wait = async ms => { await pause(ms); while (pending) await pause(20); for (let i = 0; i < 3; i++) { await new Response('[]').json(); await pause(10); } };
  const rgba = c => { const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
  const lum = ([r, g, b]) => [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const helpers = {
    $, $$, css, wait, logs, errors, src: cfg.files.html || '', cssSrc: (cfg.files.css || '').replace(/\/\*[\s\S]*?\*\//g, ''), jsSrc: (cfg.files.js || ''),
    px: (s, p) => parseFloat(css(s, p)) || 0,
    contrast: (t, b) => {
      let e = el(b), bg = [255, 255, 255, 255];
      for (; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 200) { bg = c; break; } }
      const [x, y] = [lum(rgba(css(t, 'color'))), lum(bg)].sort((m, n) => n - m);
      return (x + .05) / (y + .05);
    },
    atWidth: async w => { post({ type: 'width', w }); for (let i = 0; i < 60 && innerWidth !== w; i++) await wait(25); await wait(60); },
    click: s => el(s).click(),
    fill: (s, v) => { const e = el(s); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); },
    check: (s, v) => { const e = el(s); if (e.checked !== v) e.click(); },
    submit: s => el(s).requestSubmit(),
    press: (key, s) => (s ? el(s) : document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })),
    server: mode => { serverMode = mode; },
    shown: s => (typeof s === 'string' ? $$(s) : [s]).filter(e => e && e.checkVisibility()),
    logged: fn => { const n = logs.length; fn(); return logs.slice(n); },
    runWith: (vars, name) => {
      let code = cfg.files.js;
      for (const k in vars) code = code.replace(new RegExp(`((?:const|let|var)\\s+${k}\\s*=\\s*)[^;\\n]+`), (_, a) => a + JSON.stringify(vars[k]));
      return new Function('console', code + `\n;return ${name};`)({ log() {}, error() {}, warn() {} });
    }
  };
  Object.defineProperty(helpers, 'out', { get: () => logs.join('\n'), enumerable: true });
  addEventListener('message', async e => {
    if (e.source !== parent || !e.data || e.data.check === undefined) return;
    let ok = false, err = '';
    begin?.();
    try {
      const F = (async () => {}).constructor;
      ok = !!(await new F(...Object.keys(helpers), `return (${e.data.check}\n)`)(...Object.values(helpers)));
    } catch (x) { err = String(x); }
    post({ type: 'result', ok, err });
  });
  addEventListener('load', () => post({ type: 'ready' }));
  document.currentScript.remove();
}

const H = harness.toString();
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const withImages = s => s.replace(/(?:\.\/)?images\/(cat|mountain|coffee)\.svg/g, (_, n) => IMAGES[n]);

export function buildDoc(files, { id, storage = {}, check = false }) {
  let html = guardHtml(files.html ?? '');
  const cssText = files.css ?? '', js = guardJs(files.js ?? '');
  const full = /<!doctype|<html[\s>]/i.test(html);
  const boot = `<script>(${safe(H)})(${JSON.stringify({ id, storage, files, check }).replace(/</g, '\\u003c')})</script>`;
  const style = `<style>${cssText}</style>`;
  const link = /<link\b(?=[^>]*rel=["']?stylesheet)(?=[^>]*href=["']?(?:\.\/)?style\.css)[^>]*>/i;
  let head = '';
  if (files.css !== undefined) { if (link.test(html)) html = html.replace(link, () => style); else if (!full) head = style; }
  const J0 = '/*js0*/', script = `<script>${J0}${safe(js)}\n</script>`;
  if (files.js !== undefined) {
    html = html.replace(/<script\b[^>]*\bsrc=["']?[^"'>\s]*\.js["']?[^>]*>\s*<\/script>/i, '');
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => script + '</body>') : html + script;
  }
  const M = '<!--h0-->';
  const dt = html.match(/^\s*<!doctype[^>]*>/i);
  let doc = dt ? dt[0] + boot + head + html.slice(dt[0].length) : '<!DOCTYPE html>' + boot + head + M + html;
  // Where do the learner's lines start? Used to show useful line numbers.
  const lineOf = s => { const i = doc.indexOf(s); return i < 0 ? 0 : doc.slice(0, i).split('\n').length; };
  const jsLine = files.js !== undefined ? lineOf(J0) : 0;
  const bootLines = boot.split('\n').length - 1 + (head ? head.split('\n').length - 1 : 0);
  doc = withImages(doc.replace(M, ''));
  return { doc, line: n => !n ? null : jsLine && n >= jsLine ? n - jsLine + 1 : n > bootLines ? n - bootLines : null };
}

let seq = 0;
const live = new Map();
addEventListener('message', e => {
  const r = e.data && live.get(e.data.web90);
  if (r && e.source === r.frame.contentWindow) r.on(e.data, r);
});
// Starts files in `frame`. Returns a handle with stop().
export function run(frame, files, { storage, onMessage, check }) {
  if (frame.dataset.run) live.delete(+frame.dataset.run);
  const id = ++seq;
  const { doc, line } = buildDoc(files, { id, storage, check });
  live.set(id, { frame, on: m => onMessage(m.line ? { ...m, line: line(m.line) } : m) });
  frame.dataset.run = id;
  frame.srcdoc = doc;
  return { id, stop: () => live.delete(id) };
}
export function runChecks(files, checks, host) {
  return Promise.all(checks.map(c => new Promise(done => {
    const f = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals');
    f.title = 'Check'; f.tabIndex = -1; f.style.cssText = 'width:800px;height:700px;border:0;background:#fff';
    host.append(f);
    let sent = false, h;
    const end = ok => { clearTimeout(t); h.stop(); f.remove(); done(ok); };
    const t = setTimeout(() => end({ ok: false, err: 'timeout' }), 9000);
    h = run(f, files, {
      check: true,
      storage: {},
      onMessage: m => {
        if (m.type === 'width') f.style.width = m.w + 'px';
        else if (m.type === 'ready' && !sent) { sent = true; setTimeout(() => f.contentWindow?.postMessage({ check: c }, '*'), 80); }
        else if (m.type === 'result') end(m);
      }
    });
  })));
}
