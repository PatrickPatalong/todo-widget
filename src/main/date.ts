// Local calendar date as YYYY-MM-DD. NOT toISOString() — that returns UTC and
// flips to the wrong day in the early hours in timezones ahead of UTC (e.g. MESZ).
export function localToday(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Turn a natural-language span ("last week", "letzte woche", "last 5 days", …) into an
// ascending list of local YYYY-MM-DD dates, or null when `arg` is NOT a range (single
// day / today / yesterday / a bare YYYY-MM-DD) — the caller then keeps its existing
// single-date path. All arithmetic is on local Date copies via setDate; never
// toISOString() (Memory local-date-not-utc). Weeks are Monday-anchored (ISO).
export function resolveDateRange(arg: string, today: Date = new Date()): string[] | null {
  const a = arg.trim().toLowerCase()

  // Days back from `from` (inclusive) up to `to` (inclusive), ascending.
  const span = (from: Date, to: Date): string[] => {
    const out: string[] = []
    const cur = new Date(from.getFullYear(), from.getMonth(), from.getDate())
    const end = new Date(to.getFullYear(), to.getMonth(), to.getDate())
    while (cur.getTime() <= end.getTime()) {
      out.push(localToday(cur))
      cur.setDate(cur.getDate() + 1)
    }
    return out
  }

  // Monday of the week containing `d` (getDay: 0=Sun..6=Sat → Monday-anchored).
  const mondayOf = (d: Date): Date => {
    const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate())
    const dow = copy.getDay()
    const backToMonday = dow === 0 ? 6 : dow - 1
    copy.setDate(copy.getDate() - backToMonday)
    return copy
  }

  if (a === 'last week' || a === 'letzte woche' || a === 'vergangene woche') {
    const thisMonday = mondayOf(today)
    const lastMonday = new Date(thisMonday); lastMonday.setDate(lastMonday.getDate() - 7)
    const lastSunday = new Date(lastMonday); lastSunday.setDate(lastSunday.getDate() + 6)
    return span(lastMonday, lastSunday)
  }

  if (a === 'this week' || a === 'diese woche' || a === 'aktuelle woche') {
    return span(mondayOf(today), today) // Monday .. today
  }

  // "last N days" / "letzte N tage" → today-(N-1) .. today
  const lastN = a.match(/^(?:last|letzte[nr]?)\s+(\d+)\s+(?:days|tage)$/)
  if (lastN) {
    const n = Math.max(1, parseInt(lastN[1], 10))
    const from = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    from.setDate(from.getDate() - (n - 1))
    return span(from, today)
  }

  return null // not a range — caller keeps its single-date handling
}
