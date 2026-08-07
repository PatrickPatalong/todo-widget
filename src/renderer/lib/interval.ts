// Datumsintervall-Hints: parsing + progress for the "Zeitraum" hint type.
// Dates are ISO YYYY-MM-DD strings, compared lexicographically (consistent with parser.ts).

export interface Interval {
  start: string
  end: string
}

const INTERVAL_RE = /^Zeitraum:\s*(\d{4}-\d{2}-\d{2})\s*-\s*(\d{4}-\d{2}-\d{2})\s*$/

/** Parse a "Zeitraum: 2026-08-01 - 2026-08-31" hint. Returns null if it doesn't match. */
export function parseIntervalHint(hint: string): Interval | null {
  const m = hint.match(INTERVAL_RE)
  if (!m) return null
  const [, start, end] = m
  if (end < start) return null
  return { start, end }
}

/** First valid Zeitraum interval found in a task's hints, or null. */
export function findInterval(hints: string[]): Interval | null {
  for (const h of hints) {
    const iv = parseIntervalHint(h)
    if (iv) return iv
  }
  return null
}

/**
 * Position of `today` within [start, end] as 0..1.
 * Returns null when today is outside the interval (→ no bar shown).
 */
export function intervalProgress(start: string, end: string, today: string): number | null {
  if (today < start || today > end) return null
  const s = Date.parse(start)
  const e = Date.parse(end)
  const t = Date.parse(today)
  if (isNaN(s) || isNaN(e) || isNaN(t)) return null
  if (e === s) return 0
  return (t - s) / (e - s)
}

/** 1-based day index and total day count, for a "Tag X/Y" tooltip. */
export function intervalDayInfo(start: string, end: string, today: string): { day: number; total: number } {
  const dayMs = 86_400_000
  const total = Math.round((Date.parse(end) - Date.parse(start)) / dayMs) + 1
  const day = Math.round((Date.parse(today) - Date.parse(start)) / dayMs) + 1
  return { day, total }
}
