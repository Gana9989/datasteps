import test from 'node:test'
import assert from 'node:assert/strict'
import { handle } from '../api/tutor.mjs'
import { tutorQuota } from '../lib/cloud.mjs'
const origin = 'https://test.example'
const env = {
  TUTOR_MODE: 'semantic',
  TUTOR_RATE_SECRET: 'r'.repeat(36),
  TUTOR_ORIGIN: origin,
  ACCOUNT_STORAGE: 'neon',
  DATABASE_URL: 'invalid',
}
const req = (body) =>
  new Request(
    origin + '/api/tutor',
    body
      ? {
          method: 'POST',
          headers: {
            origin,
            'x-vercel-forwarded-for': '192.0.2.55',
            'content-type': 'application/json',
          },
          body: JSON.stringify(body),
        }
      : {},
  )
test('Availability identifies the provider and consent cannot transfer across deployments', async () => {
  const call = (body) =>
    handle(req(body), env, () => {
      throw Error('unexpected network')
    })
  assert.deepEqual(await (await call()).json(), {
    available: true,
    provider: 'semantic',
  })
  const body = {
    lesson: 'Mean',
    step: '1',
    goal: 'Average',
    question: 'What is a mean?',
    consent: 'share-once',
  }
  for (const provider of ['openai', 'gateway', undefined])
    assert.equal((await call({ ...body, provider })).status, 400)
  for (const extra of [
    { code: 'token=private' },
    { csv: 'unselected' },
    { consent: undefined },
  ])
    assert.equal(
      (await call({ ...body, provider: 'semantic', ...extra })).status,
      400,
    )
})
test('Shared tutor quotas cap each minute and UTC day without storing raw addresses', async () => {
  const ip = '192.0.2.10'
  const counts = []
  const sql = async (_, ...values) => {
    assert.ok(!values.includes(ip))
    counts.push(values.at(-1))
    return counts.length === 1 ? [{ hits: 1 }] : []
  }
  assert.equal(await tutorQuota(sql, 'r'.repeat(36), ip, 1000), 86399)
  assert.deepEqual(counts, [5, 200])
  assert.equal(await tutorQuota(sql, 'r'.repeat(36), ip, 1000), 59)
  assert.deepEqual(counts, [5, 200, 5])
})
