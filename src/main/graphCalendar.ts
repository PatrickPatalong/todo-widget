import * as https from 'https'

// Create a calendar "blocker" event in the user's default Outlook calendar via
// Microsoft Graph (POST /me/events).

export interface BlockerInput {
  subject: string
  bodyText: string
  startISO: string   // local wall-clock, no Z/offset, e.g. "2026-08-07T14:30:00"
  endISO: string
  timeZone: string   // IANA, e.g. "Europe/Berlin"
}

function httpsPostJson(url: string, token: string, obj: unknown): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const data = Buffer.from(JSON.stringify(obj))
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Content-Length': data.length,
      },
    }, res => {
      let raw = ''
      res.on('data', c => raw += c)
      res.on('end', () => {
        let parsed: any = null
        try { parsed = raw ? JSON.parse(raw) : null } catch { parsed = raw }
        resolve({ status: res.statusCode ?? 0, body: parsed })
      })
    })
    req.on('error', reject)
    req.write(data)
    req.end()
  })
}

export async function createBlocker(
  token: string,
  input: BlockerInput,
): Promise<{ id: string; webLink?: string }> {
  const payload = {
    subject: input.subject,
    body: { contentType: 'text', content: input.bodyText },
    start: { dateTime: input.startISO, timeZone: input.timeZone },
    end:   { dateTime: input.endISO,   timeZone: input.timeZone },
  }

  const { status, body } = await httpsPostJson('https://graph.microsoft.com/v1.0/me/events', token, payload)

  if (status < 200 || status >= 300 || (body && body.error)) {
    const msg = body?.error?.message ?? (typeof body === 'string' ? body : JSON.stringify(body))
    throw new Error(`Graph error: ${status} ${msg}`)
  }

  return { id: body.id, webLink: body.webLink }
}
