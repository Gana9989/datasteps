import test from 'node:test'
import assert from 'node:assert/strict'
import { tutorResponse, cleanReply } from '../lib/tutor/generate.mjs'
import { handle } from '../api/tutor.mjs'
const question = {
  lesson: 'Variables',
  step: 'Read',
  goal: 'Understand assignment',
  question: 'What is a variable?',
}
const reference =
  'Variables\n\nAn assignment gives a value a name.\n\nWhat changes?'
const hint = 'Think of the name as a label for a value.'
test('A generated answer has its own source and consumes a generation slot', async () => {
  let n = 0
  const answer = await tutorResponse(
    question,
    reference,
    async () => ++n === 1,
    undefined,
    async () => hint,
  )
  assert.deepEqual(answer, { answer: hint, source: 'qwen', reference })
  const fallback = await tutorResponse(
    question,
    reference,
    async () => false,
    undefined,
    async () => hint,
  )
  assert.deepEqual(fallback, { answer: reference, source: 'semantic' })
  assert.equal(n, 1)
})
test('A SQL hint must distinguish filtering from computing an average', async () => {
  const notes =
    'WHERE and HAVING\n\nAVG computes a team average. HAVING filters groups.'
  const ask = (reply) =>
    tutorResponse(
      { ...question, lesson: 'SELECT', question: 'WHERE or HAVING?' },
      notes,
      () => true,
      undefined,
      async () => reply,
    )
  for (const reply of [
    'Use WHERE to filter specific teams, and HAVING to calculate their averages.',
    'WHERE filters before grouping to remove low marks, while HAVING filters after grouping to calculate the final average.',
    'WHERE filters rows before grouping. HAVING filters teams after grouping to compute their averages.',
    'HAVING groups teams by their average before calculating it.',
    'HAVING filters student rows before grouping.',
    'WHERE filters groups after aggregation. HAVING checks the rows.',
  ]) {
    assert.deepEqual(await ask(reply), { source: 'semantic', answer: notes })
  }
  for (const correct of [
    'WHERE filters rows before grouping. HAVING filters teams by their average after grouping.',
    'Use WHERE to filter individual rows before grouping, and HAVING to filter whole groups after grouping.',
  ]) {
    assert.deepEqual(await ask(correct), {
      source: 'qwen',
      answer: correct,
      reference: notes,
    })
  }
})
test('Broadcasting a subject bonus row preserves the subject columns', async () => {
  const notes = 'Broadcasting\n\nThe Math bonus applies to every Math mark.'
  const ask = (reply) =>
    tutorResponse(
      {
        ...question,
        lesson: 'Broadcasting',
        question: 'Why one bonus per subject?',
      },
      notes,
      () => true,
      undefined,
      async () => reply,
    )
  const misleading =
    'Broadcasting allows NumPy to reuse a single row across all student rows, ensuring every subject gets the same bonus value.'
  assert.deepEqual(await ask(misleading), { source: 'semantic', answer: notes })
  const correct =
    'Each bonus lines up with its subject column for every student.'
  assert.equal((await ask(correct)).source, 'qwen')
})
test('Mean and median comparisons keep the sample size fixed', async () => {
  const notes = 'Mean and median\n\nIncrease the highest existing mark.'
  const result = await tutorResponse(
    { ...question, lesson: 'Mean', question: 'What if the top mark doubles?' },
    notes,
    () => true,
    undefined,
    async () =>
      'Adding one more student to the bottom never changes the median.',
  )
  assert.deepEqual(result, { answer: notes, source: 'semantic' })
})
test('Cancelled, irrelevant or malformed answers keep the course reference', async () => {
  for (const [notes, signal] of [
    [reference, AbortSignal.abort()],
    ['Clarify your question.', undefined],
  ]) {
    let calls = 0
    const out = await tutorResponse(
      question,
      notes,
      () => ++calls,
      signal,
      async () => hint,
    )
    assert.equal(out.source, 'semantic')
    assert.equal(calls, 0)
  }
  assert.equal(
    cleanReply('A number such as 3.5 contributes to the sum. Truncat'),
    'A number such as 3.5 contributes to the sum.',
  )
  assert.equal(cleanReply('<think>unwanted output here.</think>'), '')
  assert.equal(cleanReply('Incomplete sentence'), '')
  const out = await tutorResponse(
    question,
    reference,
    async () => true,
    undefined,
    async () => '',
  )
  assert.equal(out.source, 'semantic')
})
test('A simultaneous request receives its own note and never reuses the other prompt', async () => {
  let release
  const pause = new Promise((resolve) => {
    release = resolve
  })
  const first = tutorResponse(
    question,
    reference,
    () => true,
    undefined,
    async () => {
      await pause
      return hint
    },
  )
  try {
    const other = 'Lists\n\nTry the index.\n\nWhich index?'
    assert.deepEqual(
      await tutorResponse(
        question,
        other,
        () => true,
        undefined,
        async () => hint,
      ),
      { answer: other, source: 'semantic' },
    )
  } finally {
    release()
  }
  assert.equal((await first).source, 'qwen')
})
test('Qwen requires a fresh review with the correct provider and a shared quota store', async () => {
  const origin = 'https://example.test'
  const env = {
    TUTOR_MODE: 'qwen',
    TUTOR_ORIGIN: origin,
    ACCOUNT_STORAGE: 'neon',
    DATABASE_URL: 'private',
    TUTOR_RATE_SECRET: 'x'.repeat(36),
  }
  const request = (data) =>
    new Request(
      origin + '/api/tutor',
      data
        ? {
            method: 'POST',
            headers: {
              origin,
              'content-type': 'application/json',
              'x-vercel-forwarded-for': '192.0.2.90',
            },
            body: JSON.stringify(data),
          }
        : {},
    )
  const status = await handle(request(), env, undefined, 1000)
  assert.match(
    status.headers.get('set-cookie'),
    /Secure; HttpOnly; SameSite=Strict/,
  )
  assert.deepEqual(await status.json(), {
    available: true,
    provider: 'qwen',
    quota: { scope: 'browser', limit: 15, remaining: 15, resetAt: 86400000 },
  })
  assert.deepEqual(
    await (await handle(request(), { ...env, DATABASE_URL: '' })).json(),
    { available: false },
  )
  for (const payload of [
    { provider: 'semantic', consent: 'share-once' },
    { provider: 'qwen' },
    { provider: 'qwen', consent: 'share-once', file: 'not sent' },
  ]) {
    assert.equal(
      (await handle(request({ ...question, ...payload }), env)).status,
      400,
    )
  }
})
