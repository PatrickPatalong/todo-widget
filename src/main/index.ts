import { app, BrowserWindow, ipcMain, screen, dialog, powerMonitor, shell, clipboard } from 'electron'
import * as path from 'path'
import * as fs from 'fs'
import { parseTodos } from './parser'
import { setTaskDone, setTaskOpen, setTaskHold, setTaskResume, setTaskHints, addTask, deleteTask, setDueDate, setTaskText, AddTaskOptions, addThema, deleteThema, renameThema, setThemaHints, collectDoneTasks, buildMorganJournalPrompt, journalToday } from './actions'
import { loadConfig, saveConfig } from './config'
import { loadWorklog, addWorklogMinutes, setWorklogMinutes } from './worklog'
import { loadProjectlog, addProjectlogMinutes } from './projectlog'
import { spawnClaude } from './claude'
import { parseCommand } from './commands'
import { dataDir } from './paths'
import { writeEnv } from './env'
import { getAccessToken, setManualToken } from './graphAuth'
import { createBlocker, BlockerInput } from './graphCalendar'
import { localToday, resolveDateRange } from './date'

const appRoot  = app.getAppPath()
const todosPath = path.join(dataDir(), 'todos.md')
const iconPath = path.join(appRoot, 'assets', 'icon.ico')
let win: BrowserWindow | null = null
// Set when the first-run bootstrap fails — surfaced to the renderer as a speaking
// error strip instead of letting the widget come up blank/broken.
let bootstrapError = ''

// Group the taskbar entry as our own app (own icon/name, pinnable) instead of the
// generic "Electron" grouping. Must match the shortcut's AppUserModelID.
app.setAppUserModelId('com.patalong.todowidget')

// An empty parse result — returned when todos.md can't be read, so the renderer
// shows an empty state instead of the whole app crashing on a missing file.
function emptyResult(): ReturnType<typeof parseTodos> {
  return {
    heute: [], dueToday: [], dueThisWeek: [], overdue: [], noDueDate: [],
    onHold: [], doneToday: [], allTasks: {}, themen: [],
  }
}

