const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('nexoraDesktop', Object.freeze({
  openBillingUrl: url => ipcRenderer.invoke('nexora:open-billing-url', url),
  getGameActivity: () => ipcRenderer.invoke('nexora:get-game-activity'),
  getStartAtLogin: () => ipcRenderer.invoke('nexora:get-start-at-login'),
  setStartAtLogin: enabled => ipcRenderer.invoke('nexora:set-start-at-login', Boolean(enabled)),
  getScreenSources: () => ipcRenderer.invoke('nexora:get-screen-sources'),
  showNotification: payload => ipcRenderer.invoke('nexora:show-notification', payload),
  setUnreadCount: count => ipcRenderer.invoke('nexora:set-unread-count', count),
  onShortcut: callback => {
    if (typeof callback !== 'function') return () => {}
    const listener = (_event, shortcut) => callback(shortcut)
    ipcRenderer.on('nexora:shortcut', listener)
    return () => ipcRenderer.removeListener('nexora:shortcut', listener)
  },
  onNotificationClick: callback => {
    if (typeof callback !== 'function') return () => {}
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('nexora:notification-click', listener)
    return () => ipcRenderer.removeListener('nexora:notification-click', listener)
  },
  onGameActivity: callback => {
    if (typeof callback !== 'function') return () => {}
    const listener = (_event, activity) => callback(activity)
    ipcRenderer.on('nexora:game-activity', listener)
    return () => ipcRenderer.removeListener('nexora:game-activity', listener)
  }
}))
