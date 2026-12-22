// The only door between the page and Windows.
const { contextBridge, ipcRenderer } = require('electron');
const events = ['flush', 'quit', 'resume', 'update:progress'];
contextBridge.exposeInMainWorld('desktop', {
  invoke: (name, ...args) => ipcRenderer.invoke('call', name, ...args),
  on: (name, fn) => { if (events.includes(name)) ipcRenderer.on(name, (_, v) => fn(v)); },
});
