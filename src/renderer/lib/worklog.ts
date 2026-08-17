// Arbeitszeit-Auswertung: Wochensaldo Mo-So gegen 40h.
// Log ist Record<YYYY-MM-DD, minutes>.
import { localToday } from './date'

export type Worklog = Record<string, number>

export const WEEK_TARGET_MIN = 40 * 60 // 2400
export const DAY_TARGET_MIN = 8 * 60   // 480 — Soll pro erfasstem Arbeitstag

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

/**
 * Kumulative Überstunden über alle erfassten Tage: Ist − Soll, wobei nur Tage
 * mit tatsächlicher Erfassung (> 0 min) zählen und je erfasstem Tag DAY_TARGET_MIN
 * (8h) als Soll gilt. Positiv = Plus-Stunden, negativ = Minus.
 */
export function overtimeMinutes(log: Worklog): number {
  let ist = 0
  let days = 0
  for (const min of Object.values(log)) {
    if (min > 0) { ist += min; days++ }
  }
  return ist - days * DAY_TARGET_MIN
}

/** Signed saldo string, e.g. "-6h" / "+1h 30m" / "0m" (no sign when zero). */
export function formatOvertime(min: number): string {
  const r = Math.round(min)
  if (r === 0) return formatHM(0)
  const sign = r > 0 ? '+' : '-'
  return `${sign}${formatHM(Math.abs(r))}`
}

/** Überstunden eines einzelnen Tages: Ist − 8h Soll. Nur sinnvoll für Tage > 0. */
export function dayOvertime(min: number): number {
  return min - DAY_TARGET_MIN
}

/** "2026-08" — Monatsschlüssel eines ISO-Datums. */
export function monthKey(date: string): string {
  return date.slice(0, 7)
}

/**
 * Alle ISO-Tage (YYYY-MM-DD) eines Monats. `year`/`month1` = 1-basierter Monat.
 * Muster wie weekDates: per Date-Klon Tag für Tag hochzählen bis der Monat kippt.
 */
export function monthDays(year: number, month1: number): string[] {
  const out: string[] = []
  const d = new Date(year, month1 - 1, 1)
  while (d.getMonth() === month1 - 1) {
    out.push(localToday(d))
    d.setDate(d.getDate() + 1)
  }
  return out
}

/**
 * Wochentag des Monatsersten als Mo=0..So=6 (für Leerzellen vor Tag 1 im Grid).
 */
export function monthStartOffset(year: number, month1: number): number {
  const day = new Date(year, month1 - 1, 1).getDay() // 0=So..6=Sa
  return day === 0 ? 6 : day - 1
}

/**
 * Monatssummen: Ist-Minuten gesamt, Saldo (nur über erfasste Tage, je Tag −8h Soll)
 * und Anzahl erfasster Tage. `ym` = "YYYY-MM".
 */
export function monthTotals(log: Worklog, ym: string): { ist: number; saldo: number; days: number } {
  let ist = 0
  let days = 0
  for (const [date, min] of Object.entries(log)) {
    if (monthKey(date) === ym && min > 0) { ist += min; days++ }
  }
  return { ist, saldo: ist - days * DAY_TARGET_MIN, days }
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
