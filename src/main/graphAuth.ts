import * as fs from 'fs'
import * as path from 'path'
import * as https from 'https'
import { dataDir } from './paths'
import { loadEnv } from './env'

// Microsoft Graph auth via OAuth Device Flow — raw https, no MSAL (mirrors
// tools/scripts/import-mstodo.mjs). Access + refresh tokens are cached locally so the
// user only logs in once; the refresh token buys new access tokens silently.

const SCOPE = 'Calendars.ReadWrite offline_access'

// Named "*.config.json" on purpose: the existing .gitignore rule keeps it untracked.
function cachePath(): string {
  return path.join(dataDir(), 'ms-auth.config.json')
}

interface TokenCache {
  accessToken: string
  refreshToken: string
  expiresAt: number            // epoch ms (already includes a 60s safety skew)
  obtainedVia: 'device' | 'manual'
}

export type DeviceCodeCallback = (info: { message: string; userCode: string; verificationUri: string }) => void

// ─── low-level HTTP ────────────────────────────────────────────────────────────

function httpsPost(url: string, body: string): Promise<any> {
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

// ─── config (client/tenant id from .env) ────────────────────────────────────────

function msConfig(): { clientId: string; tenantId: string } | null {
  loadEnv()
  const clientId = process.env.MS_CLIENT_ID
  const tenantId = process.env.MS_TENANT_ID ?? 'common'
  if (!clientId) return null
  return { clientId, tenantId }
}

// ─── token cache ─────────────────────────────────────────────────────────────

function loadCache(): TokenCache | null {
  try {
    const raw = fs.readFileSync(cachePath(), 'utf-8')
    const c = JSON.parse(raw)
    if (typeof c.accessToken === 'string' && typeof c.expiresAt === 'number') return c as TokenCache
  } catch {}
  return null
}

function saveCache(c: TokenCache): void {
  fs.writeFileSync(cachePath(), JSON.stringify(c, null, 2), 'utf-8')
}

function toCache(tokenRes: any, via: 'device' | 'manual'): TokenCache {
  const lifetimeMs = ((tokenRes.expires_in ?? 3600) as number) * 1000
  return {
    accessToken: tokenRes.access_token,
    refreshToken: tokenRes.refresh_token ?? '',
    expiresAt: Date.now() + lifetimeMs - 60_000,   // 60s skew
    obtainedVia: via,
  }
}

// ─── flows ───────────────────────────────────────────────────────────────────

async function deviceFlow(onCode: DeviceCodeCallback): Promise<TokenCache> {
  const cfg = msConfig()
  if (!cfg) throw new Error('MS_CONFIG_MISSING')

  const deviceRes = await httpsPost(
    `https://login.microsoftonline.com/${cfg.tenantId}/oauth2/v2.0/devicecode`,
    `client_id=${encodeURIComponent(cfg.clientId)}&scope=${encodeURIComponent(SCOPE)}`
  )
  if (deviceRes.error) throw new Error(`Device code error: ${deviceRes.error_description ?? deviceRes.error}`)

  onCode({
    message: deviceRes.message,
    userCode: deviceRes.user_code,
    verificationUri: deviceRes.verification_uri,
  })

  const interval = (deviceRes.interval ?? 5) * 1000
  const expiry = Date.now() + deviceRes.expires_in * 1000

  while (Date.now() < expiry) {
    await new Promise(r => setTimeout(r, interval))
    const tokenRes = await httpsPost(
      `https://login.microsoftonline.com/${cfg.tenantId}/oauth2/v2.0/token`,
      `client_id=${encodeURIComponent(cfg.clientId)}&grant_type=urn:ietf:params:oauth:grant-type:device_code&device_code=${encodeURIComponent(deviceRes.device_code)}`
    )
    if (tokenRes.access_token) {
      const cache = toCache(tokenRes, 'device')
      saveCache(cache)
      return cache
    }
    if (tokenRes.error === 'authorization_pending') continue
    if (tokenRes.error === 'slow_down') { await new Promise(r => setTimeout(r, interval)); continue }
    throw new Error(`Token error: ${tokenRes.error_description ?? tokenRes.error}`)
  }
  throw new Error('Device flow timed out.')
}

async function refresh(cache: TokenCache): Promise<TokenCache> {
  const cfg = msConfig()
  if (!cfg) throw new Error('MS_CONFIG_MISSING')

  const tokenRes = await httpsPost(
    `https://login.microsoftonline.com/${cfg.tenantId}/oauth2/v2.0/token`,
    `client_id=${encodeURIComponent(cfg.clientId)}&grant_type=refresh_token&refresh_token=${encodeURIComponent(cache.refreshToken)}&scope=${encodeURIComponent(SCOPE)}`
  )
  if (tokenRes.access_token) {
    // Azure may or may not rotate the refresh token — keep the old one if none returned.
    const next = toCache(tokenRes, 'device')
    if (!next.refreshToken) next.refreshToken = cache.refreshToken
    saveCache(next)
    return next
  }
  throw new Error(tokenRes.error ?? 'refresh_failed')
}

// Store a manually pasted access token (fallback when device flow is blocked).
// No refresh token — it will expire (~1h) and force a re-paste.
export function setManualToken(accessToken: string): TokenCache {
  const token = accessToken.trim()
  if (!token) throw new Error('Leeres Token.')
  const cache: TokenCache = {
    accessToken: token,
    refreshToken: '',
    expiresAt: Date.now() + 3600_000 - 60_000,   // assume ~1h validity
    obtainedVia: 'manual',
  }
  saveCache(cache)
  return cache
}

// The entry point IPC calls. Returns a usable access token, refreshing or
// re-authenticating as needed.
export async function getAccessToken(onCode: DeviceCodeCallback): Promise<string> {
  if (!msConfig()) throw new Error('MS_CONFIG_MISSING')

  const cache = loadCache()

  if (cache && Date.now() < cache.expiresAt) return cache.accessToken

  if (cache && cache.refreshToken) {
    try {
      const next = await refresh(cache)
      return next.accessToken
    } catch (err) {
      // invalid_grant / revoked → fall through to a fresh device flow.
      const msg = err instanceof Error ? err.message : String(err)
      if (!/invalid_grant|interaction_required|expired/i.test(msg)) throw err
    }
  }

  if (cache && cache.obtainedVia === 'manual') throw new Error('MANUAL_TOKEN_EXPIRED')

  const fresh = await deviceFlow(onCode)
  return fresh.accessToken
}
