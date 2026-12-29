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
const types = loadModule('lib/projects/types.ts')
const imports = { './types': types }
const csv = loadModule('lib/projects/csv.ts', { TextDecoder }, imports)
const math = loadModule('lib/projects/analyze.ts', {}, imports)
const { analyze } = math
const ids = json('content/projects/course.json')
const projects = ids.map((id) => ({
  ...json('content/projects/' + id + '.json'),
  table: json('content/projects/data/' + id + '.json'),
}))
const answers = json('tests/project-answers.json')
const simple = (v) => JSON.parse(JSON.stringify(v))
const base = { filters: [], page: 0 }
test('Five complete project briefs, objectives and distinct reference cases', () => {
  assert.deepEqual(ids, [
    'retail-sales',
    'student-performance',
    'customer-churn',
    'house-prices',
    'exploratory-analysis',
  ])
  assert.deepEqual(Object.keys(answers), ids)
  assert.deepEqual(
    projects.map((p) => p.table.rows.length),
    [72, 48, 96, 64, 60],
  )
  for (const [i, p] of projects.entries()) {
    assert.equal(p.id, ids[i])
    for (const name of ['title', 'short', 'insight', 'description', 'problem'])
      assert.ok(p[name])
    assert.equal(p.tasks.length, 3)
    for (const task of p.tasks) {
      assert.ok(task.title && task.prompt && task.hint && task.starter)
      assert.ok(task.targets.every(Number.isFinite))
      assert.notEqual(task.targets[0], task.targets[1])
    }
    const { columns, rows } = p.table
    assert.equal(new Set(rows.map((row) => row[0])).size, rows.length)
    assert.ok(rows.every((row) => row.length === columns.length))
    const chart = analyze(p.table, { ...base, chart: p.chart }).plot
    assert.ok(chart.points.length || chart.bars.length)
  }
})
test('CSV handles escaped quotes, multiline records, BOM, alternate separators, missing cells and Unicode', async () => {
  const t = csv.parseCsv(
    '\uFEFFcity,name,note,amount\r\n"São Paulo","A, B","she said ""hi""",12.5\r\n東京,猫,"two\nlines",NA\r\n\r\n',
  )
  assert.deepEqual(simple(t.rows), [
    ['São Paulo', 'A, B', 'she said "hi"', '12.5'],
    ['東京', '猫', 'two\nlines', null],
  ])
  assert.deepEqual(simple(csv.parseCsv('a;b;c\n ;n/a;null').rows), [
    [null, null, null],
  ])
  const tsv = await csv.readFile(
    new File(['id\tvalue\n001\t-3.6e2'], 'test.CSV'),
  )
  assert.deepEqual(simple(tsv.rows), [['001', '-3.6e2']])
  assert.equal(analyze(tsv, base).profiles[1].mean, -360)
  assert.equal(csv.parseCsv('id,note\r1,"=1+1"').rows[0][1], '=1+1')
  await assert.rejects(
    csv.readFile(new File([Uint8Array.of(255, 254)], 'bad.csv')),
    /UTF-8/,
  )
  await assert.rejects(csv.readFile(new File(['a\n1'], 'bad.txt')), /csv/)
})
test('CSV rejects malformed records and enforces byte, column, row, header, field and cell budgets', async () => {
  for (const v of [
    '',
    'header',
    'a,a\n1,2',
    'a,\n1,2',
    'a,b\n1',
    'a,b\n1,2,3',
    'a\n"x',
    'a\n"b"c',
    'a\nfoo"bar',
    'a\n\0',
    'x'.repeat(101) + '\nvalue',
  ])
    assert.throws(() => csv.parseCsv(v))
  await assert.rejects(
    csv.readFile({ name: 'test.csv', size: types.limits.bytes + 1 }),
    /2 MiB/,
  )
  assert.throws(() => csv.parseCsv('c,'.repeat(61) + '\n'), /60 columns/)
  assert.throws(() => csv.parseCsv('c\n' + 'x\n'.repeat(10001)), /10,000/)
  assert.throws(() => csv.parseCsv('c\n' + 'x'.repeat(4097)), /4,096/)
  assert.throws(
    () =>
      csv.parseCsv(
        Array.from({ length: 25 }, (_, i) => i).join(',') +
          '\n' +
          ('2,'.repeat(24) + '1\n').repeat(8001),
      ),
    /200,000/,
  )
})
const table = csv.parseCsv('team,n,y\nA,0,10\nA,4,20\nB,8,30\nB,8,40\nC,,50')
const chart = (kind, x = 'team', y = 'n') =>
  analyze(table, { ...base, chart: { kind, x, y } }).plot
