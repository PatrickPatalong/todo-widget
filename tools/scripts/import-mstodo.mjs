#!/usr/bin/env node
/**
 * MS To Do → todos.md importer
 *
 * Usage:
 *   node tools/scripts/import-mstodo.mjs
 *
 * Prerequisites:
 *   1. Create an Azure App Registration with:
 *      - Supported account type: "Accounts in this organizational directory only" or "Any Azure AD directory"
 *      - Platform: "Mobile and desktop applications"
 *      - Redirect URI: https://login.microsoftonline.com/common/oauth2/nativeclient
 *      - API permissions: Tasks.Read (delegated)
 *   2. Set CLIENT_ID and TENANT_ID below (or via env vars MS_CLIENT_ID / MS_TENANT_ID)
 */

import https from 'https'
import fs from 'fs'
import path from 'path'
import readline from 'readline'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// ─── Config ──────────────────────────────────────────────────────────────────

const CLIENT_ID = process.env.MS_CLIENT_ID ?? 'YOUR_CLIENT_ID_HERE'
const TENANT_ID = process.env.MS_TENANT_ID ?? 'common'
const TODOS_PATH = path.join(__dirname, '..', 'todos.md')
const SCOPE = 'Tasks.Read offline_access'

// ─── HTTP helper ─────────────────────────────────────────────────────────────

function httpsPost(url, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const data = Buffer.from(body)
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': data.length,
      },
    }, res => {
      let raw = ''
      res.on('data', c => raw += c)
      res.on('end', () => {
        try { resolve(JSON.parse(raw)) } catch { reject(new Error(raw)) }
      })
    })
    req.on('error', reject)
    req.write(data)
    req.end()
  })
}

function httpsGet(url, accessToken) {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    }, res => {
      let raw = ''
      res.on('data', c => raw += c)
      res.on('end', () => {
        try { resolve(JSON.parse(raw)) } catch { reject(new Error(raw)) }
      })
    })
    req.on('error', reject)
    req.end()
  })
}

// ─── Device Flow Auth ─────────────────────────────────────────────────────────

async function deviceFlowAuth() {
  const deviceRes = await httpsPost(
    `https://login.microsoftonline.com/${TENANT_ID}/oauth2/v2.0/devicecode`,
    `client_id=${encodeURIComponent(CLIENT_ID)}&scope=${encodeURIComponent(SCOPE)}`
  )

  if (deviceRes.error) throw new Error(`Device code error: ${deviceRes.error_description}`)

  console.log('\n' + deviceRes.message + '\n')

  // Poll for token
  const interval = (deviceRes.interval ?? 5) * 1000
  const expiry = Date.now() + deviceRes.expires_in * 1000

  while (Date.now() < expiry) {
    await new Promise(r => setTimeout(r, interval))
    const tokenRes = await httpsPost(
      `https://login.microsoftonline.com/${TENANT_ID}/oauth2/v2.0/token`,
      `client_id=${encodeURIComponent(CLIENT_ID)}&grant_type=urn:ietf:params:oauth:grant-type:device_code&device_code=${encodeURIComponent(deviceRes.device_code)}`
    )
    if (tokenRes.access_token) return tokenRes.access_token
    if (tokenRes.error === 'authorization_pending') continue
    throw new Error(`Token error: ${tokenRes.error_description}`)
  }

  throw new Error('Device flow timed out.')
}

// ─── Graph API ────────────────────────────────────────────────────────────────

async function fetchAllPages(url, token) {
  const items = []
  let next = url
  while (next) {
    const res = await httpsGet(next, token)
    if (res.error) throw new Error(`Graph error: ${JSON.stringify(res.error)}`)
    items.push(...(res.value ?? []))
    next = res['@odata.nextLink'] ?? null
  }
  return items
}

async function fetchLists(token) {
  return fetchAllPages('https://graph.microsoft.com/v1.0/me/todo/lists', token)
}

async function fetchTasks(token, listId) {
  return fetchAllPages(
    `https://graph.microsoft.com/v1.0/me/todo/lists/${listId}/tasks?$filter=status ne 'completed'`,
    token
  )
}

// ─── todos.md helpers ─────────────────────────────────────────────────────────

