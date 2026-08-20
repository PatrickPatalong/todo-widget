import React, { useState, useEffect } from 'react'
import type { Thema, Task, ParseResult } from '../../shared/types'
import HintPopup from './HintPopup'
import { findInterval, intervalProgress, intervalDayInfo } from '../lib/interval'
import { parseZeitMinutes, formatMinutes, formatElapsed } from '../lib/timer'
import { localToday } from '../lib/date'

const TODAY = localToday()

function IntervalBar({ start, end }: { start: string; end: string }) {
  const progress = intervalProgress(start, end, TODAY)
  if (progress === null) return null
  const { day, total } = intervalDayInfo(start, end, TODAY)
  return (
    <span
      className="interval-bar"
      title={`${start} – ${end} (Tag ${day}/${total})`}
    >
      <span className="interval-marker" style={{ left: `${progress * 100}%` }} />
    </span>
  )
}

interface Props {
  themen: Thema[]
  onToggle: (task: Task) => void
  onSaveHints?: (task: Task, hints: string[]) => void
  onEditTask?: (task: Task) => void
  onThemenUpdate?: (data: ParseResult) => void
  activeTimer?: { projekt: string; startedAt: number } | null
  onToggleTimer?: (projekt: string) => void
  onResetTimer?: (projekt: string) => void
  onCreateBlocker?: (projekt: string) => Promise<{ ok: boolean; error?: string; webLink?: string } | undefined>
}

function taskSortKey(num: string): number {
  const parts = num.split('.')
  let key = 0, multiplier = 1_000_000
  for (const p of parts) {
    key += (parseInt(p, 10) || 0) * multiplier
    multiplier = Math.max(1, Math.floor(multiplier / 1000))
  }
  return key
}

// All descendants of a task (children, grandchildren, ...) — everything nested under its number.
function descendants(task: Task, tasks: Task[]): Task[] {
  return tasks.filter(t => t.number.startsWith(task.number + '.'))
}

function TaskTree({ tasks, depth = 0, onToggle, onSaveHints, onEditTask }: { tasks: Task[]; depth?: number; onToggle: (t: Task) => void; onSaveHints?: (t: Task, hints: string[]) => void; onEditTask?: (t: Task) => void }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [doneOpen, setDoneOpen] = useState(false)

  const roots = tasks
    .filter(t => (t.number.match(/\./g) || []).length === depth)
    .sort((a, b) => taskSortKey(a.number) - taskSortKey(b.number))

  const openRoots = roots.filter(t => !t.isDone)
  const doneRoots = roots.filter(t => t.isDone)

  const renderTask = (task: Task) => {
    const children = tasks.filter(t => {
      const parts = t.number.split('.')
      const parentParts = task.number.split('.')
      return parts.length === parentParts.length + 1 &&
        t.number.startsWith(task.number + '.')
    })
    const hasChildren = children.length > 0
    const isExpanded = expanded.has(task.number)

    // A parent may not be marked done while any descendant is still open.
    const hasOpenDescendant = descendants(task, tasks).some(t => !t.isDone)
    const blockDone = !task.isDone && hasOpenDescendant

    return (
      <div key={task.number} className="themen-task-group">
        <div className="themen-task-row" style={{ paddingLeft: depth * 12 }}>
          {hasChildren ? (
            <span
              className="themen-arrow"
              onClick={() => setExpanded(prev => {
                const next = new Set(prev)
                next.has(task.number) ? next.delete(task.number) : next.add(task.number)
                return next
              })}
            >
              {isExpanded ? '▾' : '▸'}
            </span>
          ) : (
            <span className="themen-bullet">•</span>
          )}
          <input
            type="checkbox"
            className="task-checkbox"
            checked={task.isDone}
            disabled={blockDone}
            title={blockDone ? 'Erst alle Unteraufgaben erledigen' : undefined}
            onChange={() => onToggle(task)}
          />
          <span className={`themen-task-text ${task.isDone ? 'done' : ''} ${task.isOnHold ? 'on-hold' : ''}`}>
            #{task.number} {task.text}
          </span>
          {task.isOnHold && <span className="task-badge hold">⏸ On Hold</span>}
          {(() => {
            const iv = findInterval(task.hints)
            return iv ? <IntervalBar start={iv.start} end={iv.end} /> : null
          })()}
          {onEditTask && (
            <button
              className="edit-btn"
              title="Aufgabe ändern"
              onClick={() => onEditTask(task)}
            >✏️</button>
          )}
          <HintPopup task={task} onSave={hints => onSaveHints?.(task, hints)} />
        </div>
        {hasChildren && isExpanded && (
          <TaskTree tasks={descendants(task, tasks)} depth={depth + 1} onToggle={onToggle} onSaveHints={onSaveHints} onEditTask={onEditTask} />
        )}
      </div>
    )
  }

  return (
    <>
      {openRoots.map(renderTask)}
      {doneRoots.length > 0 && (
        <div className="themen-done-group">
          <div
            className="themen-task-row themen-done-toggle"
            style={{ paddingLeft: depth * 12 }}
            onClick={() => setDoneOpen(o => !o)}
          >
            <span className="themen-arrow">{doneOpen ? '▾' : '▸'}</span>
            <span className="themen-done-label">✓ Erledigt ({doneRoots.length})</span>
          </div>
          {doneOpen && doneRoots.map(renderTask)}
        </div>
      )}
    </>
  )
}

