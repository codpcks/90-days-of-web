import fs from 'node:fs';
import path from 'node:path';
import { highlightCode, classHighlighter } from '@lezer/highlight';
import { htmlLanguage } from '@codemirror/lang-html';
import { cssLanguage } from '@codemirror/lang-css';
import { javascriptLanguage } from '@codemirror/lang-javascript';
import { isKind } from '../src/answers.js';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SITES = new Set(['code.visualstudio.com', 'validator.w3.org', 'squoosh.app', 'desktop.github.com', 'github.com', 'formspree.io', 'javascript.info']);

export function inline(t) {
  const codes = [];
  t = t.replace(/`` (.+?) ``|`([^`]+)`/g, (_, a, b) => { codes.push(a ?? b); return `\u0001${codes.length - 1}\u0001`; });
  t = esc(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\s][^*]*?)\*/g, '<em>$1</em>');
  return t.replace(/\u0001(\d+)\u0001/g, (_, i) => {
    const c = codes[i];
    return SITES.has(c) ? `<a href="https://${c}" target="_blank" rel="noopener">${c}</a>` : `<code>${esc(c)}</code>`;
  });
}
export function highlight(code, lang) {
  const L = { html: htmlLanguage, css: cssLanguage, js: javascriptLanguage }[lang];
  if (!L) return esc(code);
  let out = '';
  highlightCode(code, L.parser.parse(code), classHighlighter,
    (text, cls) => { out += cls ? `<span class="${cls}">${esc(text)}</span>` : esc(text); },
    () => { out += '\n'; });
  return out;
}
function blocks(lines) {
  const out = []; let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^```(\S*)/))) {
      const body = []; i++;
      while (!/^```\s*$/.test(lines[i])) { if (i >= lines.length) throw Error('open fence'); body.push(lines[i++]); }
      i++;
      const run = m[1].endsWith('!'), lang = m[1].replace('!', ''), code = body.join('\n');
      out.push({ t: 'code', lang, run, code: run ? code : undefined, h: highlight(code, lang) });
    } else if (l.startsWith('> ')) { out.push({ t: 'tip', h: inline(l.slice(2)) }); i++; }
    else if (/^(- |\d+\. )/.test(l)) {
      const ol = /^\d/.test(l), items = [];
      while (i < lines.length && (ol ? /^\d+\. / : /^- /).test(lines[i])) items.push(inline(lines[i++].replace(/^(- |\d+\. )/, '')));
      out.push({ t: 'html', h: (ol ? '<ol>' : '<ul>') + items.map(x => `<li>${x}</li>`).join('') + (ol ? '</ol>' : '</ul>') });
    } else {
      const p = [];
      while (i < lines.length && lines[i].trim() && !/^(```|> |- |\d+\. )/.test(lines[i])) p.push(lines[i++]);
      out.push({ t: 'html', h: `<p>${inline(p.join(' '))}</p>` });
    }
  }
  return out;
}
// content/feedback.txt: day.question | section of the lesson | a fresh example
function feedback(dir, days) {
  for (const l of fs.readFileSync(path.join(dir, 'feedback.txt'), 'utf8').split('\n').filter(l => l.trim())) {
    const m = l.match(/^(\d+)\.(\d) \| (\d+) \| (.+)$/);
    if (!m) throw Error('feedback: ' + l);
    const d = days.find(d => d.n === +m[1]), q = d?.quiz[m[2] - 1];
    if (!q || q.ex || !d.sections[m[3] - 1]) throw Error('feedback: ' + l);
    q.sec = m[3] - 1; q.ex = inline(m[4]);
  }
}
// content/again.txt: for each typed question a worked example (>) and a second
// question on the same skill. It is written like a question in the lessons.
function again(dir, days) {
  for (const block of fs.readFileSync(path.join(dir, 'again.txt'), 'utf8').split(/\n(?=\d+\.\d\n)/)) {
    const [id, ...lines] = block.trim().split('\n'), [n, k] = id.split('.').map(Number), q = days[n - 1]?.quiz[k - 1];
    if (!q?.typed || q.again) throw Error('again: ' + id);
    const v = q.again = { kind: q.kind, arg: q.arg, typed: [] };
    for (const l of lines) {
      const t = l.slice(2);
      if (l.startsWith('> ')) v.work = inline(t); else if (l.startsWith('? ')) v.q = inline(t); else if (l.startsWith('~ ')) v.typed.push(t);
      else if (l.startsWith('= ')) v.why = inline(t); else if (l.startsWith('^ ')) [, v.kind, v.arg] = l.match(/^\^ (\w+) ?(.*)$/); else throw Error(`again ${id}: ${l}`);
    }
    if (!v.work || !v.q || !v.typed.length || !v.why || !isKind(v.kind)) throw Error('again: incomplete ' + id);
  }
}
export function parseAll(dir) {
  const days = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort()) {
    const raw = fs.readFileSync(path.join(dir, f), 'utf8').split(/^(?=@ \d+ \| )/m).filter(s => s.trim());
    for (const chunk of raw) {
      const lines = chunk.split('\n');
      const [, n, title, tag] = lines[0].match(/^@ (\d+) \| (.+?) \| (.+)$/);
      const secs = [{ name: null, lines: [] }]; let fence = false;
      for (const l of lines.slice(1)) {
        if (l.startsWith('```')) fence = !fence;
        if (!fence && l.startsWith('# ')) secs.push({ name: l.slice(2), lines: [] });
        else secs.at(-1).lines.push(l);
      }
      const day = { n: +n, title, tag, intro: '', goals: [], sections: [], practice: null, quiz: [] };
      const ov = secs.shift().lines.filter(l => l.trim());
      day.goals = ov.filter(l => l.startsWith('- ')).map(l => inline(l.slice(2)));
      day.intro = inline(ov.filter(l => !l.startsWith('- ')).join(' '));
      for (const s of secs) {
        if (/^(PRACTICE|REBUILD|MILESTONE) /.test(s.name)) {
          const p = { title: inline(s.name.replace(/^\w+ /, '')), text: '', start: {}, solution: {}, checks: [] };
          const text = []; let i = 0;
          while (i < s.lines.length) {
            const l = s.lines[i]; let m;
            if ((m = l.match(/^```(start|solution):(html|css|js)$/))) {
              const b = []; i++;
              while (s.lines[i] !== '```') b.push(s.lines[i++]);
              p[m[1]][m[2]] = b.join('\n') + '\n';
            } else if (l.startsWith('[] ')) {
              const [t, ...e] = l.slice(3).split(' :: ');
              p.checks.push({ t: inline(t.replace(/<(\w+)>/g, '`<$1>`')), e: e.join(' :: ') || null });
            } else if (l.trim()) text.push(l);
            i++;
          }
          p.text = inline(text.join(' ')); day[s.name.split(' ')[0].toLowerCase()] = p;
        } else if (s.name === 'QUIZ') {
          let q;
          for (const l of s.lines) {
            if (l.startsWith('? ')) day.quiz.push(q = { q: inline(l.slice(2)), a: [], why: '' });
            else if (l.startsWith('* ')) { if (q.a.length) throw Error(`day ${n}: right answer must be first`); q.a.push(inline(l.slice(2))); }
            else if (l.startsWith('- ')) q.a.push(inline(l.slice(2)));
            else if (l.startsWith('~ ')) (q.typed ??= []).push(l.slice(2)); // an answer the learner types
            else if (l.startsWith('^ ')) { [, q.kind, q.arg] = l.match(/^\^ (\w+) ?(.*)$/); if (!isKind(q.kind)) throw Error(`day ${n}: ${l}`); }
            else if (l.startsWith('! ')) { const [a, h] = l.slice(2).split(' | '); (q.near ??= []).push({ a, h: inline(h) }); } // a wrong answer with its own comment
            else if (l.startsWith('= ')) q.why = inline(l.slice(2));
            else if (l.startsWith('& ')) day.reflect = inline(l.slice(2)); // a question without a score
            else if (l.trim()) throw Error(`day ${n}: ${l}`);
          }
        } else day.sections.push({ name: inline(s.name), blocks: blocks(s.lines) });
      }
      const words = chunk.split(/\s+/).length;
      day.min = Math.round((words / 90 + 14) / 5) * 5;
      days.push(day);
    }
  }
  days.forEach(d => d.quiz.forEach((q, i) => { q.id = `${d.n}.${i + 1}`; }));
  if (fs.existsSync(path.join(dir, 'feedback.txt'))) feedback(dir, days);
  if (fs.existsSync(path.join(dir, 'again.txt'))) again(dir, days);
  return days;
}
