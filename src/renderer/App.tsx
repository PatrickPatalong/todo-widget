import React, { useEffect, useState, useCallback, useRef } from 'react'
import type { ParseResult, Task, FullWidgetConfig } from '../shared/types'
import TaskRow from './components/TaskRow'
import ChatPanel from './components/ChatPanel'
import type { ChatPanelHandle } from './components/ChatPanel'
import ThemenPanel from './components/ThemenPanel'
import QuickAddPopup from './components/QuickAddPopup'
import SettingsPanel from './components/SettingsPanel'
import MonatsreportPanel from './components/MonatsreportPanel'
import OnboardingWizard from './components/OnboardingWizard'
import ResumePopup from './components/ResumePopup'
import { parseZeitMinutes, setZeitHint } from './lib/timer'
import { weekMinutes, formatHM, formatSaldo, parseDuration, WEEK_TARGET_MIN, overtimeMinutes, formatOvertime } from './lib/worklog'
import { localToday } from './lib/date'

declare global {
  interface Window {
    api: {
      loadTodos: () => Promise<ParseResult>
      bootstrapError: () => Promise<string>
      dataPaths: () => Promise<{ dataDir: string; todosPath: string }>
      setDone: (num: string, section: string) => Promise<ParseResult>
      setOpen: (num: string, section: string) => Promise<ParseResult>
      setHold: (num: string, section: string) => Promise<ParseResult>
      setResume: (num: string, section: string) => Promise<ParseResult>
      setHints: (num: string, section: string, hints: string[]) => Promise<ParseResult>
      addTask: (opts: { text: string; project?: string; subtaskOf?: string; dueDate?: string; section?: string }) => Promise<ParseResult>
      deleteTask: (taskNumber: string) => Promise<ParseResult>
      setDueDate: (taskNumber: string, dateStr: string) => Promise<ParseResult>
      setTaskText: (taskNumber: string, text: string) => Promise<ParseResult>
      addThema: (thema: string, projekt: string) => Promise<ParseResult>
      deleteThema: (thema: string) => Promise<ParseResult>
      renameThema: (oldName: string, newName: string) => Promise<ParseResult>
      setThemaHints: (projekt: string, hints: string[]) => Promise<ParseResult>
      openFileDialog: (filters: { name: string; extensions: string[] }[]) => Promise<string | null>
      saveFileDialog: (defaultPath: string, filters: { name: string; extensions: string[] }[]) => Promise<string | null>
      parseExcel: (filePath: string) => Promise<{ ok: boolean; rows?: Record<string, unknown>[]; error?: string }>
      loadConfig: () => Promise<unknown>
      saveConfig: (cfg: unknown) => Promise<void>
      writeEnv: (values: Record<string, string>) => Promise<{ ok: boolean; error?: string }>
      loadWorklog: () => Promise<Record<string, number>>
      addWorklogMinutes: (date: string, minutes: number) => Promise<Record<string, number>>
      setWorklogMinutes: (date: string, minutes: number) => Promise<Record<string, number>>
      loadProjectlog: () => Promise<Record<string, Record<string, number>>>
      addProjectlogMinutes: (date: string, projekt: string, minutes: number) => Promise<Record<string, Record<string, number>>>
      sendClaude: (msg: string) => Promise<{ message: string; data: ParseResult }>
      closeWindow: () => void
      collapse: (v: boolean) => void
      focusForPrompt: () => void
      restoreAfterPrompt: () => void
      onTodosUpdated: (cb: (data: unknown) => void) => () => void
      createCalendarBlocker: (input: { subject: string; bodyText: string; startISO: string; endISO: string; timeZone: string }) => Promise<{ ok: boolean; id?: string; webLink?: string; error?: string }>
      setManualToken: (token: string) => Promise<{ ok: boolean; error?: string }>
      onDeviceCode: (cb: (info: { message: string; userCode: string; verificationUri: string }) => void) => () => void
      onPowerSuspend: (cb: () => void) => () => void
      onPowerResume: (cb: () => void) => () => void
    }
  }
}

