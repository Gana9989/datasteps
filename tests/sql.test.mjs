import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import initSqlJs from 'sql.js'
import { evaluate, query, compare } from '../public/workers/sql-engine.mjs'
const read = (name) => JSON.parse(readFileSync(name, 'utf8'))
const sql = await initSqlJs()
const catalog = read('content/sql/course.json')
const dbs = read('content/sql/databases.json')
const answers = read('tests/sql-answers.json')
const targets = read('public/runtime/sql/targets.json')
const expected = {
  select: [
    ['Ava', 75],
    ['Ben', 88],
    ['Mia', 78],
    ['Leo', 91],
    ['Zoe', 83],
  ],
  where: [
    ['Ben', 88],
    ['Leo', 91],
    ['Zoe', 83],
  ],
  'order-by': [
    ['Leo', 91],
    ['Ben', 88],
    ['Zoe', 83],
  ],
  'group-by': [
    ['East', 110],
    ['North', 150],
    ['West', 180],
  ],
  having: [
    ['East', 200],
    ['West', 360],
  ],
  'inner-join': [
    ['Ava', 101],
    ['Mia', 102],
    ['Ava', 103],
  ],
  'left-join': [
    ['Ava', 48],
    ['Ava', 32],
    ['Mia', 75],
    ['Leo', null],
    ['Ben', null],
  ],
  'right-join': [
    [101, 'Ava', 48],
    [102, 'Mia', 75],
    [103, 'Ava', 32],
    [104, null, 60],
  ],
  'full-join': [
    ['Ava', 48],
    ['Ava', 32],
    ['Mia', 75],
    ['Leo', null],
    ['Ben', null],
    [null, 60],
  ],
  'cross-join': [
    ['Mug', 'Gold'],
    ['Tote', 'Gold'],
    ['Cap', 'Gold'],
  ],
  'self-join': [
    ['Ira', 'Uma'],
    ['Lin', 'Uma'],
  ],
  subqueries: [
    ['Ben', 88],
    ['Leo', 91],
  ],
  ctes: [['North', 150]],
  windows: [
    ['Uma', 1],
    ['Ira', 2],
    ['Dev', 3],
    ['Lin', 5],
    ['Ray', 3],
  ],
}

test('SQL navigation covers unique lessons and four complete databases', () => {
  assert.deepEqual(catalog, Object.keys(expected))
  assert.deepEqual(
    catalog.slice().sort(),
    readdirSync('content/sql/lessons')
      .map((f) => f.replace('.json', ''))
      .sort(),
  )
  assert.equal(dbs.length, 4)
  for (const db of dbs)
    for (const t of db.tables) {
      const rows = [...t.rows, t.extra]
      assert.equal(t.columns.length, t.types.length)
      assert.equal(new Set(rows.map((r) => r[0])).size, rows.length)
      for (const row of rows) assert.equal(row.length, t.columns.length)
    }
})
for (const id of catalog) {
  const l = read('content/sql/lessons/' + id + '.json')
  const db = dbs.find((d) => d.id === l.database)
  const challenge = { ...l.challenge, ...targets[id] }
  test(id + ' • three guided statements and their source links', () => {
    assert.equal(id, l.id)
    assert.ok(
      l.title && l.group && l.mysql && l.challenge.prompt && l.challenge.hint,
    )
    assert.equal(l.steps.length, 3)
    for (const step of l.steps) {
      assert.ok(step.title && step.operation && step.explanation)
      const { rows } = query(sql, db, step.code)
      assert.equal(step.links.length, rows.length)
      assert.ok(rows.length)
      step.links.forEach((links, i) => {
        assert.equal(links.length, l.sources.length)
        const linked = links.map((keys, index) => {
          const table = db.tables.find((t) => t.name === l.sources[index].table)
          assert.ok(table)
          if (keys === null) return []
          return [keys].flat().map((key) => {
            const row = table.rows.find((r) => r[0] === key)
            assert.ok(row)
            return row
          })
        })
        const source = linked.flat(2)
        assert.ok(
          rows[i].some((v) => source.includes(v)) ||
            step.code.startsWith('SELECT AVG'),
        )
        if (
          db.id === 'shop' &&
          id !== 'cross-join' &&
          linked[0].length &&
          linked[1].length
        ) {
          assert.equal(rows[i][0], linked[0][0][1])
          assert.ok(linked[1].every((order) => order[1] === linked[0][0][0]))
        }
        if (id === 'self-join')
          assert.deepEqual(rows[i], [
            linked[0][0][1],
            linked[1][0]?.[1] ?? null,
          ])
      })
    }
    if (l.mysqlExample)
      assert.equal(
        compare(
          query(sql, db, l.mysqlExample),
          query(sql, db, l.steps[0].code),
          false,
        ),
        '',
      )
  })
  test(
    id + ' • rejects the starter and accepts a verified answer on two fixtures',
    () => {
      const wrong = evaluate(sql, db, l.challenge.starter, challenge)
      assert.equal(wrong.passed, false)
      assert.ok(wrong.problem)
      const right = evaluate(sql, db, answers[id], challenge)
      assert.equal(right.passed, true, right.problem)
      const sorted = (rows) =>
        l.challenge.ordered ? rows : rows.slice().sort()
      assert.deepEqual(sorted(right.result.rows), sorted(expected[id]))
      assert.equal(
        evaluate(
          sql,
          db,
          '-- Alternative formatting\n' + answers[id].replace(/ /g, '  '),
          challenge,
        ).passed,
        true,
      )
    },
  )
}
test('Validation preserves duplicates and NULL, catches constant filters and ignores keywords inside comments', () => {
  const d = dbs[0]
  const c = { ...targets.select, requires: ['SELECT'], ordered: false }
  assert.match(
    evaluate(
      sql,
      d,
      'SELECT name,science AS score FROM students WHERE id <= 5',
      c,
    ).problem,
    /another record/,
  )
  const check = { ...targets.select, requires: ['WHERE'] }
  assert.match(
    evaluate(sql, d, answers.select + ' -- WHERE', check).problem,
    /Practice WHERE/,
  )
  const result = (rows) => ({ columns: ['x'], rows })
  assert.ok(compare(result([[1], [1]]), result([[1], [2]]), false))
  assert.ok(compare(result([[null]]), result([[0]]), false))
  assert.ok(compare(result([[1], [2]]), result([[2], [1]]), true))
  assert.equal(compare(result([[1], [2]]), result([[2], [1]]), false), '')
})
test('Read-only guard, output limits and recovery after bad SQL', () => {
  const run = (code) => query(sql, dbs[0], code)
  for (const code of [
    '',
    'DROP TABLE students',
    'SELECT 1; DELETE FROM students',
    'PRAGMA query_only=0',
    'SELECT bad FROM students',
    'WITH t AS (SELECT 1) DELETE FROM students RETURNING id',
    'SELECT zeroblob(2048)',
    'SELECT 1 as ' + 'a'.repeat(181),
    'SELECT 1 FROM students a, students b, students c',
    'SELECT ' + '1,'.repeat(24) + '1',
    'SELECT ' + ' '.repeat(12000) + '1',
  ])
    assert.throws(() => run(code), undefined, code.slice(0, 50))
  assert.equal(run("SELECT ';' AS value; -- fine").rows[0][0], ';')
  assert.equal(run('SELECT * FROM students WHERE math > 100').rows.length, 0)
  assert.equal(run('SELECT COUNT(*) FROM students').rows[0][0], 5)
})

