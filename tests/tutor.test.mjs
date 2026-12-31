import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { loadModule } from './load-module.mjs'
import { handle } from '../api/tutor.mjs'
import * as privacy from '../lib/tutor/privacy.mjs'
const json = (p) => JSON.parse(readFileSync(p, 'utf8'))
const bank = json('content/tutor/drills.json')
const coach = loadModule(
  'lib/tutor/coach.ts',
  {},
  { '../../content/tutor/drills.json': { default: bank } },
)
const request = (globals) =>
  loadModule('lib/tutor/request.ts', globals, { './privacy.mjs': privacy })
const { prepare } = request({})
const topics = Object.entries(bank).map(([id, d]) => ({ id, title: d.title }))
const base = {
  id: 'variables',
  mode: 'course',
  title: 'Variables',
  code: 'scores = [3, 5]\nresult = scores[0]',
  step: 'Challenge',
  goal: 'Calculate a mark.',
  clue: 'Trace a score.',
  tip: 'Follow the positions.',
  topics,
}
const idsFor = (group) => json('content/' + group + '/course.json')
test('Every lesson, project and explorer gets three progressive hints and three checked practice rounds', () => {
  const lessons = readdirSync('content/lessons', {
    recursive: true,
    encoding: 'utf8',
  })
    .filter((f) => f.endsWith('.json'))
    .map((path) => json('content/lessons/' + path).id)
  const groups = [
    lessons,
    idsFor('sql'),
    idsFor('statistics'),
    idsFor('ml'),
    idsFor('projects'),
    ['explorer'],
  ]
  const ids = groups.flat()
  assert.equal(ids.length, 74)
  assert.deepEqual(new Set(ids), new Set(Object.keys(bank)))
  for (const group of groups)
    for (const id of group) {
      const c = {
        ...base,
        id,
        topics: topics.filter((t) => group.includes(t.id)),
      }
      const d = bank[id]
      assert.ok(Object.values(d).every((v) => v.trim().length))
      assert.equal(new Set(coach.hints(c).map((x) => x.body)).size, 3)
      const prompts = new Set()
      for (const n of [0, 1, 2]) {
        const q = coach.practice(c, n)
        assert.ok(q.why)
        assert.equal(q.choices[q.correct], [d.right, d.title, d.idea][n])
        assert.notEqual(q.choices[1 - q.correct], q.choices[q.correct])
        prompts.add(q.question)
      }
      assert.equal(prompts.size, 3)
    }
})
test('Runtime and checker issues point to the current line and offer a concrete next step', () => {
  const problem = coach.diagnose({
    ...base,
    issue: 'Line 2 · IndexError: out of bounds',
  })
  assert.equal(problem.row, 'result = scores[0]')
  assert.equal(problem.position, 2)
  assert.match(problem.note, /zero/)
  for (const [issue, text] of [
    ['KeyError', 'heading'],
    ['NameError', 'spelling'],
    ['ZeroDivisionError', 'denominator'],
    ['TypeError', 'type'],
    ['broadcast', 'dimension'],
    ['another shape cannot reshape', 'Multiply'],
    ['different set of rows', 'variables'],
    ['a finite number', 'result'],
  ])
    assert.match(coach.diagnose({ ...base, issue }).note, new RegExp(text, 'i'))
  for (const [issue, text] of [
    ['no such column: scince', 'column names'],
    ['near "SELECT": syntax error', 'comma'],
    ['no such table: unknown', 'FROM'],
    ['ambiguous column name', 'alias'],
  ])
    assert.match(
      coach.diagnose({ ...base, mode: 'sql', issue }).note,
      new RegExp(text, 'i'),
    )
  assert.equal(coach.diagnose(base).title, 'No current error')
})
test('Walkthroughs cover assignments, common array/table/chart operations and SQL clauses without executing the draft', () => {
  for (const [line, text] of [
    ['a = np.array([1])', 'NumPy'],
    ['result = scores[1:3]', 'range'],
    ['for score in marks:', 'Repeat'],
    ['df.groupby("a").mean()', 'groups'],
    ['plt.bar(names, scores)', 'chart'],
    ['result = sum(votes)/len(votes)', 'denominator'],
    ['import pandas as pd', 'shorter name'],
  ])
    assert.match(coach.explain(line), new RegExp(text, 'i'))
  const query = coach.explain(
    'SELECT name FROM students WHERE math > 80 ORDER BY name',
    true,
  )
  for (const v of ['columns', 'source', 'condition', 'Sort'])
    assert.ok(query.includes(v))
})
test('Local retrieval uses lesson terms, question intent and current draft', () => {
  assert.match(
    coach.reply(base, 'How does broadcasting work?').title,
    /broadcasting/i,
  )
  assert.match(
    coach.reply(base, 'What is precision and recall?').note,
    /recall/i,
  )
  assert.match(
    coach.reply(base, 'difference between precision and recall').note,
    /predicted positives/i,
  )
  assert.match(coach.reply(base, 'What happens on line 2?').note, /brackets/)
  assert.equal(coach.reply(base, 'practice question').action, 'Practice')
  assert.equal(
    coach.reply({ ...base, issue: 'NameError' }, 'fix my error').action,
    'Debug',
  )
  assert.equal(coach.reply(base, 'explain my code').action, 'Explain')
  assert.equal(coach.reply(base, 'zxvqq').action, 'Hints')
})
test('Revision prioritizes a failed run, missed and due lessons, then unfinished work without writing progress', () => {
  const c = {
    ...base,
    issue: 'IndexError',
    topics: [
      { id: 'finished', progress: { complete: true } },
      { id: 'active', progress: { step: 2, visited: [1] } },
      { id: 'due', due: true },
      { id: 'variables' },
      { id: 'retry', missed: true },
    ],
  }
  const saved = JSON.stringify(c)
  assert.equal(
    coach
      .recommend(c)
      .map((t) => t.id)
      .join(','),
    'variables,retry,due',
  )
  assert.equal(
    coach
      .recommend({ ...c, issue: '' })
      .map((t) => t.id)
      .join(','),
    'retry,due,active',
  )
  assert.equal(JSON.stringify(c), saved)
})
test('Opt-in fields are independent, redacted and bounded. No CSV, progress or prior questions enter messages', () => {
  const c = {
    ...base,
    code:
      'password = "hidden"\nprint("student@example.org")\n' +
      'var = 2\n'.repeat(500),
    issue: 'error at C:\\Users\\Private\\file.py',
    rows: [['private data']],
    name: 'file.csv',
  }
  const minimal = prepare(c, 'Explain it', false, false)
  assert.deepEqual(Object.keys(minimal), ['lesson', 'step', 'goal', 'question'])
  assert.equal(prepare(c, 'Explain', true, false).error, undefined)
  assert.equal(prepare(c, 'Explain', false, true).code, undefined)
  const opted = prepare(c, 'Explain my draft', true, true)
  assert.ok(opted.code.length <= 1600)
  assert.doesNotMatch(
    JSON.stringify(opted),
    /hidden|student@|Private|private data|file.csv|topics/,
  )
  assert.doesNotMatch(
    privacy.scrub('Bearer testtest999 github_pat_xxxxxxx'),
    /testtest999|xxxxxxx/,
  )
})
const origin = 'https://learn.example'
const env = {
  TUTOR_ORIGIN: origin,
  TUTOR_RATE_SECRET: 'a'.repeat(36),
  OPENAI_API_KEY: 'test-model',
  UPSTASH_REDIS_REST_URL: 'https://test.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'test-redis',
}
const req = (data, headers = {}, method = 'POST') =>
  new Request(origin + '/api/tutor', {
    method,
    headers: {
      origin,
      'x-vercel-forwarded-for': '192.0.2.55',
      'content-type': 'application/json',
      ...headers,
    },
    body: data ? JSON.stringify(data) : undefined,
  })
