import React, { useState } from 'react'
import { localToday } from '../lib/date'
import {
  formatHM,
  formatOvertime,
  dayOvertime,
  monthDays,
  monthStartOffset,
  monthTotals,
} from '../lib/worklog'

interface MonatsreportPanelProps {
  worklog: Record<string, number>
  projectlog: Record<string, Record<string, number>>
  onClose: () => void
}

const MONTH_NAMES = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
]
const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export default function MonatsreportPanel({ worklog, projectlog, onClose }: MonatsreportPanelProps) {
  const today = localToday()
  const [year, setYear] = useState(() => parseInt(today.slice(0, 4), 10))
  const [month, setMonth] = useState(() => parseInt(today.slice(5, 7), 10)) // 1-basiert
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  const ym = `${year}-${String(month).padStart(2, '0')}`
  const days = monthDays(year, month)
  const offset = monthStartOffset(year, month)
  const totals = monthTotals(worklog, ym)

  const prevMonth = () => {
    setSelectedDay(null)
    if (month === 1) { setYear(y => y - 1); setMonth(12) } else setMonth(m => m - 1)
  }
  const nextMonth = () => {
    setSelectedDay(null)
    if (month === 12) { setYear(y => y + 1); setMonth(1) } else setMonth(m => m + 1)
  }

  // Detail-Daten für den ausgewählten Tag.
  const selMin = selectedDay ? (worklog[selectedDay] ?? 0) : 0
  const selProjects = selectedDay
    ? Object.entries(projectlog[selectedDay] ?? {}).sort((a, b) => b[1] - a[1])
    : []

  const totalsClass = totals.saldo < 0 ? 'neg' : 'pos'

  return (
    <div className="mr-overlay" onClick={onClose}>
      <div className="mr-panel" onClick={e => e.stopPropagation()}>
        <div className="mr-header">
          <div className="mr-nav">
            <button className="mr-nav-btn" onClick={prevMonth} title="Voriger Monat">‹</button>
            <span className="mr-title">{MONTH_NAMES[month - 1]} {year}</span>
            <button className="mr-nav-btn" onClick={nextMonth} title="Nächster Monat">›</button>
          </div>
          <button className="mr-close-btn" onClick={onClose} type="button">✕</button>
        </div>

        <div className="mr-monthsum">
          {totals.days > 0 ? (
            <>
              Ist {formatHM(totals.ist)} · {totals.days} {totals.days === 1 ? 'Tag' : 'Tage'} ·{' '}
              <span className={`mr-monthsum-saldo ${totalsClass}`}>Saldo {formatOvertime(totals.saldo)}</span>
            </>
          ) : (
            <span className="mr-empty-hint">Keine Arbeitszeit in diesem Monat erfasst.</span>
          )}
        </div>

        <div className="mr-weekdays">
          {WEEKDAYS.map(w => <span key={w} className="mr-weekday">{w}</span>)}
        </div>

        <div className="mr-grid">
          {Array.from({ length: offset }, (_, i) => (
            <span key={`e${i}`} className="mr-day mr-day--empty" />
          ))}
          {days.map(date => {
            const min = worklog[date] ?? 0
            const tracked = min > 0
            const saldo = dayOvertime(min)
            const cls = [
              'mr-day',
              !tracked ? 'mr-day--untracked' : saldo < 0 ? 'mr-day--neg' : 'mr-day--pos',
              date === today ? 'mr-day--today' : '',
            ].filter(Boolean).join(' ')
            return (
              <button
                key={date}
                className={cls}
                onClick={() => tracked && setSelectedDay(date)}
                disabled={!tracked}
                title={tracked ? `${formatHM(min)} · Saldo ${formatOvertime(saldo)}` : ''}
              >
                <span className="mr-daynum">{parseInt(date.slice(8, 10), 10)}</span>
                {tracked && <span className="mr-daysaldo">{formatOvertime(saldo)}</span>}
              </button>
            )
          })}
        </div>

        {selectedDay && (
          <div className="mr-detail-overlay" onClick={() => setSelectedDay(null)}>
            <div className="mr-detail" onClick={e => e.stopPropagation()}>
              <div className="mr-detail-header">
                <span className="mr-detail-title">{selectedDay}</span>
                <button className="mr-close-btn" onClick={() => setSelectedDay(null)} type="button">✕</button>
              </div>
              <div className="mr-detail-summary">
                <span>Arbeitszeit: <strong>{formatHM(selMin)}</strong></span>
                <span className={dayOvertime(selMin) < 0 ? 'neg' : 'pos'}>
                  Saldo: {formatOvertime(dayOvertime(selMin))}
                </span>
              </div>
              <div className="mr-detail-projects">
                {selProjects.length > 0 ? (
                  selProjects.map(([projekt, min]) => (
                    <div key={projekt} className="mr-project-row">
                      <span className="mr-project-name">{projekt}</span>
                      <span className="mr-project-time">{formatHM(min)}</span>
                    </div>
                  ))
                ) : (
                  <span className="mr-empty-hint">
                    Keine Projektdaten für diesen Tag (erst ab Einführung des Projekt-Logs erfasst).
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