function readTodos() {
  return fs.existsSync(TODOS_PATH)
    ? fs.readFileSync(TODOS_PATH, 'utf-8').replace(/\r\n/g, '\n')
    : ''
}

function findMaxTaskNum(content) {
  let max = 0
  for (const line of content.split('\n')) {
    const m = line.match(/^\| (\d+)(?:\.\d+)* \|/)
    if (m) { const n = parseInt(m[1], 10); if (n > max) max = n }
  }
  return max
}

function taskAlreadyExists(content, text) {
  // Simple dedup: check if exact text appears in any task row
  return content.split('\n').some(line => {
    if (!/^\|/.test(line)) return false
    const cols = line.split('||')[0].split('|').map(c => c.trim()).filter(Boolean)
    return cols[1] === text
  })
}

function appendToSection(content, sectionName, row) {
  const lines = content.split('\n')
  const sectionRe = new RegExp(`^## ${sectionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`)
  let sectionIdx = lines.findIndex(l => sectionRe.test(l))

  if (sectionIdx === -1) {
    // Create section at end
    lines.push('', `## ${sectionName}`, '| # | Aufgabe | Status | Erledigt am |', '|---|---------|--------|-------------|', row, '')
    return lines.join('\n')
  }

  // Find last table row in section
  let lastTableIdx = sectionIdx
  for (let i = sectionIdx + 1; i < lines.length; i++) {
    if (/^## /.test(lines[i])) break
    if (lines[i].startsWith('|')) lastTableIdx = i
  }

  // Insert table header if section has none yet
  if (lastTableIdx === sectionIdx) {
    lines.splice(sectionIdx + 1, 0, '| # | Aufgabe | Status | Erledigt am |', '|---|---------|--------|-------------|', row)
  } else {
    lines.splice(lastTableIdx + 1, 0, row)
  }

  return lines.join('\n')
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  if (CLIENT_ID === 'YOUR_CLIENT_ID_HERE') {
    console.error('Bitte CLIENT_ID setzen — entweder in der Datei oder via env var MS_CLIENT_ID.')
    process.exit(1)
  }

  console.log('Authentifizierung via Microsoft Device Flow...')
  const token = await deviceFlowAuth()
  console.log('Authentifizierung erfolgreich.\n')

  const lists = await fetchLists(token)
  console.log(`${lists.length} Listen gefunden:\n`)
  lists.forEach((l, i) => console.log(`  [${i + 1}] ${l.displayName}`))

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  const answer = await new Promise(r => rl.question('\nWelche Listen importieren? (z.B. "1,3" oder "all"): ', r))
  rl.close()

  const selected = answer.trim().toLowerCase() === 'all'
    ? lists
    : answer.split(',').map(n => lists[parseInt(n.trim(), 10) - 1]).filter(Boolean)

  if (selected.length === 0) { console.log('Keine Listen ausgewählt.'); return }

  let content = readTodos()
  let maxNum = findMaxTaskNum(content)
  let imported = 0
  let skipped = 0

  for (const list of selected) {
    const tasks = await fetchTasks(token, list.id)
    console.log(`\n${list.displayName}: ${tasks.length} offene Tasks`)

    for (const task of tasks) {
      const text = task.title?.trim()
      if (!text) continue

      if (taskAlreadyExists(content, text)) {
        console.log(`  ⟳ Übersprungen (bereits vorhanden): ${text}`)
        skipped++
        continue
      }

      maxNum++
      const dueStr = task.dueDateTime?.dateTime
        ? ` **Fällig: ${task.dueDateTime.dateTime.slice(0, 10)}**`
        : ''
      const row = `| ${maxNum} | ${text} | Offen | |${dueStr}`
      content = appendToSection(content, list.displayName, row)
      console.log(`  ✓ Importiert (#${maxNum}): ${text}`)
      imported++
    }
  }

  fs.writeFileSync(TODOS_PATH, content, 'utf-8')
  console.log(`\nFertig. ${imported} importiert, ${skipped} übersprungen.`)
  console.log(`Datei: ${TODOS_PATH}`)
}

main().catch(err => { console.error(err.message); process.exit(1) })
