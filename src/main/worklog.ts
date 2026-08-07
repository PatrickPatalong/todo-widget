import * as fs from 'fs'
import * as path from 'path'
import { dataDir } from './paths'

// Daily worked minutes, keyed by ISO date (YYYY-MM-DD). Stored in worklog.json.
export type Worklog = Record<string, number>

function worklogPath(): string {
  return path.join(dataDir(), 'worklog.json')
}

export function loadWorklog(): Worklog {
  try {
    if (fs.existsSync(worklogPath())) {
      const raw = fs.readFileSync(worklogPath(), 'utf-8')
      const json = JSON.parse(raw)
      const out: Worklog = {}
      for (const [k, v] of Object.entries(json)) {
        if (typeof v === 'number' && /^\d{4}-\d{2}-\d{2}$/.test(k)) out[k] = v
      }
      return out
    }
  } catch {}
  return {}
}

export function addWorklogMinutes(date: string, minutes: number): Worklog {
  const log = loadWorklog()
  log[date] = (log[date] ?? 0) + minutes
  if (log[date] < 0) log[date] = 0
  fs.writeFileSync(worklogPath(), JSON.stringify(log, null, 2), 'utf-8')
  return log
}

export function setWorklogMinutes(date: string, minutes: number): Worklog {
  const log = loadWorklog()
  log[date] = Math.max(0, Math.round(minutes))
  fs.writeFileSync(worklogPath(), JSON.stringify(log, null, 2), 'utf-8')
  return log
}
