import { app, BrowserWindow, ipcMain } from 'electron'
import { autoUpdater } from 'electron-updater'
import * as store from './store'
import type { UpdateStatus } from '../shared/types'

type GetWin = () => BrowserWindow | null
let status: UpdateStatus = { state: 'idle' }
let getWinRef: GetWin = () => null

function send(s: UpdateStatus): void {
  status = s
  const win = getWinRef()
  if (win && !win.isDestroyed()) win.webContents.send('updater:status', s)
}

async function applyFeed(): Promise<void> {
  const s = await store.getSettings()
  const url = s.updateFeedUrl.trim()
  const gh = /github\.com\/([^/]+)\/([^/]+)/.exec(url)
  if (gh) {
    autoUpdater.setFeedURL({ provider: 'github', owner: gh[1], repo: gh[2].replace(/\.git$/, '') })
  } else {
    autoUpdater.setFeedURL({ provider: 'generic', url })
  }
}

export function initUpdater(getWin: GetWin): void {
  getWinRef = getWin
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.on('checking-for-update', () => send({ state: 'checking' }))
  autoUpdater.on('update-available', (info) =>
    send({
      state: 'available',
      version: info.version,
      releaseNotes: typeof info.releaseNotes === 'string' ? info.releaseNotes : undefined
    })
  )
  autoUpdater.on('update-not-available', () =>
    send({ state: 'not-available', version: app.getVersion() })
  )
  autoUpdater.on('download-progress', (p) =>
    send({ state: 'downloading', percent: Math.round(p.percent), version: status.version })
  )
  autoUpdater.on('update-downloaded', (info) => send({ state: 'downloaded', version: info.version }))
  autoUpdater.on('error', (e) => send({ state: 'error', error: String(e?.message ?? e) }))

  ipcMain.handle('updater:status', () => status)
  ipcMain.handle('updater:check', async () => {
    if (!app.isPackaged) {
      send({ state: 'error', error: '开发模式不支持自动更新，打包安装后可用' })
      return
    }
    try {
      await applyFeed()
      await autoUpdater.checkForUpdates()
    } catch (e) {
      send({ state: 'error', error: String((e as Error)?.message ?? e) })
    }
  })
  ipcMain.handle('updater:download', async () => {
    try {
      await autoUpdater.downloadUpdate()
    } catch (e) {
      send({ state: 'error', error: String((e as Error)?.message ?? e) })
    }
  })
  ipcMain.handle('updater:install', () => {
    autoUpdater.quitAndInstall(false, true)
  })
}

export async function autoCheckIfNeeded(): Promise<void> {
  const s = await store.getSettings()
  if (!s.autoCheckUpdate || !app.isPackaged) return
  setTimeout(() => {
    void applyFeed()
      .then(() => autoUpdater.checkForUpdates())
      .catch(() => {
        /* silent */
      })
  }, 6000)
}
