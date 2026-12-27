import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { loadPyodide } from 'pyodide'
import ts from 'typescript'
const read = (f) => readFileSync(f, 'utf8')
const lesson = JSON.parse(read('content/lessons/numpy/broadcasting.json'))
lesson.data = JSON.parse(read('content/datasets/student-marks.json'))
const source = ts.transpileModule(read('lib/lessons.ts'), {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText
const { starter, example, verifyAnswer } = await import(
  'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
)
test('The web worker harness uses real offline NumPy and agrees with the diagrams', async (t) => {
  let post
  const initialized = new Promise((resolve) => (post = resolve))
  const self = {
    location: { href: 'https://example.test/workers/python.js' },
    postMessage: (msg) => post(msg),
  }
  vm.runInNewContext(read('public/workers/python.js'), {
    URL,
    self,
    importScripts: () => {},
    loadPyodide: () =>
      loadPyodide({
        indexURL: path.resolve('public/runtime/pyodide') + path.sep,
      }),
  })
  const ready = await initialized
  assert.equal(ready.type, 'ready', ready.message)
  const run = async (code) => {
    let result
    post = (msg) => (result = structuredClone(msg.response))
    await self.onmessage({ data: { code } })
    return result
  }
  for (let i = 0; i < lesson.steps.length; i++)
    await t.test(lesson.steps[i].title, async () => {
      const response = await run(starter(lesson, i))
      assert.equal(response.error, undefined)
      assert.deepEqual(response.frame.result, example(lesson, i).result)
      assert.ok(response.frame.simple)
    })
  const exercise = starter(lesson, lesson.steps.length)
  assert.ok(verifyAnswer((await run(exercise)).frame, lesson))
  const correct = await run(exercise.replace('[0, 0, 0]', '[2, 4, 1]'))
  assert.equal(verifyAnswer(correct.frame, lesson), '')
  assert.match(correct.log, /82 79 91/)
  assert.ok(
    verifyAnswer(
      (
        await run(
          exercise.replace('[0, 0, 0]', '[2, 4, 1]') + '\nresult[2,2] = 0',
        )
      ).frame,
      lesson,
    ),
  )
  assert.match(
    (await run(exercise.replace('[0, 0, 0]', '[1, 2]'))).error,
    /broadcast/,
  )
  assert.match((await run('print(')).error, /Line 1/)
  assert.match((await run('print(marks)')).error, /NameError/)
  assert.equal(
    (await run(exercise.replace('[0, 0, 0]', '[[1], [2], [3]]'))).frame
      .result[2][1],
    81,
  )
})
