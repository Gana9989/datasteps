import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createPool } from 'mysql2/promise'
import { account } from '../api/account.mjs'
import { empty } from '../lib/dashboard/model.mjs'

test(
  'MySQL account life cycle, isolation, rotation and two-device sync',
  { skip: !process.env.DS_TEST_MYSQL },
  async (t) => {
    const db = createPool(JSON.parse(process.env.DS_TEST_MYSQL))
    t.after(() => db.end())
    const origin = 'https://example.test',
      env = {
        ACCOUNT_ORIGIN: origin,
        ACCOUNT_MYSQL_URL: 'test',
        ACCOUNT_RATE_SECRET: randomUUID(),
      }
    async function post(action, key, data, status = 200) {
      const r = await account(
        new Request(origin + '/api/account', {
          method: 'POST',
          headers: {
            origin,
            'content-type': 'application/json',
            'x-vercel-forwarded-for': '127.0.0.1',
            ...(key ? { authorization: 'Bearer ' + key } : {}),
          },
          body: JSON.stringify({ action, data }),
        }),
        env,
        () => db,
      )
      assert.equal(r.status, status, action + ' status')
      return r.json()
    }
    const first = await post('create', null, undefined, 201)
    const second = await post('create', null, undefined, 201)
    assert.notEqual(first.account, second.account)
    const key = first.key
    assert.ok((await post('login', key)).account === first.account)
    await post('login', 'ds_' + 'a'.repeat(43), undefined, 401)
    await post('sync', key, { ...empty(), code: 'no' }, 400)
    const a = empty(),
      b = empty()
    a.items.variables = {
      step: 1,
      visited: [0, 1],
      at: 3,
      complete: true,
      review: { due: 4, last: 3, stage: 0, missed: false, misses: 0 },
    }
    a.attempts.push({
      id: randomUUID(),
      key: 'variables',
      at: 86400000,
      day: 1,
      ok: true,
      task: 0,
    })
    b.attempts.push({
      id: randomUUID(),
      key: 'sql:select',
      at: 86400001,
      day: 1,
      ok: false,
      task: 0,
    })
    b.goal = { target: 3, at: 42 }
    b.daily = {
      day: 1,
      warm: 'lists',
      code: 'variables',
      solved: true,
      finished: true,
      seconds: 14,
    }
    await Promise.all([post('sync', key, a), post('sync', key, b)])
    const both = (await post('sync', key, a)).data
    assert.equal(both.attempts.length, 2)
    assert.ok(both.items.variables.complete)
    assert.deepEqual(both.items.variables.review, a.items.variables.review)
    assert.equal(both.goal.target, 3)
    assert.deepEqual(both.daily, b.daily)
    assert.equal(
      (await post('sync', second.key, empty())).data.attempts.length,
      0,
    )
    const [rows] = await db.execute(
      'SELECT badge FROM ds_achievements WHERE LEFT(user_id,8)=?',
      [first.account],
    )
    assert.ok(rows.some((x) => x.badge === 'first'))
    const rotated = await post('rotate', key)
    await post('sync', key, empty(), 401)
    assert.equal(
      (await post('sync', rotated.key, empty())).data.attempts.length,
      2,
    )
    for (let i = 0; i < 4; i++) await post('create', null, undefined, 201)
    await post('create', null, undefined, 429)
  },
)
