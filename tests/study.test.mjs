import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const read = (path) => readFileSync(path, 'utf8')
const json = (path) => JSON.parse(read(path))
async function compile(name) {
  const source = ts.transpileModule(read('lib/' + name + '.ts'), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText
  return import(
    'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
  )
}
const {
  makePlan,
  record,
  reviewOrder,
  localDay,
  clockText,
  nextDue,
  loadStudy,
} = await compile('study')
const { diagnose, explainError } = await compile('feedback')
const lessons = json('content/course.json').flatMap((m) =>
  m.lessons.map((t) =>
    json(
      'content/lessons/' +
        m.id +
        '/' +
        t.toLowerCase().replaceAll(' ', '-') +
        '.json',
    ),
  ),
)
const ids = lessons.map((l) => l.id)
const warmups = json('content/warmups.json')
const bank = Object.keys(warmups)

test('Each lesson has a prediction, three distinct choices and an explanation', () => {
  assert.deepEqual(bank.slice().sort(), ids.slice().sort())
  for (const q of Object.values(warmups)) {
    assert.equal(new Set(q.choices).size, 3)
    assert.ok(q.choices[q.answer] && q.prompt && q.code && q.why)
  }
})
test('A daily plan lasts a local calendar day and allows overtime', () => {
  const day = localDay(new Date(2026, 11, 31, 23, 59))
  assert.equal(localDay(new Date(2027, 0, 1)), day + 1)
  const initial = makePlan(day, ids, bank, {}, [])
  assert.equal(initial.code, 'variables')
  assert.notEqual(initial.code, initial.warm)
  assert.equal(clockText(initial.seconds), '5:00')
  assert.equal(clockText(67), '1:07')
  assert.equal(clockText(0), 'Extra time')
  const started = { ...initial, solved: true, seconds: 87 }
  const wrong = record({}, 'broadcasting', false, day)
  assert.deepEqual(makePlan(day, ids, bank, wrong, [], started), started)
  const next = makePlan(day + 1, ids, bank, wrong, [], started)
  assert.equal(next.code, 'broadcasting')
  assert.notEqual(next.warm, started.warm)
  assert.equal(next.solved, false)
  assert.equal(next.seconds, 300)
  assert.equal(
    makePlan(day, ids, bank, {}, [], { ...started, seconds: -5 }).seconds,
    300,
  )
})
test('Missed concepts lead the queue. Successful reviews advance once per interval.', () => {
  let day = 200
  let reviews = record({}, 'variables', true, day - 10)
  reviews = record(reviews, 'heatmap', false, day)
  assert.deepEqual(reviewOrder(reviews, ids, day), ['heatmap', 'variables'])
  assert.equal(nextDue(reviews.heatmap, day), 'Try again')
  for (const gap of [1, 3, 7, 14, 30, 30]) {
    reviews = record(reviews, 'heatmap', true, day)
    assert.equal(reviews.heatmap.due, day + gap)
    assert.equal(nextDue(reviews.heatmap, day + gap - 1), 'Tomorrow')
    assert.equal(record(reviews, 'heatmap', true, day + gap - 1), reviews)
    day += gap
  }
  reviews = record(reviews, 'heatmap', false, day)
  assert.equal(reviews.heatmap.misses, 2)
  assert.equal(reviews.heatmap.due, day)
  assert.equal(record(reviews, 'heatmap', true, day).heatmap.due, day + 1)
})
test('Previous course completions seed revision, even if browser storage is unavailable', () => {
  const saved = loadStudy(ids, ['lists', 'loops'], 219)
  assert.deepEqual(Object.keys(saved.reviews), ['lists', 'loops'])
  assert.equal(saved.reviews.loops.due, 219)
})
test('Every starter yields a specific comparison with its reference answer', () => {
  for (const l of lessons) {
    l.data = json('content/datasets/' + l.dataset + '.json')
    const broadcast = l.visual === 'array-add'
    const asset = broadcast
      ? null
      : json('public/runtime/lessons/' + l.id + '.json')
    l.target = asset?.comparison
    const wrong = broadcast
      ? { frame: { result: l.data.marks } }
      : { scene: asset.scenes.at(-1) }
    const diff = diagnose(l, wrong, l.challenge.hint || 'Compare the bonuses')
    assert.ok(diff.title && diff.hint && diff.actual && diff.target, l.id)
    assert.notEqual(diff.actual, diff.target, l.id)
    assert.notEqual(diff.actual, 'Same values', l.id)
    assert.notEqual(diff.actual, 'Current plot', l.id)
    if (l.visual === 'chart') assert.ok(diff.plot && l.target.plot, l.id)
    else assert.ok(diff.grid && diff.correct, l.id)
    if (l.id === 'broadcasting')
      assert.deepEqual(
        [diff.title, diff.actual, diff.target],
        ['Ava · Math', '80', '82'],
      )
    if (l.id === 'pairplot')
      assert.equal(l.target.details.Subjects, 'Math, English')
  }
})
test('Python exceptions give beginner-specific advice', () => {
  assert.match(explainError('Line 2: NameError'), /spelling/)
  assert.match(explainError('IndexError'), /start at 0/)
  assert.match(explainError('SyntaxError'), /brackets/)
})
