import { app, BrowserWindow, ipcMain, screen, dialog, powerMonitor, shell, clipboard } from 'electron'
import * as path from 'path'
import * as fs from 'fs'
import { parseTodos } from './parser'
import { setTaskDone, setTaskOpen, setTaskHold, setTaskResume, setTaskHints, addTask, deleteTask, setDueDate, AddTaskOptions, addThema, deleteThema, renameThema, setThemaHints, collectDoneTasks, buildMorganJournalPrompt, journalToday } from './actions'
import { loadConfig, saveConfig } from './config'
import { loadWorklog, addWorklogMinutes, setWorklogMinutes } from './worklog'
import { spawnClaude } from './claude'
import { parseCommand } from './commands'
import { dataDir } from './paths'
import { getAccessToken, setManualToken } from './graphAuth'
import { createBlocker, BlockerInput } from './graphCalendar'
import { localToday } from './date'

const appRoot  = app.getAppPath()
const todosPath = path.join(dataDir(), 'todos.md')
// Morgan lives in this widget's .claude/agents/morgan.md, so we spawn `claude -p --agent
// morgan` with cwd = the widget project root — that's where agent auto-discovery finds it.
// The journal + goal files live in the separate Meetings workspace, so Morgan's spec and
// the journal prompt reference them by ABSOLUTE path.
const WIDGET_DIR = appRoot
const iconPath = path.join(appRoot, 'assets', 'icon.ico')
let win: BrowserWindow | null = null

// Group the taskbar entry as our own app (own icon/name, pinnable) instead of the
// generic "Electron" grouping. Must match the shortcut's AppUserModelID.
app.setAppUserModelId('com.patalong.todowidget')

// True if the window rect overlaps a connected display by at least a grabbable margin,
// so a stale position from an unplugged monitor doesn't hide the window off-screen.
function isOnSomeDisplay(x: number, y: number, w: number, h: number): boolean {
  const MARGIN = 80
  return screen.getAllDisplays().some(d => {
    const b = d.bounds
    const overlapX = Math.min(x + w, b.x + b.width)  - Math.max(x, b.x)
    const overlapY = Math.min(y + h, b.y + b.height) - Math.max(y, b.y)
    return overlapX >= MARGIN && overlapY >= MARGIN
  })
}

