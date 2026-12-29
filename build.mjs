import fs from 'node:fs';
import { build } from 'esbuild';
import { parseAll, highlight } from './scripts/parse.mjs';
const days = parseAll('content');
for (const d of days) for (const l of ['html', 'css', 'js']) if (d.practice.solution[l] !== undefined) d.practice.solution[l + 'H'] = highlight(d.practice.solution[l], l);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/days.json', JSON.stringify(days));
for (const d of days) if (d.rebuild) delete d.rebuild.solution; // only the tests may see it
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const r = await build({
  entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: 'chrome120', write: false, charset: 'utf8', legalComments: 'none', define: { __VERSION__: JSON.stringify(version) },
  plugins: [{ name: 'days', setup(b) {
    b.onResolve({ filter: /^virtual:days$/ }, () => ({ path: 'days', namespace: 'v' }));
    b.onLoad({ filter: /.*/, namespace: 'v' }, () => ({ contents: JSON.stringify(days), loader: 'json' }));
  } }]
});
const font = (pkg, name) => ['latin', 'latin-ext'].map(s => {
  const f = fs.readFileSync(`node_modules/@fontsource-variable/${pkg}/files/${pkg}-${s}-wght-normal.woff2`).toString('base64');
  const range = s === 'latin' ? 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215' : 'U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB';
  return `@font-face{font-family:'${name} Variable';font-weight:200 800;font-display:block;src:url(data:font/woff2;base64,${f}) format('woff2');unicode-range:${range}}`;
}).join('');
const css = font('atkinson-hyperlegible-next', 'Atkinson Hyperlegible Next') + font('atkinson-hyperlegible-mono', 'Atkinson Hyperlegible Mono') + fs.readFileSync('src/style.css', 'utf8');
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
fs.writeFileSync('dist/index.html', `<!DOCTYPE html>
<html lang="en" data-phase="html" data-theme="light">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>90 Days of Web</title>
<style>${css}</style></head>
<body><div id="app"></div><noscript>This app needs JavaScript.</noscript>
<script>${js}</script></body></html>`);
console.log(days.length, 'days', (fs.statSync('dist/index.html').size / 1e6).toFixed(2), 'MB');
