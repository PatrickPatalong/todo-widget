import * as fs from 'fs'
import * as path from 'path'
import { dataDir } from './paths'

// Electron does not load .env automatically, and pulling in `dotenv` would be an
// unnecessary dependency (the repo deliberately uses raw `https` over MSAL, etc).
// This mini-parser reads dataDir()/.env once and sets process.env keys that are
// still unset — so a real shell env var always wins over the file.
let loaded = false

export function loadEnv(): void {
  if (loaded) return
  loaded = true

  const envPath = path.join(dataDir(), '.env')
  if (!fs.existsSync(envPath)) return

  const raw = fs.readFileSync(envPath, 'utf-8').replace(/\r\n/g, '\n')
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 0) continue
    const key = trimmed.slice(0, eq).trim()
    let val = trimmed.slice(eq + 1).trim()
    // Strip optional surrounding quotes.
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    if (key && process.env[key] === undefined) process.env[key] = val
  }
}
