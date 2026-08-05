import React, { useEffect, useState, useCallback, useRef } from 'react'
import type { ParseResult, Task } from '../shared/types'
import TaskRow from './components/TaskRow'
import ChatPanel from './components/ChatPanel'
import ThemenPanel from './components/ThemenPanel'

declare global {
  interface Window {
    api: {
      loadTodos: () => Promise<ParseResult>
      setDone: (num: string, section: string) => Promise<ParseResult>
      setOpen: (num: string, section: string) => Promise<ParseResult>
      setHints: (num: string, section: string, hints: string[]) => Promise<ParseResult>
      addTask: (text: string) => Promise<ParseResult>
      loadConfig: () => Promise<unknown>
      saveConfig: (cfg: unknown) => Promise<void>
      sendClaude: (msg: string) => Promise<{ message: string; data: ParseResult }>
      closeWindow: () => void
      collapse: (v: boolean) => void
      onTodosUpdated: (cb: (data: unknown) => void) => () => void
    }
  }
}

export default function App() {
  const [data, setData] = useState<ParseResult | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [noDueDateOpen, setNoDueDateOpen] = useState(false)
  const [quickAdd, setQuickAdd] = useState('')

  const load = useCallback(async () => {
    const result = await window.api.loadTodos()
    setData(result)
  }, [])

  useEffect(() => {
    load()
    const unsub = window.api.onTodosUpdated((d) => setData(d as ParseResult))
    return unsub
  }, [load])

  const handleToggle = useCallback(async (task: Task) => {
    const result = task.isDone
      ? await window.api.setOpen(task.number, task.section)
      : await window.api.setDone(task.number, task.section)
    setData(result)
  }, [])

  const handleSaveHints = useCallback(async (task: Task, hints: string[]) => {
    const result = await window.api.setHints(task.number, task.section, hints)
    setData(result)
  }, [])

  const handleCollapse = () => {
    const next = !collapsed
    setCollapsed(next)
    window.api.collapse(next)
  }

  const handleQuickAdd = async (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' || !quickAdd.trim()) return
    const result = await window.api.addTask(quickAdd.trim())
    setData(result)
    setQuickAdd('')
    await load()
  }

  const openHeute   = data?.heute.filter(t => !t.isDone).length ?? 0
  const openDueToday = data?.dueToday.filter(t => !t.isDone).length ?? 0
  const openOverdue  = data?.overdue.filter(t => !t.isDone).length ?? 0
  const doneCount    = data?.doneToday.length ?? 0
  const totalToday   = openHeute + openDueToday + openOverdue + doneCount
  const progress     = totalToday > 0 ? (doneCount / totalToday) * 100 : 0

  return (
    <div className="widget">
      {/* Header */}
      <div className="widget-header">
        <span className="widget-title">Today's ToDos</span>
        <div className="header-actions">
          <button className="btn-icon" onClick={handleCollapse} title="Minimieren">_</button>
          <button className="btn-icon" onClick={() => window.api.closeWindow()} title="Schließen">✕</button>
        </div>
      </div>

      {/* Progress */}
      {!collapsed && totalToday > 0 && (
        <>
          <div className="progress-bar-wrap">
            <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="progress-label">{doneCount}/{totalToday} erledigt</div>
        </>
      )}

      {!collapsed && (
        <>
          {/* Quick Add */}
          <div className="quick-add-row">
            <input
              className="quick-add-input"
              placeholder="+ Neue Aufgabe (Enter)"
              value={quickAdd}
              onChange={e => setQuickAdd(e.target.value)}
              onKeyDown={handleQuickAdd}
            />
          </div>

          <div className="widget-content">
            {/* Themen */}
            {data && data.themen.length > 0 && (
              <ThemenPanel themen={data.themen} onToggle={handleToggle} />
            )}

            {/* Overdue */}
            {data && data.overdue.length > 0 && (
              <>
                <div className="section-header overdue">⚠ Überfällig ({data.overdue.length})</div>
                {data.overdue.map(t => (
                  <TaskRow key={t.number} task={t} onToggle={handleToggle} onSaveHints={handleSaveHints} showDueBadge />
                ))}
              </>
            )}

            {/* Heute */}
            {data && data.heute.length > 0 && (
              <>
                <div className="section-header heute">Heute</div>
                {data.heute.map(t => (
                  <TaskRow key={t.number + t.section} task={t} onToggle={handleToggle} onSaveHints={handleSaveHints} showProject />
                ))}
              </>
            )}

            {/* Due Today */}
            {data && data.dueToday.length > 0 && (
              <>
                <div className="section-header due-today">Fällig heute</div>
                {data.dueToday.map(t => (
                  <TaskRow key={t.number} task={t} onToggle={handleToggle} onSaveHints={handleSaveHints} showDueBadge />
                ))}
              </>
            )}

            {/* Due This Week */}
            {data && data.dueThisWeek.length > 0 && (
              <>
                <div className="section-header due-week">Diese Woche fällig</div>
                {data.dueThisWeek.map(t => (
                  <TaskRow key={t.number} task={t} onToggle={handleToggle} onSaveHints={handleSaveHints} showDueBadge />
                ))}
              </>
            )}

            {/* Done Today */}
            {data && data.doneToday.length > 0 && (
              <>
                <div className="section-header done">✓ Heute erledigt</div>
                {data.doneToday.map(t => (
                  <TaskRow key={t.number} task={t} onToggle={handleToggle} onSaveHints={handleSaveHints} />
                ))}
              </>
            )}

            {/* No Due Date */}
            {data && data.noDueDate.length > 0 && (
              <>
                <div className="section-header no-due" onClick={() => setNoDueDateOpen(o => !o)}>
                  {noDueDateOpen ? '▾' : '▸'} Kein Datum ({data.noDueDate.length})
                </div>
                {noDueDateOpen && data.noDueDate.map(t => (
                  <TaskRow key={t.number} task={t} onToggle={handleToggle} onSaveHints={handleSaveHints} />
                ))}
              </>
            )}
          </div>

          <ChatPanel onResult={setData} />
        </>
      )}
    </div>
  )
}
