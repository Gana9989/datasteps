import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { isIP } from 'node:net'
import { database, allow, sync } from '../lib/dashboard/database.mjs'
import { schema } from '../lib/dashboard/model.mjs'

const json = (status, data) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
const error = (status) => json(status, { error: status })
const digest = (k) => createHash('sha256').update(k).digest('hex')
const max = 1024 * 1024
async function read(req) {
  if (!req.body || Number(req.headers.get('content-length')) > max) return null
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const reader = req.body.getReader()
  let bytes = 0,
    raw = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.length
      if (bytes > max) {
        await reader.cancel()
        return null
      }
      raw += decoder.decode(value, { stream: true })
    }
    return JSON.parse(raw + decoder.decode())
  } catch {
    return null
  } finally {
    reader.releaseLock()
  }
}
let pool
export async function account(
  req,
  env,
  getPool = () => (pool ??= database(env)),
) {
  const origin = new URL(req.url).origin
  const configured =
    origin === env.ACCOUNT_ORIGIN &&
    origin.startsWith('https://') &&
    !!env.ACCOUNT_MYSQL_URL &&
    env.ACCOUNT_RATE_SECRET?.length >= 32
  if (req.method === 'GET') return json(200, { available: !!configured })
  if (req.method !== 'POST') return error(405)
  if (!configured) return error(503)
  if (
    req.headers.get('origin') !== origin ||
    !['same-origin', null].includes(req.headers.get('sec-fetch-site'))
  )
    return error(403)
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return error(415)
  const ip = req.headers.get('x-vercel-forwarded-for')
  if (!ip || !isIP(ip)) return error(403)
  const body = await read(req)
  const op = body?.action
  if (
    !['create', 'login', 'sync', 'rotate'].includes(op) ||
    Object.keys(body).some(
      (k) => k !== 'action' && (op !== 'sync' || k !== 'data'),
    )
  )
    return error(400)
  try {
    const db = getPool()
    if (!(await allow(db, env.ACCOUNT_RATE_SECRET, ip, op === 'create')))
      return error(429)
    if (op === 'create') {
      const key = 'ds_' + randomBytes(32).toString('base64url'),
        id = randomUUID()
      await db.execute('INSERT INTO ds_users(id,access_hash) VALUES (?,?)', [
        id,
        digest(key),
      ])
      return json(201, { key, account: id.slice(0, 8) })
    }
    const auth = req.headers.get('authorization') ?? ''
    if (!/^Bearer ds_[\w-]{43}$/.test(auth)) return error(401)
    const hash = digest(auth.slice(7))
    if (op === 'sync') {
      const parsed = schema.safeParse(body.data)
      if (!parsed.success) return error(400)
      const data = await sync(db, hash, parsed.data)
      return data ? json(200, { data }) : error(401)
    }
    const [[user]] = await db.execute(
      'SELECT id FROM ds_users WHERE access_hash=?',
      [hash],
    )
    if (!user) return error(401)
    if (op === 'rotate') {
      const key = 'ds_' + randomBytes(32).toString('base64url')
      const [result] = await db.execute(
        'UPDATE ds_users SET access_hash=? WHERE id=? AND access_hash=?',
        [digest(key), user.id, hash],
      )
      return result.affectedRows
        ? json(200, { key, account: user.id.slice(0, 8) })
        : error(401)
    }
    return json(200, { account: user.id.slice(0, 8) })
  } catch (err) {
    return error(err?.name === 'ZodError' ? 422 : 503)
  }
}
export default { fetch: (req) => account(req, process.env) }
