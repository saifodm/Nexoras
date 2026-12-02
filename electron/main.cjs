const { app, BrowserWindow, ipcMain, desktopCapturer, dialog, session } = require('electron')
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
  if (!app.isPackaged) win.loadURL('http://127.0.0.1:5173')
  else win.loadFile(path.join(__dirname, '../dist/index.html'))
}

app.whenReady().then(() => {
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      if (!request.videoRequested || !request.userGesture) return callback(null)
      const sources = await desktopCapturer.getSources({
        types: ['screen', 'window'],
        thumbnailSize: { width: 0, height: 0 }
      })
      if (!sources.length) return callback(null)
      const choices = sources.slice(0, 8)
      const parent = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0] || null
      const dialogOptions = {
        type: 'question',
        title: 'Share your screen',
        message: 'Choose the screen or app window you want to share.',
        buttons: [...choices.map(source => source.name), 'Cancel'],
        cancelId: choices.length,
        defaultId: 0,
        noLink: true
      }
      const result = parent
        ? await dialog.showMessageBox(parent, dialogOptions)
        : await dialog.showMessageBox(dialogOptions)
      if (result.response < 0 || result.response >= choices.length) return callback(null)
      callback({ video: choices[result.response] })
    } catch (error) {
      console.error('Nexora screen source selection failed:', error)
      callback(null)
    }
  })
  createWindow()
  pollRunningGames()
  gamePollTimer = setInterval(pollRunningGames, 15000)
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('before-quit', () => {
  if (gamePollTimer) clearInterval(gamePollTimer)
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
