import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { count } from '../cloud.mjs'

const day = 86_400_000
const limit = 15
const cookie = '__Secure-ds-tutor'
const midnight = (now) => (Math.floor(now / day) + 1) * day
const tag = (secret, value) =>
  createHmac('sha256', secret).update(value).digest('base64url')

// This daily pseudonym cannot sign in or read progress. Never put account
// credentials, an account ID or an address in the cookie or the quota table.
export function issuePass(secret, now, account) {
  const scope = account ? 'account' : 'browser'
  const id = tag(
    secret,
    [scope, midnight(now), account ?? randomUUID()].join('/'),
  )
  const payload = [scope, midnight(now), id].join('.')
  const signed = payload + '.' + tag(secret, 'pass/' + payload)
  return {
    scope,
    id,
    header:
      cookie +
      '=' +
      signed +
      '; Path=/api/tutor; Secure; HttpOnly; SameSite=Strict; Max-Age=' +
      Math.ceil((midnight(now) - now) / 1000),
  }
}

export function readPass(req, secret, now) {
  const value = req.headers
    .get('cookie')
    ?.split(/;\s*/)
    .find((item) => item.startsWith(cookie + '='))
    ?.slice(cookie.length + 1)
  if (
    !value ||
    !/^(account|browser)\.\d{1,15}\.[\w-]{43}\.[\w-]{43}$/.test(value)
  )
    return null
  const [scope, expires, id, signature] = value.split('.')
  if (Number(expires) !== midnight(now)) return null
  const expected = tag(secret, 'pass/' + value.slice(0, -44))
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected)))
    return null
  return { scope, id }
}

export function allowance(sql, secret, pass, now) {
  const bucket = tag(secret, 'replies/' + pass.id)
  const report = (hits) => {
    if (!Number.isInteger(hits) || hits < 0 || hits > limit)
      throw Error('Invalid usage counter')
    return {
      scope: pass.scope,
      limit,
      remaining: limit - hits,
      resetAt: midnight(now),
    }
  }
  return {
    empty: () => report(0),
    read: async () => {
      const [row] = await sql`SELECT hits FROM ds_quota WHERE bucket=${bucket}`
      return report(row ? row.hits : 0)
    },
    // Charge only after generating a valid answer. At most 15 requests can
    // win the atomic update, including when two tabs finish simultaneously.
    charge: async () => {
      const [row] = await sql`
        INSERT INTO ds_quota(bucket,hits,expires)
        VALUES (${bucket},1,${midnight(now) + day})
        ON CONFLICT (bucket) DO UPDATE SET hits=ds_quota.hits+1
          WHERE ds_quota.hits < ${limit}
        RETURNING hits`
      return row ? report(row.hits) : null
    },
    rate: async (ip) =>
      (await count(sql, secret, 'tutor-ip/' + ip, 60000, now, 60)) &&
      (await count(sql, secret, 'tutor-minute/' + pass.id, 60000, now, 5)),
  }
}

// Keep about an hour of the Hobby allowance for other work. Reserve before
// inference and settle actual process CPU, including rejected generations.
// Today's row serializes concurrent reservations across Vercel instances.
const budgetMs = 3 * 60 * 60 * 1000
const reservation = 30_000
export async function reserveCompute(sql, now) {
  const key = 'tutor-cpu/' + Math.floor(now / day)
  const [row] = await sql`
    WITH prior AS (
      SELECT COALESCE(sum(hits),0) AS used FROM ds_quota
      WHERE bucket LIKE 'tutor-cpu/%' AND bucket <> ${key} AND expires > ${now}
    )
    INSERT INTO ds_quota(bucket,hits,expires)
    SELECT ${key}, ${reservation}::int, ${midnight(now) + 30 * day}::bigint
    WHERE (SELECT used FROM prior) + ${reservation} <= ${budgetMs}::bigint
    ON CONFLICT (bucket) DO UPDATE SET hits=ds_quota.hits+excluded.hits
    WHERE ds_quota.hits + excluded.hits + (SELECT used FROM prior) <= ${budgetMs}::bigint
    RETURNING hits`
  if (!row) return null
  const start = process.cpuUsage()
  return async () => {
    const { user, system } = process.cpuUsage(start)
    const used = Math.max(1, Math.ceil((user + system) / 1000))
    await sql`UPDATE ds_quota SET hits=hits+${used - reservation}::int WHERE bucket=${key}`
  }
}
