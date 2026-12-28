import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadPyodide } from 'pyodide'
import path from 'node:path'
import vm from 'node:vm'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { loadModule } from './load-module.mjs'

const read = (p) => readFileSync(p, 'utf8')
const json = (p) => JSON.parse(read(p))

const t = loadModule('lib/ml/types.ts')
const m = loadModule('lib/ml/models.ts')
const { runModel, region } = loadModule(
  'lib/ml/compute.ts',
  {},
  { './models': m },
)
const rows = t.students(
  json('content/projects/data/student-performance.json').rows,
)
const ids = json('content/ml/course.json')
const answers = json('tests/ml-answers.json')
const lesson = (id) => json('content/ml/lessons/' + id + '.json')
const compute = (topic, opts = {}) =>
  runModel({ topic, rows, params: { ...t.initial({ id: topic }), ...opts } })
const simple = (x) => JSON.parse(JSON.stringify(x))
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b)
test('All 13 ML lessons have complete content, independent progress and valid links', () => {
  assert.equal(new Set(ids).size, 13)
  assert.deepEqual(Object.keys(answers), ids)
  const store = new Map()
  const progress = loadModule('lib/progress.ts', {
    localStorage: {
      getItem: (k) => store.get(k),
      setItem: (k, v) => store.set(k, v),
    },
  })
  const saved = { step: 1, visited: [0, 1], complete: false }
  for (const key of [
    'broadcasting',
    'statistics:mean',
    'sql:select',
    'project:student-performance',
  ])
    progress.saveProgress(key, saved)
  for (const id of ids) {
    const l = lesson(id)
    assert.equal(l.id, id)
    assert.match(id, /^[a-z0-9-]+$/)
    for (const key of [
      'title',
      'group',
      'headline',
      'formula',
      'experiment',
      'application',
      'concept',
    ])
      assert.ok(l[key]?.trim())
    const q = l.prediction
    assert.ok(q.question && q.why && q.options[q.correct])
    assert.equal(new Set(q.options).size, 3)
    assert.ok(l.challenge.starter && l.challenge.prompt && l.challenge.hint)
    const p = { step: 2, visited: [0, 1, 2], complete: true }
    progress.saveProgress(t.lessonKey(id), p)
    assert.deepEqual(simple(progress.loadProgress(t.lessonKey(id), 2)), p)
  }
  assert.equal(store.size, 17)
  for (const key of [
    'broadcasting',
    'statistics:mean',
    'sql:select',
    'project:student-performance',
  ])
    assert.deepEqual(simple(progress.loadProgress(key, 2)), saved)
  for (const file of [
    'Classroom',
    'projects/Studio',
    'sql/SqlLab',
    'LessonLab',
  ])
    assert.match(read('components/' + file + '.tsx'), /<MLLink practice=/)
  assert.match(read('components/MLLink.tsx'), /\/ml\/\?practice=1/)
  assert.match(
    read('components/LessonLab.tsx'),
    /lessons\[\(index \+ 1\) % lessons.length\]/,
  )
})
test('Seeded holdout is repeatable, disjoint and covers all records', () => {
  assert.equal(new Set(rows.map((p) => p.name)).size, 48)
  const a = m.split(rows, 25, 2)
  assert.equal(a.test.length, 12)
  assert.equal(a.train.length, 36)
  assert.equal(new Set([...a.train, ...a.test]).size, 48)
  assert.deepEqual(a.test, m.split(rows, 25, 2).test)
  assert.notDeepEqual(a.test, m.split(rows, 25, 3).test)
  assert.throws(() => m.split(rows, 100, 1))
  assert.throws(() => compute('knn', { neighbors: 100 }))
  assert.throws(() => compute('decision-trees', { depth: Infinity }))
})
const fixture = [0, 1, 2, 3].map((x) => ({
  x,
  y: 80,
  mark: 2 * x + 3,
  label: Number(x > 1),
  name: 's' + x,
}))
test('Linear fit, tilt pivot and logistic symmetry on a separable class', () => {
  const line = m.linear(fixture)
  close(line.slope, 2)
  close(line.intercept, 3)
  close(line.error(fixture), 0)
  close(m.linear(fixture, 1).predict({ x: 1.5 }), 6)
  close(m.linear(fixture.map((r) => ({ ...r, x: 1 }))).predict({ x: 3 }), 6)
  const logistic = m.logistic(fixture)
  close(logistic.probability({ x: 1.5, y: 80 }), 0.5)
  assert.ok(logistic.probability(fixture[3]) > 0.9)
  close(m.sigmoid(Math.log(3)), 0.75)
})
test('Training-only scale, neighbor votes, pure branches and recomputed cluster centers', () => {
  const s = m.scaler(fixture)
  close(s.x.center, 1.5)
  close(s.x.sd, Math.sqrt(1.25))
  close(s.transform(fixture[0]).y, 0)
  close(m.knn(fixture, 3, true).probability(fixture[3]), 2 / 3)
  const tree = m.tree(fixture, 1)
  assert.equal(tree.leaves, 2)
  assert.equal(tree.root.split.cut, 1.5)
  close(tree.probability(fixture[3]), 1)
  close(m.gini(1, 4), 0.375)
  const km = m.kmeans(fixture, 2, 10, 1)
  assert.equal(km.converged, true)
  assert.deepEqual(simple(km.centers), [
    { x: 0.5, y: 80 },
    { x: 2.5, y: 80 },
  ])
  close(km.inertia, 0.8)
  assert.equal(km.closest(fixture[3]), 1)
  const scaled = compute('feature-scaling', { scaled: true }).report
  const raw = compute('feature-scaling').report
  assert.notDeepEqual(
    raw.dots.filter((p) => p.neighbor),
    scaled.dots.filter((p) => p.neighbor),
  )
  assert.equal(scaled.dots.filter((p) => p.neighbor && p.test).length, 0)
  close(scaled.score.accuracy, 9 / 12)
  close(raw.score.accuracy, 8 / 12)
})
test('Confusion counts, named rates, zero denominators and depth comparison', () => {
  const a = m.metrics([1, 1, 1, 0, 0, 0, 0, 0], [1, 1, 0, 1, 1, 0, 0, 0])
  assert.deepEqual(simple(a), {
    tp: 2,
    tn: 3,
    fp: 2,
    fn: 1,
    precision: 0.5,
    recall: 2 / 3,
    f1: 4 / 7,
    accuracy: 5 / 8,
  })
  for (const key of ['f1', 'precision', 'recall'])
    close(m.metrics([0], [0])[key], 0)
  const { curve } = compute('overfitting').report
  close(curve[2].train, 34 / 36)
  close(curve[2].test, 11 / 12)
  close(curve[3].train, 1)
  close(curve[3].test, 10 / 12)
  const low = compute('recall', { threshold: 5 }).report
  const high = compute('recall', { threshold: 95 }).report
  assert.ok(low.score.recall > high.score.recall)
  close(low.probability, high.probability)
  assert.notDeepEqual(low.field, high.field)
})
test('Actual student predictions and assignments agree with all summaries at slider extremes', () => {
  for (const topic of ids)
    for (const opts of [
      {},
      {
        seed: 3,
        neighbors: 15,
        depth: 7,
        threshold: 95,
        groups: 5,
        testPercent: 45,
        hours: 12,
        iterations: 12,
      },
      {
        seed: 4,
        neighbors: 1,
        depth: 1,
        threshold: 5,
        groups: 2,
        testPercent: 10,
        hours: 0,
        iterations: 0,
      },
    ]) {
      const { report: r, cases } = compute(topic, opts)
      assert.equal(r.dots.length, 48)
      assert.equal(r.dots.filter((p) => p.test).length, r.test)
      assert.equal(cases.length, 2)
      assert.ok(Math.abs(cases[0].target - cases[1].target) > 1e-7)
      assert.ok(cases.every((c) => Number.isFinite(c.target)))
      if (r.score) {
        const test = r.dots.filter((p) => p.test)
        close(
          r.score.accuracy,
          test.filter((p) => p.prediction === p.label).length / r.test,
        )
        assert.equal(
          r.score.fp,
          test.filter((p) => p.prediction === 1 && !p.label).length,
        )
      }
      if (r.cluster)
        assert.equal(
          r.sizes.reduce((a, b) => a + b),
          48,
        )
    }
})
test('Real Pyodide ML challenges on live and alternate inputs', async (t) => {
  let send
  const ready = new Promise((resolve) => {
    send = resolve
  })
  const self = {
    location: { href: 'https://example.test/workers/python.js' },
    postMessage: (m) => send(m),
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
  async function run(code, spec) {
    let result
    send = (msg) => {
      if (msg.response) result = msg.response
    }
    await self.onmessage({ data: { code, spec } })
    return result
  }

  for (const id of ids)
    await t.test(id, async () => {
      const spec = { module: 'ml', cases: compute(id).cases }
      const wrong = await run(lesson(id).challenge.starter, spec)
      assert.equal(wrong.passed, false, wrong.error ?? wrong.log)
      for (const inputs of [
        spec.cases,
        compute(id, {
          hours: 11,
          attendance: 64,
          threshold: 95,
          seed: 9,
          testPercent: 10,
          groups: 5,
        }).cases,
      ]) {
        const right = await run(answers[id], { module: 'ml', cases: inputs })
        assert.equal(right.passed, true, right.error ?? right.log)
      }
      const constant = await run('result = ' + spec.cases[0].target, spec)
      assert.equal(constant.passed, false)
      assert.match(constant.log, /new inputs/)
    })
})
test('Map regions, confusion cell selection, plot coordinates and reduced motion', () => {
  const field = region((p) => Number(p.x >= 6), 2)
  assert.ok(field[0].startsWith('M0 0H48v1H0Z'))
  assert.ok(field[1].endsWith('M48 63H96v1H48Z'))
  for (const reduce of [true, false]) {
    const coords = []
    const shape =
      (tag) =>
      ({ animate, initial, transition, ...props }) => {
        assert.equal(initial, false)
        assert.equal(transition.duration, reduce ? 0 : 0.22)
        coords.push({ ...animate })
        return createElement(tag, props)
      }
    const { default: Plot, cellOf } = loadModule(
      'components/ml/ModelPlot.tsx',
      {},
      {
        'framer-motion': {
          useReducedMotion: () => reduce,
          motion: { line: shape('line'), circle: shape('circle') },
        },
      },
    )
    assert.deepEqual(
      [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1],
      ].map((x) => cellOf(...x)),
      ['tn', 'fp', 'fn', 'tp'],
    )
    for (const topic of ids) {
      coords.length = 0
      const r = compute(topic, { hours: 6, attendance: 80 }).report
      const html = renderToStaticMarkup(
        createElement(Plot, { r, place: () => {} }),
      )
      assert.doesNotMatch(html, /NaN|Infinity/)
      assert.equal((html.match(/% attendance/g) ?? []).length, 48)
      if (!r.line) assert.deepEqual(coords.at(-1), { cx: 220, cy: 101 })
      if (r.cluster) assert.equal(coords.length, 4)
      if (r.score)
        assert.equal(
          (html.match(/stroke="var\(--miss\)"/g) ?? []).length,
          r.score.fp + r.score.fn,
        )
    }
  }
})
