import { neon } from '@neondatabase/serverless'
import { createHmac } from 'node:crypto'

export function cloud(env) {
  return neon(env.DATABASE_URL, {
    fetchOptions: { redirect: 'error', cache: 'no-store' },
  })
}

// The key is scoped to the time window and feature. No IP or message is stored.
export async function count(sql, secret, subject, window, now, limit) {
  const bucket = createHmac('sha256', secret)
    .update(Math.floor(now / window) + '/' + subject)
    .digest('hex')
  const [row] = await sql`
    WITH expired AS (
      DELETE FROM ds_quota WHERE bucket IN
        (SELECT bucket FROM ds_quota WHERE expires < ${now} ORDER BY expires LIMIT 100)
    )
    INSERT INTO ds_quota(bucket,hits,expires) VALUES (${bucket},1,${now + window})
    ON CONFLICT (bucket) DO UPDATE SET hits=ds_quota.hits+1
      WHERE ds_quota.hits < ${limit}
    RETURNING hits`
  return Boolean(
    row && Number.isInteger(row.hits) && row.hits > 0 && row.hits <= limit,
  )
}
export async function tutorQuota(sql, secret, ip, now) {
  if (!(await count(sql, secret, 'minute/' + ip, 60000, now, 5)))
    return 60 - (Math.floor(now / 1000) % 60)
  if (!(await count(sql, secret, 'global', 86400000, now, 200)))
    return 86400 - (Math.floor(now / 1000) % 86400)
  return 0
}
