const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desk', {
  quit: () => ipcRenderer.send('win:quit'),
  grab: (x, y) => ipcRenderer.send('win:grab', x, y),
  drag: (x, y) => ipcRenderer.send('win:drag', x, y),
  update: () => ipcRenderer.invoke('app:update'),
  release: () => ipcRenderer.send('win:release'),
  isPinned: () => ipcRenderer.invoke('win:isPinned'),
  togglePin: () => ipcRenderer.invoke('win:togglePin'),
});
