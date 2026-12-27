// Compile default scenes by running the exact editor snippets with the same worker adapter.
import { loadPyodide } from 'pyodide'
import ts from 'typescript'
import path from 'node:path'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const read = (f) => readFileSync(f, 'utf8')
const json = (f) => JSON.parse(read(f))
const source = ts.transpileModule(read('lib/lessons.ts'), {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText
const { starter, spec } = await import(
  'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
)
const traceSource = ts.transpileModule(read('lib/trace.ts'), {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText
const { trace } = await import(
  'data:text/javascript;base64,' + Buffer.from(traceSource).toString('base64')
)
const course = json('content/course.json')
const worker = read('public/workers/course.py')
const test = process.argv.includes('--test')
const variants = test ? json('tests/variants.json') : {}
let additionalChecks = 0
const solutions = json('tests/answers.json')
const dir = 'public/runtime/lessons'
mkdirSync(dir, { recursive: true })
const problems = []
let py
let total = 0
const seen = new Set()
for (const mod of course)
  for (const title of mod.lessons) {
    const id = title.toLowerCase().replaceAll(' ', '-')
    const file = 'content/lessons/' + mod.id + '/' + id + '.json'
    const lesson = json(file)
    assert.equal(lesson.title, title)
    assert.equal(lesson.module, mod.id)
    assert.equal(lesson.id, id)
    assert(!seen.has(id))
    seen.add(id)
    assert(lesson.steps.length >= 3 && lesson.steps.length <= 5)
    if (lesson.visual === 'array-add') continue
    lesson.data = json('content/datasets/' + lesson.dataset + '.json')
    const key = createHash('sha256')
      .update(
        JSON.stringify(lesson) +
          solutions[id] +
          worker +
          source +
          read('scripts/assets.mjs'),
      )
      .digest('hex')
    const target = dir + '/' + id + '.json'
    if (!test && existsSync(target) && json(target).key === key) continue
    if (!py) {
      py = await loadPyodide({
        indexURL: path.resolve('public/runtime/pyodide') + path.sep,
      })
      await py.loadPackage('seaborn')
      py.runPython(worker)
    }
    const scenes = []
    let comparison
    const end = lesson.steps.length
    for (let i = 0; i <= end; i++) {
      const code = starter(lesson, i)
      const run = (src) => {
        py.globals.set('_src', src)
        py.globals.set('_spec', JSON.stringify(spec(lesson, i)))
        return JSON.parse(py.runPython('run_course(_src,_spec)'))
      }
      const result = run(code)
      try {
        assert(!result.error, result.error || 'Python error')
        assert(result.scene.input.values.length > 0)
        if (lesson.visual === 'chart') {
          assert(result.scene.plot.startsWith('<svg'))
          assert(
            result.scene.parts >= 2,
            'Plot must reveal at least two elements',
          )
        } else assert(result.scene.result.values.length > 0)
        const frames = trace(lesson, i, result.scene)
        assert(frames.length > 0, 'No animation frames')
        if (result.scene.result) {
          const revealed = new Set(frames.flatMap((f) => f.output))
          assert.equal(
            revealed.size,
            result.scene.result.values.flat().length,
            'Incomplete output animation',
          )
        }
        if (test && existsSync(target)) {
          const original = json(target).scenes[i]
          assert.deepEqual(original.input, result.scene.input)
          if (result.scene.result)
            assert.deepEqual(original.result, result.scene.result)
          else assert.equal(original.parts, result.scene.parts)
        }
        scenes.push(result.scene)
        if (i === end) {
          assert.equal(result.passed, false, 'Starter accidentally passes')
          if (test) {
            for (const [expected, body] of variants[id] ?? []) {
              const alt = run(code.replace(lesson.challenge.starter, body))
              additionalChecks++
              if (alt.error || alt.passed !== expected) {
                const issue =
                  id +
                  ' · expected ' +
                  expected +
                  ' for ' +
                  body.split('\n')[0] +
                  ' · received ' +
                  (alt.error || alt.passed)
                console.error(issue)
                problems.push(issue)
              }
            }
          }
          const solution = solutions[id]
          assert(solution)
          const answer = run(code.replace(lesson.challenge.starter, solution))
          assert(!answer.error, answer.error || 'Answer error')
          assert.equal(answer.passed, true, 'Solution was rejected')
          assert.notDeepEqual(answer.scene, result.scene)
          comparison = answer.scene.plot
            ? { details: answer.scene.details, plot: answer.scene.plot }
            : { result: answer.scene.result }
          if (answer.scene.plot)
            assert(
              Object.keys(comparison.details).length > 0,
              'No chart comparison labels',
            )
          if (test && existsSync(target)) {
            const previous = json(target).comparison
            assert.deepEqual(previous?.result, comparison.result)
            assert.deepEqual(previous?.details, comparison.details)
          }
        }
      } catch (e) {
        problems.push(id + ' #' + (i + 1) + ' ' + e.message.slice(0, 340))
        console.error(problems.at(-1))
      }
    }
    if (scenes.length === end + 1 && !test)
      writeFileSync(target, JSON.stringify({ key, scenes, comparison }))
    console.log(
      id,
      scenes.map((s) => s.parts || s.result.shape || 'scalar').join(' / '),
    )
    total++
  }
if (test) console.log(additionalChecks + ' additional challenge checks')
if (problems.length) {
  console.error(problems)
  process.exitCode = 1
} else
  console.log(
    total +
      ' lessons ' +
      (test ? 'checked' : 'rendered') +
      ', ' +
      seen.size +
      ' in catalog.',
  )
