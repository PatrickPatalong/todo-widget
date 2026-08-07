import React from 'react'
import type { Task } from '../../shared/types'
import { localToday } from '../lib/date'

interface Props {
  task: Task
  parent?: Task | null
  onToggle: (task: Task) => void
  onHold?: (task: Task) => void
  onSaveHints?: (task: Task, hints: string[]) => void
  showProject?: boolean
  showDueBadge?: boolean
}

function dueBadge(dueDate: string): { text: string; cls: string } | null {
  if (!dueDate) return null
  const today = localToday()
  if (dueDate < today)  return { text: `!! ${dueDate}`, cls: 'overdue' }
  if (dueDate === today) return { text: '! heute',      cls: 'today' }
  return { text: dueDate, cls: 'future' }
}

function subtaskClass(num: string) {
  const dots = (num.match(/\./g) || []).length
  if (dots === 0) return ''
  if (dots === 1) return 'subtask'
  if (dots === 2) return 'subtask subtask-2'
  if (dots === 3) return 'subtask subtask-3'
  return 'subtask subtask-4'
}

export default function TaskRow({ task, parent, onToggle, onHold, onSaveHints, showProject, showDueBadge }: Props) {
  const badge = showDueBadge ? dueBadge(task.dueDate) : null

  return (
    <>
      {parent && (
        <div className={`task-parent-context ${subtaskClass(task.number)}`}>
          {parent.number}: {parent.text}
        </div>
      )}
      <div className={`task-row ${subtaskClass(task.number)} ${task.isOnHold ? 'on-hold' : ''}`}>
        <input
          type="checkbox"
          className="task-checkbox"
          checked={task.isDone}
          onChange={() => onToggle(task)}
        />
        <span className={`task-text ${task.isDone ? 'done' : ''} ${task.isOnHold ? 'on-hold' : ''}`}>
          {task.number}: {task.text}
        </span>
        {task.isOnHold && (
          <span className="task-badge hold">⏸ On Hold</span>
        )}
        {showProject && task.project && (
          <span className="task-badge project">[{task.project}]</span>
        )}
        {badge && (
          <span className={`task-badge ${badge.cls}`}>{badge.text}</span>
        )}
        {onHold && !task.isDone && (
          <button
            className="hold-btn"
            onClick={() => onHold(task)}
            title={task.isOnHold ? 'Fortsetzen' : 'On Hold setzen'}
          >{task.isOnHold ? '▶' : '⏸'}</button>
        )}
      </div>
    </>
  )
}
