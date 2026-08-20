#!/usr/bin/env node
// Claude-Code PostToolUse-Hook: läuft `npm run build`, sobald eine Code-Datei
// per Write/Edit/MultiEdit geändert wurde. Grund: Der Doppelklick-Start lädt den
// vorgebauten Renderer aus dist/ (kein Vite, kein HMR) — ohne Build startet eine
// veraltete Version (siehe CLAUDE.md / Memory fast-start-prod-renderer).
//
// Claude-Code reicht die Hook-Payload als JSON über stdin herein. Wir lesen den
// geänderten Dateipfad aus tool_input, entscheiden anhand des Pfads, ob ein Build
// nötig ist, und bauen nur dann. Nicht-Code-Dateien (Doku, Journal, Configs …)
// lösen keinen Build aus.

import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import fs from 'node:fs'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

// Nur diese Pfade/Endungen fließen in den gebauten Renderer/Main ein.
// Der Pfad kann absolut (Claude Code liefert i.d.R. absolute file_path) oder
// relativ sein — beides abdecken (führender Slash vor src/ ist optional).
function needsBuild(file) {
  if (!file) return false
  const p = file.replace(/\\/g, '/')
  // Innerhalb von src/ zählen die kompilierten Quellen.
  if (/(^|\/)src\/.*\.(ts|tsx|css|html)$/.test(p)) return true
  // Build-relevante Konfig im Projekt-Root.
  if (/(^|\/)(vite\.config\.ts|tsconfig(\.\w+)?\.json|index\.html)$/.test(p)) return true
  return false
}

let raw = ''
try {
  raw = readStdin()
} catch {
  process.exit(0) // keine Payload → nichts zu tun
}

let payload = {}
try { payload = JSON.parse(raw || '{}') } catch { process.exit(0) }

// Betroffene Datei(en) aus der Tool-Eingabe ziehen (Write/Edit: file_path).
const ti = payload.tool_input ?? {}
const files = [ti.file_path, ...(Array.isArray(ti.edits) ? ti.edits.map(() => ti.file_path) : [])].filter(Boolean)

if (!files.some(needsBuild)) process.exit(0)

// Build läuft synchron; stdout/stderr gehen in den Hook-Log.
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const res = spawnSync(npmCmd, ['run', 'build'], {
  cwd: projectRoot,
  // stdin ignorieren (die Hook-Payload wurde bereits gelesen; ein geerbtes EOF-stdin
  // kann untergeordnete Tools verwirren), stdout/stderr an den Hook-Log durchreichen.
  stdio: ['ignore', 'inherit', 'inherit'],
  shell: process.platform === 'win32', // .cmd unter Windows sauber auflösen
})

if (res.status !== 0) {
  // Exit 2 signalisiert Claude Code einen Hook-Fehler (Build fehlgeschlagen).
  console.error(`\n[build-hook] npm run build fehlgeschlagen (Exit ${res.status ?? 'null'}).`)
  process.exit(2)
}
process.exit(0)

function readStdin() {
  const fd = 0
  const bufs = []
  const buf = Buffer.alloc(65536)
  // Blockierendes Lesen bis EOF (Payload ist klein).
  // eslint-disable-next-line no-constant-condition
  while (true) {
    let bytes = 0
    try { bytes = fs.readSync(fd, buf, 0, buf.length, null) } catch { break }
    if (bytes === 0) break
    bufs.push(Buffer.from(buf.subarray(0, bytes)))
  }
  return Buffer.concat(bufs).toString('utf8')
}