export default function App() {
  const [data, setData] = useState<ParseResult | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [noDueDateOpen, setNoDueDateOpen] = useState(false)
  const [quickAddMode, setQuickAddMode] = useState<'add' | 'delete' | 'edit' | null>(null)
  // When editing is triggered from a per-task Edit button, the task number to
  // preload into QuickAddPopup's edit mode (cleared when the popup closes).
  const [editTaskNum, setEditTaskNum] = useState<string | undefined>(undefined)
  const [showSettings, setShowSettings] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState(false)
  // After waking from standby: prompt for the active theme and briefly notify that
  // the workday timer resumed.
  const [resumePrompt, setResumePrompt] = useState(false)
  const [resumeNotice, setResumeNotice] = useState('')
  // Subtitle for the theme prompt — set on standby-resume, empty for the recurring
  // 15-min check (which then uses the generic default).
  const [resumeSubtitle, setResumeSubtitle] = useState<string | undefined>(undefined)
  const [projectFilter, setProjectFilter] = useState('')
  const [widgetConfig, setWidgetConfig] = useState<FullWidgetConfig | null>(null)
  const [timer, setTimer] = useState<{ projekt: string; startedAt: number } | null>(null)
  const [nowTick, setNowTick] = useState(0)
  const [worklog, setWorklog] = useState<Record<string, number>>({})
  const [projectlog, setProjectlog] = useState<Record<string, Record<string, number>>>({})
  const [workStart, setWorkStart] = useState<number | null>(null)
  const [editWork, setEditWork] = useState<string | null>(null)
  const [showWorktime, setShowWorktime] = useState(true)
  const chatRef = useRef<ChatPanelHandle>(null)
  const lastSpaceRef = useRef(0)
  // Speaking error strip: set whenever loading or an IPC mutation fails, so a broken
  // action tells the user what/where instead of silently doing nothing.
  const [loadError, setLoadError] = useState('')
  const [dataPaths, setDataPaths] = useState<{ dataDir: string; todosPath: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const result = await window.api.loadTodos()
      setData(result)
      setLoadError('')
    } catch (err) {
      setData(prev => prev ?? null)
      setLoadError(`todos.md konnte nicht geladen werden: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [])

  // Wrap an IPC mutation so a failure surfaces as a speaking error strip and returns
  // undefined, instead of throwing into an unhandled rejection and silently no-op'ing.
  const safeApi = useCallback(async <T,>(fn: () => Promise<T>, label: string): Promise<T | undefined> => {
    try {
      const r = await fn()
      setLoadError('')
      return r
    } catch (err) {
      setLoadError(`${label} fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}`)
      return undefined
    }
  }, [])

  // ── Globaler Arbeitszeit-Timer (defined early so the keyboard handler can reference it) ──
  const todayStr = () => localToday()

  const toggleWork = useCallback(async () => {
    if (workStart === null) {
      setWorkStart(Date.now())
    } else {
      const minutes = Math.round((Date.now() - workStart) / 60000)
      setWorkStart(null)
      if (minutes > 0) {
        const r = await safeApi(() => window.api.addWorklogMinutes(todayStr(), minutes), 'Arbeitszeit buchen')
        if (r) setWorklog(r)
      }
    }
  }, [workStart, safeApi])

  // Save a manually edited "today" value. The input is the total booked minutes for today.
  // If the timer is running, restart its session clock so the edit isn't double-counted on stop.
  const saveEditWork = useCallback(async () => {
    if (editWork === null) return
    const mins = parseDuration(editWork)
    setEditWork(null)
    if (mins === null) return
    const r = await safeApi(() => window.api.setWorklogMinutes(todayStr(), mins), 'Arbeitszeit speichern')
    if (r) setWorklog(r)
    if (workStart !== null) setWorkStart(Date.now())
  }, [editWork, workStart, safeApi])

  useEffect(() => {
    load()
    window.api.loadConfig().then(cfg => {
      const full = cfg as FullWidgetConfig
      setWidgetConfig(full)
      // First-run onboarding: show the wizard until it has been completed or skipped
      // once (the `onboarded` flag is the authority, not whether tasks exist — a user
      // who already added tasks manually should not be re-onboarded).
      if (full && full.onboarded !== true) setShowOnboarding(true)
    })
    window.api.loadWorklog().then(setWorklog)
    window.api.loadProjectlog().then(setProjectlog)
    window.api.dataPaths().then(setDataPaths).catch(() => {})
    // Arbeitszeit-Timer beim Öffnen automatisch starten (ab jetzt), sofern nicht
    // schon einer läuft — so muss der Nutzer die Arbeitszeit nicht manuell starten.
    setWorkStart(prev => prev === null ? Date.now() : prev)
    // Surface a first-run bootstrap failure (couldn't create the data folder /
    // starter files) as the same speaking strip.
    window.api.bootstrapError().then(msg => { if (msg) setLoadError(msg) }).catch(() => {})
    const unsub = window.api.onTodosUpdated((d) => setData(d as ParseResult))
    return unsub
  }, [load])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Space-space (double tap within 400ms) toggles the workday timer —
      // ignored while typing in an input/textarea/select.
      if (e.key === ' ' || e.code === 'Space') {
        const el = e.target as HTMLElement | null
        const tag = el?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return
        e.preventDefault()
        const now = Date.now()
        if (now - lastSpaceRef.current < 400) {
          lastSpaceRef.current = 0
          toggleWork()
        } else {
          lastSpaceRef.current = now
        }
        return
      }
      if (!e.ctrlKey) return
      if (e.key === 'k' || e.key === 'K') {
        e.preventDefault()
        chatRef.current?.focus()
      }
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        setQuickAddMode('add')
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [toggleWork])

  const handleToggle = useCallback(async (task: Task) => {
    const result = await safeApi(
      () => task.isDone
        ? window.api.setOpen(task.number, task.section)
        : window.api.setDone(task.number, task.section),
      task.isDone ? 'Aufhaken' : 'Abhaken',
    )
    if (result) setData(result)
  }, [safeApi])

  // Pause/resume a task: On Hold ↔ Offen. Toggles based on current state.
  const handleHold = useCallback(async (task: Task) => {
    const result = task.isOnHold
      ? await window.api.setResume(task.number, task.section)
      : await window.api.setHold(task.number, task.section)
    setData(result)
  }, [])

  // ── Zeiterfassung pro Thema (nur ein Timer aktiv) ──
  // Live tick while any timer (theme or workday) runs, so elapsed displays update.
  useEffect(() => {
    if (!timer && workStart === null) return
    const id = setInterval(() => setNowTick(Date.now()), 1000)
    return () => clearInterval(id)
  }, [timer, workStart])

  // ── Tageswechsel (Mitternacht) ──
  // Ohne dies würde die Anzeige am alten Kalendertag „hängen" (today wird nur beim
  // Render neu berechnet) und ein über Mitternacht laufender Arbeitszeit-Timer die
  // gesamte Session auf den falschen (neuen) Tag buchen. Wir prüfen minütlich das
  // lokale Datum: springt es um, buchen wir einen laufenden Timer bis Mitternacht
  // auf den VORTAG und starten ihn frisch ab 00:00 für den neuen Tag → die
  // Heute-Zeit fängt korrekt wieder bei 0 an.
  const dayRef = useRef(localToday())
  useEffect(() => {
    const check = async () => {
      const now = localToday()
      if (now === dayRef.current) return
      const prevDay = dayRef.current
      dayRef.current = now
      // Mitternacht (Beginn des neuen Tages) als Schnittpunkt.
      const midnight = new Date()
      midnight.setHours(0, 0, 0, 0)
      const midnightMs = midnight.getTime()
      if (workStart !== null) {
        const minsPrev = Math.round((midnightMs - workStart) / 60000)
        if (minsPrev > 0) {
          const r = await safeApi(() => window.api.addWorklogMinutes(prevDay, minsPrev), 'Arbeitszeit buchen')
          if (r) setWorklog(r)
        }
        setWorkStart(midnightMs) // frisch ab Mitternacht für den neuen Tag
      }
      setNowTick(Date.now()) // Re-Render, damit today/todayMin frisch sind
    }
    const id = setInterval(check, 60000)
    return () => clearInterval(id)
  }, [workStart, safeApi])

  // Book the running session's minutes onto the theme's Zeit hint.
  const bookTimer = useCallback(async (t: { projekt: string; startedAt: number }) => {
    const minutes = Math.round((Date.now() - t.startedAt) / 60000)
    if (minutes <= 0) return
    const thema = data?.themen.find(th => th.projekt === t.projekt)
    const current = parseZeitMinutes(thema?.hints ?? [])
    const newHints = setZeitHint(thema?.hints ?? [], current + minutes)
    const result = await safeApi(() => window.api.setThemaHints(t.projekt, newHints), 'Zeit buchen')
    if (result) setData(result)
    // Zusätzlich pro Tag+Projekt buchen (Datenquelle für den Monatsreport).
    const pl = await safeApi(() => window.api.addProjectlogMinutes(localToday(), t.projekt, minutes), 'Projektzeit buchen')
    if (pl) setProjectlog(pl)
  }, [data, safeApi])

  const startTimer = useCallback(async (projekt: string) => {
    if (timer) {
      if (timer.projekt === projekt) { await bookTimer(timer); setTimer(null); return } // toggle off
      await bookTimer(timer) // stop the other one first
    }
    setTimer({ projekt, startedAt: Date.now() })
  }, [timer, bookTimer])

  // Reset a theme's booked time to zero (drops the Zeit hint), discarding any running session.
  const resetTimer = useCallback(async (projekt: string) => {
    if (timer?.projekt === projekt) setTimer(null)
    const thema = data?.themen.find(th => th.projekt === projekt)
    const newHints = setZeitHint(thema?.hints ?? [], 0)
    const result = await window.api.setThemaHints(projekt, newHints)
    setData(result)
  }, [timer, data])

  // Create an Outlook calendar blocker for a theme: ends now, starts `booked`
  // minutes ago, titled after the theme, described with today's done tasks.
  const createBlocker = useCallback(async (projekt: string) => {
    const thema = data?.themen.find(th => th.projekt === projekt)
    if (!thema) return
    const booked = parseZeitMinutes(thema.hints)
    if (booked <= 0) return

    const end = new Date()
    const start = new Date(end.getTime() - booked * 60000)
    // Local wall-clock ISO without Z/offset — Graph interprets it against timeZone.
    const toLocalISO = (d: Date) =>
      `${localToday(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

    const done = thema.tasks.filter(t => t.isDoneToday)
    const bodyText = done.length
      ? done.map(t => `- ${t.text}`).join('\n')
      : '(keine heute erledigten Aufgaben)'

    const res = await window.api.createCalendarBlocker({
      subject: thema.thema,
      bodyText,
      startISO: toLocalISO(start),
      endISO: toLocalISO(end),
      timeZone,
    })
    // Der Blocker hat die gebuchte Zeit im Kalender festgehalten → Themen-Timer
    // auf 0 zurücksetzen (stoppt auch einen laufenden Timer, löscht den Zeit-Hint),
    // damit die nächste Session frisch bei 0 startet.
    if (res?.ok) await resetTimer(projekt)
    return res
  }, [data, resetTimer])

  // Book the running timer(s) before the window closes.
  const handleClose = useCallback(async () => {
    if (timer) await bookTimer(timer)
    if (workStart !== null) {
      const minutes = Math.round((Date.now() - workStart) / 60000)
      if (minutes > 0) await window.api.addWorklogMinutes(todayStr(), minutes)
    }
    window.api.closeWindow()
  }, [timer, bookTimer, workStart])

  // Auto-Stopp bei Standby: kurz bevor der PC einschläft, laufende Timer buchen
  // und nullen — sonst geht die Session-Zeit verloren, wenn der Prozess suspendiert
  // (und der Renderer beim Aufwachen ggf. neu geladen) wird. Zeit wird bis zum
  // Einschlafen gebucht (echte Buchungslogik wie beim Schließen/Umschalten).
  useEffect(() => {
    return window.api.onPowerSuspend(async () => {
      if (timer) { await bookTimer(timer); setTimer(null) }
      if (workStart !== null) {
        const minutes = Math.round((Date.now() - workStart) / 60000)
        setWorkStart(null)
        if (minutes > 0) setWorklog(await window.api.addWorklogMinutes(todayStr(), minutes))
      }
    })
  }, [timer, bookTimer, workStart])

  // Auto-Resume nach Standby: beim Aufwachen den Arbeitszeit-Timer automatisch neu
  // starten (ab jetzt — die Standby-Dauer zählt NICHT als Arbeitszeit, da sie beim
  // Suspend bereits gebucht und der Timer genullt wurde), kurz benachrichtigen und
  // ein Popup öffnen, damit der Nutzer das aktive Thema wählt (startet/führt den
  // Themen-Timer fort). Dependency bewusst leer + funktionales setWorkStart, damit
  // der Listener nur EINMAL registriert wird — sonst würde jede workStart-Änderung
  // ihn neu registrieren und ein gerade geöffnetes Popup könnte sofort wieder
  // geschlossen wirken (Windows feuert 'resume' zudem teils mehrfach).
  // Öffnet das Themen-Popup UND holt das Widget selbst groß/zentriert/on-top nach
  // vorne (nicht nur das In-Fenster-Overlay), damit die Abfrage unübersehbar ist.
  // Entklappt zuvor ein eingeklapptes Fenster. Als Ref gespiegelt, damit der
  // Resume-Effekt seine leere Dependency behalten kann (kein Stale-Closure).
  const openResumePrompt = useCallback((subtitle: string | undefined) => {
    setResumeSubtitle(subtitle)
    setCollapsed(false)
    window.api.collapse(false)
    window.api.focusForPrompt()
    setResumePrompt(true)
  }, [])
  const openResumePromptRef = useRef(openResumePrompt)
  useEffect(() => { openResumePromptRef.current = openResumePrompt }, [openResumePrompt])

  // Schließt das Popup und stellt die vorherige Fensterlage/-größe wieder her.
  const closeResumePrompt = useCallback(() => {
    setResumePrompt(false)
    window.api.restoreAfterPrompt()
  }, [])

  useEffect(() => {
    return window.api.onPowerResume(() => {
      setWorkStart(prev => prev === null ? Date.now() : prev)
      setResumeNotice('Arbeitszeit-Timer läuft wieder')
      openResumePromptRef.current('Willkommen zurück — der Arbeitszeit-Timer läuft wieder. Wähle ein Thema, um die Zeiterfassung fortzusetzen.')
    })
  }, [])

  // Benachrichtigung nach ~5 s automatisch ausblenden.
  useEffect(() => {
    if (!resumeNotice) return
    const id = setTimeout(() => setResumeNotice(''), 5000)
    return () => clearTimeout(id)
  }, [resumeNotice])

  // Regelmäßige Themen-Abfrage: solange KEIN Projekt-Timer läuft, alle 15 Minuten
  // das Themen-Popup öffnen, damit der Nutzer erfasst, woran er arbeitet. Sobald ein
  // Timer läuft, ruht der Zyklus (der Effekt räumt sein Intervall wegen `timer` in
  // den Dependencies) und startet erst wieder, wenn der Timer stoppt/pausiert.
  useEffect(() => {
    if (timer) return
    const id = setInterval(() => { openResumePromptRef.current(undefined) }, 15 * 60 * 1000)
    return () => clearInterval(id)
  }, [timer])

  const handleSaveHints = useCallback(async (task: Task, hints: string[]) => {
    const result = await safeApi(() => window.api.setHints(task.number, task.section, hints), 'Hinweise speichern')
    if (result) setData(result)
  }, [safeApi])

  // Per-task Edit button: open QuickAddPopup in edit mode, preloaded with this task.
  const handleEditTask = useCallback((task: Task) => {
    setEditTaskNum(task.number)
    setQuickAddMode('edit')
  }, [])

  const handleCollapse = () => {
    const next = !collapsed
    setCollapsed(next)
    window.api.collapse(next)
  }

  const openHeute    = data?.heute.filter(t => !t.isDone && !t.isOnHold).length ?? 0
  const openDueToday = data?.dueToday.filter(t => !t.isDone && !t.isOnHold).length ?? 0
  const openOverdue  = data?.overdue.filter(t => !t.isDone && !t.isOnHold).length ?? 0
  const doneCount    = data?.doneToday.length ?? 0
  const totalToday   = openHeute + openDueToday + openOverdue + doneCount
  const progress     = totalToday > 0 ? (doneCount / totalToday) * 100 : 0

  // Data loaded, but there's nothing to show anywhere → first-run/empty state.
  const isEmpty = !!data && data.themen.length === 0 &&
    data.heute.length === 0 && data.dueToday.length === 0 && data.overdue.length === 0 &&
    data.dueThisWeek.length === 0 && data.noDueDate.length === 0 && data.onHold.length === 0 &&
    data.doneToday.length === 0

  // Worked-time display: booked minutes + the currently running session.
  const today = localToday()
  const runningMin = workStart !== null ? Math.round((Date.now() - workStart) / 60000) : 0
  const todayMin = (worklog[today] ?? 0) + runningMin
  const weekMin = weekMinutes(worklog, today) + runningMin
  const overTarget = weekMin > WEEK_TARGET_MIN

  // Kumulative Überstunden über alle erfassten Tage. Der laufende Timer wird auf
  // den heutigen Wert draufgerechnet, damit ein noch nicht gebuchter Tag korrekt
  // als erfasster Tag zählt (inkl. seines 8h-Solls).
  const overtimeMin = overtimeMinutes({ ...worklog, [today]: todayMin })
  const overtimeNeg = overtimeMin < 0

  // Project filter: a task matches if its section OR its (Heute) project equals the filter.
  const matchesFilter = (t: Task) =>
    !projectFilter || t.section === projectFilter || t.project === projectFilter
  const f = (list?: Task[]) => (list ?? []).filter(matchesFilter)

  // Direct parent of a subtask (e.g. 226.2.16 for 226.2.16.1), looked up in allTasks.
  const parentOf = (t: Task): Task | null => {
    const idx = t.number.lastIndexOf('.')
    if (idx < 0) return null
    return data?.allTasks[t.number.slice(0, idx)] ?? null
  }

  // Parent to render above a task in a list: only when it differs from the previous
  // row's parent, so a run of siblings (e.g. 235.1.1–235.1.7) shows the parent once.
  const parentToShow = (list: Task[], i: number): Task | null => {
    const p = parentOf(list[i])
    if (!p) return null
    const prevParent = i > 0 ? parentOf(list[i - 1]) : null
    return prevParent?.number === p.number ? null : p
  }

  return (
    <div className="widget">
      {/* Header */}
      <div className="widget-header">
        <span className="widget-title">Today's ToDos</span>
        <div className="header-actions">
          {!collapsed && data && data.themen.length > 0 && (
            <select
              className="project-filter"
              value={projectFilter}
              onChange={e => setProjectFilter(e.target.value)}
              title="Nach Projekt filtern"
            >
              <option value="">Alle</option>
              {Array.from(new Set(data.themen.map(t => t.projekt))).map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          )}
          {!collapsed && (
            <button
              className={`btn-icon ${showWorktime ? 'active' : ''}`}
              onClick={() => setShowWorktime(v => !v)}
              title="Zeiterfassung ein-/ausblenden"
            >⏱</button>
          )}
          {!collapsed && (
            <button className="btn-icon" onClick={() => setShowSettings(true)} title="Einstellungen">⚙</button>
          )}
          <button className="btn-icon" onClick={handleCollapse} title="Minimieren">_</button>
          <button className="btn-icon" onClick={handleClose} title="Schließen">✕</button>
        </div>
      </div>

      {/* Arbeitszeit-Streifen */}
      {!collapsed && showWorktime && (
        <div className="worktime-bar">
          <button
            className={`worktime-btn ${workStart !== null ? 'running' : ''}`}
            onClick={toggleWork}
            title={workStart !== null ? 'Arbeitszeit stoppen' : 'Arbeitszeit starten'}
          >{workStart !== null ? '⏸' : '▶'}</button>
          {editWork !== null ? (
            <span className="worktime-today">
              Heute{' '}
              <input
                className="worktime-edit"
                autoFocus
                value={editWork}
                onChange={e => setEditWork(e.target.value)}
                onBlur={saveEditWork}
                onKeyDown={e => {
                  if (e.key === 'Enter') saveEditWork()
                  if (e.key === 'Escape') setEditWork(null)
                }}
                placeholder="z.B. 7:20"
              />
            </span>
          ) : (
            <span
              className="worktime-today editable"
              onClick={() => setEditWork(formatHM(todayMin))}
              title="Klicken zum Anpassen"
            >Heute {formatHM(todayMin)}</span>
          )}
          <span className="worktime-sep">·</span>
          <span className={`worktime-week ${overTarget ? 'over' : ''}`}>
            Woche {formatHM(weekMin)}/40h ({formatSaldo(weekMin)})
          </span>
          <span className="worktime-sep">·</span>
          <span
            className={`worktime-overtime ${overtimeNeg ? 'neg' : 'pos'}`}
            onClick={() => setShowReport(true)}
            title="Überstunden gesamt (Ist − 8h je erfasstem Tag) — klicken für Monatsreport"
          >
            Saldo {formatOvertime(overtimeMin)}
          </span>
        </div>
      )}

      {/* Add Task Bar — three segments */}
      {!collapsed && (
        <>
          <div className="quickbar">
            <button
              className={`quickbar-seg ${quickAddMode === 'add' ? 'active' : ''}`}
              onClick={() => setQuickAddMode(m => m === 'add' ? null : 'add')}
            >+ Hinzufügen</button>
            <button
              className={`quickbar-seg ${quickAddMode === 'edit' ? 'active' : ''}`}
              onClick={() => setQuickAddMode(m => m === 'edit' ? null : 'edit')}
            >✏️ Ändern</button>
            <button
              className={`quickbar-seg delete ${quickAddMode === 'delete' ? 'active' : ''}`}
              onClick={() => setQuickAddMode(m => m === 'delete' ? null : 'delete')}
            >✕ Löschen</button>
          </div>
          {quickAddMode && data && (
            <QuickAddPopup
              themen={data.themen}
              allTasks={data.allTasks}
              mode={quickAddMode}
              initialEditNum={editTaskNum}
              onResult={d => { setData(d); setQuickAddMode(null); setEditTaskNum(undefined) }}
              onClose={() => { setQuickAddMode(null); setEditTaskNum(undefined) }}
            />
          )}
        </>
      )}

      {/* Progress */}
      {!collapsed && totalToday > 0 && (
        <>
          <div className="progress-bar-wrap">
            <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="progress-label">{doneCount}/{totalToday} erledigt</div>
        </>
      )}

      {/* Speaking error strip: load or IPC failure */}
      {!collapsed && loadError && (
        <div className="load-error" title={dataPaths?.todosPath}>
          ⚠ {loadError}
          {dataPaths && <span className="load-error-path"> · {dataPaths.todosPath}</span>}
          <button className="load-error-retry" onClick={() => load()}>↻ Neu laden</button>
        </div>
      )}

      {/* Positive notice strip (e.g. workday timer resumed after standby) */}
      {!collapsed && resumeNotice && (
        <div className="resume-notice">✓ {resumeNotice}</div>
      )}

      {!collapsed && (
        <>
          <div className="widget-content">
            {/* Empty / first-run state */}
            {isEmpty && !loadError && (
              <div className="empty-state">
                <div className="empty-state-title">Noch keine Aufgaben</div>
                <div className="empty-state-hint">
                  Öffne ⚙ um Themen &amp; Ziele anzulegen, oder ＋ zum Hinzufügen einer Aufgabe.
                </div>
                <button className="empty-state-cta" onClick={() => setShowOnboarding(true)}>
                  🚀 Einrichtung starten
                </button>
              </div>
            )}
            {/* Themen */}
            {data && data.themen.length > 0 && (
              <ThemenPanel
                themen={data.themen}
                onToggle={handleToggle}
                onSaveHints={handleSaveHints}
                onEditTask={handleEditTask}
                onThemenUpdate={setData}
                activeTimer={timer}
                onToggleTimer={startTimer}
                onResetTimer={resetTimer}
                onCreateBlocker={createBlocker}
              />
            )}

            {/* Overdue */}
            {(() => { const list = f(data?.overdue); return list.length > 0 && (
              <>
                <div className="section-header overdue">⚠ Überfällig ({list.length})</div>
                {list.map((t, i) => (
                  <TaskRow key={t.number} task={t} parent={parentToShow(list, i)} onToggle={handleToggle} onHold={handleHold} onSaveHints={handleSaveHints} showDueBadge />
                ))}
              </>
            )})()}

            {/* Heute */}
            {(() => { const list = f(data?.heute); return list.length > 0 && (
              <>
                <div className="section-header heute">Heute</div>
                {list.map((t, i) => (
                  <TaskRow key={t.number + t.section} task={t} parent={parentToShow(list, i)} onToggle={handleToggle} onHold={handleHold} onSaveHints={handleSaveHints} showProject />
                ))}
              </>
            )})()}

            {/* Due Today */}
            {(() => { const list = f(data?.dueToday); return list.length > 0 && (
              <>
                <div className="section-header due-today">Fällig heute</div>
                {list.map((t, i) => (
                  <TaskRow key={t.number} task={t} parent={parentToShow(list, i)} onToggle={handleToggle} onHold={handleHold} onSaveHints={handleSaveHints} showDueBadge />
                ))}
              </>
            )})()}

            {/* On Hold */}
            {(() => { const list = f(data?.onHold); return list.length > 0 && (
              <>
                <div className="section-header on-hold">⏸ On Hold ({list.length})</div>
                {list.map((t, i) => (
                  <TaskRow key={t.number} task={t} parent={parentToShow(list, i)} onToggle={handleToggle} onHold={handleHold} onSaveHints={handleSaveHints} showDueBadge showProject />
                ))}
              </>
            )})()}

            {/* Due This Week */}
            {(() => { const list = f(data?.dueThisWeek); return list.length > 0 && (
              <>
                <div className="section-header due-week">Diese Woche fällig</div>
                {list.map((t, i) => (
                  <TaskRow key={t.number} task={t} parent={parentToShow(list, i)} onToggle={handleToggle} onHold={handleHold} onSaveHints={handleSaveHints} showDueBadge />
                ))}
              </>
            )})()}

            {/* Done Today */}
            {(() => { const list = f(data?.doneToday); return list.length > 0 && (
              <>
                <div className="section-header done">✓ Heute erledigt</div>
                {list.map((t, i) => (
                  <TaskRow key={t.number} task={t} parent={parentToShow(list, i)} onToggle={handleToggle} onSaveHints={handleSaveHints} />
                ))}
              </>
            )})()}

            {/* No Due Date */}
            {(() => { const list = f(data?.noDueDate); return list.length > 0 && (
              <>
                <div className="section-header no-due" onClick={() => setNoDueDateOpen(o => !o)}>
                  {noDueDateOpen ? '▾' : '▸'} Kein Datum ({list.length})
                </div>
                {noDueDateOpen && list.map((t, i) => (
                  <TaskRow key={t.number} task={t} parent={parentToShow(list, i)} onToggle={handleToggle} onHold={handleHold} onSaveHints={handleSaveHints} />
                ))}
              </>
            )})()}
          </div>

          <ChatPanel ref={chatRef} onResult={setData} />
        </>
      )}

      {/* Settings Panel */}
      {showSettings && widgetConfig && data && (
        <SettingsPanel
          themen={data.themen}
          config={widgetConfig}
          onSave={async (cfg) => {
            await window.api.saveConfig(cfg)
            setWidgetConfig(cfg)
            setShowSettings(false)
          }}
          onClose={() => setShowSettings(false)}
          onThemenUpdate={(newData) => setData(newData)}
        />
      )}

      {/* Monatsreport */}
      {showReport && (
        <MonatsreportPanel
          worklog={worklog}
          projectlog={projectlog}
          onClose={() => setShowReport(false)}
        />
      )}

      {/* Onboarding-Wizard (Erststart oder manuell über die Empty-State-Karte) */}
      {showOnboarding && widgetConfig && data && (
        <OnboardingWizard
          themen={data.themen}
          config={widgetConfig}
          dataPaths={dataPaths}
          onDataUpdate={setData}
          safeApi={safeApi}
          onComplete={async (cfg) => {
            await safeApi(() => window.api.saveConfig(cfg), 'Einrichtung speichern')
            setWidgetConfig(cfg)
            setShowOnboarding(false)
          }}
          onClose={async () => {
            // Skipping still marks onboarded so the wizard doesn't reappear on every start.
            const cfg = { ...widgetConfig, onboarded: true }
            await safeApi(() => window.api.saveConfig(cfg), 'Einrichtung speichern')
            setWidgetConfig(cfg)
            setShowOnboarding(false)
          }}
        />
      )}

      {/* Themen-Auswahl nach dem Aufwachen aus Standby */}
      {resumePrompt && (
        <ResumePopup
          themen={data?.themen ?? []}
          activeProjekt={timer?.projekt ?? null}
          subtitle={resumeSubtitle}
          onSelect={async (projekt) => { await startTimer(projekt); closeResumePrompt() }}
          onClose={() => closeResumePrompt()}
        />
      )}
    </div>
  )
}
