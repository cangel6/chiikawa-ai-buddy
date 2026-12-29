const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('buddy', {
  dragStart: (point) => ipcRenderer.send('pet-drag-start', point),
  dragMove: (point) => ipcRenderer.send('pet-drag-move', point),
  dragEnd: () => ipcRenderer.send('pet-drag-end'),
  openCollection: () => ipcRenderer.send('open-collection'),
  showBubble: (line) => ipcRenderer.send('show-bubble', line),
  showLine: (character, working) => ipcRenderer.send('pet-line', character, working),
  onSayLine: (callback) => ipcRenderer.on('say-line', callback),
  onShowLine: (callback) => ipcRenderer.on('show-line', (_event, ...args) => callback(...args)),
})
