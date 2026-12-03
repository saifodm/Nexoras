const { app, BrowserWindow, ipcMain, desktopCapturer, Notification, nativeImage } = require('electron')
const path = require('path')
const { execFile } = require('child_process')

const GAME_PROCESS_NAMES = Object.freeze({
  'valorant-win64-shipping.exe': 'VALORANT',
  'fortniteclient-win64-shipping.exe': 'Fortnite',
  'robloxplayerbeta.exe': 'Roblox',
  'cs2.exe': 'Counter-Strike 2',
  'csgo.exe': 'Counter-Strike',
  'league of legends.exe': 'League of Legends',
  'rocketleague.exe': 'Rocket League',
  'overwatch.exe': 'Overwatch 2',
  'r5apex.exe': 'Apex Legends',
  'apexlegends.exe': 'Apex Legends',
  'rainbowsix.exe': 'Rainbow Six Siege',
  'rainbowsix_vulkan.exe': 'Rainbow Six Siege',
  'tslgame.exe': 'PUBG: Battlegrounds',
  'gta5.exe': 'Grand Theft Auto V',
  'gta5_enhanced.exe': 'Grand Theft Auto V',
  'rdr2.exe': 'Red Dead Redemption 2',
  'eldenring.exe': 'Elden Ring',
  'cyberpunk2077.exe': 'Cyberpunk 2077',
  'destiny2.exe': 'Destiny 2',
  'genshinimpact.exe': 'Genshin Impact',
  'starrail.exe': 'Honkai: Star Rail',
  'zenlesszonezero.exe': 'Zenless Zone Zero',
  'deadbydaylight-win64-shipping.exe': 'Dead by Daylight',
  'phasmophobia.exe': 'Phasmophobia',
  'among us.exe': 'Among Us',
  'fallguys_client_game.exe': 'Fall Guys',
  'terraria.exe': 'Terraria',
  'stardew valley.exe': 'Stardew Valley',
  'minecraft.windows.exe': 'Minecraft'
})

const GAME_STEAM_APP_IDS = Object.freeze({
  'Counter-Strike 2': 730,
  'Counter-Strike': 730,
  'Rocket League': 252950,
  'Apex Legends': 1172470,
  'PUBG: Battlegrounds': 578080,
  'Grand Theft Auto V': 271590,
  'Red Dead Redemption 2': 1174180,
  'Elden Ring': 1245620,
  'Cyberpunk 2077': 1091500,
  'Destiny 2': 1085660,
  'Among Us': 945360,
  'Fall Guys': 1097150,
  'Terraria': 105600,
  'Stardew Valley': 413150,
  'Phasmophobia': 739630
})

let currentGameActivity = null
let gamePollTimer = null
let gamePollInFlight = false

function publishGameActivity(nextActivity) {
  const previousName = currentGameActivity?.name || null
  const nextName = nextActivity?.name || null
  if (previousName === nextName) return
  currentGameActivity = nextActivity
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send('nexora:game-activity', currentGameActivity)
  }
}

function pollRunningGames() {
  if (process.platform !== 'win32' || gamePollInFlight) return
  gamePollInFlight = true
  execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 5000, maxBuffer: 1024 * 1024 }, (error, stdout) => {
    gamePollInFlight = false
    if (error || typeof stdout !== 'string') return
    const runningNames = stdout.split(/\r?\n/).map(line => {
      const match = line.match(/^\"([^\"]+)\"/)
      return match ? match[1].toLowerCase() : ''
    })
    const detectedName = runningNames.map(name => GAME_PROCESS_NAMES[name]).find(Boolean)
    const steamAppId = detectedName ? GAME_STEAM_APP_IDS[detectedName] : null
    publishGameActivity(detectedName ? {
      name: detectedName,
      startedAt: Date.now(),
      artworkUrl: steamAppId ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamAppId}/header.jpg` : null
    } : null)
  })
}

ipcMain.handle('nexora:get-game-activity', () => currentGameActivity)
ipcMain.handle('nexora:set-unread-count', (_event, value) => {
  const count = Math.max(0, Math.min(9999, Math.floor(Number(value) || 0)))
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.isDestroyed()) continue
    if (count > 0) {
      const label = count > 9 ? '9+' : String(count)
      const fontSize = label.length > 1 ? 6 : 9
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7.5" fill="#f0a33a"/><text x="8" y="11.1" text-anchor="middle" font-family="Arial,sans-serif" font-size="${fontSize}" font-weight="700" fill="#17131a">${label}</text></svg>`
      const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
      window.setOverlayIcon(nativeImage.createFromDataURL(dataUrl), `${count} unread direct message${count === 1 ? '' : 's'}`)
      if (!window.isFocused()) window.flashFrame(true)
    } else {
      window.setOverlayIcon(null, '')
      window.flashFrame(false)
    }
  }
  return count
})
ipcMain.handle('nexora:show-notification', async (_event, payload = {}) => {
  if (!Notification.isSupported()) {
    return { ok: false, error: 'Electron reports that native desktop notifications are not supported.' }
  }

  const title = String(payload.title || 'Nexora').slice(0, 100)
  const body = String(payload.body || 'You have a new message.').slice(0, 240)
  const notification = new Notification({ title, body, silent: payload.silent !== false })

  notification.on('click', () => {
    const target = BrowserWindow.getAllWindows().find(window => !window.isDestroyed())
    if (!target) return
    if (target.isMinimized()) target.restore()
    target.show()
    target.focus()
    target.webContents.send('nexora:notification-click', {
      kind: payload.kind === 'dm' ? 'dm' : 'message',
      conversationId: typeof payload.conversationId === 'string' ? payload.conversationId : null
    })
  })

  return new Promise(resolve => {
    let settled = false
    const finish = result => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      resolve(result)
    }
    const timeout = setTimeout(() => {
      finish({
        ok: false,
        error: 'Windows did not confirm that the notification was displayed. Check the Nexora notification entry in Windows notification settings.'
      })
    }, 5000)

    notification.once('show', () => {
      finish({ ok: true, message: 'Windows confirmed that the notification was displayed.' })
    })
    notification.once('failed', (_event, error) => {
      finish({ ok: false, error: String(error || 'Windows rejected the notification.') })
    })

    try {
      notification.show()
    } catch (error) {
      finish({ ok: false, error: String(error?.message || error || 'Notification.show() failed.') })
    }
  })
})
ipcMain.handle('nexora:get-screen-sources', async () => {
  const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 360, height: 220 }, fetchWindowIcons: true })
  return sources.map(source => ({ id: source.id, name: source.name, type: source.id.startsWith('screen:') ? 'screen' : 'window', thumbnail: source.thumbnail && !source.thumbnail.isEmpty() ? source.thumbnail.toDataURL() : '', appIcon: source.appIcon && !source.appIcon.isEmpty() ? source.appIcon.toDataURL() : '' }))
})

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1050, minHeight: 680,
    backgroundColor: '#090a10', title: 'Nexora', autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  win.on('focus', () => win.flashFrame(false))
  if (!app.isPackaged) win.loadURL('http://127.0.0.1:5173')
  else win.loadFile(path.join(__dirname, '../dist/index.html'))
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId(app.isPackaged ? 'com.nexora.desktop' : process.execPath)
  }

  createWindow()
  pollRunningGames()
  gamePollTimer = setInterval(pollRunningGames, 15000)
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('before-quit', () => {
  if (gamePollTimer) clearInterval(gamePollTimer)
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