// First-run bootstrap: make the single data dir self-initializing so the widget
// works on any machine (colleague or author) without manual setup. Idempotent —
// only creates what's missing. Any failure is captured in `bootstrapError` and
// shown to the user rather than crashing the main process.
function ensureDataDir(): void {
  try {
    const dir = dataDir() // also mkdir's the root (idempotent)

    // Starter todos.md so the first launch is never blank. The later onboarding
    // wizard fills exactly this file. Format per CLAUDE.md (Heute = 5 columns,
    // Themen = a 2-column table).
    if (!fs.existsSync(todosPath)) {
      const starter = [
        '# ToDos',
        '',
        '## Themen',
        '',
        '| Thema | Projekt |',
        '|-------|---------|',
        '',
        '## Heute',
        '',
        '| # | Aufgabe | Projekt | Status | Erledigt am |',
        '|---|---------|---------|--------|-------------|',
        '',
      ].join('\n')
      fs.writeFileSync(todosPath, starter, 'utf-8')
    }

    // Journal folder (Morgan writes YYYY-MM/YYYY-MM-DD.md here).
    fs.mkdirSync(path.join(dir, 'Journal'), { recursive: true })

    // Copy the slim Morgan agent template into the data dir so `claude -p --agent
    // morgan` (cwd = dataDir) can auto-discover it. Only if missing — never clobber
    // a user's edited agent.
    const agentDir = path.join(dir, '.claude', 'agents')
    const agentFile = path.join(agentDir, 'morgan.md')
    if (!fs.existsSync(agentFile)) {
      const template = path.join(appRoot, 'assets', 'templates', 'morgan.md')
      if (fs.existsSync(template)) {
        fs.mkdirSync(agentDir, { recursive: true })
        fs.copyFileSync(template, agentFile)
      }
    }
  } catch (err) {
    bootstrapError = `Datenordner konnte nicht initialisiert werden: ${err instanceof Error ? err.message : String(err)}`
  }
}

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
  ensureDataDir()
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
    // Erst zeigen, wenn der Renderer bereit ist (kein weißer Blitz, wirkt schneller).
    show: false,
    webPreferences: {
      preload: path.join(appRoot, 'dist', 'main', 'main', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  win.once('ready-to-show', () => win?.show())

  // Dev (NODE_ENV=development): Vite-Dev-Server mit HMR. Sonst: vorgebauter
  // Renderer aus dist/renderer — kein Vite-Server nötig, deutlich schnellerer Start.
  // vite baut nach dist/renderer (vite.config outDir), NICHT dist/main/renderer.
  if (process.env.NODE_ENV === 'development') {
    win.loadURL('http://localhost:5173')
  } else {
    win.loadFile(path.join(appRoot, 'dist', 'renderer', 'index.html'))
  }

  win.on('moved', saveWindowBounds)
  win.on('resized', saveWindowBounds)
}

function saveWindowBounds() {
  if (!win) return
  if (suppressBoundsSave) return
  const [x, y] = win.getPosition()
  const [w, h] = win.getSize()
  saveConfig({ left: x, top: y, width: w, height: h })
}

// Guards the 'moved'/'resized' → saveWindowBounds persistence while we temporarily
// reposition the window for the theme prompt (see window:focusForPrompt).
let suppressBoundsSave = false

// ─── IPC Handlers ─────────────────────────────────────────────────────────────

ipcMain.handle('todos:load', () => {
  try {
    const content = fs.readFileSync(todosPath, 'utf-8')
    return parseTodos(content)
  } catch {
    // Bootstrap should have created the file; this guards a race/deletion so the
    // renderer gets an empty state instead of a crash.
    return emptyResult()
  }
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

ipcMain.handle('todos:setText', (_e, taskNumber: string, text: string) => {
  setTaskText(todosPath, taskNumber, text)
  const content = fs.readFileSync(todosPath, 'utf-8')
  return parseTodos(content)
})

ipcMain.handle('config:load', () => loadConfig())

ipcMain.handle('config:save', (_e, cfg) => saveConfig(cfg))

// Merge key/value pairs into <dataDir>/.env (used by the onboarding wizard to store
// MS_CLIENT_ID/MS_TENANT_ID). Speaking error instead of a silent no-op.
ipcMain.handle('env:write', (_e, values: Record<string, string>) => {
  try {
    writeEnv(values)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
})

ipcMain.handle('worklog:load', () => loadWorklog())

ipcMain.handle('worklog:addMinutes', (_e, date: string, minutes: number) => addWorklogMinutes(date, minutes))

ipcMain.handle('worklog:setMinutes', (_e, date: string, minutes: number) => setWorklogMinutes(date, minutes))

ipcMain.handle('projectlog:load', () => loadProjectlog())

ipcMain.handle('projectlog:addMinutes', (_e, date: string, projekt: string, minutes: number) => addProjectlogMinutes(date, projekt, minutes))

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

    // Goals come from the widget config (ziele[]) — name + weight, no external file.
    // linkedThemen is passed to Morgan only as a soft hint — the authoritative
    // task→goal decision is Morgan's, per task. Loaded ONCE, reused for every day.
    const cfg = loadConfig()
    const goalsBlock = cfg.ziele
      .map(z => `   - ${z.name}${z.weight ? ` (${z.weight}%)` : ''}${z.notes ? ` — ${z.notes}` : ''}`)
      .join('\n')
    const linkedHints = cfg.ziele
      .filter(z => z.linkedThemen.length > 0)
      .map(z => `- ${z.name}: ${z.linkedThemen.join(', ')}`)
      .join('\n')

    // Journal one day via Morgan. Returns a short status line. Skips silently-empty days
    // upstream — this is only called for days that actually have done tasks.
    const journalOneDay = async (day: string): Promise<string> => {
      const doneTasks = collectDoneTasks(todosPath, day)
      const prompt = buildMorganJournalPrompt(day, doneTasks, goalsBlock, linkedHints)
      try {
        return await spawnClaude(prompt, { agent: 'morgan', cwd: dataDir() })
      } catch (err) {
        // CLI missing or non-zero exit — write the local achievements-only journal so the
        // user still gets an entry, and say so.
        const fallback = journalToday(todosPath, day)
        const reason = err instanceof Error ? err.message : String(err)
        return `⚠️ Morgan konnte nicht aufgerufen werden (${reason}). Fallback: ${fallback}`
      }
    }

    // Batch mode: "journal for last week / letzte woche / last 5 days" resolves to a list
    // of days. We loop, skip days with no achievements and days already journaled ("sofern
    // noch nicht geschehen" — the default), and call Morgan per remaining day. A range
    // string that isn't a recognized span returns null → the single-date path below runs.
    const range = arg ? resolveDateRange(arg) : null
    if (range) {
      const journaled: string[] = []
      const skippedExisting: string[] = []
      const skippedEmpty: string[] = []
      for (const day of range) {
        if (collectDoneTasks(todosPath, day).length === 0) { skippedEmpty.push(day); continue }
        const journalFile = path.join(dataDir(), 'Journal', day.slice(0, 7), `${day}.md`)
        if (fs.existsSync(journalFile)) { skippedExisting.push(day); continue }
        const line = await journalOneDay(day)
        journaled.push(`**${day}** — ${line}`)
      }

      const parts: string[] = []
      if (journaled.length) parts.push(`Journalisiert (${journaled.length}):\n${journaled.join('\n\n')}`)
      if (skippedExisting.length) parts.push(`Übersprungen (schon vorhanden): ${skippedExisting.join(', ')}`)
      if (skippedEmpty.length) parts.push(`Übersprungen (keine Achievements): ${skippedEmpty.join(', ')}`)
      const summary = parts.length
        ? parts.join('\n\n')
        : `Nichts zu journalisieren für „${arg}" (${range[0]}–${range[range.length - 1]}).`

      const content = fs.readFileSync(todosPath, 'utf-8')
      return { message: summary, data: parseTodos(content) }
    }

    // Single-day path (today / yesterday / a bare YYYY-MM-DD).
    let dateArg: string
    if (!arg || arg === 'today') {
      dateArg = localToday()
    } else if (arg === 'yesterday') {
      const d = new Date(); d.setDate(d.getDate() - 1)
      dateArg = localToday(d)
    } else {
      dateArg = arg
    }

    if (collectDoneTasks(todosPath, dateArg).length === 0) {
      const content = fs.readFileSync(todosPath, 'utf-8')
      return { message: `Keine für ${dateArg} erledigten Tasks gefunden.`, data: parseTodos(content) }
    }

    const reply = await journalOneDay(dateArg)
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

// When the theme prompt (ResumePopup) opens we want the widget itself — not just
// the in-window overlay — to be big, centered and on top, so it's impossible to
// miss. We remember the real bounds first and restore them when the prompt closes,
// so the user's persisted position/size is never clobbered.
let boundsBeforePrompt: { x: number; y: number; w: number; h: number } | null = null

ipcMain.on('window:focusForPrompt', () => {
  if (!win) return
  if (!boundsBeforePrompt) {
    const [x, y] = win.getPosition()
    const [w, h] = win.getSize()
    boundsBeforePrompt = { x, y, w, h }
  }
  // Expand to a comfortable size and center on the display under the cursor.
  const cfg = loadConfig()
  const targetW = Math.max(cfg.width, 420)
  const targetH = Math.max(cfg.height, 620)
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const { x: ax, y: ay, width: aw, height: ah } = display.workArea
  const cx = Math.round(ax + (aw - targetW) / 2)
  const cy = Math.round(ay + (ah - targetH) / 2)
  // setBounds fires 'moved'/'resized' → saveWindowBounds would persist the centered
  // pose. Suppress that while we reposition for the prompt.
  suppressBoundsSave = true
  if (win.isMinimized()) win.restore()
  win.setBounds({ x: cx, y: cy, width: targetW, height: targetH })
  win.show()
  const wasOnTop = win.isAlwaysOnTop()
  win.setAlwaysOnTop(true)
  win.focus()
  if (!wasOnTop) setTimeout(() => win?.setAlwaysOnTop(false), 400)
  suppressBoundsSave = false
})

ipcMain.on('window:restoreAfterPrompt', () => {
  if (!win || !boundsBeforePrompt) return
  const b = boundsBeforePrompt
  boundsBeforePrompt = null
  suppressBoundsSave = true
  win.setBounds({ x: b.x, y: b.y, width: b.w, height: b.h })
  suppressBoundsSave = false
})

// ─── File watcher — push updates to renderer ──────────────────────────────────
// Registered after createWindow()/ensureDataDir() so todos.md is guaranteed to
// exist; watching a missing file throws. Wrapped so a delete/rename race can't
// crash the main process.
function watchTodos() {
  try {
    fs.watch(todosPath, () => {
      if (!win) return
      try {
        const content = fs.readFileSync(todosPath, 'utf-8')
        win.webContents.send('todos:updated', parseTodos(content))
      } catch {}
    })
  } catch {}
}

// Renderer asks for any bootstrap failure so it can show a speaking error strip.
ipcMain.handle('app:bootstrapError', () => bootstrapError)

// Renderer needs the resolved data paths for speaking error messages.
ipcMain.handle('app:dataPaths', () => ({ dataDir: dataDir(), todosPath }))

app.whenReady().then(() => {
  createWindow()
  watchTodos()
  // Kurz bevor der PC in den Standby geht: laufende Timer im Renderer buchen,
  // damit die Session-Zeit nicht verloren geht, wenn der Prozess suspendiert wird.
  powerMonitor.on('suspend', () => win?.webContents.send('power:suspend'))
  powerMonitor.on('lock-screen', () => win?.webContents.send('power:suspend'))

  // Beim Aufwachen: Fenster sichtbar und in den Vordergrund holen, DANN den
  // Renderer benachrichtigen — sonst erscheint das Themen-Popup unbemerkt hinter
  // anderen Fenstern (oder im minimierten Widget). Wir binden an mehrere Events,
  // weil Windows je nach Standby-Modus unterschiedlich feuert: klassisches S3 →
  // 'resume'; moderner S0/Connected-Standby & Sperrbildschirm → oft nur
  // 'unlock-screen'. Ein kurzer Zeit-Guard verhindert doppeltes Auslösen, wenn
  // beide feuern.
  let lastWake = 0
  const onWake = () => {
    const now = Date.now()
    if (now - lastWake < 3000) return // dedupe: resume + unlock-screen kurz nacheinander
    lastWake = now
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    // Kurz Always-on-Top erzwingen, damit das Fenster zuverlässig nach vorne kommt,
    // dann die vom Nutzer konfigurierte Einstellung wiederherstellen.
    const wasOnTop = win.isAlwaysOnTop()
    win.setAlwaysOnTop(true)
    win.focus()
    if (!wasOnTop) setTimeout(() => win?.setAlwaysOnTop(false), 400)
    win.webContents.send('power:resume')
  }
  powerMonitor.on('resume', onWake)
  powerMonitor.on('unlock-screen', onWake)
})
app.on('window-all-closed', () => app.quit())
