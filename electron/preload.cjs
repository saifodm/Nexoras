const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('nexoraDesktop', Object.freeze({
  getGameActivity: () => ipcRenderer.invoke('nexora:get-game-activity'),
  onGameActivity: callback => {
    if (typeof callback !== 'function') return () => {}
    const listener = (_event, activity) => callback(activity)
    ipcRenderer.on('nexora:game-activity', listener)
    return () => ipcRenderer.removeListener('nexora:game-activity', listener)
  }
}))
