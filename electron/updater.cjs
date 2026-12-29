// Keeps the lessons up to date. A new version is one HTML file. It is downloaded
// into the user's data folder, checked, and used from the next start on.
const { app, net, ipcMain } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SHELL = 3; // raise it when lessons need something new from main.cjs or preload.cjs
const LIVE = 'https://raw.githubusercontent.com/codpcks/90-days-of-web/main/update/';
const BASE = (!app.isPackaged && process.env.WEB90_UPDATES) || LIVE;
const BUILT_IN = { version: require('./package.json').version, file: path.join(__dirname, 'index.html') };
const dir = () => path.join(app.getPath('userData'), 'lessons');
const info = () => path.join(dir(), 'installed.json');
const newer = (a, b) => { const [x, y] = [a, b].map(v => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const read = () => { try { return JSON.parse(fs.readFileSync(info(), 'utf8')); } catch { return {}; } };
const write = data => { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(info() + '.new', JSON.stringify(data)); fs.renameSync(info() + '.new', info()); };

// The newest version on this computer that is complete and has not failed before.
function current() {
  const i = read();
  if (i.version && i.version !== i.bad && newer(i.version, BUILT_IN.version)) {
    const file = path.join(dir(), `${i.version}.html`);
    try { if (hash(fs.readFileSync(file)) === i.sha256) return { version: i.version, file }; } catch { /* use the built-in one */ }
  }
  return BUILT_IN;
}
let status = { state: 'idle' }, running, send = () => {}, busy = false;
const set = s => { status = s; send(s); };
async function get(name) {
  const r = await net.fetch(BASE + name + '?t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw Error(`${name}: ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
async function check() {
  if (busy || status.state === 'ready') return;
  busy = true; set({ state: 'checking' });
  try {
    const m = JSON.parse(await get('latest.json'));
    if (!/^\d+\.\d+\.\d+$/.test(m.version) || !/^[0-9a-f]{64}$/.test(m.sha256)) throw Error('bad latest.json');
    const notes = (Array.isArray(m.notes) ? m.notes : []).map(String).slice(0, 12);
    if (!newer(m.version, running.version) || m.version === read().bad) return set({ state: 'current' });
    if (m.shell > SHELL) return set({ state: 'shell', notes });
    set({ state: 'downloading' });
    const page = await get(`${m.version}.html`);
    if (hash(page) !== m.sha256) return set({ state: 'damaged' });
    try {
      fs.mkdirSync(dir(), { recursive: true });
      fs.writeFileSync(path.join(dir(), `${m.version}.html`), page);
      write({ ...read(), version: m.version, sha256: m.sha256 });
    } catch (e) { console.error('Update:', e.message); return set({ state: 'disk' }); }
    try { for (const f of fs.readdirSync(dir())) if (f.endsWith('.html') && f !== `${m.version}.html` && path.join(dir(), f) !== running.file) fs.rmSync(path.join(dir(), f), { force: true }); } catch { /* old files do no harm */ }
    set({ state: 'ready', version: m.version, notes });
  } catch (e) { console.error('Update:', e.message); set({ state: 'offline' }); } finally { busy = false; }
}
// Loads the newest lessons. If a downloaded version does not start, the built-in one comes back.
function start(win) {
  const web = win.webContents;
  let timer;
  send = s => { if (!web.isDestroyed()) web.send('update-status', s); };
  const load = v => {
    clearTimeout(timer); running = v; win.loadFile(v.file);
    if (v !== BUILT_IN) timer = setTimeout(() => { write({ ...read(), bad: v.version }); load(BUILT_IN); }, 20000);
  };
  const mine = e => e.sender === web && e.senderFrame === web.mainFrame;
  ipcMain.on('page-ready', e => { if (mine(e)) clearTimeout(timer); });
  ipcMain.handle('update-status', e => mine(e) ? status : null);
  ipcMain.on('update-check', e => { if (mine(e)) check(); });
  ipcMain.on('update-apply', e => { if (mine(e) && status.state === 'ready') { status = { state: 'idle' }; load(current()); } });
  load(current());
  setTimeout(check, 3000);
  setInterval(check, 6 * 60 * 60 * 1000);
}
module.exports = { start };
