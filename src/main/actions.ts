import * as fs from 'fs'

const today = () => new Date().toISOString().slice(0, 10)

function readLines(filePath: string): string[] {
  return fs.readFileSync(filePath, 'utf-8').replace(/\r\n/g, '\n').split('\n')
}

function writeLines(filePath: string, lines: string[]): void {
  fs.writeFileSync(filePath, lines.join('\n'), 'utf-8')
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
    if (sm) { currentSection = sm[1].trim(); continue }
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
        currentSection = sm[1].trim()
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
      if (sm) { currentSection = sm[1].trim(); return line }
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
    if (sm) { currentSection = sm[1].trim(); return line }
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

export function setTaskHints(filePath: string, taskNumber: string, taskSection: string, hints: string[]): void {
  const escaped = taskNumber.replace(/\./g, '\\.')
  const re = new RegExp(`^\\| ${escaped} \\|`)
  let currentSection = ''

  const lines = readLines(filePath).map(line => {
    const sm = line.match(/^## (.+)/)
    if (sm) { currentSection = sm[1].trim(); return line }
    if (!re.test(line)) return line
    if (taskSection && currentSection !== taskSection) return line

    const clean = line.split('||')[0].trimEnd()
    const nonEmpty = hints.filter(h => h.trim())
    return nonEmpty.length > 0 ? `${clean} || ${nonEmpty.join(' | ')}` : clean
  })

  writeLines(filePath, lines)
}

export function addTask(filePath: string, text: string): void {
  const lines = readLines(filePath)

  // Find highest task number
  let maxNum = 0
  for (const line of lines) {
    const m = line.match(/^\| (\d+)(?:\.\d+)* \|/)
    if (m) {
      const n = parseInt(m[1], 10)
      if (n > maxNum) maxNum = n
    }
  }
  const newNum = maxNum + 1

  // Find "Heute" section and append after last row in it
  let lastHeuteIdx = -1
  let currentSection = ''
  for (let i = 0; i < lines.length; i++) {
    const sm = lines[i].match(/^## (.+)/)
    if (sm) currentSection = sm[1].trim()
    if (/^Heute|^Today/i.test(currentSection) && /^\|/.test(lines[i])) {
      lastHeuteIdx = i
    }
  }

  const newRow = `| ${newNum} | ${text} | — | Offen | |`
  if (lastHeuteIdx >= 0) {
    lines.splice(lastHeuteIdx + 1, 0, newRow)
  } else {
    lines.push(newRow)
  }

  writeLines(filePath, lines)
}
