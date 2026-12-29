import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { loadModule } from './load-module.mjs'
import * as model from '../lib/dashboard/model.mjs'
import { account } from '../api/account.mjs'
const { empty, merge, schema } = model
const catalog = JSON.parse(readFileSync('content/dashboard.json'))
function device() {
  const files = new Map()
  const store = {
    getItem: (k) => files.get(k) ?? null,
    setItem: (k, v) => files.set(k, v),
    removeItem: (k) => files.delete(k),
  }
  const study = loadModule('lib/study.ts', { localStorage: store })
  const attempts = loadModule(
    'lib/dashboard/attempts.ts',
    { localStorage: store, crypto: { randomUUID } },
    { '../study': study },
  )
  const local = loadModule(
    'lib/dashboard/local.ts',
    {},
    {
      '../../content/dashboard.json': { default: catalog },
      './model.mjs': model,
      './attempts': attempts,
      '../study': study,
    },
  )
  const progress = loadModule('lib/progress.ts', { localStorage: store })
  return { files, store, ...study, ...attempts, ...local, ...progress }
}
const item = (at, visited = [0], complete = false) => ({
  step: visited.at(-1),
  visited,
  complete,
  at,
})
const attempt = (day, key = 'variables', ok = true, task = 0) => ({
  day,
  key,
  ok,
  task,
  at: day * 86400000 + 1,
  id: randomUUID(),
})
const plain = (o) => JSON.parse(JSON.stringify(o))
test('Catalog covers all 73 scored units and 83 coding tasks with distinct working routes', () => {
  const d = device()
  const s = d.overview(empty(), 10)
  assert.equal(s.topics.length, 73)
  assert.equal(s.modules.length, 9)
  assert.equal(
    s.topics.reduce((v, l) => v + (l.tasks.length || 1), 0),
    83,
  )
  assert.equal(new Set(s.topics.map((x) => x.path)).size, 73)
  for (const t of s.topics) {
    assert.match(t.path, /^\/(sql\/|statistics\/|ml\/|projects\/)?#[a-z0-9-]+$/)
    assert.equal(t.path.split('#')[1], t.key.split(':').pop())
  }
  assert.equal(s.next.key, 'variables')
  assert.equal(s.percent, 0)
  assert.equal(s.streak, 0)
})
test('Reads legacy progress, partial lessons, reviews and daily plan without writing or inventing attempts', () => {
  const d = device()
  for (const key of [
    'variables',
    'sql:select',
    'ml:f1',
    'statistics:mean',
    'project:retail-sales',
  ])
    d.files.set(
      'datasteps:v1:' + key,
      JSON.stringify({ step: 1, visited: [0, 1], complete: true }),
    )
  const daily = {
    warm: 'lists',
    code: 'variables',
    day: 10,
    seconds: 17,
    solved: true,
    finished: true,
  }
  d.files.set(
    d.memoryKey,
    JSON.stringify({ reviews: d.record({}, 'lists', false, 10), daily }),
  )
  d.files.set('datasteps:theme', 'dark')
  const before = new Map(d.files)
  const data = d.read(d.store)
  const s = d.overview(data, 10)
  assert.deepEqual(d.files, before)
  assert.equal(s.done, 5)
  assert.equal(s.percent, 7)
  assert.equal(s.next.key, 'lists')
  assert.equal(data.attempts.length, 0)
  assert.equal(s.streak, 0)
  assert.deepEqual(data.daily, daily)
  assert.doesNotMatch(JSON.stringify(data), /dark/)
})
test('Practice sessions do not save. Failed and passed drafts record outcomes only', () => {
  const d = device()
  d.logAttempt('sql:select', false, true)
  assert.equal(d.files.size, 0)
  d.logAttempt('sql:select', false, false)
  const day = d.localDay()
  assert.equal(d.overview(d.read(d.store), day).next.key, 'sql:select')
  d.logAttempt('sql:select', true, false)
  const data = d.read(d.store)
  assert.equal(data.attempts.length, 2)
  assert.deepEqual(Object.keys(data.attempts[0]).sort(), [
    'at',
    'day',
    'id',
    'key',
    'ok',
    'task',
  ])
  assert.ok(d.overview(data, day).badges.find((x) => x.id === 'retry').won)
})
test('Daily goal counts distinct passing challenges and streak crosses yesterday only', () => {
  const d = device(),
    data = empty()
  data.attempts = [
    attempt(1),
    attempt(3),
    attempt(4),
    attempt(5),
    attempt(5),
    attempt(5, 'project:retail-sales', true, 1),
    attempt(5, 'project:retail-sales', true, 2),
    attempt(6, 'sql:where', false),
  ]
  assert.equal(d.overview(data, 5).today, 3)
  assert.equal(d.overview(data, 6).streak, 3)
  assert.equal(d.overview(data, 7).streak, 0)
  assert.equal(d.overview(data, 7).best, 3)
  assert.equal(d.overview(data, 6).queue[0].key, 'sql:where')
})
test('Recommendations resume recent partial work and retry an outstanding project task', () => {
  const d = device(),
    data = empty()
  data.items['ml:f1'] = item(42, [0, 1])
  data.items['sql:select'] = item(2, [0, 2])
  assert.equal(d.overview(data, 4).next.key, 'ml:f1')
  data.attempts = [
    attempt(4, 'project:retail-sales', false, 1),
    attempt(4, 'project:retail-sales', true, 2),
  ]
  assert.equal(d.overview(data, 4).next.key, 'project:retail-sales')
})
test('Merges device checkpoints, latest goal and daily result, retaining a backup and stable IDs', () => {
  const a = empty(),
    b = empty()
  a.items['ml:f1'] = item(3, [0, 1])
  b.items['ml:f1'] = item(5, [0, 2])
  a.items.variables = item(5, [0, 3], true)
  b.items.variables = item(6, [0, 1])
  a.items['project:retail-sales'] = item(4, [0, 1])
  b.items['project:retail-sales'] = item(2, [0, 2, 3])
  a.goal = { target: 3, at: 22 }
  a.daily = {
    day: 4,
    seconds: 150,
    warm: 'lists',
    code: 'variables',
    solved: true,
    finished: true,
  }
  b.daily = { ...a.daily, finished: false, seconds: 0 }
  a.attempts = [attempt(4)]
  b.attempts = [...a.attempts, attempt(5)]
  const d = device()
  d.restore(d.store, a)
  const combined = d.restore(d.store, b)
  assert.equal(combined.attempts.length, 2)
  assert.ok(combined.items.variables.complete)
  assert.ok(combined.items['ml:f1'].complete)
  assert.ok(combined.items['project:retail-sales'].complete)
  assert.deepEqual(combined.daily, a.daily)
  assert.equal(combined.goal.target, 3)
  assert.deepEqual(JSON.parse(d.files.get(d.backupKey)), plain(a))
  assert.deepEqual(plain(d.read(d.store)), plain(combined))
  assert.deepEqual(plain(merge(combined, b)), plain(combined))
  d.saveProgress('variables', { step: 0, visited: [0], complete: false })
  assert.equal(d.loadProgress('variables', 3).complete, true)
})
test('Invalid files and quota failures leave all guest state intact', () => {
  const d = device(),
    data = empty()
  d.files.set('datasteps:theme', 'dark')
  data.items.lists = item(8, [0, 2], true)
  const before = new Map(d.files)
  for (const payload of [
    { ...data, version: 2 },
    { ...data, code: 'private' },
    { ...data, items: { 'ml:f1': item(1, [12]) } },
    { ...data, items: { unknown: item(0) } },
    { ...data, attempts: [attempt(1, 'variables', true, 1)] },
    { ...data, attempts: [{ ...attempt(1), csv: 'private' }] },
  ]) {
    assert.equal(schema.safeParse(payload).success, false)
    assert.throws(() => d.restore(d.store, payload))
  }
  const fail = {
    ...d.store,
    setItem: (k, v) => {
      if (k === d.logKey) throw Error('quota')
      d.store.setItem(k, v)
    },
  }
  assert.throws(() => d.restore(fail, data))
  assert.deepEqual(before, d.files)
})
test('Missing server, cross-origin, untrusted, oversized and invalid requests never open the account database', async () => {
  const origin = 'https://example.test'
  const config = {
    ACCOUNT_ORIGIN: origin,
    ACCOUNT_MYSQL_URL: 'test',
    ACCOUNT_RATE_SECRET: 'x'.repeat(32),
  }
  let calls = 0
  const post = (headers = {}, body = { action: 'login' }, env = config) =>
    account(
      new Request(origin + '/api/account', {
        method: 'POST',
        headers: {
          origin,
          'content-type': 'application/json',
          'x-vercel-forwarded-for': '127.0.0.1',
          ...headers,
        },
        body: JSON.stringify(body),
      }),
      env,
      () => {
        calls++
        throw Error()
      },
    )
  assert.deepEqual(
    await (await account(new Request(origin + '/api/account'), {})).json(),
    { available: false },
  )
  assert.equal((await post({}, {}, {})).status, 503)
  assert.equal(
    (await post({ origin: 'https://different.example' })).status,
    403,
  )
  assert.equal(
    (await post({ 'x-vercel-forwarded-for': 'invalid' })).status,
    403,
  )
  assert.equal((await post({ 'content-type': 'text/plain' })).status, 415)
  assert.equal((await post({}, { action: 'create', csv: 'raw' })).status, 400)
  assert.equal(
    (await post({}, { action: 'sync', data: 'x'.repeat(1048577) })).status,
    400,
  )
  assert.equal(calls, 0)
})
