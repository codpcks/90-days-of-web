const { app, BrowserWindow, Menu, shell, session } = require('electron');
const path = require('node:path');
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
}
Menu.setApplicationMenu(Menu.buildFromTemplate([
  { label: 'App', submenu: [{ role: 'reload', label: 'Reload' }, { role: 'quit', label: 'Close' }] },
  { role: 'editMenu' },
  { label: 'View', submenu: [{ role: 'zoomIn' }, { role: 'zoomIn', accelerator: 'CommandOrControl+=', visible: false }, { role: 'zoomOut' }, { role: 'resetZoom' }, { type: 'separator' }, { role: 'togglefullscreen' }, { role: 'toggleDevTools', accelerator: 'F12' }] }
]));
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_, __, cb) => cb(false));
  open();
});
app.on('window-all-closed', () => app.quit());
