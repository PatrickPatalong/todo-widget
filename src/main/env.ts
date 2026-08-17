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

// Merge key/value pairs into dataDir()/.env: replace an existing line for a key,
// append it otherwise, and leave every other line (comments, blanks, foreign keys)
// untouched. Used by the onboarding wizard to persist MS_CLIENT_ID/MS_TENANT_ID
// without clobbering a user's existing .env.
// NOTE: loadEnv() caches on first read (the `loaded` flag), so values written here
// only take effect after an Electron restart — surface that to the user.
export function writeEnv(values: Record<string, string>): void {
  const envPath = path.join(dataDir(), '.env')
  const existing = fs.existsSync(envPath)
    ? fs.readFileSync(envPath, 'utf-8').replace(/\r\n/g, '\n').split('\n')
    : []

  // Quote values that contain whitespace or a comment char, so the reader keeps them intact.
  const format = (k: string, v: string) =>
    `${k}=${/[\s#]/.test(v) ? `"${v.replace(/"/g, '\\"')}"` : v}`

  const remaining = new Map(Object.entries(values))
  const out = existing.map(line => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) return line
    const eq = trimmed.indexOf('=')
    if (eq < 0) return line
    const key = trimmed.slice(0, eq).trim()
    if (remaining.has(key)) {
      const v = remaining.get(key)!
      remaining.delete(key)
      return format(key, v)
    }
    return line
  })

  // Append keys that weren't already present.
  for (const [k, v] of remaining) out.push(format(k, v))

  // Trim a single trailing empty line to avoid growing blank lines on repeated writes.
  while (out.length > 1 && out[out.length - 1] === '') out.pop()

  fs.writeFileSync(envPath, out.join('\n') + '\n', 'utf-8')
}
