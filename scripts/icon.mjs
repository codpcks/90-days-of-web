import { chromium } from 'playwright-core'; import fs from 'node:fs';
const font = fs.readFileSync('node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2').toString('base64');
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); const pg = await b.newPage(); const out = [];
for (const s of [16, 32, 48, 256]) { await pg.setViewportSize({ width: s, height: s });
  await pg.setContent(`<style>@font-face{font-family:A;font-weight:200 800;src:url(data:font/woff2;base64,${font})}body{margin:0;background:transparent}div{width:${s}px;height:${s}px;border-radius:${s * .2}px;background:#c2401c;color:#fff;display:grid;place-items:center;font:800 ${s * .56}px A;letter-spacing:-.04em}</style><div>90</div>`);
  await pg.evaluate(() => document.fonts.ready); out.push([s, await pg.screenshot({ omitBackground: true })]); }
await b.close(); fs.writeFileSync('assets/icon.png', out.at(-1)[1]);
const h = Buffer.alloc(6 + 16 * out.length); h.writeUInt16LE(1, 2); h.writeUInt16LE(out.length, 4); let o = h.length;
out.forEach(([s, d], i) => { const p = 6 + 16 * i; h[p] = s % 256; h[p + 1] = s % 256; h.writeUInt16LE(1, p + 4); h.writeUInt16LE(32, p + 6); h.writeUInt32LE(d.length, p + 8); h.writeUInt32LE(o, p + 12); o += d.length; });
fs.writeFileSync('assets/icon.ico', Buffer.concat([h, ...out.map(x => x[1])]));
