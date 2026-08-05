import React, { useState } from 'react'
import type { Thema, Task } from '../../shared/types'

interface Props {
  themen: Thema[]
  onToggle: (task: Task) => void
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

function TaskTree({ tasks, depth = 0, onToggle }: { tasks: Task[]; depth?: number; onToggle: (t: Task) => void }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const roots = tasks
    .filter(t => (t.number.match(/\./g) || []).length === depth)
    .sort((a, b) => taskSortKey(a.number) - taskSortKey(b.number))

  return (
    <>
      {roots.map(task => {
        const children = tasks.filter(t => {
          const parts = t.number.split('.')
          const parentParts = task.number.split('.')
          return parts.length === parentParts.length + 1 &&
            t.number.startsWith(task.number + '.')
        })
        const hasChildren = children.length > 0
        const isExpanded = expanded.has(task.number)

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
                onChange={() => onToggle(task)}
              />
              <span className={`themen-task-text ${task.isDone ? 'done' : ''}`}>
                #{task.number} {task.text}
              </span>
            </div>
            {hasChildren && isExpanded && (
              <TaskTree tasks={tasks} depth={depth + 1} onToggle={onToggle} />
            )}
          </div>
        )
      })}
    </>
  )
}

export default function ThemenPanel({ themen, onToggle }: Props) {
  const [open, setOpen] = useState(false)
  const [activeThema, setActiveThema] = useState<string | null>(null)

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
          <div className="themen-task-list-header">{active.thema}</div>
          <TaskTree tasks={active.tasks} onToggle={onToggle} />
        </div>
      )}
    </div>
  )
}
