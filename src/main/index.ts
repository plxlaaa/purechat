import { app, BrowserWindow, ipcMain, Menu, shell } from 'electron'
import path from 'path'
import fs from 'fs'
import { registerIpc } from './ipc'
import { initUpdater, autoCheckIfNeeded } from './updater'
import { getSettings } from './store'

const isDev = !!process.env.ELECTRON_RENDERER_URL
const isSmoke = !app.isPackaged && !!process.env.PURECHAT_SMOKE
let win: BrowserWindow | null = null
const getWin = (): BrowserWindow | null => win

async function createWindow(): Promise<void> {
  const settings = await getSettings()
  const dark = settings.theme === 'dark'
  const winWidth = (isSmoke && Number(process.env.PURECHAT_SMOKE_W)) || 1280
  const winHeight = (isSmoke && Number(process.env.PURECHAT_SMOKE_H)) || 840
  win = new BrowserWindow({
    width: winWidth,
    height: winHeight,
    minWidth: 960,
    minHeight: 620,
    show: false,
    backgroundColor: dark ? '#212121' : '#FFFFFF',
    autoHideMenuBar: true,
    ...(process.platform === 'win32'
      ? {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: {
            color: dark ? '#212121' : '#FFFFFF',
            symbolColor: dark ? '#C4C4C4' : '#5D5D5D',
            height: 48
          }
        }
      : {}),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  })
  Menu.setApplicationMenu(null)
  win.once('ready-to-show', () => win?.show())
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  if (isDev) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL!)
  } else {
    void win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  if (isSmoke) {
    win.webContents.once('did-finish-load', async () => {
      await new Promise((r) => setTimeout(r, 3500))
      try {
        if (process.env.PURECHAT_SMOKE_EVAL) {
          const result = await win!.webContents.executeJavaScript(process.env.PURECHAT_SMOKE_EVAL, true)
          console.log('smoke eval result:', JSON.stringify(result))
        }
      } catch (e) {
        console.error('smoke eval failed', e)
      }
      await new Promise((r) => setTimeout(r, Number(process.env.PURECHAT_SMOKE_DELAY) || 1400))
      try {
        const img = await win!.webContents.capturePage()
        fs.writeFileSync(process.env.PURECHAT_SMOKE_OUT ?? '/tmp/purechat-smoke.png', img.toPNG())
      } catch (e) {
        console.error('smoke capture failed', e)
      }
      app.quit()
    })
  }
}

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  }
})

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  void app.whenReady().then(async () => {
    ipcMain.on('window:overlay', (_e, c: { color: string; symbolColor: string }) => {
      if (process.platform === 'win32' && win) win.setTitleBarOverlay(c)
    })
    ipcMain.handle('window:minimize', () => win?.minimize())
    ipcMain.handle('window:toggle-maximize', () => {
      if (!win) return
      if (win.isMaximized()) win.unmaximize()
      else win.maximize()
    })
    ipcMain.handle('window:close', () => win?.close())
    registerIpc(getWin)
    initUpdater(getWin)
    await createWindow()
    void autoCheckIfNeeded()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) void createWindow()
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
