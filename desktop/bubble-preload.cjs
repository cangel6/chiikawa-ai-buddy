const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('bubble', {
  onText: (callback) => ipcRenderer.on('bubble-text', (_event, text) => callback(text)),
  onSide: (callback) => ipcRenderer.on('bubble-side', (_event, side) => callback(side)),
})