const consent = {
  ...prepare(base, 'What happens on line 1?', true, false),
  consent: 'share-once',
}
const quota = (ip = 1, total = 1) =>
  Response.json([ip, 1, total, 1].map((result) => ({ result })))
const completion = () =>
  Response.json({
    status: 'completed',
    output: [
      {
        type: 'message',
        role: 'assistant',
        content: [
          {
            type: 'output_text',
            text: 'The brackets collect your scores. Which index comes first?',
          },
        ],
      },
    ],
  })
test('Configuration, same-origin policy and one-request consent are enforced before outbound traffic', async () => {
  let count = 0
  const never = () => {
    count++
    throw Error('unexpected network')
  }
  const status = await handle(req(null, {}, 'GET'), {}, never)
  assert.deepEqual(await status.json(), { available: false })
  assert.equal((await handle(req(consent), {}, never)).status, 503)
  assert.equal((await handle(req(null, {}, 'DELETE'), env, never)).status, 405)
  for (const [headers, code] of [
    [{ origin: 'https://elsewhere.example' }, 403],
    [{ 'sec-fetch-site': 'cross-site' }, 403],
    [{ 'content-type': 'text/plain' }, 415],
    [{ 'x-vercel-forwarded-for': '' }, 503],
  ])
    assert.equal((await handle(req(consent, headers), env, never)).status, code)
  for (const invalid of [
    { consent: false },
    { consent: undefined },
    { code: 'password = hidden' },
    { code: 'a'.repeat(1601) },
    { question: '' },
    { question: '🧠'.repeat(3000) },
    { error: ['wrong'] },
    { file: 'csv' },
    { rows: [[1, 2]] },
    { model: 'override' },
  ]) {
    assert.equal(
      (await handle(req({ ...consent, ...invalid }), env, never)).status,
      400,
    )
  }
  assert.equal(count, 0)
})
test('Quota blocks per-minute and daily excess and fails closed on broken or unavailable rate store', async () => {
  for (const [res, status] of [
    [quota(6), 429],
    [quota(2, 201), 429],
    [Response.json([{ error: 'down' }]), 503],
    [new Response('outage', { status: 503 }), 503],
  ]) {
    let calls = 0
    const r = await handle(req(consent), env, async () => {
      calls++
      return res
    })
    assert.equal(calls, 1)
    assert.equal(r.status, status)
    if (status === 429) assert.ok(Number(r.headers.get('Retry-After')) > 0)
  }
})
test('Online tutor forwards only reviewed fields after a successful distributed quota check', async () => {
  const calls = []
  const r = await handle(req(consent), env, async (url, opts) => {
    calls.push({ url, body: JSON.parse(opts.body) })
    return calls.length === 1 ? quota() : completion()
  })
  assert.equal(r.status, 200)
  assert.match((await r.json()).answer, /brackets/)
  assert.match(r.headers.get('Cache-Control'), /no-store/)
  assert.equal(calls.length, 2)
  assert.equal(calls[0].url, env.UPSTASH_REDIS_REST_URL + '/multi-exec')
  assert.doesNotMatch(JSON.stringify(calls[0]), /192\.0\.2|scores|test-model/)
  assert.equal(calls[1].url, 'https://api.openai.com/v1/responses')
  assert.equal(calls[1].body.store, false)
  assert.equal(calls[1].body.tools, undefined)
  assert.deepEqual(
    JSON.parse(calls[1].body.input),
    JSON.parse(JSON.stringify(prepare(base, consent.question, true, false))),
  )
})
test('Upstream failures and malformed completions return safe errors without secrets or raw responses', async () => {
  for (const response of [
    () => {
      throw Error('internal detail')
    },
    () => new Response('internal detail', { status: 401 }),
    () => Response.json({ status: 'incomplete' }),
  ]) {
    const r = await handle(req(consent), env, async (url) =>
      url.includes('upstash') ? quota() : response(),
    )
    assert.equal(r.status, 503)
    assert.doesNotMatch(await r.text(), /internal|test-model|test-redis/)
  }
})
test('Device-only prompts require an available model and dispose the session without a network call', async () => {
  let disposed = false
  const model = {
    availability: async () => 'available',
    create: async () => ({
      prompt: async (text) =>
        text.includes(consent.question) ? 'Try the first line.' : '',
      destroy: () => {
        disposed = true
      },
    }),
  }
  const api = request({ LanguageModel: model })
  assert.equal(await api.hasModel(), true)
  assert.match(
    await api.answer(consent, false, new AbortController().signal),
    /Try/,
  )
  assert.ok(disposed)
  model.availability = async () => 'downloadable'
  assert.equal(await api.hasModel(), false)
})
test('The course reference arrives with the generated reply in a single request', async () => {
  let calls = 0
  const reference = 'Broadcasting\n\nOne bonus per subject.\n\nWhich column changes?'
  const service = request({
    fetch: async () => {
      calls++
      return Response.json({ source: 'qwen', answer: 'Check the shape.', reference })
    },
  })
  let received
  const hint = await service.answer(
    consent,
    true,
    new AbortController().signal,
    'qwen',
    (source, notes) => {
      received = { source, notes }
    },
  )
  assert.equal(calls, 1)
  assert.equal(hint, 'Check the shape.')
  assert.deepEqual(received, { source: 'qwen', notes: reference })
})
test('Availability probe carries no student content and offline errors leave local guidance intact', async () => {
  const sends = []
  const service = request({
    fetch: async (url, opts) => {
      sends.push({ url, opts })
      return new Response('', { status: 429 })
    },
  })
  const { signal } = new AbortController()
  assert.equal(await service.canSend(signal), false)
  assert.equal(sends[0].opts.body, undefined)
  assert.equal(sends[0].opts.credentials, 'same-origin')
  await assert.rejects(() => service.answer(consent, true, signal), /limit/)
  assert.equal(sends[1].url, '/api/tutor')
  assert.equal(JSON.parse(sends[1].opts.body).consent, 'share-once')
  assert.equal(coach.hints(base).length, 3)
})
