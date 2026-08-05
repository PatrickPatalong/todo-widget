import React, { useState, useRef, useEffect } from 'react'
import type { Task } from '../../shared/types'

const HINT_TYPES = ['TaskType', 'Budgethinweis', 'Projektplanung']

interface Props {
  task: Task
  onSave: (hints: string[]) => void
}

function parseHint(hint: string): { type: string; text: string } {
  const idx = hint.indexOf(':')
  if (idx > 0) return { type: hint.slice(0, idx).trim(), text: hint.slice(idx + 1).trim() }
  return { type: HINT_TYPES[0], text: hint.trim() }
}

export default function HintPopup({ task, onSave }: Props) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [rows, setRows] = useState<{ type: string; text: string }[]>([])
  const popupRef = useRef<HTMLDivElement>(null)

  const hasHints = task.hints.length > 0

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
      setOpen(true)
    } else if (!editing) {
      setOpen(false)
    }
  }

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setRows(task.hints.length > 0
      ? task.hints.map(parseHint)
      : [{ type: HINT_TYPES[0], text: '' }]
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

  const updateRow = (i: number, field: 'type' | 'text', val: string) => {
    setRows(prev => prev.map((r, idx) => idx === i ? { ...r, [field]: val } : r))
  }

  return (
    <div className="hint-wrap" ref={popupRef}>
      <button
        className={`hint-btn ${hasHints ? 'has-hints' : ''}`}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        title={hasHints ? task.hints.join('\n') : 'Doppelklick zum Bearbeiten'}
      >ⓘ</button>

      {open && (
        <div className="hint-popup">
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
                <div key={i} className="hint-row">
                  <select
                    className="hint-select"
                    value={row.type}
                    onChange={e => updateRow(i, 'type', e.target.value)}
                  >
                    {HINT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <input
                    className="hint-input"
                    value={row.text}
                    onChange={e => updateRow(i, 'text', e.target.value)}
                    placeholder="Hinweis..."
                    autoFocus={i === rows.length - 1}
                  />
                  <button
                    className="hint-del-btn"
                    onClick={() => setRows(prev => prev.filter((_, idx) => idx !== i))}
                  >✕</button>
                </div>
              ))}
              <div className="hint-popup-actions">
                <button className="hint-add-btn" onClick={() => setRows(prev => [...prev, { type: HINT_TYPES[0], text: '' }])}>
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
