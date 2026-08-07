// Local calendar date as YYYY-MM-DD. NOT toISOString() — that returns UTC and
// flips to the wrong day in the early hours in timezones ahead of UTC (e.g. MESZ).
export function localToday(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
