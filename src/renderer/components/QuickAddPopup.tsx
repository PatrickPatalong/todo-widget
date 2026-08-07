import React, { useState, useEffect, useRef } from 'react'
import type { ParseResult, Thema } from '../../shared/types'
import { localToday } from '../lib/date'

type Mode = 'add' | 'due' | 'delete'

interface Props {
  themen: Thema[]
  mode: Mode
  onResult: (data: ParseResult) => void
  onClose: () => void
}

const TODAY = localToday()

export default function QuickAddPopup({ themen, mode, onResult, onClose }: Props) {
  const [texts, setTexts] = useState<string[]>([''])
  const [project, setProject] = useState('')
  const [subtaskOf, setSubtaskOf] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [deleteNums, setDeleteNums] = useState<string[]>([''])
  const [dueNums, setDueNums] = useState<string[]>([''])
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [mode])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose()
    if (e.key === 'Enter') handleSubmit()
  }

  // Generic helpers for a dynamic string-list field.
  const listUpdate = (set: React.Dispatch<React.SetStateAction<string[]>>, i: number, val: string) =>
    set(prev => prev.map((t, idx) => idx === i ? val : t))
  const listAdd = (set: React.Dispatch<React.SetStateAction<string[]>>) =>
    set(prev => [...prev, ''])
  const listRemove = (set: React.Dispatch<React.SetStateAction<string[]>>, i: number) =>
    set(prev => prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev)

  const handleSubmit = async () => {
    setError('')
    if (mode === 'add') {
      const entries = texts.map(t => t.trim()).filter(Boolean)
      if (entries.length === 0) { setError('Mindestens eine Aufgabe angeben.'); return }
      // Sequential so subtask numbering stays consistent (each write is re-read).
      let result: ParseResult | null = null
      for (const entry of entries) {
        result = await window.api.addTask({
          text: entry,
          section: project || undefined,
          subtaskOf: subtaskOf.trim() || undefined,
          dueDate: dueDate || undefined,
        })
      }
      if (result) onResult(result)
      onClose()
    } else if (mode === 'due') {
      const nums = dueNums.map(n => n.trim()).filter(Boolean)
      if (nums.length === 0) { setError('Mindestens eine Task-Nummer angeben.'); return }
      if (!dueDate) { setError('Datum angeben (oder "Heute").'); return }
      let result: ParseResult | null = null
      for (const num of nums) result = await window.api.setDueDate(num, dueDate)
      if (result) onResult(result)
      onClose()
    } else {
      const nums = deleteNums.map(n => n.trim()).filter(Boolean)
      if (nums.length === 0) { setError('Mindestens eine Task-Nummer angeben.'); return }
      let result: ParseResult | null = null
      for (const num of nums) result = await window.api.deleteTask(num)
      if (result) onResult(result)
      onClose()
    }
  }

  return (
    <div className="quickadd-inline" onKeyDown={handleKeyDown}>

        {mode === 'add' ? (
          <>
            <div className="quickadd-field">
              <label>Aufgabe(n) *</label>
              {texts.map((t, i) => (
                <div key={i} className="quickadd-task-row">
                  <input
                    ref={i === 0 ? inputRef : undefined}
                    className="quickadd-input"
                    placeholder="Was muss getan werden?"
                    value={t}
                    onChange={e => listUpdate(setTexts, i, e.target.value)}
                  />
                  {texts.length > 1 && (
                    <button
                      type="button"
                      className="quickadd-remove-task"
                      onClick={() => listRemove(setTexts, i)}
                      title="Entfernen"
                    >✕</button>
                  )}
                </div>
              ))}
              <button type="button" className="quickadd-add-task" onClick={() => listAdd(setTexts)}>
                + weitere Aufgabe
              </button>
            </div>

            <div className="quickadd-row">
              <div className="quickadd-field">
                <label>Thema</label>
                <select
                  className="quickadd-select"
                  value={project}
                  onChange={e => setProject(e.target.value)}
                >
                  <option value="">— (kein Thema)</option>
                  {themen.map(t => (
                    <option key={t.thema} value={t.projekt}>{t.thema}</option>
                  ))}
                </select>
              </div>

              <div className="quickadd-field">
                <label>Fällig am</label>
                <div className="quickadd-due-row">
                  <input
                    className="quickadd-input"
                    type="date"
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                  />
                  <button
                    className={`due-today-btn ${dueDate === TODAY ? 'active' : ''}`}
                    onClick={() => setDueDate(d => d === TODAY ? '' : TODAY)}
                    type="button"
                  >Heute</button>
                </div>
              </div>
            </div>

            <div className="quickadd-field">
              <label>Subtask von (optional)</label>
              <input
                className="quickadd-input"
                placeholder="z.B. 240"
                value={subtaskOf}
                onChange={e => setSubtaskOf(e.target.value)}
              />
            </div>
          </>
        ) : mode === 'due' ? (
          <>
            <div className="quickadd-field">
              <label>Task-Nummer(n) *</label>
              {dueNums.map((n, i) => (
                <div key={i} className="quickadd-task-row">
                  <input
                    ref={i === 0 ? inputRef : undefined}
                    className="quickadd-input"
                    placeholder="z.B. 240 oder 240.1"
                    value={n}
                    onChange={e => listUpdate(setDueNums, i, e.target.value)}
                  />
                  {dueNums.length > 1 && (
                    <button type="button" className="quickadd-remove-task"
                      onClick={() => listRemove(setDueNums, i)} title="Entfernen">✕</button>
                  )}
                </div>
              ))}
              <button type="button" className="quickadd-add-task" onClick={() => listAdd(setDueNums)}>
                + weitere Nummer
              </button>
            </div>
            <div className="quickadd-field">
              <label>Fällig am *</label>
              <div className="quickadd-due-row">
                <input
                  className="quickadd-input"
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                />
                <button
                  className={`due-today-btn ${dueDate === TODAY ? 'active' : ''}`}
                  onClick={() => setDueDate(d => d === TODAY ? '' : TODAY)}
                  type="button"
                >Heute</button>
              </div>
            </div>
          </>
        ) : (
          <div className="quickadd-field">
            <label>Task-Nummer(n) löschen *</label>
            {deleteNums.map((n, i) => (
              <div key={i} className="quickadd-task-row">
                <input
                  ref={i === 0 ? inputRef : undefined}
                  className="quickadd-input"
                  placeholder="z.B. 240 oder 240.1"
                  value={n}
                  onChange={e => listUpdate(setDeleteNums, i, e.target.value)}
                />
                {deleteNums.length > 1 && (
                  <button type="button" className="quickadd-remove-task"
                    onClick={() => listRemove(setDeleteNums, i)} title="Entfernen">✕</button>
                )}
              </div>
            ))}
            <button type="button" className="quickadd-add-task" onClick={() => listAdd(setDeleteNums)}>
              + weitere Nummer
            </button>
          </div>
        )}

        {error && <div className="quickadd-error">{error}</div>}

        <div className="quickadd-actions">
          <button className="quickadd-cancel" onClick={onClose}>Abbrechen</button>
          <button
            className={`quickadd-submit ${mode === 'delete' ? 'delete' : ''}`}
            onClick={handleSubmit}
          >
            {mode === 'add' ? 'Hinzufügen' : mode === 'due' ? 'Speichern' : 'Löschen'}
          </button>
        </div>
    </div>
  )
}
