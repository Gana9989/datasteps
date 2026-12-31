import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import {
  allowance,
  issuePass,
  readPass,
  reserveCompute,
} from '../lib/tutor/allowance.mjs'
import { serveLearner } from '../api/tutor.mjs'

const secret = 'private-test-only'.repeat(3)
const today = Date.UTC(2026, 11, 30)
const day = 86400000
const ip = '192.0.2.15'
const db = new PGlite()
const sql = async (parts, ...values) => {
  const query = parts.reduce((s, p, i) => s + '$' + i + p)
  return (await db.query(query, values)).rows
}
before(async () => {
  await db.exec(readFileSync('db/postgres.sql', 'utf8'))
})
after(async () => {
  await db.close()
})
const request = (pass, signal) =>
  new Request('https://example.org/api/tutor', {
    method: 'POST',
    signal,
    headers: { cookie: pass.header.split(';')[0] },
  })
const hint = {
  source: 'qwen',
  answer: 'Generated hint',
  reference: 'Course explanation',
}
const note = { source: 'semantic', answer: hint.reference }
const generate = async (_, __, ok) => (ok ? hint : note)
const ask = (pass, minute, reply = generate, signal) =>
  serveLearner(
    request(pass, signal),
    {},
    sql,
    secret,
    ip,
    today + minute * 60000,
    reply,
  )

test('Guests behind the same address each get 15 generated replies. Reply 16 is a note', async () => {
  const a = issuePass(secret, today)
  const b = issuePass(secret, today)
  assert.notEqual(a.id, b.id)
  for (let i = 0; i < 15; i++) {
    for (const guest of [a, b]) {
      const result = await (await ask(guest, Math.floor(i / 5))).json()
      assert.equal(result.source, 'qwen')
      assert.equal(result.quota.remaining, 14 - i)
      assert.equal(result.quota.resetAt, today + day)
    }
  }
  for (const guest of [a, b]) {
    const extra = await (await ask(guest, 3)).json()
    assert.equal(extra.source, 'semantic')
    assert.equal(extra.quota.remaining, 0)
  }
  const stored = await db.query('SELECT bucket FROM ds_quota')
  for (const { bucket } of stored.rows) {
    for (const raw of [ip, a.id, b.id, hint.answer])
      assert.ok(!bucket.includes(raw))
  }
})

test('Daily account identity is shared across devices, expires at UTC midnight and never grants sign-in', async () => {
  const id = 'user-example'
  const a = issuePass(secret, today, id)
  const b = issuePass(secret, today + 1000, id)
  assert.equal(a.id, b.id)
  assert.ok(!a.header.includes(id))
  assert.equal(readPass(request(a), secret, today + day - 1).scope, 'account')
  assert.equal(readPass(request(a), secret, today + day), null)
  assert.equal(readPass(request(a), 'other', today), null)
  assert.equal((await ask(a, 1440)).status, 409)
  assert.equal((await (await ask(a, 5)).json()).quota.remaining, 14)
  assert.equal((await (await ask(b, 6)).json()).quota.remaining, 13)
  const tomorrow = issuePass(secret, today + day, id)
  assert.notEqual(a.id, tomorrow.id)
  assert.equal((await (await ask(tomorrow, 1440)).json()).quota.remaining, 14)
})

test('Only one writer wins the last reply and course fallbacks do not consume it', async () => {
  const pass = issuePass(secret, today)
  const meter = allowance(sql, secret, pass, today)
  for (let i = 0; i < 14; i++) await meter.charge()
  const fallback = await (await ask(pass, 8, async () => note)).json()
  assert.equal(fallback.quota.remaining, 1)
  const controller = new AbortController()
  const aborted = await ask(
    pass,
    8,
    async () => {
      controller.abort()
      return hint
    },
    controller.signal,
  )
  assert.equal(aborted.status, 503)
  assert.equal((await meter.read()).remaining, 1)
  const both = await Promise.all([ask(pass, 9), ask(pass, 9)])
  const result = await Promise.all(both.map((r) => r.json()))
  assert.deepEqual(result.map((r) => r.source).sort(), ['qwen', 'semantic'])
  assert.ok(result.every((r) => r.quota.remaining === 0))
  assert.equal(await meter.charge(), null)
})

test('Burst limits apply separately from the daily allowance', async () => {
  const a = issuePass(secret, today)
  for (let i = 0; i < 5; i++) assert.equal((await ask(a, 18)).status, 200)
  assert.equal((await ask(a, 18)).status, 429)
  assert.equal((await ask(issuePass(secret, today), 18)).status, 200)
  assert.equal((await (await ask(a, 19)).json()).quota.remaining, 9)
})

test('Shared CPU reservations settle and age out without resetting personal counters', async () => {
  const pass = issuePass(secret, today)
  const meter = allowance(sql, secret, pass, today)
  const settle = await reserveCompute(sql, today)
  const total = async () =>
    Number(
      (
        await db.query(
          "SELECT sum(hits) AS total FROM ds_quota WHERE bucket LIKE 'tutor-cpu/%'",
        )
      ).rows[0].total,
    )
  const pending = await total()
  await settle()
  assert.ok((await total()) < pending)
  const key = 'tutor-cpu/' + (Math.floor(today / day) - 1)
  await db.query('INSERT INTO ds_quota VALUES ($1,$2,$3)', [
    key,
    10800000,
    today + 30 * day,
  ])
  const denied = await ask(pass, 21)
  assert.equal(denied.status, 429)
  assert.equal((await denied.json()).reason, 'capacity')
  assert.equal((await meter.read()).remaining, 15)
  const recovered = await reserveCompute(sql, today + 32 * day)
  assert.ok(recovered)
  await recovered()
})
