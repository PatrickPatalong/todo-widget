import * as fs from 'fs'
import * as path from 'path'
import { setTaskHold, setTaskResume } from './actions'
import { localToday } from './date'

const today = () => localToday()

interface CommandResult {
  handled: boolean
  message?: string
}

function readLines(filePath: string): string[] {
  return fs.readFileSync(filePath, 'utf-8').replace(/\r\n/g, '\n').split('\n')
}

function writeLines(filePath: string, lines: string[]): void {
  fs.writeFileSync(filePath, lines.join('\n'), 'utf-8')
}

function findMaxTaskNum(lines: string[]): number {
  let max = 0
  for (const line of lines) {
    const m = line.match(/^\| (\d+)(?:\.\d+)* \|/)
    if (m) { const n = parseInt(m[1], 10); if (n > max) max = n }
  }
  return max
}

function findNextSubNum(lines: string[], parentNum: string): string {
  // Find highest existing sub-number for this parent
  const re = new RegExp(`^\\| ${parentNum.replace(/\./g, '\\.')}\\.(\\d+) \\|`)
  let max = 0
  for (const line of lines) {
    const m = line.match(re)
    if (m) { const n = parseInt(m[1], 10); if (n > max) max = n }
  }
  return `${parentNum}.${max + 1}`
}

function findLastLineOfTask(lines: string[], taskNum: string): number {
  // Find the last row that belongs to taskNum (itself + its subtasks)
  const prefix = taskNum + '.'
  let lastIdx = -1
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\| (\S+) \|/)
    if (m && (m[1] === taskNum || m[1].startsWith(prefix))) lastIdx = i
  }
  return lastIdx
}

// ─── Command: add subtask ─────────────────────────────────────────────────────
// "subtask 240 Test task text"
// "add subtask to 240 Test"
// "subtask to 240 "Test""
function cmdAddSubtask(filePath: string, parentNum: string, text: string): CommandResult {
  const lines = readLines(filePath)
  const subNum = findNextSubNum(lines, parentNum)
  const insertAfter = findLastLineOfTask(lines, parentNum)
  if (insertAfter === -1) return { handled: true, message: `Task ${parentNum} nicht gefunden.` }

  const dueStr = ''
  const newRow = `| ${subNum} | ↳ ${text} | Offen | |${dueStr}`
  lines.splice(insertAfter + 1, 0, newRow)
  writeLines(filePath, lines)
  return { handled: true, message: `Subtask ${subNum} hinzugefügt.` }
}

// ─── Command: set due date ────────────────────────────────────────────────────
// "due 240 today" / "due 240 2026-08-10"
function cmdSetDue(filePath: string, taskNum: string, dateStr: string): CommandResult {
  const resolved = dateStr.toLowerCase() === 'today' ? today() : dateStr
  if (!/^\d{4}-\d{2}-\d{2}$/.test(resolved)) {
    return { handled: true, message: `Ungültiges Datum: ${dateStr}` }
  }
  const escaped = taskNum.replace(/\./g, '\\.')
  const re = new RegExp(`^\\| ${escaped} \\|`)
  const lines = readLines(filePath).map(line => {
    if (!re.test(line)) return line
    // Remove existing due date
    let out = line.replace(/\s*\*\*(?:Fällig|Due):\s*\d{4}-\d{2}-\d{2}\*\*\s*\|?\s*$/, '').trimEnd()
    out += ` **Fällig: ${resolved}**`
    return out
  })
  writeLines(filePath, lines)
  return { handled: true, message: `Fälligkeitsdatum für ${taskNum} auf ${resolved} gesetzt.` }
}

// ─── Command: done ────────────────────────────────────────────────────────────
// "done 240"
function cmdDone(taskNum: string): CommandResult {
  // Delegate to actions — return unhandled so caller can use setTaskDone
  return { handled: false }
}

// ─── Main parser ──────────────────────────────────────────────────────────────
export function parseCommand(filePath: string, input: string): CommandResult {
  const s = input.trim()

  // Subtask: "subtask 240 text" / "add subtask to 240 text" / "subtask to 240 text"
  const subMatch = s.match(/^(?:add\s+)?subtask(?:\s+to)?\s+(\S+)\s+"?(.+?)"?\s*$/i)
  if (subMatch) return cmdAddSubtask(filePath, subMatch[1], subMatch[2].replace(/^"|"$/g, ''))

  // Subtask with due: "subtask 240 "text" due today"
  const subDueMatch = s.match(/^(?:add\s+)?subtask(?:\s+to)?\s+(\S+)\s+"(.+?)"\s+due\s+(\S+)/i)
  if (subDueMatch) {
    const r = cmdAddSubtask(filePath, subDueMatch[1], subDueMatch[2])
    if (r.handled) {
      const lines = readLines(filePath)
      const subNum = findNextSubNum(lines, subDueMatch[1]) // already incremented, get previous
      // Find the line we just added and set due date
      cmdSetDue(filePath, findNextSubNum(readLines(filePath), subDueMatch[1]).replace(/\.\d+$/, '') + '.' + (parseInt(findNextSubNum(readLines(filePath), subDueMatch[1]).split('.').pop()!, 10) - 1), subDueMatch[3])
    }
    return r
  }

  // Due date: "due 240 today" / "set due 240 2026-08-10"
  const dueMatch = s.match(/^(?:set\s+)?due(?:\s+date)?\s+(\S+)\s+(\S+)/i)
  if (dueMatch) return cmdSetDue(filePath, dueMatch[1], dueMatch[2])

  // Done: "done 240"
  const doneMatch = s.match(/^done\s+(\S+)/i)
  if (doneMatch) return { handled: false } // let caller handle via setTaskDone

  // Hold: "hold 240" — pause a task (Offen → On Hold)
  const holdMatch = s.match(/^hold\s+(\S+)/i)
  if (holdMatch) {
    setTaskHold(filePath, holdMatch[1])
    return { handled: true, message: `Task ${holdMatch[1]} auf On Hold gesetzt.` }
  }

  // Resume: "resume 240" — reactivate a task (On Hold → Offen)
  const resumeMatch = s.match(/^resume\s+(\S+)/i)
  if (resumeMatch) {
    setTaskResume(filePath, resumeMatch[1])
    return { handled: true, message: `Task ${resumeMatch[1]} wieder aktiviert.` }
  }

  // NOTE: "journal ..." is handled asynchronously in index.ts (claude:send handler),
  // because it delegates to the Morgan agent (claude -p --agent morgan) for task-specific
  // goal categorization — which can't run inside this synchronous parser.

  return { handled: false }
}
