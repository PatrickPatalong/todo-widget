// Arbeitszeit-Auswertung: Wochensaldo Mo-So gegen 40h.
// Log ist Record<YYYY-MM-DD, minutes>.
import { localToday } from './date'

export type Worklog = Record<string, number>

export const WEEK_TARGET_MIN = 40 * 60 // 2400

/** ISO date (YYYY-MM-DD) of the Monday of the week containing `date`. */
export function mondayOf(date: string): string {
  const d = new Date(date + 'T00:00:00')
  const day = d.getDay()            // 0=So, 1=Mo, ...
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return localToday(d)
}

/** All seven ISO dates Mon..Sun for the week starting at `monday`. */
export function weekDates(monday: string): string[] {
  const start = new Date(monday + 'T00:00:00')
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return localToday(d)
  })
}

/** Total minutes worked Mon..Sun of the week containing `date`. */
export function weekMinutes(log: Worklog, date: string): number {
  return weekDates(mondayOf(date)).reduce((sum, d) => sum + (log[d] ?? 0), 0)
}

/** Minutes -> "6h 20m" (or "6h", "20m", "0m"). */
export function formatHM(total: number): string {
  const t = Math.max(0, Math.round(total))
  const h = Math.floor(t / 60)
  const m = t % 60
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m}m`
}

/** Signed saldo string vs. the 40h target, e.g. "-6h" / "+1h 30m". */
export function formatSaldo(weekMin: number): string {
  const diff = weekMin - WEEK_TARGET_MIN
  const sign = diff >= 0 ? '+' : '-'
  return `${sign}${formatHM(Math.abs(diff))}`
}

/**
 * Parse a user-entered duration into minutes. Accepts:
 *   "7:20" / "7h 20m" / "7h20" / "7h" / "90m" / "1.5h" / "440" (bare = minutes).
 * Returns null if nothing usable was found.
 */
export function parseDuration(input: string): number | null {
  const s = input.trim().toLowerCase()
  if (!s) return null

  // HH:MM
  const colon = s.match(/^(\d+):(\d{1,2})$/)
  if (colon) return parseInt(colon[1], 10) * 60 + parseInt(colon[2], 10)

  // decimal hours: "1.5h"
  const dec = s.match(/^(\d+(?:[.,]\d+)?)\s*h$/)
  if (dec) return Math.round(parseFloat(dec[1].replace(',', '.')) * 60)

  // "7h 20m" / "7h" / "20m" (either part optional)
  const hm = s.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/)
  if (hm && (hm[1] || hm[2])) return parseInt(hm[1] ?? '0', 10) * 60 + parseInt(hm[2] ?? '0', 10)

  // bare number = minutes
  const bare = s.match(/^(\d+)$/)
  if (bare) return parseInt(bare[1], 10)

  return null
}
