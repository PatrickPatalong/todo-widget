import * as fs from 'fs'
import * as path from 'path'
import { dataDir } from './paths'

// Per-day, per-project worked minutes. Stored in projectlog.json as
// { "YYYY-MM-DD": { "<Projekt>": minutes } }. Complements worklog.json
// (which holds only the daily total, no project dimension). Fed by the
// theme timer; data exists only from the moment this log was introduced.
export type ProjectLog = Record<string, Record<string, number>>

function projectlogPath(): string {
  return path.join(dataDir(), 'projectlog.json')
}

export function loadProjectlog(): ProjectLog {
  try {
    if (fs.existsSync(projectlogPath())) {
      const raw = fs.readFileSync(projectlogPath(), 'utf-8')
      const json = JSON.parse(raw)
      const out: ProjectLog = {}
      for (const [date, projects] of Object.entries(json)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
        if (typeof projects !== 'object' || projects === null) continue
        const day: Record<string, number> = {}
        for (const [projekt, min] of Object.entries(projects as object)) {
          if (typeof min === 'number' && min >= 0) day[projekt] = min
        }
        out[date] = day
      }
      return out
    }
  } catch {}
  return {}
}

export function addProjectlogMinutes(date: string, projekt: string, minutes: number): ProjectLog {
  const log = loadProjectlog()
  if (!log[date]) log[date] = {}
  log[date][projekt] = (log[date][projekt] ?? 0) + minutes
  if (log[date][projekt] < 0) log[date][projekt] = 0
  fs.writeFileSync(projectlogPath(), JSON.stringify(log, null, 2), 'utf-8')
  return log
}
