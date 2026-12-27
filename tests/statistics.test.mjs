import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { loadModule } from './load-module.mjs'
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
const { initial, cursor, lessonKey, addStudent, removeStudent } =
  await compile('statistics/types')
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
test('Student names, marks and study hours stay paired after removing and adding a student', () => {
  const original = initial(lessons.find((l) => l.id === 'correlation'))
  const smaller = removeStudent(original, 1)
  assert.deepEqual(smaller.students.slice(0, 2), ['Ava', 'Mia'])
  assert.equal(smaller.scores[1], original.scores[2])
  assert.equal(smaller.hours[1], original.hours[2])
  const next = addStudent(smaller)
  assert.equal(next.students.at(-1), 'Ben')
  assert.equal(new Set(next.students).size, next.hours.length)
  assert.equal(next.scores.at(-1), 75)
  assert.equal(next.hours.at(-1), 4)
  assert.equal(original.students[1], 'Ben')
  let d = base
  for (let i = 0; i < 20; i++) d = removeStudent(d, 0)
  assert.equal(d.size, 2)
  assert.equal(d.scores.length, 2)
  for (let i = 0; i < 20; i++) d = addStudent(d)
  assert.equal(d.scores.length, 16)
  assert.deepEqual(d.hours, [])
})

test('Saving and restoring all Statistics lessons leaves the course, SQL and review queue unchanged', () => {
  const completed = { step: 2, visited: [0, 1, 2], complete: true }
  const previous = new Map([
    ['datasteps:current', 'variables'],
    ['datasteps:v1:variables', JSON.stringify(completed)],
    ['datasteps:sql:current', 'select'],
    [
      'datasteps:v1:sql:select',
      '{"step":3,"visited":[0,1,2,3],"complete":true}',
    ],
    ['datasteps:study:v1', '{"daily":{"finished":true}}'],
    ['datasteps:theme', 'dark'],
  ])
  const saved = new Map(previous)
  const localStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  }
  const { saveProgress } = loadModule('lib/progress.ts', { localStorage })
  for (const id of ids) {
    saveProgress(lessonKey(id), completed)
    localStorage.setItem(cursor, id)
  }
  const { loadProgress } = loadModule('lib/progress.ts', { localStorage })
  for (const [key, v] of previous) assert.equal(saved.get(key), v)
  assert.equal(saved.size, previous.size + ids.length + 1)
  for (const id of ids)
    assert.equal(loadProgress(lessonKey(id), 2).complete, true)
  assert.equal(loadProgress('variables', 3).complete, true)
  assert.equal(loadProgress('sql:select', 3).step, 3)
})

test('SVG scales, highlight positions and optional motion match known values', () => {
  let reduced = false
  const shapes = []
  function shape(tag) {
    return ({ animate, initial, transition, ...props }) => {
      assert.equal(initial, false)
      assert.equal(transition.duration, reduced ? 0 : 0.26)
      shapes.push({ tag, ...props, ...animate })
      return createElement(tag, { ...props, ...animate })
    }
  }
  const motion = {
    rect: shape('rect'),
    circle: shape('circle'),
    line: shape('line'),
  }
  const plots = loadModule(
    'components/charts/Plots.tsx',
    {},
    {
      'framer-motion': { useReducedMotion: () => reduced, motion },
    },
  )
  const data = [
    { name: 'Ava', value: 50 },
    { name: 'Ben', value: 100 },
  ]
  function render(type, props) {
    shapes.length = 0
    const html = renderToStaticMarkup(
      createElement(plots[type], { description: 'Class marks', ...props }),
    )
    assert.match(html, /role="img" aria-label="Class marks"/)
    assert.doesNotMatch(html, /NaN|Infinity/)
  }
  for (const setting of [true, false]) {
    reduced = setting
    render('ColumnPlot', { data, rule: 75, band: 10 })
    close(shapes[0].height, 98.8)
    close(shapes[1].height, 197.6)
    close(shapes[2].y1, 77.4)
    render('Histogram', { values: [1, 2, 0] })
    close(shapes[0].height, 98.8)
    close(shapes[1].height, 197.6)
    close(shapes[2].height, 0)
    render('Histogram', { values: binomial(3), tail: 2 })
    assert.deepEqual(
      shapes.map((s) => s.fill === 'var(--plot-rule)'),
      [false, false, true, true],
    )
    render('BoxPlot', { data, q1: 25, q3: 75, median: 50, whiskers: [0, 100] })
    close(shapes[0].x, 147.5)
    close(shapes[0].width, 265)
    close(shapes[1].cx, 280)
    render('ScatterPlot', {
      points: [{ ...data[0], x: 6 }],
      xMean: 6,
      mean: 50,
      slope: 10,
    })
    close(shapes[0].cx, 291)
    close(shapes[0].cy, 126.8)
  }
})
