/**
 * Sync API. Cloudflare serves the app's files itself and only sends /api/* here.
 *
 *   GET    /api/progress   -> 200 { version, data } or 404
 *   PUT    /api/progress   { version, data } -> 200 { version }, or 409 if someone saved in between
 *   DELETE /api/progress   -> 204
 *
 * The sync code in the Authorization header is the only credential. It has 100 random bits, so it cannot be guessed.
 */
interface Env { DB: D1Database; LIMIT: RateLimit }

const MAX_BYTES = 1_000_000
const CODE = /^Bearer ([0-9A-HJKMNP-TV-Z]{20})$/

const reply = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

async function hash(code: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`journeyman-prep:${code}`))
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function readBody(text: string): { version: number; data: object } | null {
  try {
    const { version, data } = JSON.parse(text) as { version: unknown; data: unknown }
    const ok = Number.isSafeInteger(version) && (version as number) >= 0 && typeof data === 'object' && data !== null && !Array.isArray(data)
    return ok ? { version: version as number, data: data as object } : null
  } catch { return null }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/progress') return reply(404, { error: 'Not found' })

    const { success } = await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' })
    if (!success) return reply(429, { error: 'Too many requests' })

    const code = CODE.exec(request.headers.get('Authorization') ?? '')?.[1]
    if (!code) return reply(401, { error: 'Missing or badly formed sync code' })
    const id = await hash(code)

    switch (request.method) {
      case 'GET': {
        const row = await env.DB.prepare('SELECT data, version FROM saves WHERE id = ?').bind(id).first<{ data: string; version: number }>()
        return row ? reply(200, { version: row.version, data: JSON.parse(row.data) }) : reply(404, { error: 'Nothing saved with this code' })
      }
      case 'PUT': {
        if (Number(request.headers.get('Content-Length')) > MAX_BYTES) return reply(413, { error: 'Too large' })
        const text = await request.text()
        if (text.length > MAX_BYTES) return reply(413, { error: 'Too large' })
        const body = readBody(text)
        if (!body) return reply(400, { error: 'Expected { version, data }' })
        const now = new Date().toISOString()
        const data = JSON.stringify(body.data)
        // The version check and the write are one statement, so two phones cannot overwrite each other.
        const write = body.version === 0
          ? env.DB.prepare('INSERT INTO saves (id, data, version, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT (id) DO NOTHING').bind(id, data, now)
          : env.DB.prepare('UPDATE saves SET data = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?').bind(data, now, id, body.version)
        const { meta } = await write.run()
        return meta.changes === 1 ? reply(200, { version: body.version + 1 }) : reply(409, { error: 'Saved by another device. Load it first.' })
      }
      case 'DELETE':
        await env.DB.prepare('DELETE FROM saves WHERE id = ?').bind(id).run()
        return reply(204)
      default:
        return reply(405, { error: 'Method not allowed' })
    }
  },
} satisfies ExportedHandler<Env>
