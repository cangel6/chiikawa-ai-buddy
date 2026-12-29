const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('buddy', {
  dragStart: (point) => ipcRenderer.send('pet-drag-start', point),
  dragMove: (point) => ipcRenderer.send('pet-drag-move', point),
  dragEnd: () => ipcRenderer.send('pet-drag-end'),
  openCollection: () => ipcRenderer.send('open-collection'),
  showBubble: (line) => ipcRenderer.send('show-bubble', line),
  hideBubble: () => ipcRenderer.send('hide-bubble'),
  onSayLine: (callback) => ipcRenderer.on('say-line', callback),
})
