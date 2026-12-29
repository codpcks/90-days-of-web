// Compares a typed answer with the key. Every question names the kind of answer
// it expects, because spaces, capitals and quotes mean different things in a
// path, a sentence, a tag or a line of code. Nothing here runs an answer.
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const BOOLEAN = new Set(['required', 'controls', 'disabled', 'checked', 'selected', 'open', 'hidden', 'multiple', 'autoplay', 'loop', 'muted', 'defer', 'async', 'novalidate', 'readonly']);
const INLINE = new Set(['a', 'strong', 'em', 'span', 'code', 'b', 'i', 'button', 'label', 'small', 'mark']);
const squash = s => s.trim().replace(/\s+/g, ' ');
const entity = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// One tag as text that is the same for every correct way of writing it, or null.
function tag(s) {
  let m = s.match(/^<\/([a-z][a-z0-9]*)\s*>$/i);
  if (m) return { name: m[1].toLowerCase(), end: true, attrs: {} };
  m = s.match(/^<([a-z][a-z0-9]*)((?:\s[^]*)?)>$/i);
  if (!m) return null;
  const attrs = {}; let rest = m[2];
  while (rest.trim()) {
    const a = rest.match(/^\s+([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/);
    if (!a) { if (/^\s*\/\s*$/.test(rest)) break; return null; }
    rest = rest.slice(a[0].length);
    if (rest && !/^[\s/]/.test(rest)) return null; // two attributes need a space between them
    const k = a[1].toLowerCase(); let v = entity(a[2] ?? a[3] ?? a[4] ?? '');
    if (k in attrs) return null;
    if (BOOLEAN.has(k)) { if (v && v.toLowerCase() !== k) return null; v = ''; }
    if (k === 'class') v = [...new Set(v.split(/\s+/).filter(Boolean))].sort().join(' ');
    if (k === 'lang') v = v.toLowerCase();
    attrs[k] = v;
  }
  return { name: m[1].toLowerCase(), end: false, attrs };
}
function html(s) {
  const parts = s.trim().match(/<(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+|</g) || [], out = [];
  for (const p of parts) {
    if (p[0] !== '<') { out.push({ text: entity(p.replace(/\s+/g, ' ')) }); continue; }
    const t = tag(p); if (!t) return null;
    out.push(t);
  }
  // Spaces beside a block tag, or at the edges of the whole answer, are not visible.
  out.forEach((x, i) => {
    if (x.text === undefined) return;
    const [a, b] = [out[i - 1], out[i + 1]], edge = (t, k) => !t || !INLINE.has(t.name) || k === 0 || k === out.length - 1;
    if (edge(a, i - 1)) x.text = x.text.trimStart();
    if (edge(b, i + 1)) x.text = x.text.trimEnd();
  });
  return out.filter(x => x.text !== '');
}
const sameHtml = (a, b, extra = ['class']) => a && b && a.length === b.length && a.every((x, i) => {
  const y = b[i];
  if (x.text !== undefined || y.text !== undefined) return x.text === y.text;
  // A class that the question does not mention does no harm.
  const keys = o => Object.keys(o).filter(k => !(extra.includes(k) && !(k in y.attrs)));
  return x.name === y.name && x.end === y.end && keys(x.attrs).length === Object.keys(y.attrs).length && Object.keys(y.attrs).every(k => x.attrs[k] === y.attrs[k]);
});
const attr = s => /[<>]/.test(s) ? null : html(`<x ${s.trim()}>`);

// CSS values: spaces separate values, but do not matter beside commas and brackets.
function value(s) {
  if (!s.trim() || /[{};]/.test(s)) return null;
  return squash(s).replace(/\s*,\s*/g, ',').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').split(/(--[\w-]+)/).map((p, i) => i % 2 ? p : p.toLowerCase()).join('')
    .replace(/(^|[\s,(])([+-]?)0*(\d*\.\d+|\d+)(?=[a-z%\s,)]|$)/g, (_, a, sign, n) => a + (sign === '-' ? '-' : '') + Number(n))
    .replace(/(^|[\s,(])-?0(?:px|rem|em|vw|vh)(?=[\s,)]|$)/g, '$10');
}
function decl(s) {
  const m = s.trim().match(/^([a-z-]+)\s*:\s*([^:]+?)\s*;?$/i), v = m && value(m[2]);
  return v == null ? null : `${m[1].toLowerCase()}:${v}`;
}
function media(s) {
  s = squash(s).replace(/\s*\{\s*\}?$/, '').toLowerCase();
  if (!/^@media\b/.test(s) || /\band\(/.test(s)) return null;
  return s.replace(/\s*(:|<=|>=|<|>)\s*/g, '$1').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/^@media\s*\(/, '@media (').replace(/^@media (?:only )?(?:all|screen) and /, '@media ');
}
// JavaScript as a list of its smallest parts. Text in quotes counts by its content.
export function tokens(s) {
  const out = [], re = /\s+|"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\$]|\\.)*)`|[\p{L}\p{N}_$]+(?:\.\d+)?|===|!==|=>|==|!=|>=|<=|&&|\|\||\?\?|\+\+|--|[-+*/%]=|[-+*/%<>=!?:.,;(){}[\]&|]/uy;
  s = s.trim();
  while (re.lastIndex < s.length) {
    const m = re.exec(s); if (!m) return null; // for example a curly quote
    if (/^\s/.test(m[0])) continue;
    const text = m[1] ?? m[2] ?? m[3];
    out.push(text === undefined ? m[0] : JSON.stringify(text));
  }
  return out;
}
function js(s) {
  const t = tokens(s); if (!t) return null;
  if (t.at(-1) === ';') t.pop();
  let x = t.join('\u0001') , y;
  // Brackets around a whole comparison change nothing.
  do { y = x; x = x.replace(/(^|&&\u0001|\|\|\u0001)\(\u0001([^()]*)\u0001\)(?=$|\u0001&&|\u0001\|\|)/g, '$1$2'); } while (x !== y);
  return x;
}
const number = (s, unit) => {
  s = s.trim().toLowerCase(); if (unit && s.endsWith(unit)) s = s.slice(0, -unit.length).trim();
  const w = WORDS.indexOf(s); if (w >= 0) return w;
  return /^[+-]?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
};
const text = s => squash(s).toLowerCase().replace(/[.!]$/, '') || squash(s);
const eq = f => (a, b) => { const x = f(a), y = f(b); return x != null && x === y; };

// A selector is tried on a small page that is never shown. The elements with
// data-yes have to be selected, and no others.
function selector(s, _, page) {
  const doc = new DOMParser().parseFromString(page, 'text/html');
  try { return [...doc.body.querySelectorAll('*')].every(e => e.matches(s.trim()) === e.hasAttribute('data-yes')); } catch { return false; }
}
const KINDS = {
  path: [(a, b) => a.trim() === b, 'Type the path only, exactly as the folders and files are written. Small and capital letters are different. For example: photos/dog.png'],
  exact: [(a, b) => a.trim() === b, 'Every letter and sign counts, also small and capital letters.'],
  text: [eq(text), 'A word or a few words. Small and capital letters are the same here.'],
  number: [(a, b, x) => { const [p, q] = [number(a, x), number(b, x)]; return p != null && p === q; }, 'A number. For example: 12'],
  html: [(a, b) => sameHtml(html(a), html(b)), 'HTML, with every < and >. For example: <h2 id="top">Today</h2>. A question about one tag needs only that tag.'],
  attr: [(a, b) => sameHtml(attr(a), attr(b), []), 'An attribute as it stands inside a tag, without < and >. For example: width="300", or a single word for an attribute without a value.'],
  value: [eq(value), 'A CSS value or name. Write a number and its unit together. For example: 12px'],
  decl: [eq(decl), 'One CSS declaration: property, colon, value. Two values need a space between them. For example: border: 1px solid'],
  media: [eq(media), 'The start of a media query. For example: @media (orientation: landscape)'],
  selector: [selector, 'Only the selector, without { }. For example: #menu li'],
  pseudo: [(a, b) => a.trim().replace(/^A(?=:)/, 'a').toLowerCase() === b, 'Only the selector, without { }. For example: input:focus'],
  js: [eq(js), 'JavaScript. Capital letters count, words need a space between them, and text needs straight quotes. For example: let city = "Rome";']
};
export const isKind = k => Object.hasOwn(KINDS, k);
export const format = q => KINDS[q.kind][1];
export const matches = (q, s) => !!s.trim() && q.typed.some(t => KINDS[q.kind][0](s, t, q.arg));
// Why was it wrong? Only when we can say something useful.
const loose = s => s.replace(/[“”‘’'`]/g, '"').replace(/[\s;]+/g, '').toLowerCase();
export function nearMiss(q, s) {
  const known = (q.near || []).find(n => n.a === s.trim());
  if (known) return { h: known.h };
  const t = s.trim();
  if (/[“”‘’]/.test(t)) return { t: 'Your answer has curly quotes. Code needs straight ones: " or \'.' };
  if (['decl', 'selector', 'pseudo'].includes(q.kind) && /[{}]/.test(t)) return { t: q.kind === 'decl' ? 'Type only the declaration, without a selector and without { }.' : 'Type only the selector, without { }.' };
  if (!q.typed.some(k => loose(k) === loose(t))) return null;
  if (['path', 'exact'].includes(q.kind)) return { t: 'Very close. Compare every sign: capital letters, small letters and spaces.' };
  if (q.kind === 'html' || q.kind === 'attr') return { t: 'Very close. Check the spaces: between words they change the text, and attributes need one between them.' };
  if (q.kind === 'js') return { t: 'Very close. Check the spaces between words and inside the quotes, and the capital letters.' };
  return { t: 'Very close. Check the spaces: two values or names need one between them.' };
}