test('Profiles, numeric sorting, combined filters, empty views and pages', () => {
  const r = analyze(table, base)
  assert.equal(r.missing, 1)
  const { min, max, mean, median, sd, sum, distinct } = r.profiles[1]
  assert.deepEqual(
    [min, max, mean, median, sd, sum, distinct],
    [0, 8, 5, 6, Math.sqrt(11), 20, 3],
  )
  const filters = [
    { column: 'team', op: 'equals', value: 'a' },
    { column: 'n', op: 'gte', value: '4' },
  ]
  assert.equal(analyze(table, { ...base, filters }).rows[0].id, 2)
  assert.equal(
    analyze(table, { ...base, filters: [{ column: 'n', op: 'missing' }] })
      .count,
    1,
  )
  assert.equal(
    analyze(table, {
      ...base,
      filters: [{ column: 'team', op: 'contains', value: 'abc' }],
    }).count,
    0,
  )
  assert.deepEqual(
    simple(
      analyze(table, {
        ...base,
        sort: { name: 'n', ascending: false },
      }).rows.map((r) => r.id),
    ),
    [3, 4, 2, 1, 5],
  )
  const last = analyze(projects[0].table, { ...base, page: 200 })
  assert.equal(last.page, 8)
  assert.equal(last.rows.at(-1).id, 72)
})
test('Chart captions use the filtered counts for rows, groups and complete pairs', () => {
  const classroom = csv.parseCsv(read('tests/fixtures/classroom.csv'))
  const caption = (column, op, value, kind = 'count', x = 'group') =>
    analyze(classroom, {
      ...base,
      filters: [{ column, op, value }],
      chart: { kind, x, y: 'mark' },
    }).plot.caption
  assert.equal(caption('mark', 'missing', ''), '2 rows across 1 group')
  assert.equal(caption('name', 'equals', 'Ava'), '1 row across 1 group')
  assert.equal(caption('mark', 'present', ''), '4 rows across 2 groups')
  assert.match(
    caption('hours', 'lte', '3', 'scatter', 'hours'),
    /1 of 1 pair · 1 incomplete row omitted$/,
  )
})
test('Chart counts, sums, means, bin edges, complete pairs and display caps', () => {
  assert.deepEqual(simple(chart('count').bars.map((b) => b.value)), [2, 2, 1])
  assert.deepEqual(simple(chart('sum').bars.map((b) => b.value)), [16, 4])
  assert.deepEqual(simple(chart('mean').bars.map((b) => b.value)), [8, 2])
  assert.deepEqual(
    simple(chart('histogram', 'n').bars.map((b) => b.value)),
    [1, 3],
  )
  assert.equal(chart('scatter', 'n', 'y').points.length, 4)
  const same = analyze(csv.parseCsv('v\n2\n2'), {
    ...base,
    chart: { kind: 'histogram', x: 'v' },
  })
  assert.equal(same.plot.bars[0].value, 2)
  const big = csv.parseCsv(
    'n,m\n' +
      Array.from({ length: 1000 }, (_, i) => [i, i + 1].join(',')).join('\n'),
  )
  assert.equal(
    analyze(big, { ...base, chart: { kind: 'scatter', x: 'n', y: 'm' } }).plot
      .points.length,
    500,
  )
  assert.equal(analyze(big, base).plot.bars.length, 10)
  assert.equal(
    analyze(big, { ...base, chart: { kind: 'count', x: 'n', y: '' } }).plot.bars
      .length,
    10,
  )
})
test('Worker handles a file, recomputes a view and recovers from bad CSV', async () => {
  let reply
  const self = {
    postMessage: (v) => {
      reply = v
    },
  }
  loadModule(
    'lib/projects/explorer.worker.ts',
    { self },
    { './analyze': math, './csv': csv },
  )
  const run = (serial, source, options = base) =>
    self.onmessage({ data: { serial, source, options } })
  await run(1, { file: new File(['a\n1\n2'], 'test.csv') })
  assert.equal(reply.report.count, 2)
  await run(2, undefined, {
    ...base,
    filters: [{ column: 'a', op: 'lte', value: '1' }],
  })
  assert.equal(reply.report.count, 1)
  await run(3, { file: new File(['bad'], 'invalid.csv') })
  assert.ok(reply.error)
  await run(4, { table })
  assert.equal(reply.report.missing, 1)
  assert.equal(reply.serial, 4)
})
test('Project progress preserves other courses and restores after a reload', () => {
  const saved = new Map(
    [
      'datasteps:current',
      'datasteps:sql:current',
      'datasteps:statistics:current',
      'datasteps:study:v1',
      'datasteps:v1:variables',
      'datasteps:v1:sql:select',
      'datasteps:v1:statistics:mean',
    ].map((k) => [k, 'previous']),
  )
  const prior = new Map(saved)
  const localStorage = {
    getItem: (k) => saved.get(k),
    setItem: (k, v) => saved.set(k, v),
  }
  const { saveProgress } = loadModule('lib/progress.ts', { localStorage })
  for (const id of ids) {
    saveProgress(types.keyFor(id), {
      step: 4,
      visited: [0, 1, 2, 3],
      complete: true,
    })
    localStorage.setItem(types.cursor, id)
  }
  const { loadProgress } = loadModule('lib/progress.ts', { localStorage })
  for (const id of ids)
    assert.equal(loadProgress(types.keyFor(id), 4).complete, true)
  for (const [k, v] of prior) assert.equal(saved.get(k), v)
  assert.equal(saved.size, prior.size + 6)
})
test('Real Pyodide project checks with original and alternate rows', async (t) => {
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
  for (const p of projects)
    for (const [i, task] of p.tasks.entries()) {
      await t.test(p.short + ' / ' + task.title, async () => {
        const spec = types.exercise(p, i)
        const wrong = await run(task.starter, spec)
        assert.equal(wrong.passed, false, wrong.error ?? wrong.log)
        const fixed = await run(answers[p.id][i], spec)
        assert.equal(fixed.passed, true, fixed.error ?? fixed.log)
        const constant = await run('result = ' + task.targets[0], spec)
        assert.match(constant.log, /different set of rows/)
      })
    }
  const spec = types.exercise(projects[0], 0)
  assert.match((await run('result =', spec)).error, /SyntaxError/)
  assert.equal((await run('result = True', spec)).passed, false)
})
test('Uploaded classroom CSV defaults to a useful grouping and explains missing marks', () => {
  const sample = csv.parseCsv(read('tests/fixtures/classroom.csv'))
  const r = analyze(sample, base)
  assert.equal(r.plot.spec.x, 'group')
  assert.equal(r.missing, 2)
  assert.equal(r.profiles[2].mean, 77.75)
  const selected = analyze(sample, {
    ...base,
    filters: [{ column: 'mark', op: 'gte', value: '80' }],
  })
  assert.equal(selected.count, 2)
  assert.equal(selected.profiles[2].mean, 86)
  assert.throws(
    () => csv.parseCsv(read('tests/fixtures/broken.csv')),
    /Record 3/,
  )
})
test('Project chart positions, negative bars, histogram heights and reduced motion', () => {
  const draws = []
  let reduce = false
  function shape(tag) {
    return ({ initial, animate, transition, ...props }) => {
      assert.equal(initial, false)
      assert.equal(transition.duration, reduce ? 0 : 0.26)
      draws.push({ ...animate })
      return createElement(tag, props)
    }
  }
  const { default: Plot, extent } = loadModule(
    'components/charts/DataPlot.tsx',
    {},
    {
      'framer-motion': {
        useReducedMotion: () => reduce,
        motion: { span: shape('span'), i: shape('i'), div: shape('div') },
      },
    },
  )
  function render(plot) {
    draws.length = 0
    return renderToStaticMarkup(createElement(Plot, { plot }))
  }
  assert.equal(extent([9, 9]).scale(9), 0.5)
  for (const mode of [true, false]) {
    reduce = mode
    render(chart('scatter', 'n', 'y'))
    assert.equal(draws.length, 4)
    assert.deepEqual(draws[0], { left: '0%', bottom: '0%' })
    assert.deepEqual(draws[3], { left: '100%', bottom: '100%' })
    const hist = render(chart('histogram', 'n'))
    assert.match(hist, /Interval counts/)
    assert.equal(draws[1].height, '100%')
    const mixed = analyze(csv.parseCsv('c,v\nA,30\nB,-10'), {
      ...base,
      chart: { kind: 'sum', x: 'c', y: 'v' },
    })
    render(mixed.plot)
    assert.deepEqual(
      draws.map((d) => [d.left, d.width]),
      [
        ['25%', '75%'],
        ['0%', '25%'],
      ],
    )
  }
})
