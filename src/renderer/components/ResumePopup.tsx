import React, { useEffect, useRef } from 'react'
import type { Thema } from '../../shared/types'

interface Props {
  themen: Thema[]
  activeProjekt: string | null
  subtitle?: string
  onSelect: (projekt: string) => void
  onClose: () => void
}

// Shown right after the PC wakes from standby (or on the recurring 15-min check):
// the workday timer is already running in App; here the user picks which theme
// they're working on so the theme timer starts (or continues).
export default function ResumePopup({ themen, activeProjekt, subtitle, onSelect, onClose }: Props) {
  const firstRef = useRef<HTMLButtonElement>(null)

  useEffect(() => { firstRef.current?.focus() }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="sp-overlay" onClick={onClose}>
      <div className="sp-panel resume-panel" onClick={e => e.stopPropagation()}>
        <div className="sp-panel-header">
          <span className="sp-panel-title">Woran arbeitest du?</span>
          <button className="sp-close-btn" onClick={onClose} title="Schließen">✕</button>
        </div>
        <div className="resume-body">
          <p className="resume-subtitle">
            {subtitle ?? 'Wähle ein Thema, um die Zeiterfassung fortzusetzen.'}
          </p>
          {themen.length === 0 ? (
            <p className="resume-empty">Keine Themen vorhanden.</p>
          ) : (
            <div className="resume-themen">
              {themen.map((t, i) => {
                const running = activeProjekt === t.projekt
                return (
                  <button
                    key={t.projekt}
                    ref={i === 0 ? firstRef : undefined}
                    className={`resume-chip ${running ? 'running' : ''}`}
                    onClick={() => onSelect(t.projekt)}
                    title={running ? 'Läuft — fortsetzen' : 'Timer für dieses Thema starten'}
                  >
                    <span className="resume-chip-name">{t.thema}</span>
                    {running && <span className="resume-chip-badge">läuft</span>}
                    {t.openCount > 0 && <span className="resume-chip-count">{t.openCount}</span>}
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <div className="resume-footer">
          <button className="resume-skip" onClick={onClose}>Kein Thema / später</button>
        </div>
      </div>
    </div>
  )
}
