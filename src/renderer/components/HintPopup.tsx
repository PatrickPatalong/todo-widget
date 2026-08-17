import React, { useState, useRef, useEffect } from 'react'
import type { Task } from '../../shared/types'

const HINT_TYPES = ['TaskType', 'Budgethinweis', 'Projektplanung', 'Zeitraum']

interface Props {
  task: Task
  onSave: (hints: string[]) => void
  // Open the popup upward (anchored to the button's bottom) instead of downward.
  // Used for the top-level "Über-Theme" ⓘ, which sits at the very top of the
  // scrolling .themen-task-list — a downward popup would be clipped by that
  // container's overflow. Growing upward keeps it fully visible.
  openUp?: boolean
}

function parseHint(hint: string): { type: string; text: string } {
  const idx = hint.indexOf(':')
  if (idx > 0) return { type: hint.slice(0, idx).trim(), text: hint.slice(idx + 1).trim() }
  return { type: HINT_TYPES[0], text: hint.trim() }
}

// A Zeitraum hint stores its value as "YYYY-MM-DD - YYYY-MM-DD" in row.text.
function parseInterval(text: string): { von: string; bis: string } {
  const m = text.match(/(\d{4}-\d{2}-\d{2})?\s*-\s*(\d{4}-\d{2}-\d{2})?/)
  return { von: m?.[1] ?? '', bis: m?.[2] ?? '' }
}
function formatInterval(von: string, bis: string): string {
  return `${von} - ${bis}`
}

export default function HintPopup({ task, onSave, openUp }: Props) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [rows, setRows] = useState<{ id: number; type: string; text: string }[]>([])
  const nextId = useRef(0)
  const popupRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  // For openUp: the popup is rendered position:fixed anchored to the button so it
  // escapes the .themen-task-list scroll container (which clips an absolutely
  // positioned child in either direction). `right`/`bottom` from the viewport edge.
  const [fixedPos, setFixedPos] = useState<{ right: number; bottom: number } | null>(null)

  const makeRow = (type: string, text: string) => ({ id: nextId.current++, type, text })

  const hasHints = task.hints.length > 0

  // Recompute the fixed anchor point (openUp only): above the button, right-aligned to it.
  const computeFixedPos = () => {
    if (!openUp || !btnRef.current) return
    const r = btnRef.current.getBoundingClientRect()
    setFixedPos({ right: window.innerWidth - r.right, bottom: window.innerHeight - r.top + 4 })
  }

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        setOpen(false)
        setEditing(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!open) {
      setEditing(false)
      computeFixedPos()
      setOpen(true)
    } else if (!editing) {
      setOpen(false)
    }
  }

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    computeFixedPos()
    setRows(task.hints.length > 0
      ? task.hints.map(h => { const p = parseHint(h); return makeRow(p.type, p.text) })
      : [makeRow(HINT_TYPES[0], '')]
    )
    setEditing(true)
    setOpen(true)
  }

  const handleSave = () => {
    const hints = rows
      .filter(r => r.text.trim())
      .map(r => `${r.type}: ${r.text.trim()}`)
    onSave(hints)
    setEditing(false)
    setOpen(false)
  }

  const updateRow = (id: number, field: 'type' | 'text', val: string) => {
    setRows(prev => prev.map(r => r.id === id ? { ...r, [field]: val } : r))
  }
  const removeRow = (id: number) => setRows(prev => prev.filter(r => r.id !== id))

  return (
    <div className="hint-wrap" ref={popupRef}>
      <button
        ref={btnRef}
        className={`hint-btn ${hasHints ? 'has-hints' : ''}`}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        title={hasHints ? task.hints.join('\n') : 'Doppelklick zum Bearbeiten'}
      >ⓘ</button>

      {open && (
        <div
          className={`hint-popup ${openUp ? 'hint-popup--up' : ''}`}
          style={openUp && fixedPos ? { position: 'fixed', right: fixedPos.right, bottom: fixedPos.bottom, top: 'auto' } : undefined}
        >
          {!editing ? (
            <>
              {hasHints ? (
                <>
                  {task.hints.map((h, i) => <div key={i} className="hint-line">{h}</div>)}
                  <div className="hint-edit-hint">Doppelklick zum Bearbeiten</div>
                </>
              ) : (
                <div className="hint-edit-hint">Doppelklick zum Hinzufügen</div>
              )}
            </>
          ) : (
            <>
              <div className="hint-popup-title">Hints bearbeiten</div>
              {rows.map((row, i) => (
                <div key={row.id} className="hint-row">
                  <select
                    className="hint-select"
                    value={row.type}
                    onChange={e => updateRow(row.id, 'type', e.target.value)}
                  >
                    {HINT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  {row.type === 'Zeitraum' ? (
                    (() => {
                      const { von, bis } = parseInterval(row.text)
                      return (
                        <div className="hint-interval-inputs">
                          <input
                            className="hint-input" type="date" value={von}
                            onChange={e => updateRow(row.id, 'text', formatInterval(e.target.value, bis))}
                          />
                          <input
                            className="hint-input" type="date" value={bis}
                            onChange={e => updateRow(row.id, 'text', formatInterval(von, e.target.value))}
                          />
                        </div>
                      )
                    })()
                  ) : (
                    <input
                      className="hint-input"
                      value={row.text}
                      onChange={e => updateRow(row.id, 'text', e.target.value)}
                      placeholder="Hinweis..."
                      autoFocus={i === rows.length - 1}
                    />
                  )}
                  <button
                    className="hint-del-btn"
                    onClick={() => removeRow(row.id)}
                  >✕</button>
                </div>
              ))}
              <div className="hint-popup-actions">
                <button className="hint-add-btn" onClick={() => setRows(prev => [...prev, makeRow(HINT_TYPES[0], '')])}>
                  + Zeile
                </button>
                <button className="hint-save-btn" onClick={handleSave}>Speichern</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
