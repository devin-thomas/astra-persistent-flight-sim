import { Batch } from '../src/engine/signals.ts'
import { record } from './signals.ts'
import { room } from './rooms.ts'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import { fromNodeHeaders } from 'better-auth/node'
import { Problem, type Service, service } from './storage.ts'
import { library, readShare } from './library.ts'

export const BODY_BYTES = 4 * 1024 * 1024
export async function readBody(req: IncomingMessage, limit = BODY_BYTES) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
    throw new Problem(415, 'Expected JSON')
  const large = () => new Problem(413, 'Too large for this transport. Save a local file instead.')
  if (Number(req.headers['content-length']) > limit) throw large()
  if ('body' in req && req.body !== undefined) {
    if (Buffer.byteLength(JSON.stringify(req.body)) > limit) throw large()
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  }
  const parts: Buffer[] = []
  let size = 0
  for await (const bytes of req) {
    size += bytes.length
    if (size > limit) throw large()
    parts.push(bytes)
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
}
export function sameOrigin(req: IncomingMessage, origin: string) {
  if (
    req.headers.origin !== origin ||
    (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
  )
    throw new Problem(403, 'A same-origin request is required.')
}
export function send(res: ServerResponse, data: unknown, status = 200) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.statusCode = status
  res.end(JSON.stringify(data))
}
const credentials = { email: z.email().max(254), password: z.string().min(12).max(128) }
const login = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('register'), ...credentials }),
  z.strictObject({ action: z.literal('login'), ...credentials }),
  z.strictObject({ action: z.literal('logout') }),
])
async function identity(s: Service, req: IncomingMessage, res: ServerResponse) {
  const data = login.parse(await readBody(req, 4096))
  const path =
    data.action === 'register' ? 'sign-up/email' : data.action === 'login' ? 'sign-in/email' : 'sign-out'
  const body =
    data.action === 'logout'
      ? {}
      : {
          email: data.email,
          password: data.password,
          ...(data.action === 'register' ? { name: 'Pilot' } : {}),
        }
  // Use Better Auth's handler, including its CSRF and authentication safeguards.
  // Never return an identity token to browser JS.
  const headers = new Headers({ 'content-type': 'application/json', origin: s.origin })
  if (req.headers.cookie) headers.set('cookie', req.headers.cookie)
  const r = await s.auth.handler(
    new Request(s.origin + '/api/auth/' + path, { method: 'POST', headers, body: JSON.stringify(body) }),
  )
  if (!r.ok)
    throw new Problem(
      r.status === 429 ? 429 : 401,
      r.status === 429
        ? 'Authentication is busy. Try later.'
        : 'Could not sign in or register. Check the address and password.',
    )
  const cookies = r.headers.getSetCookie()
  if (cookies.length) res.setHeader('Set-Cookie', cookies)
  send(res, { ok: true })
}
export async function servePrivate(req: IncomingMessage, res: ServerResponse, url: URL) {
  const op = url.searchParams.get('op')
  if (op === 'signals' && req.method === 'POST') {
    const body = Batch.parse(await readBody(req, 8192))
    let s: Service
    try {
      s = await service(req.headers.host ?? '')
    } catch {
      return send(res, { stored: false }, 202)
    }
    sameOrigin(req, s.origin)
    try {
      const uid = req.headers.cookie
        ? (
            await s.auth.api.getSession({
              headers: fromNodeHeaders(req.headers),
              query: { disableRefresh: true, disableCookieCache: true },
            })
          )?.user.id
        : undefined
      await record(s.db, body, uid)
      return send(res, { stored: true }, 202)
    } catch {
      return send(res, { stored: false }, 202)
    }
  }
  const s = await service(req.headers.host ?? '')
  if (req.method === 'GET' && op === 'share')
    return send(res, await readShare(s.db, url.searchParams.get('id') ?? ''))
  if (req.method !== 'POST') throw new Problem(405, 'POST required')
  sameOrigin(req, s.origin)
  if (op === 'auth') return identity(s, req, res)
  const user = await s.auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
    query: { disableRefresh: true, disableCookieCache: true },
  })
  if (op === 'me')
    return send(res, { signedIn: !!user, local: !process.env.VERCEL && s.origin.startsWith('http://') })
  if (!user) throw new Problem(401, 'Sign in for this private action.')
  if (op === 'room')
    return send(res, await room(s.db, { uid: user.user.id, session: user.session.id }, await readBody(req)))
  if (op === 'library') return send(res, await library(s.db, user.user.id, await readBody(req)))
  throw new Problem(404, 'Unknown operation')
}
export function fail(res: ServerResponse, e: unknown) {
  if (e instanceof Problem) return send(res, { error: e.message }, e.status)
  if (e instanceof z.ZodError || e instanceof SyntaxError)
    return send(res, { error: 'Invalid request. Check fields and format.' }, 400)
  // Provider errors can contain DSNs and payloads. Do not echo or log them.
  return send(res, { error: 'Service unavailable. Local flights and files still work.' }, 503)
}
