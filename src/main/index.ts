import { app, BrowserWindow, ipcMain, screen } from 'electron'
import * as path from 'path'
import * as fs from 'fs'
import { parseTodos } from './parser'
import { setTaskDone, setTaskOpen, setTaskHints, addTask } from './actions'
import { loadConfig, saveConfig } from './config'
import { spawnClaude } from './claude'
import { parseCommand } from './commands'

const appRoot  = app.getAppPath()
const todosPath = path.join(appRoot, 'todos.md')
let win: BrowserWindow | null = null

function createWindow() {
  const cfg = loadConfig()
  const { workArea } = screen.getPrimaryDisplay()

  const left = cfg.left >= 0 ? cfg.left : workArea.x + workArea.width - 420
  const top  = cfg.top  >= 0 ? cfg.top  : workArea.y + workArea.height - 620

  win = new BrowserWindow({
    x: left,
    y: top,
    width: cfg.width,
    height: cfg.height,
    minWidth: 300,
    minHeight: 60,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    webPreferences: {
      preload: path.join(appRoot, 'dist', 'main', 'main', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173')
    win.webContents.openDevTools({ mode: 'detach' })
  } else {
    win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'))
  }

  win.on('moved', saveWindowBounds)
  win.on('resized', saveWindowBounds)
}

function saveWindowBounds() {
  if (!win) return
  const [x, y] = win.getPosition()
  const [w, h] = win.getSize()
  saveConfig({ left: x, top: y, width: w, height: h })
}

// ─── IPC Handlers ─────────────────────────────────────────────────────────────

ipcMain.handle('todos:load', () => {
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('todos:setDone', (_e, taskNumber: string, taskSection: string) => {
  setTaskDone(todosPath, taskNumber, taskSection)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('todos:setOpen', (_e, taskNumber: string, taskSection: string) => {
  setTaskOpen(todosPath, taskNumber, taskSection)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('todos:setHints', (_e, taskNumber: string, taskSection: string, hints: string[]) => {
  setTaskHints(todosPath, taskNumber, taskSection, hints)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('todos:addTask', (_e, text: string) => {
  addTask(todosPath, text)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('config:load', () => loadConfig())

ipcMain.handle('config:save', (_e, cfg) => saveConfig(cfg))

ipcMain.handle('claude:send', async (_e, message: string) => {
  // Try local command parser first — instant response
  const result = parseCommand(todosPath, message)
  if (result.handled) {
    const content = fs.readFileSync(todosPath, 'utf-8')
    return { message: result.message, data: parseTodos(content) }
  }
  // Fall back to Claude for unrecognized commands
  const reply = await spawnClaude(message)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return { message: reply, data: parseTodos(content) }
})

ipcMain.on('window:close', () => win?.close())

ipcMain.on('window:collapse', (_e, collapsed: boolean) => {
  if (!win) return
  const [w] = win.getSize()
  win.setSize(w, collapsed ? 60 : loadConfig().height)
})

// ─── File watcher — push updates to renderer ──────────────────────────────────
fs.watch(todosPath, () => {
  if (!win) return
  try {
    const content = fs.readFileSync(todosPath, 'utf-8')
    win.webContents.send('todos:updated', parseTodos(content))
  } catch {}
})

app.whenReady().then(createWindow)
app.on('window-all-closed', () => app.quit())
