const { app, BrowserWindow, Menu, shell, session, ipcMain, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const updater = require('./updater.cjs');
app.setName('90 Days of Web');
if (!app.requestSingleInstanceLock()) app.quit();
let win;
function open() {
  win = new BrowserWindow({
    width: 1320, height: 880, minWidth: 420, minHeight: 520, backgroundColor: '#eef1f4', title: '90 Days of Web',
    autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, devTools: true }
  });
  const web = win.webContents;
  // Links to websites open in the normal browser. Nothing else may open a window.
  web.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  web.on('will-navigate', e => e.preventDefault());
  web.on('will-frame-navigate', e => { if (!e.isMainFrame && !e.url.startsWith('about:srcdoc')) e.preventDefault(); });
  // An endless loop in practice code can freeze the page: load it again.
  win.on('unresponsive', () => { web.forcefullyCrashRenderer(); web.reload(); });
  updater.start(win);
  // The page hands over a backup or a practice, and the person chooses the place.
  const mine = e => e.sender === web && e.senderFrame === web.mainFrame;
  let last = '';
  ipcMain.handle('save-file', async (e, name, bytes) => {
    if (!mine(e) || !/^[\w.-]{1,80}\.(json|html|zip)$/.test(name) || !(bytes instanceof Uint8Array)) return { state: 'error' };
    const ext = path.extname(name).slice(1);
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), name), filters: [{ name: { json: 'Backup', html: 'Web page', zip: 'Zip folder' }[ext], extensions: [ext] }] });
    if (r.canceled || !r.filePath) return { state: 'cancelled' };
    try {
      await fs.writeFile(r.filePath, bytes);
      if ((await fs.stat(r.filePath)).size !== bytes.length) throw Error('size');
      last = r.filePath; return { state: 'saved', path: last };
    } catch (x) { console.error('Save:', x.message); return { state: 'error' }; }
  });
  ipcMain.on('show-file', e => { if (mine(e) && last) shell.showItemInFolder(last); });
}
Menu.setApplicationMenu(Menu.buildFromTemplate([
  { label: 'App', submenu: [{ role: 'reload', label: 'Reload' }, { role: 'quit', label: 'Close' }] },
  { role: 'editMenu' },
  { label: 'View', submenu: [{ role: 'zoomIn', label: 'Larger' }, { role: 'zoomIn', accelerator: 'CommandOrControl+=', visible: false }, { role: 'zoomOut', label: 'Smaller' }, { role: 'resetZoom', label: 'Original size' }, { type: 'separator' }, { role: 'togglefullscreen' }, { role: 'toggleDevTools', accelerator: 'F12', label: 'Developer tools for this app' }] }
]));
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_, __, cb) => cb(false));
  open();
});
app.on('window-all-closed', () => app.quit());
