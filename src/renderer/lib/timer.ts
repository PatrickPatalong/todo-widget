// Zeiterfassung pro Thema: Zeit-Hint "Zeit: 2h 15m" parsen/formatieren.

/** Parse a "Zeit: 2h 15m" hint into total minutes. Returns 0 if no match. */
export function parseZeitMinutes(hints: string[]): number {
  for (const h of hints) {
    const m = h.match(/^Zeit:\s*(?:(\d+)h)?\s*(?:(\d+)m)?\s*$/)
    if (m && (m[1] || m[2])) {
      return (parseInt(m[1] ?? '0', 10) * 60) + parseInt(m[2] ?? '0', 10)
    }
  }
  return 0
}

/** Minutes -> "2h 15m" (or "0m", "45m", "3h"). */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m}m`
}

/** Return a new hints array with the Zeit hint set to the given minutes (replaces existing). */
export function setZeitHint(hints: string[], minutes: number): string[] {
  const rest = hints.filter(h => !/^Zeit:/.test(h))
  return minutes > 0 ? [...rest, `Zeit: ${formatMinutes(minutes)}`] : rest
}

/** Elapsed ms -> "HH:MM:SS" for the live-ticking display. */
export function formatElapsed(ms: number): string {
  const s = Math.floor(ms / 1000)
  const hh = String(Math.floor(s / 3600)).padStart(2, '0')
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}
