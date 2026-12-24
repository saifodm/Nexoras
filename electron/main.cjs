const { app, BrowserWindow, ipcMain, desktopCapturer, Notification, nativeImage, shell, globalShortcut } = require('electron')
const zlib = require('zlib')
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

function createUnreadOverlayIcon(count) {
  const size = 16
  const pixels = Buffer.alloc(size * size * 4)
  const glyphs = {
    '0': ['111', '101', '101', '101', '111'],
    '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'],
    '3': ['111', '001', '111', '001', '111'],
    '4': ['101', '101', '111', '001', '001'],
    '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'],
    '7': ['111', '001', '001', '001', '001'],
    '8': ['111', '101', '111', '101', '111'],
    '9': ['111', '101', '111', '001', '111'],
    '+': ['000', '010', '111', '010', '000']
  }
  const label = count > 9 ? '9+' : String(count)
  const textWidth = label.length * 3 + label.length - 1
  const textX = Math.floor((size - textWidth) / 2)
  const textY = 5

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - 7.5
      const dy = y - 7.5
      if (dx * dx + dy * dy > 56.25) continue
      const offset = (y * size + x) * 4
      pixels[offset] = 240
      pixels[offset + 1] = 163
      pixels[offset + 2] = 58
      pixels[offset + 3] = 255
    }
  }

  for (let characterIndex = 0; characterIndex < label.length; characterIndex += 1) {
    const glyph = glyphs[label[characterIndex]]
    for (let y = 0; y < glyph.length; y += 1) {
      for (let x = 0; x < glyph[y].length; x += 1) {
        if (glyph[y][x] !== '1') continue
        const pixelX = textX + characterIndex * 4 + x
        const pixelY = textY + y
        const offset = (pixelY * size + pixelX) * 4
        pixels[offset] = 35
        pixels[offset + 1] = 25
        pixels[offset + 2] = 12
        pixels[offset + 3] = 255
      }
    }
  }

  const crcTable = createUnreadOverlayIcon.crcTable || (createUnreadOverlayIcon.crcTable = Array.from({ length: 256 }, (_, value) => {
    let crc = value
    for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1)
    return crc >>> 0
  }))
  const crc32 = buffer => {
    let crc = 0xffffffff
    for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
    return (crc ^ 0xffffffff) >>> 0
  }
  const pngChunk = (type, data) => {
    const typeBuffer = Buffer.from(type, 'ascii')
    const length = Buffer.alloc(4)
    length.writeUInt32BE(data.length)
    const checksum = Buffer.alloc(4)
    checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])))
    return Buffer.concat([length, typeBuffer, data, checksum])
  }

  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8
  header[9] = 6
  const rows = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1)
    pixels.copy(rows, rowStart + 1, y * size * 4, (y + 1) * size * 4)
  }
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', zlib.deflateSync(rows)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
  return nativeImage.createFromBuffer(png)
}

ipcMain.handle('nexora:open-billing-url', async (_event, rawUrl) => {
  let parsedUrl
  try {
    parsedUrl = new URL(String(rawUrl || ''))
  } catch {
    throw new Error('The billing URL is invalid.')
  }
  const allowedHosts = ['checkout.stripe.com', 'billing.stripe.com']
  if (parsedUrl.protocol !== 'https:' || !allowedHosts.includes(parsedUrl.hostname) || parsedUrl.username || parsedUrl.password) {
    throw new Error('Nexora only opens verified Stripe billing pages.')
  }
  await shell.openExternal(parsedUrl.toString())
  return { ok: true }
})

ipcMain.handle('nexora:get-start-at-login', () => {
  try {
    const settings = app.getLoginItemSettings()
    return { ok: true, openAtLogin: Boolean(settings.openAtLogin) }
  } catch (error) {
    return { ok: false, error: String(error?.message || 'Could not read startup settings.') }
  }
})
ipcMain.handle('nexora:set-start-at-login', (_event, enabled) => {
  try {
    app.setLoginItemSettings({ openAtLogin: Boolean(enabled) })
    const settings = app.getLoginItemSettings()
    return { ok: true, openAtLogin: Boolean(settings.openAtLogin) }
  } catch (error) {
    return { ok: false, error: String(error?.message || 'Could not update startup settings.') }
  }
})
ipcMain.handle('nexora:get-game-activity', () => currentGameActivity)
ipcMain.handle('nexora:set-unread-count', (_event, value) => {
  const count = Math.max(0, Math.min(9999, Math.floor(Number(value) || 0)))
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.isDestroyed()) continue
    if (count > 0) {
      const overlayIcon = createUnreadOverlayIcon(count)
      if (!overlayIcon.isEmpty()) {
        window.setOverlayIcon(overlayIcon, `${count} unread direct message${count === 1 ? '' : 's'}`)
      }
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
      kind: ['dm', 'mention', 'friend_request'].includes(payload.kind) ? payload.kind : 'message',
      conversationId: typeof payload.conversationId === 'string' ? payload.conversationId : null,
      channelId: typeof payload.channelId === 'string' ? payload.channelId : null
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
  // Handle app shortcuts at the Electron level so they work even when an input,
  // dialog, or embedded control has focus inside the renderer.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    const key = String(input.key || '').toLowerCase()
    const hasPrimaryModifier = Boolean(input.control || input.meta)
    if (hasPrimaryModifier && !input.alt && !input.shift && key === 'k') {
      event.preventDefault()
      win.webContents.send('nexora:shortcut', 'command-palette')
      return
    }
    if (hasPrimaryModifier && input.shift && !input.alt && key === 'u') {
      event.preventDefault()
      win.webContents.send('nexora:shortcut', 'control-center')
    }
  })
  const registerNexoraShortcuts = () => {
    // Register only while Nexora is focused, avoiding global shortcuts in other apps.
    globalShortcut.unregister('CommandOrControl+K')
    globalShortcut.unregister('CommandOrControl+Shift+U')
    globalShortcut.register('CommandOrControl+K', () => {
      if (!win.isDestroyed()) win.webContents.send('nexora:shortcut', 'command-palette')
    })
    globalShortcut.register('CommandOrControl+Shift+U', () => {
      if (!win.isDestroyed()) win.webContents.send('nexora:shortcut', 'control-center')
    })
  }
  const unregisterNexoraShortcuts = () => {
    globalShortcut.unregister('CommandOrControl+K')
    globalShortcut.unregister('CommandOrControl+Shift+U')
  }
  win.on('focus', () => { win.flashFrame(false); registerNexoraShortcuts() })
  win.on('blur', unregisterNexoraShortcuts)
  win.on('closed', unregisterNexoraShortcuts)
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
