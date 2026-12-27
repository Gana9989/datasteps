import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { loadPyodide } from 'pyodide'
import ts from 'typescript'
const read = (file) => readFileSync(file, 'utf8')
const json = (file) => JSON.parse(read(file))
async function compile(name) {
  const js = ts.transpileModule(read('lib/' + name + '.ts'), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText
  return import(
    'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
  )
}
const { analyze, calculate, histogram, drawIndices, binomial } =
  await compile('statistics/math')
const { initial, cursor, lessonKey } = await compile('statistics/types')
const ids = json('content/statistics/course.json')
const lessons = ids.map((id) =>
  json('content/statistics/lessons/' + id + '.json'),
)
const answers = json('tests/statistics-answers.json')
const base = initial(lessons[0])
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, a + ' vs ' + b)
test('Statistics catalog, navigation, prediction answers and progress keys', () => {
  const expected = [
    'mean',
    'median',
    'mode',
    'variance',
    'standard-deviation',
    'outliers',
    'probability',
    'distributions',
    'sampling',
    'correlation',
    'covariance',
    'hypothesis-testing',
  ]
  assert.deepEqual(ids, expected)
  assert.deepEqual(
    lessons.map((l) => l.id),
    expected,
  )
  assert.deepEqual(Object.keys(answers), expected)
  assert.equal(readdirSync('content/statistics/lessons').length, 12)
  assert.equal(cursor, 'datasteps:statistics:current')
  const correct = [
    '73',
    '70',
    '65 and 80',
    '100',
    '6 points',
    '29',
    '50%',
    '2',
    '0 points',
    '−1',
    '10',
    'Fail to reject the null',
  ]
  lessons.forEach((lesson, i) => {
    const q = lesson.prediction
    assert.equal(q.options[q.correct], correct[i])
    assert.equal(new Set(q.options).size, 3)
    for (const field of [
      'title',
      'headline',
      'concept',
      'application',
      'experiment',
      'formula',
      'group',
    ])
      assert.ok(lesson[field])
    assert.ok(
      q.why && q.question && lesson.challenge.hint && lesson.challenge.prompt,
    )
    assert.equal(lessonKey(lesson.id), 'statistics:' + lesson.id)
    assert.equal(
      lesson.hours?.length ?? 0,
      lesson.chart === 'scatter' ? lesson.scores.length : 0,
    )
  })
})
test('Known population, sample, quantiles, repeated modes and outlier fences', () => {
  const data = { ...base, scores: [2, 4, 4, 4, 5, 5, 7, 9] }
  const r = analyze(data)
  assert.deepEqual(
    [r.mean, r.median, r.variance, r.sd, r.q1, r.q3, r.low, r.high],
    [5, 4.5, 4, 2, 4, 5.5, 1.75, 7.75],
  )
  assert.deepEqual(r.modes, [4])
  assert.deepEqual(r.whiskers, [2, 7])
  assert.deepEqual(r.outliers, [9])
  close(analyze({ ...data, sampleEstimate: true }).variance, 32 / 7)
  assert.deepEqual(analyze({ ...base, scores: [1, 2, 2, 3, 3] }).modes, [2, 3])
  assert.deepEqual(analyze({ ...base, scores: [11, 2, 8] }).modes, [])
  assert.equal(analyze({ ...base, scores: [40, 40, 40] }).sd, 0)
})
test('Pearson correlation and covariance use paired observations with both divisors', () => {
  const d = { ...base, scores: [90, 80, 70], hours: [1, 2, 3] }
  const r = analyze(d)
  close(r.covariance, -20 / 3)
  close(analyze({ ...d, sampleEstimate: true }).covariance, -10)
  close(r.r, -1)
  assert.equal(r.slope, -10)
  close(analyze({ ...d, scores: [5, 10, 15] }).r, 1)
  close(analyze({ ...d, scores: [10, 5, 10] }).r, 0)
  for (const data of [
    { ...d, hours: [1, 1, 1] },
    { ...d, scores: [7, 7, 7] },
  ]) {
    const { report, cases } = calculate({ topic: 'correlation', data })
    assert.equal(report.r, null)
    assert.equal(cases.length, 0)
  }
})
test('Bins include 100, cutoff includes ties and binomial tests use the inclusive upper tail', () => {
  assert.deepEqual(
    histogram([0, 19, 20, 59, 60, 72, 80, 100], 5),
    [2, 1, 1, 2, 2],
  )
  assert.deepEqual(binomial(3), [0.125, 0.375, 0.375, 0.125])
  const data = initial(lessons.at(-1))
  const r = analyze(data)
  assert.equal(r.hits, 8)
  assert.equal(r.probability, 0.8)
  assert.equal(r.p, 56 / 1024)
  assert.equal(r.reject, false)
  assert.equal(analyze({ ...data, alpha: 6 }).reject, true)
  assert.equal(analyze({ ...base, cutoff: 0 }).p, 2 ** -8)
  assert.equal(analyze({ ...base, cutoff: 100 }).p, 1)
})
test('Sampling is reproducible without replacement and invalid inputs are rejected', () => {
  const sample = drawIndices(8, 4, 2)
  assert.equal(new Set(sample).size, 4)
  assert.deepEqual(sample, drawIndices(8, 4, 2))
  assert.notDeepEqual(sample, drawIndices(8, 4, 3))
  const all = analyze({ ...base, size: 8 })
  assert.equal(all.mean, all.sampleMean)
  for (const invalid of [
    { scores: [] },
    { scores: [3] },
    { scores: [1, NaN, 3] },
    { scores: [10, 101, 33] },
    { size: 9 },
    { bins: 0 },
    { hours: [1, 2] },
  ])
    assert.throws(() => analyze({ ...base, ...invalid }))
})
test('Real Python worker validates each starter, solution and edited dataset', async (t) => {
  let send
  const ready = new Promise((resolve) => {
    send = resolve
  })
  const self = {
    location: { href: 'https://example.test/workers/python.js' },
    postMessage: (msg) => send(msg),
  }
  vm.runInNewContext(read('public/workers/python.js'), {
    URL,
    self,
    importScripts: () => {},
    fetch: async (url) => ({
      ok: true,
      text: async () => read('public' + url),
    }),
    loadPyodide: () =>
      loadPyodide({
        indexURL: path.resolve('public/runtime/pyodide') + path.sep,
      }),
  })
  assert.equal((await ready).type, 'ready')
  async function run(code, cases) {
    let result
    send = (msg) => {
      if (msg.response) result = msg.response
    }
    await self.onmessage({
      data: { code, spec: { module: 'statistics', cases } },
    })
    return result
  }
  for (const lesson of lessons)
    await t.test(lesson.title, async () => {
      const data = initial(lesson)
      const { cases } = calculate({ topic: lesson.id, data })
      assert.equal(cases.length, 2)
      const wrong = await run(lesson.challenge.starter, cases)
      assert.equal(wrong.passed, false, wrong.log ?? wrong.error)
      const good = await run(answers[lesson.id], cases)
      assert.equal(good.passed, true, good.error ?? good.log)
      const edited = {
        ...data,
        scores: data.scores.map((v, i) => (i === 0 ? 43 : v)),
        bins: 7,
        size: 2,
        draw: 7,
        sampleEstimate: true,
      }
      const again = await run(
        answers[lesson.id],
        calculate({ topic: lesson.id, data: edited }).cases,
      )
      assert.equal(again.passed, true, again.error ?? again.log)
    })
  const { cases } = calculate({ topic: 'mean', data: base })
  assert.match(
    (await run('result = ' + cases[0].target, cases)).log,
    /different class/,
  )
  assert.match((await run('result =', cases)).error, /SyntaxError/)
  assert.equal((await run('result = float("nan")', cases)).passed, false)
  assert.equal((await run(answers.mean, cases)).passed, true)
})