// Exercise the actual TSX without a DOM. Only the OS motion preference and browser
// storage are supplied by the test. Query execution still uses real SQLite.
function loadModule(path, globals = {}, substitutes = {}) {
  const { outputText } = ts.transpileModule(readFileSync(path, 'utf8'), {
    fileName: path,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  })
  const exports = {}
  const fromTest = createRequire(import.meta.url)
  runInNewContext(outputText, {
    ...globals,
    exports,
    require: (name) => substitutes[name] ?? fromTest(name),
  })
  return exports
}
test('Saving all 14 SQL lessons preserves existing guest progress, theme and revision queue', () => {
  const previous = new Map([
    ['datasteps:current', 'variables'],
    ['datasteps:theme', 'dark'],
    ['datasteps:study:v1', '{"daily":{"finished":true}}'],
    ['datasteps:v1:variables', '{"step":2,"visited":[0,1,2],"complete":true}'],
    [
      'datasteps:v1:broadcasting',
      '{"step":1,"visited":[0,1],"complete":false}',
    ],
  ])
  const saved = new Map(previous)
  const localStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (k, v) => saved.set(k, v),
  }
  const { cursor, lessonKey } = loadModule('lib/sql/progress.ts')
  const { saveProgress } = loadModule('lib/progress.ts', { localStorage })
  for (const id of catalog) {
    saveProgress(lessonKey(id), {
      step: 3,
      visited: [0, 1, 2, 3],
      complete: true,
    })
    localStorage.setItem(cursor, id)
  }
  const { loadProgress } = loadModule('lib/progress.ts', { localStorage })
  for (const [k, v] of previous) assert.equal(saved.get(k), v)
  assert.equal(loadProgress('variables', 3).complete, true)
  assert.equal(loadProgress('broadcasting', 4).step, 1)
  assert.equal(saved.size, previous.size + catalog.length + 1)
  for (const id of catalog)
    assert.equal(loadProgress(lessonKey(id), 3).complete, true)
})
test('All guided results show the complete table with reduced motion and keep manual controls', () => {
  let reduced = true
  const { default: Results } = loadModule(
    'components/sql/Results.tsx',
    {},
    {
      'framer-motion': { useReducedMotion: () => reduced },
    },
  )
  for (const id of catalog) {
    const lesson = read('content/sql/lessons/' + id + '.json')
    const dataset = dbs.find((d) => d.id === lesson.database)
    for (const step of lesson.steps) {
      const result = query(sql, dataset, step.code)
      const render = () =>
        renderToStaticMarkup(
          createElement(Results, {
            dataset,
            sources: lesson.sources,
            step,
            result,
            auto: true,
            title: lesson.title,
          }),
        )
      reduced = true
      const still = render()
      assert.doesNotMatch(still, /class="pending"|>Pause</)
      assert.match(still, />Play</)
      assert.match(still, />Step</)
      assert.equal(
        (still.match(/aria-label="Trace row /g) ?? []).length,
        result.rows.length,
      )
      reduced = false
      const initial = render()
      assert.match(initial, />Pause</)
      assert.equal(
        (initial.match(/class="pending"/g) ?? []).length,
        result.rows.length - 1,
      )
    }
  }
})