export default function ThemenPanel({ themen, onToggle, onSaveHints, onEditTask, onThemenUpdate, activeTimer, onToggleTimer, onResetTimer, onCreateBlocker }: Props) {
  const [open, setOpen] = useState(false)
  const [activeThema, setActiveThema] = useState<string | null>(null)
  const [calBusy, setCalBusy] = useState(false)
  const [calMsg, setCalMsg] = useState('')
  const [tokenInput, setTokenInput] = useState<string | null>(null)

  // Surface the device-code login prompt pushed from the main process. The main
  // process already opened the login page and copied the code to the clipboard,
  // so the user only needs to paste it (Ctrl+V).
  useEffect(() => window.api.onDeviceCode(info =>
    setCalMsg(`Anmeldeseite geöffnet — Code ${info.userCode} ist kopiert, mit Strg+V einfügen.`)
  ), [])

  const active = themen.find(t => t.thema === activeThema)

  return (
    <div className="themen-panel">
      <div className="themen-toggle" onClick={() => setOpen(o => !o)}>
        <span className="themen-toggle-arrow">{open ? '▾' : '▸'}</span>
        <span className="themen-toggle-label">THEMEN</span>
        <span className="themen-toggle-counts">
          {themen.map(t => (
            <span
              key={t.thema}
              className={`themen-chip ${activeThema === t.thema ? 'active' : ''}`}
              onClick={e => {
                e.stopPropagation()
                setActiveThema(prev => prev === t.thema ? null : t.thema)
                setOpen(true)
              }}
            >
              {t.thema} {t.openCount > 0 && <span className="themen-chip-count">{t.openCount}</span>}
            </span>
          ))}
        </span>
      </div>

      {open && active && (
        <div className="themen-task-list">
          <div className="themen-task-list-header">
            <span>{active.thema}</span>
            {onToggleTimer && (() => {
              const running = activeTimer?.projekt === active.projekt
              const booked = parseZeitMinutes(active.hints)
              return (
                <span className="themen-timer">
                  <button
                    className={`themen-timer-btn ${running ? 'running' : ''}`}
                    onClick={() => onToggleTimer(active.projekt)}
                    title={running ? 'Timer stoppen & buchen' : 'Timer starten'}
                  >{running ? '⏸' : booked > 0 ? '▶' : '⏱'}</button>
                  {running && activeTimer && (
                    <span className="themen-timer-elapsed">{formatElapsed(Date.now() - activeTimer.startedAt)}</span>
                  )}
                  {booked > 0 && <span className="themen-timer-booked">{formatMinutes(booked)}</span>}
                  {booked > 0 && onResetTimer && (
                    <button
                      className="themen-timer-reset"
                      onClick={() => onResetTimer(active.projekt)}
                      title="Gebuchte Zeit auf 0 setzen"
                    >↺</button>
                  )}
                  {onCreateBlocker && (
                    <button
                      className="themen-cal-btn"
                      disabled={calBusy || booked <= 0}
                      title={booked > 0 ? 'Outlook-Blocker anlegen (Dauer = gebuchte Zeit, endet jetzt)' : 'Keine gebuchte Zeit — nichts zu blocken'}
                      onClick={async () => {
                        setCalBusy(true); setCalMsg('Blocker wird erstellt…')
                        const r = await onCreateBlocker(active.projekt)
                        setCalBusy(false)
                        if (r?.ok) { setCalMsg('✓ Blocker angelegt'); setTokenInput(null) }
                        else {
                          setCalMsg(`Fehler: ${r?.error ?? 'unbekannt'}`)
                          // Device flow blocked / manual token expired → offer paste fallback.
                          if (/MANUAL_TOKEN_EXPIRED|Device|device|token/i.test(r?.error ?? '')) setTokenInput('')
                        }
                      }}
                    >📅</button>
                  )}
                </span>
              )
            })()}
            <HintPopup
              task={{ number: '', text: active.thema, status: '', section: active.projekt,
                      project: active.projekt, isDone: false, isDoneToday: false, isOnHold: false,
                      doneDate: '', dueDate: '', hints: active.hints }}
              openUp
              onSave={async hints => { const d = await window.api.setThemaHints(active.projekt, hints); onThemenUpdate?.(d) }}
            />
          </div>
          {calMsg && <div className="themen-cal-status">{calMsg}</div>}
          {tokenInput !== null && (
            <div className="themen-cal-token">
              <input
                className="themen-cal-token-input"
                autoFocus
                value={tokenInput}
                placeholder="Graph-Access-Token einfügen…"
                onChange={e => setTokenInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape') setTokenInput(null) }}
              />
              <button
                className="themen-cal-token-save"
                disabled={!tokenInput.trim()}
                onClick={async () => {
                  const res = await window.api.setManualToken(tokenInput.trim())
                  if (res.ok) {
                    setCalMsg('Token gespeichert — 📅 erneut klicken')
                    setTokenInput(null)
                  } else {
                    setCalMsg(`Fehler: ${res.error ?? 'unbekannt'}`)
                  }
                }}
              >OK</button>
            </div>
          )}
          <TaskTree tasks={active.tasks} onToggle={onToggle} onSaveHints={onSaveHints} onEditTask={onEditTask} />
        </div>
      )}
    </div>
  )
}
