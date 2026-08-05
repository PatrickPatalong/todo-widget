import React from 'react'
import type { Task } from '../../shared/types'
import HintPopup from './HintPopup'

interface Props {
  task: Task
  onToggle: (task: Task) => void
  onSaveHints?: (task: Task, hints: string[]) => void
  showProject?: boolean
  showDueBadge?: boolean
}

function dueBadge(dueDate: string): { text: string; cls: string } | null {
  if (!dueDate) return null
  const today = new Date().toISOString().slice(0, 10)
  if (dueDate < today)  return { text: `!! ${dueDate}`, cls: 'overdue' }
  if (dueDate === today) return { text: '! heute',      cls: 'today' }
  return { text: dueDate, cls: 'future' }
}

function subtaskClass(num: string) {
  const dots = (num.match(/\./g) || []).length
  if (dots === 0) return ''
  if (dots === 1) return 'subtask'
  return 'subtask subtask-2'
}

export default function TaskRow({ task, onToggle, onSaveHints, showProject, showDueBadge }: Props) {
  const badge = showDueBadge ? dueBadge(task.dueDate) : null

  return (
    <div className={`task-row ${subtaskClass(task.number)}`}>
      <input
        type="checkbox"
        className="task-checkbox"
        checked={task.isDone}
        onChange={() => onToggle(task)}
      />
      <span className={`task-text ${task.isDone ? 'done' : ''}`}>
        {task.number}: {task.text}
      </span>
      {showProject && task.project && (
        <span className="task-badge project">[{task.project}]</span>
      )}
      {badge && (
        <span className={`task-badge ${badge.cls}`}>{badge.text}</span>
      )}
      <HintPopup
        task={task}
        onSave={hints => onSaveHints?.(task, hints)}
      />
    </div>
  )
}
