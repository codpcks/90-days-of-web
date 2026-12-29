// The few things the page may ask the app to do.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('web90App', {
  ready: () => ipcRenderer.send('page-ready'),
  status: () => ipcRenderer.invoke('update-status'),
  check: () => ipcRenderer.send('update-check'),
  apply: () => ipcRenderer.send('update-apply'),
  saveFile: (name, bytes) => ipcRenderer.invoke('save-file', String(name), bytes),
  showFile: () => ipcRenderer.send('show-file'),
  onStatus: f => { const g = (_, s) => f(s); ipcRenderer.on('update-status', g); return () => ipcRenderer.removeListener('update-status', g); }
});
