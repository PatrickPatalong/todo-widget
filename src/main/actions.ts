import * as fs from 'fs'
import * as path from 'path'
import { localToday } from './date'
import { dataDir } from './paths'

// The journal lives inside the single data dir (userData when distributed, project
// root in dev). No hardcoded path, no configuration needed — the folder is created
// by the first-run bootstrap in index.ts.
function journalDir(): string {
  return path.join(dataDir(), 'Journal')
}

const today = () => localToday()

function readLines(filePath: string): string[] {
  return fs.readFileSync(filePath, 'utf-8').replace(/\r\n/g, '\n').split('\n')
}

function writeLines(filePath: string, lines: string[]): void {
  fs.writeFileSync(filePath, lines.join('\n'), 'utf-8')
}

// Section name from a "## X" heading, stripping any theme-level hint after "||"
// (e.g. "## ITZ Bund || Zeit: 14m" → "ITZ Bund"). MUST match parser.ts so that a
// task's parsed `section` compares equal to the heading found here — otherwise
// abhaken/aufhaken in a hinted section silently no-ops.
function sectionName(match: string): string {
  return match.split('||')[0].trim()
}

export function setTaskDone(filePath: string, taskNumber: string, taskSection = ''): void {
  const date = today()
  const escaped = taskNumber.replace(/\./g, '\\.')
  const re = new RegExp(`^\\| ${escaped} \\|`)
  let lines = readLines(filePath)
  let currentSection = ''
  let moveTask: { number: string; text: string; project: string; dueSuffix: string; hintsStr: string } | null = null

  // Detect if task in Heute has a project → needs move
  for (const line of lines) {
    const sm = line.match(/^## (.+)/)
    if (sm) { currentSection = sectionName(sm[1]); continue }
    if (!re.test(line)) continue
    if (taskSection && currentSection !== taskSection) continue
    if (!/^Heute|^Today/i.test(currentSection)) break

    const [mainPart, hintsPart] = line.split('||', 2)
    const cols = mainPart.split('|').map(c => c.trim()).filter(Boolean)
    if (cols.length >= 4) {
      const proj = cols[2]
      if (proj && proj !== '—' && proj !== '-') {
        const hintsStr = hintsPart ? ` || ${hintsPart.trimEnd()}` : ''
        const dueMatch = line.match(/(\*\*F.llig:\s*\d{4}-\d{2}-\d{2}\*\*)/)
        const dueSuffix = dueMatch ? ` ${dueMatch[1]}` : ''
        moveTask = { number: cols[0], text: cols[1], project: proj, dueSuffix, hintsStr }
      }
    }
    break
  }

  if (moveTask) {
    const newLines: string[] = []
    let insertIndex = -1
    currentSection = ''

    for (const line of lines) {
      const sm = line.match(/^## (.+)/)
      if (sm) {
        if (currentSection.toLowerCase() === moveTask!.project.trim().toLowerCase()) insertIndex = newLines.length
        currentSection = sectionName(sm[1])
      }

      let out = line
      if (re.test(line) && /^Heute|^Today/i.test(currentSection)) {
        if (!taskSection || currentSection === taskSection) {
          out = out.replace(/\| Offen \|/, '| Erledigt |').replace(/\| Open \|/, '| Done |')
          out = out.replace(/\| \| \*\*F/, `| ${date} | **F`)
          if (/\| \|\s*$/.test(out)) out = out.replace(/\| \|\s*$/, `| ${date} |`)
          if (/\| \d{4}-\d{2}-\d{2} \|/.test(out)) out = out.replace(/\| \d{4}-\d{2}-\d{2} \|/, `| ${date} |`)
        }
      }
      newLines.push(out)
      if (currentSection.toLowerCase() === moveTask!.project.trim().toLowerCase() && /^\|/.test(line)) {
        insertIndex = newLines.length
      }
    }

    if (currentSection.toLowerCase() === moveTask.project.trim().toLowerCase() && insertIndex === -1) {
      insertIndex = newLines.length
    }

    if (insertIndex >= 0) {
      const newRow = `| ${moveTask.number} | ${moveTask.text} | Erledigt | ${date} |${moveTask.dueSuffix}${moveTask.hintsStr}`
      newLines.splice(insertIndex, 0, newRow)
    }

    writeLines(filePath, newLines)
  } else {
    const newLines = lines.map(line => {
      const sm = line.match(/^## (.+)/)
      if (sm) { currentSection = sectionName(sm[1]); return line }
      if (!re.test(line)) return line
      if (taskSection && currentSection !== taskSection) return line

      let out = line
      out = out.replace(/\| Open \|/, '| Done |').replace(/\| Offen \|/, '| Erledigt |')
      out = out.replace(/\| \| \*\*F/, `| ${date} | **F`)
      out = out.replace(/\| \d{4}-\d{2}-\d{2} \| \*\*F/, `| ${date} | **F`)
      out = out.replace(/\| \d{4}-\d{2}-\d{2} \|\s*$/, `| ${date} |`)
      if (/\| \|\s*$/.test(out)) out = out.replace(/\| \|\s*$/, `| ${date} |`)
      return out
    })
    writeLines(filePath, newLines)
  }
}

export function setTaskOpen(filePath: string, taskNumber: string, taskSection = ''): void {
  const escaped = taskNumber.replace(/\./g, '\\.')
  const re = new RegExp(`^\\| ${escaped} \\|`)
  const lines = readLines(filePath)
  let currentSection = ''

  const newLines = lines.map(line => {
    const sm = line.match(/^## (.+)/)
    if (sm) { currentSection = sectionName(sm[1]); return line }
    if (!re.test(line)) return line
    if (taskSection && currentSection !== taskSection) return line

    let out = line
    out = out.replace(/\| Done \|/, '| Open |').replace(/\| Erledigt \|/, '| Offen |')
    out = out.replace(/\| \d{4}-\d{2}-\d{2} \| \*\*F/, '| | **F')
    out = out.replace(/\| \d{4}-\d{2}-\d{2} \|\s*$/, '| |')
    return out
  })

  writeLines(filePath, newLines)
}

// "On Hold" is a third status alongside Offen/Erledigt: just swap the status cell,
// no date logic. The task stays visible but drops out of the active due-date buckets
// and the progress denominator (see parser.ts isOnHold).
export function setTaskHold(filePath: string, taskNumber: string, taskSection = ''): void {
  const escaped = taskNumber.replace(/\./g, '\\.')
  const re = new RegExp(`^\\| ${escaped} \\|`)
  const lines = readLines(filePath)
  let currentSection = ''

  const newLines = lines.map(line => {
    const sm = line.match(/^## (.+)/)
    if (sm) { currentSection = sectionName(sm[1]); return line }
    if (!re.test(line)) return line
    if (taskSection && currentSection !== taskSection) return line

    return line.replace(/\| Offen \|/, '| On Hold |').replace(/\| Open \|/, '| On Hold |')
  })

  writeLines(filePath, newLines)
}

export function setTaskResume(filePath: string, taskNumber: string, taskSection = ''): void {
  const escaped = taskNumber.replace(/\./g, '\\.')
  const re = new RegExp(`^\\| ${escaped} \\|`)
  const lines = readLines(filePath)
  let currentSection = ''

  const newLines = lines.map(line => {
    const sm = line.match(/^## (.+)/)
    if (sm) { currentSection = sectionName(sm[1]); return line }
    if (!re.test(line)) return line
    if (taskSection && currentSection !== taskSection) return line

    return line.replace(/\| On Hold \|/, '| Offen |')
  })

  writeLines(filePath, newLines)
}

export function setTaskHints(filePath: string, taskNumber: string, taskSection: string, hints: string[]): void {
  const escaped = taskNumber.replace(/\./g, '\\.')
  const re = new RegExp(`^\\| ${escaped} \\|`)
  let currentSection = ''

  const lines = readLines(filePath).map(line => {
    const sm = line.match(/^## (.+)/)
    if (sm) { currentSection = sectionName(sm[1]); return line }
    if (!re.test(line)) return line
    if (taskSection && currentSection !== taskSection) return line

    const clean = line.split('||')[0].trimEnd()
    const nonEmpty = hints.filter(h => h.trim())
    return nonEmpty.length > 0 ? `${clean} || ${nonEmpty.join(' | ')}` : clean
  })

  writeLines(filePath, lines)
}

export interface AddTaskOptions {
  text: string
  project?: string      // Projekt-Sektion (Heute-Spalte)
  subtaskOf?: string    // Parent task number
  dueDate?: string      // YYYY-MM-DD or 'today'
  section?: string      // Target section (default: Heute)
}

export function addTask(filePath: string, opts: AddTaskOptions): void {
  const lines = readLines(filePath)
  const resolved = opts.dueDate === 'today' ? today() : (opts.dueDate ?? '')

  // Find highest task number
  let maxNum = 0
  for (const line of lines) {
    const m = line.match(/^\| (\d+)(?:\.\d+)* \|/)
    if (m) { const n = parseInt(m[1], 10); if (n > maxNum) maxNum = n }
  }

  let newNum: string
  let newRow: string

  if (opts.subtaskOf) {
    // Subtask — find next sub-number and insert after parent's last subtask
    const re = new RegExp(`^\\| ${opts.subtaskOf.replace(/\./g, '\\.')}\\.(\\d+) \\|`)
    let maxSub = 0
    for (const line of lines) {
      const m = line.match(re); if (m) { const n = parseInt(m[1], 10); if (n > maxSub) maxSub = n }
    }
    newNum = `${opts.subtaskOf}.${maxSub + 1}`

    // Find insert position: after last line belonging to parent
    const prefix = opts.subtaskOf + '.'
    let insertAfter = -1
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^\| (\S+) \|/)
      if (m && (m[1] === opts.subtaskOf || m[1].startsWith(prefix))) insertAfter = i
    }
    if (insertAfter === -1) { writeLines(filePath, lines); return }

    const dueSuffix = resolved ? ` **Fällig: ${resolved}**` : ''
    newRow = `| ${newNum} | ↳ ${opts.text} | Offen | |${dueSuffix}`
    lines.splice(insertAfter + 1, 0, newRow)
  } else {
    // Regular task
    newNum = String(maxNum + 1)
    const dueSuffix = resolved ? ` **Fällig: ${resolved}**` : ''
    const targetSection = opts.section ?? ''
    const isHeuteTarget = !targetSection || /^Heute|^Today/i.test(targetSection)

    // Heute sections use 5 columns (with a Projekt column); project sections use 4.
    if (isHeuteTarget) {
      const project = opts.project ?? '—'
      newRow = `| ${newNum} | ${opts.text} | ${project} | Offen | |${dueSuffix}`
    } else {
      newRow = `| ${newNum} | ${opts.text} | Offen | |${dueSuffix}`
    }

    // Find target section — insert after its last table row
    let lastIdx = -1
    let currentSection = ''
    for (let i = 0; i < lines.length; i++) {
      const sm = lines[i].match(/^## (.+)/)
      if (sm) currentSection = sm[1].trim()
      const inTarget = targetSection
        ? currentSection === targetSection
        : /^Heute|^Today/i.test(currentSection)
      if (inTarget && /^\|/.test(lines[i])) lastIdx = i
    }
    if (lastIdx >= 0) {
      lines.splice(lastIdx + 1, 0, newRow)
    } else if (targetSection) {
      // Explicit section not found (or has no rows yet) — create it rather than
      // dumping the task at the end of the file under an unrelated section.
      const sectionRe = new RegExp(`^## ${targetSection.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`)
      const headerIdx = lines.findIndex(l => sectionRe.test(l))
      if (headerIdx >= 0) {
        // Section exists but empty — insert header row + new task after it
        lines.splice(headerIdx + 1, 0, '', '| # | Aufgabe | Status | Erledigt am |', '|---|---------|--------|----------------|', newRow)
      } else {
        lines.push('', `## ${targetSection}`, '', '| # | Aufgabe | Status | Erledigt am |', '|---|---------|--------|----------------|', newRow)
      }
    } else {
      lines.push(newRow)
    }
  }

  writeLines(filePath, lines)
}

export function setDueDate(filePath: string, taskNumber: string, dateStr: string): void {
  const resolved = dateStr === 'today' ? today() : dateStr
  const escaped = taskNumber.replace(/\./g, '\\.')
  const re = new RegExp(`^\\| ${escaped} \\|`)
  const lines = readLines(filePath).map(line => {
    if (!re.test(line)) return line
    // Remove existing due-date badge (with or without trailing pipe), then append new one
    let out = line
      .replace(/\s*\*\*(?:Fällig|Due):\s*\d{4}-\d{2}-\d{2}\*\*\s*\|?\s*$/, '')
      .trimEnd()
    if (resolved) out += ` **Fällig: ${resolved}**`
    return out
  })
  writeLines(filePath, lines)
}

// Replace ONLY the task-text column (column 2) of a task row, preserving every other
// column, an optional "↳ " subtask prefix, the trailing "**Fällig: …**" badge and any
// "|| hints". Split the row the same way collectDoneTasks does (main part vs. hints at
// "||", badge stripped off the main part first) so the column count isn't thrown off by
// the badge — otherwise the text would land in the wrong cell.
export function setTaskText(filePath: string, taskNumber: string, newText: string): void {
  const escaped = taskNumber.replace(/\./g, '\\.')
  const re = new RegExp(`^\\| ${escaped} \\|`)
  const lines = readLines(filePath).map(line => {
    if (!re.test(line)) return line

    const [mainRaw, hintsPart] = line.split('||', 2)
    const hintsStr = hintsPart !== undefined ? ` || ${hintsPart.trim()}` : ''

    // Peel the Fällig/Due badge off the main part so it doesn't count as a column.
    const badgeMatch = mainRaw.match(/\s*\*\*(?:Fällig|Due):\s*\d{4}-\d{2}-\d{2}\*\*\s*$/)
    const badgeStr = badgeMatch ? ` ${badgeMatch[0].trim()}` : ''
    const mainNoBadge = badgeMatch ? mainRaw.slice(0, badgeMatch.index).trimEnd() : mainRaw.trimEnd()

    // A markdown row "| a | b | c |" splits to ["", "a", "b", "c", ""] — the first
    // and last elements are artifacts of the leading/trailing pipe, the real cells
    // are in between. cells[0] = number, cells[1] = task text.
    const cells = mainNoBadge.split('|').map(c => c.trim()).slice(1, -1)
    if (cells.length < 2) return line
    // Whether this row is a subtask is decided by its EXISTING prefix, not by the
    // incoming text: the "Ändern" flow loads task.text (which still carries the "↳ ")
    // into the edit field and passes it straight back, so strip any leading arrow(s)
    // off newText before re-applying — otherwise each edit stacks another "↳".
    const hadArrow = /^↳/.test(cells[1])
    const cleanText = newText.trim().replace(/^(?:↳\s*)+/, '').trim()
    cells[1] = (hadArrow ? '↳ ' : '') + cleanText

    // Rebuild "| a | b | … |". Empty cells (e.g. the unfilled "Erledigt am") would
    // render as "|  |" (double space) via join; collapse those back to "| |" to
    // match the file's style. Adjacent empties overlap, so replace until stable.
    let rebuilt = '| ' + cells.join(' | ') + ' |'
    while (rebuilt.includes('|  |')) rebuilt = rebuilt.replace(/\|  \|/g, '| |')
    return `${rebuilt.trimEnd()}${badgeStr}${hintsStr}`
  })
  writeLines(filePath, lines)
}

export function deleteTask(filePath: string, taskNumber: string): void {
  const escaped = taskNumber.replace(/\./g, '\\.')
  const prefix = taskNumber + '.'
  const reExact = new RegExp(`^\\| ${escaped} \\|`)

  const lines = readLines(filePath).filter(line => {
    if (reExact.test(line)) return false
    const m = line.match(/^\| (\S+) \|/)
    if (m && m[1].startsWith(prefix)) return false
    return true
  })
  writeLines(filePath, lines)
}

export function addThema(filePath: string, thema: string, projekt: string): void {
  const lines = readLines(filePath)
  const newRow = `| ${thema} | ${projekt} |`
  const themenIndex = lines.findIndex(line => /^## Themen/.test(line))

  if (themenIndex === -1) {
    lines.push('')
    lines.push('## Themen')
    lines.push('| Thema | Projekt |')
    lines.push('|-------|---------|')
    lines.push(newRow)
  } else {
    let lastTableLine = themenIndex
    for (let i = themenIndex + 1; i < lines.length; i++) {
      if (/^## /.test(lines[i])) break
      if (lines[i].startsWith('|')) lastTableLine = i
    }
    lines.splice(lastTableLine + 1, 0, newRow)
  }

  // Ensure a task section with the project name exists — create it if missing.
  const sectionRe = new RegExp(`^## ${projekt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`)
  const hasSection = lines.some(line => sectionRe.test(line))
  if (!hasSection) {
    lines.push('')
    lines.push(`## ${projekt}`)
    lines.push('')
    lines.push('| # | Aufgabe | Status | Erledigt am |')
    lines.push('|---|---------|--------|----------------|')
  }

  writeLines(filePath, lines)
}

export function deleteThema(filePath: string, thema: string): void {
  const lines = readLines(filePath).filter(line => !line.startsWith(`| ${thema} |`))
  writeLines(filePath, lines)
}

export function setThemaHints(filePath: string, projekt: string, hints: string[]): void {
  const escaped = projekt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Match the section heading "## <projekt>" with optional existing "|| hints"
  const re = new RegExp(`^## ${escaped}(\\s*\\|\\|.*)?\\s*$`)
  const nonEmpty = hints.filter(h => h.trim())
  const lines = readLines(filePath).map(line => {
    if (!re.test(line)) return line
    return nonEmpty.length > 0 ? `## ${projekt} || ${nonEmpty.join(' | ')}` : `## ${projekt}`
  })
  writeLines(filePath, lines)
}

export function renameThema(filePath: string, oldName: string, newName: string): void {
  const lines = readLines(filePath).map(line => {
    if (line.startsWith(`| ${oldName} |`)) {
      return line.replace(`| ${oldName} |`, `| ${newName} |`)
    }
    return line
  })
  writeLines(filePath, lines)
}

// Collect the tasks marked done on `dateStr` from todos.md, one per line as
// "- <text> [<section>]". Shared by the local journal fallback and the Morgan-backed
// journal flow (index.ts). Strips the trailing "**Fällig: YYYY-MM-DD**" badge before
// splitting — otherwise it becomes the last column and shifts status/done-date detection,
// silently dropping every done task that carries a due date.
export function collectDoneTasks(todosFilePath: string, dateStr: string): string[] {
  const lines = readLines(todosFilePath)
  const doneTasks: string[] = []
  let currentSection = ''

  for (const line of lines) {
    const sm = line.match(/^## (.+)/)
    if (sm) { currentSection = sectionName(sm[1]); continue }
    if (!/^\|/.test(line)) continue

    const mainPart = line.split('||')[0]
      .replace(/\s*\*\*(?:Fällig|Due):\s*\d{4}-\d{2}-\d{2}\*\*\s*\|?\s*$/, '')
      .trimEnd()
    const cols = mainPart.split('|').map(c => c.trim()).filter(Boolean)
    if (cols.length < 3) continue

    // Status is the cell whose value reads as a done-marker; the done date is the
    // YYYY-MM-DD cell that follows it. Scan rather than assuming fixed positions so
    // both 4-column (project) and 5-column (Heute) rows work.
    const statusIdx = cols.findIndex(c => /^(erledigt|done|closed|completed)$/i.test(c))
    if (statusIdx < 0) continue
    const doneDateCol = cols[statusIdx + 1] ?? ''
    if (doneDateCol !== dateStr) continue

    const taskText = cols[1].replace(/^\↳\s*/, '').trim()
    doneTasks.push(`- ${taskText} [${currentSection}]`)
  }

  return doneTasks
}

// Build the prompt handed to the Morgan agent (`claude -p --agent morgan`, cwd = the data
// dir — that's where the first-run bootstrap copies .claude/agents/morgan.md so agent
// auto-discovery finds it). The journal file lives inside the data dir too; its path is
// absolute so Morgan writes to the right place regardless of cwd. The goals come from the
// widget config (ziele[]) — no external Goals file. Morgan decides, PER TASK, which goal each
// achievement contributes to; `linkedHints` (ziele.linkedThemen) is only a soft hint.
export function buildMorganJournalPrompt(dateStr: string, doneTasks: string[], goalsBlock: string, linkedHints: string): string {
  const monthDir = path.join(journalDir(), dateStr.slice(0, 7))
  const journalFile = path.join(monthDir, `${dateStr}.md`)

  const hintBlock = linkedHints.trim()
    ? `\n\nOptionaler Kontext-Hinweis (Ziel↔Projekt-Verknüpfungen aus der Widget-Config, NUR als grober Anhaltspunkt — die eigentliche Zuordnung entscheidest du task-spezifisch):\n${linkedHints.trim()}`
    : ''

  // Without configured goals, skip the goal-contribution step entirely (achievements only).
  const goalsStep = goalsBlock.trim()
    ? `2. Fülle den Block **Contribution Performance Goals**: ordne JEDE erledigte Task
   TASK-SPEZIFISCH einem der folgenden gewichteten Ziele zu:
${goalsBlock.trim()}
   Die Zuordnung ist PRO TASK, NICHT pauschal pro Projekt — dieselbe Projekt-Sektion kann Tasks
   für verschiedene Ziele enthalten. Gruppiere die Tasks unter dem jeweiligen Ziel und begründe
   kurz, wo nicht offensichtlich.`
    : `2. Es sind keine Ziele konfiguriert — lasse den Block **Contribution Performance Goals** leer.`

  return `Erstelle bzw. aktualisiere den Tages-Journal-Eintrag für ${dateStr} unter \`${journalFile}\` (absoluter Pfad).

Heute (${dateStr}) erledigte Tasks (Format "- <Aufgabe> [<Projekt/Sektion>]"):
${doneTasks.join('\n')}

Aufgaben:
1. Fülle den Block **Achievements:** mit genau diesen erledigten Tasks (als saubere Liste).
${goalsStep}
3. Lies die Datei zuerst, falls sie existiert, und aktualisiere die Blöcke (nicht überschreiben, was schon da ist).
4. **Key Learnings** und **Decision made** NICHT ausfüllen — die bleiben manuell.

Antworte am Ende mit einer kurzen Bestätigung (Datei-Pfad + Anzahl Tasks + Ziel-Verteilung).${hintBlock}`
}

export function journalToday(todosFilePath: string, dateOverride?: string): string {
  const dateStr = dateOverride ?? today()
  const [year, month] = dateStr.split('-')
  const monthDir = path.join(journalDir(), `${year}-${month}`)
  const journalFile = path.join(monthDir, `${dateStr}.md`)

  const doneTasks = collectDoneTasks(todosFilePath, dateStr)

  if (doneTasks.length === 0) {
    return 'Keine heute erledigten Tasks gefunden.'
  }

  const achievementsBlock = doneTasks.join('\n')

  if (!fs.existsSync(monthDir)) {
    fs.mkdirSync(monthDir, { recursive: true })
  }

  if (fs.existsSync(journalFile)) {
    // Update existing file: replace Achievements block
    let content = fs.readFileSync(journalFile, 'utf-8').replace(/\r\n/g, '\n')
    const achievementsRe = /(\*\*Achievements:\*\*\s*\n)([\s\S]*?)(\n\*\*Key Learnings)/
    if (achievementsRe.test(content)) {
      content = content.replace(achievementsRe, `$1\n${achievementsBlock}\n$3`)
    } else {
      // Append achievements section if not found
      content += `\n**Achievements:**\n\n${achievementsBlock}\n`
    }
    fs.writeFileSync(journalFile, content, 'utf-8')
  } else {
    // Create new journal entry
    const content = `---
tags: daily-notes
date: ${dateStr}
---

## Daily Summary

**Achievements:**

${achievementsBlock}

**Key Learnings:**

-

**Decision made:**

-

**Contribution Performance Goals**

-
`
    fs.writeFileSync(journalFile, content, 'utf-8')
  }

  return `Journal für ${dateStr} aktualisiert (${doneTasks.length} Task${doneTasks.length !== 1 ? 's' : ''}).`
}
