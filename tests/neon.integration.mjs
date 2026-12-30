import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { account } from '../api/account.mjs'
import { empty } from '../lib/dashboard/model.mjs'
import { cloud, tutorQuota } from '../lib/cloud.mjs'

test('Neon sync, two writers, isolation, rotation and request limits', {
  skip: !process.env.DS_TEST_NEON,
}, async () => {
  const origin = 'https://test.example'
  const env = {
    ACCOUNT_STORAGE: 'neon',
    DATABASE_URL: process.env.DATABASE_URL,
    ACCOUNT_RATE_SECRET: randomUUID(),
    ACCOUNT_ORIGIN: origin,
  }
  const send = async (action, key, data, expected = 200) => {
    const r = await account(
      new Request(origin + '/api/account', {
        method: 'POST',
        headers: {
          origin,
          'x-vercel-forwarded-for': '192.0.2.91',
          'content-type': 'application/json',
          ...(key ? { authorization: 'Bearer ' + key } : {}),
        },
        body: JSON.stringify({ action, data }),
      }),
      env,
    )
    assert.equal(r.status, expected, action)
    return r.json()
  }
  const user = await send('create', undefined, undefined, 201)
  const key = user.key
  assert.equal((await send('login', key)).account, user.account)
  await send('sync', key, { ...empty(), code: 'private' }, 400)
  const a = empty(),
    b = empty()
  a.items.variables = { step: 2, visited: [0, 1, 2], at: 10, complete: true }
  a.attempts.push({
    id: randomUUID(),
    key: 'variables',
    ok: true,
    at: 100,
    day: 0,
    task: 0,
  })
  b.goal = { target: 4, at: 7 }
  b.attempts.push({
    id: randomUUID(),
    key: 'sql:select',
    ok: false,
    at: 200,
    day: 0,
    task: 0,
  })
  await Promise.all([send('sync', key, a), send('sync', key, b)])
  const merged = (await send('sync', key, a)).data
  assert.equal(merged.attempts.length, 2)
  assert.equal(merged.goal.target, 4)
  assert.equal(merged.items.variables.complete, true)
  assert.equal(merged.items['sql:select'].complete, false)
  const rotated = await send('rotate', key)
  await send('sync', key, empty(), 401)
  assert.deepEqual((await send('sync', rotated.key, empty())).data, merged)
  const other = await send('create', undefined, undefined, 201)
  assert.deepEqual((await send('sync', other.key, empty())).data, empty())
  const sql = cloud(env)
  const now = Math.floor(Date.now() / 60000) * 60000
  const quotas = await Promise.all(
    Array.from({ length: 6 }, () =>
      tutorQuota(sql, env.ACCOUNT_RATE_SECRET, '192.0.2.90', now),
    ),
  )
  assert.equal(quotas.filter((x) => x === 0).length, 5)
  assert.ok(quotas.includes(60))
})