function createWindow() {
  const cfg = loadConfig()
  const { workArea } = screen.getPrimaryDisplay()

  const defaultLeft = workArea.x + workArea.width - 420
  const defaultTop  = workArea.y + workArea.height - 620

  // A saved position is only usable if the window would be visible on some connected
  // display. Otherwise (e.g. a monitor was unplugged) fall back to the default corner.
  const savedVisible = cfg.left >= 0 && cfg.top >= 0 && isOnSomeDisplay(cfg.left, cfg.top, cfg.width, cfg.height)
  const left = savedVisible ? cfg.left : defaultLeft
  const top  = savedVisible ? cfg.top  : defaultTop

  win = new BrowserWindow({
    x: left,
    y: top,
    width: cfg.width,
    height: cfg.height,
    minWidth: 300,
    minHeight: 60,
    title: 'ToDo Widget',
    icon: iconPath,
    frame: false,
    transparent: true,
    alwaysOnTop: cfg.alwaysOnTop,
    skipTaskbar: false,
    resizable: true,
    webPreferences: {
      preload: path.join(appRoot, 'dist', 'main', 'main', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173')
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

ipcMain.handle('todos:setHold', (_e, taskNumber: string, taskSection: string) => {
  setTaskHold(todosPath, taskNumber, taskSection)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('todos:setResume', (_e, taskNumber: string, taskSection: string) => {
  setTaskResume(todosPath, taskNumber, taskSection)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('todos:setHints', (_e, taskNumber: string, taskSection: string, hints: string[]) => {
  setTaskHints(todosPath, taskNumber, taskSection, hints)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('todos:addTask', (_e, opts: AddTaskOptions) => {
  addTask(todosPath, opts)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('todos:deleteTask', (_e, taskNumber: string) => {
  deleteTask(todosPath, taskNumber)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('todos:setDueDate', (_e, taskNumber: string, dateStr: string) => {
  setDueDate(todosPath, taskNumber, dateStr)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('config:load', () => loadConfig())

ipcMain.handle('config:save', (_e, cfg) => saveConfig(cfg))

ipcMain.handle('worklog:load', () => loadWorklog())

ipcMain.handle('worklog:addMinutes', (_e, date: string, minutes: number) => addWorklogMinutes(date, minutes))

ipcMain.handle('worklog:setMinutes', (_e, date: string, minutes: number) => setWorklogMinutes(date, minutes))

ipcMain.handle('themen:add', (_e, thema, projekt) => {
  addThema(todosPath, thema, projekt)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('themen:delete', (_e, thema) => {
  deleteThema(todosPath, thema)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('themen:rename', (_e, oldName, newName) => {
  renameThema(todosPath, oldName, newName)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('themen:setHints', (_e, projekt: string, hints: string[]) => {
  setThemaHints(todosPath, projekt, hints)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('dialog:openFile', async (_e, filters) => {
  const result = await dialog.showOpenDialog({ properties: ['openFile'], filters })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('dialog:saveFile', async (_e, defaultPath, filters) => {
  const result = await dialog.showSaveDialog({ defaultPath, filters })
  return result.canceled ? null : result.filePath
})

ipcMain.handle('excel:parse', (_e, filePath) => {
  try {
    const XLSX = require('xlsx')

    // Template generation
    if (typeof filePath === 'string' && filePath.startsWith('__generate_template__:')) {
      const savePath = filePath.slice('__generate_template__:'.length)
      const wb = XLSX.utils.book_new()
      const wsData = [
        ['Name', 'System', 'Gewichtung', 'Notizen'],
        ['Beispielziel 1', 'Performance', 50, 'Notiz hier eintragen'],
        ['Beispielziel 2', 'T2', 0, ''],
        ['Eigenes Ziel', 'Custom', 0, 'Eigene Beschreibung'],
      ]
      const ws = XLSX.utils.aoa_to_sheet(wsData)
      XLSX.utils.book_append_sheet(wb, ws, 'Ziele')
      XLSX.writeFile(wb, savePath)
      return { ok: true, rows: [] }
    }

    const wb = XLSX.readFile(filePath)

    // Collect all sheets as raw text for LLM analysis
    const sheetDumps: string[] = wb.SheetNames.map((name: string) => {
      const ws = wb.Sheets[name]
      const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws, { defval: '', header: 1 })
      const preview = rows.slice(0, 30).map((r: unknown) => JSON.stringify(r)).join('\n')
      return `Sheet "${name}":\n${preview}`
    })

    // Try simple column-based parsing first (matches our template format)
    const firstSheetRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(
      wb.Sheets[wb.SheetNames[0]], { defval: '' }
    )
    const firstKey = firstSheetRows.length > 0 ? Object.keys(firstSheetRows[0])[0] : ''
    const hasStandardCols = firstSheetRows.length > 0 && (
      Object.keys(firstSheetRows[0]).some(k => /name|bezeichnung|ziel|titel/i.test(k))
    )

    if (hasStandardCols) {
      // Standard template format — return raw rows for client-side mapping
      return { ok: true, rows: firstSheetRows, format: 'standard' }
    }

    // Complex format — return all sheet data as text for LLM analysis in renderer
    return {
      ok: true,
      rows: [],
      format: 'complex',
      sheetDumps,
      sheetNames: wb.SheetNames,
      rawSheets: wb.SheetNames.map((name: string) => ({
        name,
        rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: '', header: 1 })
      }))
    }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
})

ipcMain.handle('claude:send', async (_e, message: string) => {
  // Try local command parser first — instant response
  const result = parseCommand(todosPath, message)
  if (result.handled) {
    const content = fs.readFileSync(todosPath, 'utf-8')
    return { message: result.message, data: parseTodos(content) }
  }

  // Journal: hand off to the Morgan agent so done tasks get categorized task-specifically
  // against the 3 Performance goals (not just listed). Async → can't live in the sync
  // parseCommand. Falls back to the local achievements-only journal if the CLI fails.
  const journalMatch = message.trim().match(/^journal(?:\s+(?:for\s+)?(.+))?$/i)
  if (journalMatch) {
    const arg = journalMatch[1]?.trim().toLowerCase()
    let dateArg: string
    if (!arg || arg === 'today') {
      dateArg = localToday()
    } else if (arg === 'yesterday') {
      const d = new Date(); d.setDate(d.getDate() - 1)
      dateArg = localToday(d)
    } else {
      dateArg = arg
    }

    const doneTasks = collectDoneTasks(todosPath, dateArg)
    if (doneTasks.length === 0) {
      const content = fs.readFileSync(todosPath, 'utf-8')
      return { message: `Keine für ${dateArg} erledigten Tasks gefunden.`, data: parseTodos(content) }
    }

    // linkedThemen from the config is passed to Morgan only as a soft hint — the
    // authoritative task→goal decision is Morgan's, per task.
    const cfg = loadConfig()
    const linkedHints = cfg.ziele
      .filter(z => z.linkedThemen.length > 0)
      .map(z => `- ${z.name}: ${z.linkedThemen.join(', ')}`)
      .join('\n')

    const prompt = buildMorganJournalPrompt(dateArg, doneTasks, linkedHints)
    let reply: string
    try {
      reply = await spawnClaude(prompt, { agent: 'morgan', cwd: WIDGET_DIR })
    } catch (err) {
      // CLI missing or non-zero exit — write the local achievements-only journal so the
      // user still gets an entry, and say so.
      const fallback = journalToday(todosPath, dateArg)
      const reason = err instanceof Error ? err.message : String(err)
      reply = `⚠️ Morgan konnte nicht aufgerufen werden (${reason}). Fallback: ${fallback}`
    }
    const content = fs.readFileSync(todosPath, 'utf-8')
    return { message: reply, data: parseTodos(content) }
  }

  // Fall back to Claude for unrecognized commands
  const reply = await spawnClaude(message)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return { message: reply, data: parseTodos(content) }
})

ipcMain.handle('calendar:createBlocker', async (_e, input: BlockerInput) => {
  try {
    const token = await getAccessToken(info => {
      // Comfort: copy the code to the clipboard and open the login page so the
      // user only has to paste (Ctrl+V) instead of typing the code.
      if (info.userCode) clipboard.writeText(info.userCode)
      if (info.verificationUri) shell.openExternal(info.verificationUri)
      win?.webContents.send('calendar:deviceCode', info)
    })
    const ev = await createBlocker(token, input)
    return { ok: true, id: ev.id, webLink: ev.webLink }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
})

ipcMain.handle('calendar:setManualToken', (_e, token: string) => {
  try { setManualToken(token); return { ok: true } }
  catch (err) { return { ok: false, error: err instanceof Error ? err.message : String(err) } }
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

app.whenReady().then(() => {
  createWindow()
  // Kurz bevor der PC in den Standby geht: laufende Timer im Renderer buchen,
  // damit die Session-Zeit nicht verloren geht, wenn der Prozess suspendiert wird.
  powerMonitor.on('suspend', () => win?.webContents.send('power:suspend'))
})
app.on('window-all-closed', () => app.quit())
