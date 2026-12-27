import { app, BrowserWindow, ipcMain, Menu, shell } from 'electron'
import path from 'path'
import fs from 'fs'
import { registerIpc } from './ipc'
import { initUpdater, autoCheckIfNeeded } from './updater'
import { getSettings } from './store'

const isDev = !!process.env.ELECTRON_RENDERER_URL
let win: BrowserWindow | null = null
const getWin = (): BrowserWindow | null => win

async function createWindow(): Promise<void> {
  const settings = await getSettings()
  const dark = settings.theme !== 'light'
  win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 960,
    minHeight: 620,
    show: false,
    backgroundColor: dark ? '#07080D' : '#F4F2EE',
    autoHideMenuBar: true,
    ...(process.platform === 'win32'
      ? {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: { color: dark ? '#07080D' : '#F4F2EE', symbolColor: dark ? '#F4F0E8' : '#16151B', height: 44 }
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

  if (process.env.PURECHAT_SMOKE) {
    win.webContents.once('did-finish-load', async () => {
      await new Promise((r) => setTimeout(r, 3500))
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
