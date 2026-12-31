import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { isIP } from 'node:net'
import { database, mysqlAccounts } from '../lib/dashboard/database.mjs'
import { postgres } from '../lib/dashboard/neon.mjs'
import { schema } from '../lib/dashboard/model.mjs'
import { issuePass } from '../lib/tutor/allowance.mjs'

const json = (status, data) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
const error = (status) => json(status, { error: status })
function signedIn(env, id, key, status = 200) {
  const response = json(status, { account: id.slice(0, 8), key })
  if (
    env.TUTOR_MODE === 'qwen' &&
    env.TUTOR_RATE_SECRET?.length >= 32 &&
    env.TUTOR_ORIGIN === env.ACCOUNT_ORIGIN
  ) {
    const pass = issuePass(env.TUTOR_RATE_SECRET, Date.now(), id)
    response.headers.set('Set-Cookie', pass.header)
  }
  return response
}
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
  const useNeon = env.ACCOUNT_STORAGE === 'neon'
  const configured =
    origin === env.ACCOUNT_ORIGIN &&
    origin.startsWith('https://') &&
    (useNeon ? !!env.DATABASE_URL : !!env.ACCOUNT_MYSQL_URL) &&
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
    const db = useNeon
      ? postgres(env)
      : mysqlAccounts(getPool(), env.ACCOUNT_RATE_SECRET)
    if (!(await db.allow(ip, op === 'create'))) return error(429)
    if (op === 'create') {
      const key = 'ds_' + randomBytes(32).toString('base64url'),
        id = randomUUID()
      await db.create(id, digest(key))
      return signedIn(env, id, key, 201)
    }
    const auth = req.headers.get('authorization') ?? ''
    if (!/^Bearer ds_[\w-]{43}$/.test(auth)) return error(401)
    const hash = digest(auth.slice(7))
    if (op === 'sync') {
      const parsed = schema.safeParse(body.data)
      if (!parsed.success) return error(400)
      const data = await db.sync(hash, parsed.data)
      return data ? json(200, { data }) : error(401)
    }
    const user = await db.login(hash)
    if (!user) return error(401)
    if (op === 'rotate') {
      const key = 'ds_' + randomBytes(32).toString('base64url')
      return (await db.rotate(user.id, hash, digest(key)))
        ? signedIn(env, user.id, key)
        : error(401)
    }
    return signedIn(env, user.id)
  } catch (err) {
    return error(err?.name === 'ZodError' ? 422 : 503)
  }
}
export default { fetch: (req) => account(req, process.env) }
