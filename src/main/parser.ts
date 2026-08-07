import { Task, ParseResult, Thema } from '../shared/types'
import { localToday } from './date'

function taskSortKey(num: string): number {
  const parts = num.split('.')
  let key = 0
  let multiplier = 1_000_000
  for (const p of parts) {
    key += (parseInt(p, 10) || 0) * multiplier
    multiplier = Math.max(1, Math.floor(multiplier / 1000))
  }
  return key
}

function endOfWeek(): string {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return localToday(d)
}

export function parseTodos(content: string): ParseResult {
  const lines = content.split(/\r?\n/)
  const today = localToday()
  const weekEnd = endOfWeek()

  const heute: Task[] = []
  const dueToday: Task[] = []
  const dueThisWeek: Task[] = []
  const overdue: Task[] = []
  const noDueDate: Task[] = []
  const onHold: Task[] = []
  const doneToday: Task[] = []
  const allTasks: Record<string, Task> = {}

  let currentSection = ''

  for (const line of lines) {
    const sectionMatch = line.match(/^## (.+)/)
    if (sectionMatch) {
      // A section heading may carry theme-level hints after "||": "## BWB || Budgethinweis: X"
      currentSection = sectionMatch[1].split('||')[0].trim()
      continue
    }

    if (!/^\| \d/.test(line)) continue

    const [mainPart, hintsPart] = line.split('||', 2)
    // Strip trailing due-date badge before column splitting so it doesn't add a phantom column
    const mainClean = mainPart
      .replace(/\s*\*\*(?:Fällig|Due):\s*\d{4}-\d{2}-\d{2}\*\*\s*$/, '')
      .replace(/\s*\*\*(?:Fällig|Due):\s*\d{4}-\d{2}-\d{2}\*\*\s*\|\s*$/, '')
      .trimEnd()
    const hints = hintsPart
      ? hintsPart.split('|').map(h => h.trim()).filter(Boolean)
      : []

    const cols = mainClean.split('|').map(c => c.trim()).filter(Boolean)
    if (cols.length < 3) continue

    const taskNum = cols[0]
    const isHeute = /^Heute|^Today/i.test(currentSection)
    const expectedCols = isHeute ? 5 : 4

    // Fold extra cols (pipe chars in task text) back into col[1]
    if (cols.length > expectedCols) {
      const extra = cols.length - expectedCols
      const merged = cols.slice(1, extra + 2).join(' | ')
      cols.splice(1, extra + 1, merged)
    }

    const taskText = cols[1]
    let taskProject = ''
    let taskStatus = ''

    if (isHeute && cols.length >= 5) {
      taskProject = cols[2]
      if (taskProject === '—' || taskProject === '-') taskProject = ''
      taskStatus = cols[3]
    } else {
      taskStatus = cols[2]
    }

    const isDone = /Done|Closed|Completed|Erledigt/i.test(taskStatus)
    // "On Hold" is a third state — not done, but also not actively open. It stays
    // visible but drops out of the due-date buckets and the progress denominator.
    const isOnHold = !isDone && /On.?Hold/i.test(taskStatus)

    let doneDate = ''
    if (isDone) {
      const statusIdx = isHeute ? 3 : 2
      for (let i = statusIdx + 1; i < cols.length; i++) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(cols[i])) { doneDate = cols[i]; break }
      }
    }

    let dueDate = ''
    const dueMatch = line.match(/(?:Due|Fällig|F.llig):\s*(\d{4}-\d{2}-\d{2})/i)
    if (dueMatch) dueDate = dueMatch[1]

    const task: Task = {
      number: taskNum,
      text: taskText,
      status: taskStatus,
      section: currentSection,
      project: taskProject,
      isDone,
      isDoneToday: isDone && doneDate === today,
      isOnHold,
      doneDate,
      dueDate,
      hints,
    }

    allTasks[taskNum] = task

    if (task.isDoneToday) doneToday.push(task)
    if (isHeute) { heute.push(task); continue }
    if (isOnHold) onHold.push(task)
    if (!isDone && !isOnHold && dueDate && dueDate < today) overdue.push(task)
    if (!isDone && !isOnHold && dueDate === today) dueToday.push(task)
    else if (!isDone && !isOnHold && dueDate > today && dueDate <= weekEnd) dueThisWeek.push(task)
    if (!isDone && !isOnHold && !dueDate) noDueDate.push(task)
  }

  // Deduplicate doneToday (Heute section wins)
  const seen = new Set<string>()
  const dedupedDone: Task[] = []
  for (const t of [...doneToday.filter(t => /^Heute|^Today/i.test(t.section)),
                    ...doneToday.filter(t => !/^Heute|^Today/i.test(t.section))]) {
    if (!seen.has(t.number)) { dedupedDone.push(t); seen.add(t.number) }
  }

  const themen = parseThemen(content, allTasks)

  return { heute, dueToday, dueThisWeek, overdue, noDueDate, onHold, doneToday: dedupedDone, allTasks, themen }
}

function parseThemen(content: string, allTasks: Record<string, Task>): Thema[] {
  const lines = content.split(/\r?\n/)
  const themen: Thema[] = []
  let inThemen = false

  // Collect theme-level hints from section headings: "## BWB || hintA | hintB"
  const sectionHints: Record<string, string[]> = {}
  for (const line of lines) {
    const hm = line.match(/^## (.+?)\s*\|\|\s*(.+)$/)
    if (hm) {
      const name = hm[1].trim()
      sectionHints[name] = hm[2].split('|').map(h => h.trim()).filter(Boolean)
    }
  }

  for (const line of lines) {
    if (/^## Themen/.test(line)) { inThemen = true; continue }
    if (inThemen && /^## /.test(line)) break
    if (!inThemen) continue
    if (/^\| Thema/.test(line) || /^\|[-| ]+\|/.test(line)) continue

    const m = line.match(/^\| (.+?) \| (.+?) \|/)
    if (!m) continue

    const thema = m[1].trim()
    const projekt = m[2].trim()
    const tasks = Object.values(allTasks)
      .filter(t => t.section === projekt)
      .sort((a, b) => taskSortKey(a.number) - taskSortKey(b.number))
    const openCount = tasks.filter(t => !t.isDone && !t.isOnHold).length

    themen.push({ thema, projekt, openCount, tasks, hints: sectionHints[projekt] ?? [] })
  }

  return themen
}
