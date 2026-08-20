import React, { useState, useEffect, useRef } from 'react'
import type { ParseResult, Thema, Task } from '../../shared/types'
import { localToday } from '../lib/date'

type Mode = 'add' | 'delete' | 'edit'

interface Props {
  themen: Thema[]
  mode: Mode
  allTasks?: Record<string, Task>
  // When opened from a per-task Edit button (edit mode), the task number to
  // preload so the text/due fields appear immediately without typing a number.
  initialEditNum?: string
  onResult: (data: ParseResult) => void
  onClose: () => void
}

const TODAY = localToday()

export default function QuickAddPopup({ themen, mode, allTasks, initialEditNum, onResult, onClose }: Props) {
  const [texts, setTexts] = useState<string[]>([''])
  const [project, setProject] = useState('')
  const [subtaskOf, setSubtaskOf] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [deleteNums, setDeleteNums] = useState<string[]>([''])
  // Edit mode: which task is being changed, its editable text, and its (possibly
  // changed) due date. `editLoaded` tracks whether a valid number resolved so we
  // only show the text/due fields once a task is found.
  const [editNum, setEditNum] = useState('')
  const [editText, setEditText] = useState('')
  const [editDue, setEditDue] = useState('')
  const [editLoaded, setEditLoaded] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [mode])

  // Prefill text + due date from the resolved task when the number changes.
  const loadEditTask = (num: string) => {
    const key = num.trim()
    if (!key) { setEditLoaded(false); setError(''); return }
    const task = allTasks?.[key]
    if (!task) {
      setEditLoaded(false)
      setError(`Keine Aufgabe mit Nummer ${key} gefunden.`)
      return
    }
    setError('')
    setEditText(task.text)
    setEditDue(task.dueDate || '')
    setEditLoaded(true)
  }

  // Opened from a per-task Edit button: preload that task's number + fields so the
  // user lands directly on the editable text/due fields.
  useEffect(() => {
    if (mode === 'edit' && initialEditNum) {
      setEditNum(initialEditNum)
      loadEditTask(initialEditNum)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialEditNum])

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
    } else if (mode === 'edit') {
      const num = editNum.trim()
      if (!num) { setError('Task-Nummer angeben.'); return }
      const task = allTasks?.[num]
      if (!task) { setError(`Keine Aufgabe mit Nummer ${num} gefunden.`); return }
      const newText = editText.trim()
      if (!newText) { setError('Aufgabentext darf nicht leer sein.'); return }
      let result: ParseResult | null = await window.api.setTaskText(num, newText)
      // Only touch the due date when it actually changed (avoids re-writing the badge).
      if (editDue !== (task.dueDate || '')) {
        result = await window.api.setDueDate(num, editDue)
      }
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
        ) : mode === 'edit' ? (
          <>
            <div className="quickadd-field">
              <label>Task-Nummer *</label>
              <input
                ref={inputRef}
                className="quickadd-input"
                placeholder="z.B. 240 oder 240.1"
                value={editNum}
                onChange={e => setEditNum(e.target.value)}
                onBlur={e => loadEditTask(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); loadEditTask(editNum) } }}
              />
            </div>
            {editLoaded && (
              <>
                <div className="quickadd-field">
                  <label>Aufgabentext *</label>
                  <input
                    className="quickadd-input"
                    placeholder="Was muss getan werden?"
                    value={editText}
                    onChange={e => setEditText(e.target.value)}
                  />
                </div>
                <div className="quickadd-field">
                  <label>Fällig am</label>
                  <div className="quickadd-due-row">
                    <input
                      className="quickadd-input"
                      type="date"
                      value={editDue}
                      onChange={e => setEditDue(e.target.value)}
                    />
                    <button
                      className={`due-today-btn ${editDue === TODAY ? 'active' : ''}`}
                      onClick={() => setEditDue(d => d === TODAY ? '' : TODAY)}
                      type="button"
                    >Heute</button>
                    {editDue && (
                      <button
                        className="due-today-btn"
                        onClick={() => setEditDue('')}
                        type="button"
                        title="Fälligkeit entfernen"
                      >✕</button>
                    )}
                  </div>
                </div>
              </>
            )}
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
            {mode === 'add' ? 'Hinzufügen' : mode === 'edit' ? 'Ändern' : 'Löschen'}
          </button>
        </div>
    </div>
  )
}
