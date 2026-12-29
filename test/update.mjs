// Runs the real app against a local update server. The argument is a folder with Electron and an old version of the app.
import { _electron } from 'playwright-core'; import fs from 'node:fs'; import http from 'node:http'; import crypto from 'node:crypto';
const D = '/tmp/web90-up', S = '/tmp/web90-srv'; for (const d of [D, S]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d); }
const srv = http.createServer((q, r) => { const f = S + q.url.split('?')[0]; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.end(fs.readFileSync(f)); }).listen(0); await new Promise(r => srv.on('listening', r));
const APP = process.cwd() + '/out/linux'; let bad = 0; const A = (c, m) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m); };
const page = fs.readFileSync('dist/index.html', 'utf8'), now = JSON.parse(fs.readFileSync('package.json')).version;
const publish = (v, html, sum) => { fs.writeFileSync(`${S}/${v}.html`, html); fs.writeFileSync(S + '/latest.json', JSON.stringify({ version: v, shell: 2, notes: ['A <b>new</b> thing'], sha256: sum || crypto.createHash('sha256').update(html).digest('hex') })); };
const as = v => page.replaceAll(`"${now}"`, `"${v}"`);
const go = async dir => { const a = await _electron.launch({ executablePath: dir + '/electron', args: ['--no-sandbox', `--user-data-dir=${D}`], env: { ...process.env, WEB90_UPDATES: `http://127.0.0.1:${srv.address().port}/` }, timeout: 20000 }); const p = await a.firstWindow(); p.setDefaultTimeout(9000); await p.waitForSelector('.today'); return [a, p]; };
const says = (p, t) => p.waitForFunction(t => document.querySelector('.updates')?.textContent.includes(t), t, { timeout: 12000 }).then(() => true, async () => { console.log(await p.textContent('.updates').catch(e => e.message)); return false; });
if (process.argv[2]) { // progress from an older copy of the app, in another folder
  const [a, p] = await go(process.argv[2]); await p.evaluate(() => { localStorage.web90 = JSON.stringify({ v: 1, theme: 'auto', last: 5, days: { 1: { passed: 'x', best: 80, tries: 1 }, 2: { passed: 'x', best: 60, tries: 2, code: { html: '<h1>Mine</h1>' } } } }); }); await p.waitForTimeout(800); await a.close();
}
let [a, p] = await go(APP); if (process.argv[2]) A((await p.textContent('.today .kicker')).includes('day 3'), 'progress from the older app is still there');
A(await says(p, 'Could not look for updates'), 'no server: a calm message');
publish('2.9.0', as('2.9.0'), 'a'.repeat(64)); await p.click('text=Check for updates'); A(await says(p, 'not complete'), 'a damaged download is refused');
fs.rmSync(D + '/lessons', { recursive: true, force: true }); fs.writeFileSync(D + '/lessons', ''); publish('2.9.0', as('2.9.0')); await p.click('text=Check for updates'); A(await says(p, 'could not be written to the disk'), 'a full disk is not called a connection problem'); fs.rmSync(D + '/lessons');
publish(now, page); await p.click('text=Check for updates'); A(await says(p, 'newest version'), 'same version: nothing to do');
publish('2.9.0', as('2.9.0')); await p.click('text=Check for updates'); A(await says(p, 'Downloaded version: 2.9.0.'), 'the update is offered'); A(await p.locator('.updates li').textContent() === 'A <b>new</b> thing', 'notes are plain text');
await p.locator('.updates').screenshot({ path: '/tmp/s-update.png' });
await p.click('text=Save and restart'); A(await says(p, 'Running version: 2.9.0.'), 'it starts without a restart'); if (process.argv[2]) A((await p.textContent('.today .kicker')).includes('day 3'), 'progress is kept');
await a.close(); [a, p] = await go(APP); A(await says(p, 'Running version: 2.9.0.'), 'it is still there after a restart');
publish('2.9.1', '<!DOCTYPE html><title>broken</title><p>broken'); await p.click('text=Check for updates').catch(() => 0); A(await says(p, 'Downloaded version: 2.9.1.'), 'a broken version is offered'); await p.click('text=Save and restart');
A(await p.waitForSelector('.today', { timeout: 30000 }).then(() => true, () => false) && await says(p, `Running version: ${now}.`), 'a version that does not start is replaced by the built-in one');
await p.click('text=Check for updates').catch(() => 0); A(await says(p, 'newest version'), 'and it is not offered again');
await a.close(); console.log(bad ? bad + ' failures' : 'updates good'); process.exit(bad ? 1 : 0);
