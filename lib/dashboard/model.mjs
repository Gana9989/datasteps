import { z } from 'zod'
import catalog from '../../content/dashboard.json' with { type: 'json' }
export const lessons = new Map(catalog.map((l) => [l.key, l]))
const id = z
  .string()
  .max(80)
  .refine((x) => lessons.has(x))
const course = id.refine((x) => !x.includes(':'))
const day = z.int().min(0).max(100000)
const time = z.int().min(0).max(8640000000000000)
const review = z.strictObject({
  due: day,
  last: day,
  stage: z.int().min(0).max(4),
  missed: z.boolean(),
  misses: z.int().min(0).max(1000000),
})
const step = z.int().min(0).max(100)
const item = z.strictObject({
  at: time,
  step,
  visited: z.array(step).min(1).max(101),
  complete: z.boolean(),
  review: review.optional(),
})
const attempt = z
  .strictObject({
    id: z.uuid(),
    key: id,
    ok: z.boolean(),
    at: time,
    day,
    task: step,
  })
  .refine((a) => {
    const l = lessons.get(a.key)
    return (
      l &&
      (l.tasks.length
        ? a.task >= 1 && a.task <= l.tasks.length
        : a.task === 0) &&
      Math.abs(a.day - Math.floor(a.at / 86400000)) <= 1
    )
  })
const daily = z
  .strictObject({
    day,
    warm: course,
    code: course,
    choice: z.int().min(0).max(4).optional(),
    solved: z.boolean(),
    finished: z.boolean(),
    seconds: z.int().min(0).max(300),
  })
  .refine((p) => !p.finished || p.solved)
export const schema = z
  .strictObject({
    version: z.literal(1),
    goal: z.strictObject({ target: z.int().min(1).max(5), at: time }),
    items: z.record(id, item),
    attempts: z.array(attempt).max(5000),
    daily: daily.optional(),
  })
  .refine(
    (x) =>
      Object.entries(x.items).every(([key, p]) => {
        const l = lessons.get(key)
        return (
          l &&
          p.step <= l.max &&
          p.visited.every((n) => n <= l.max) &&
          (!p.review || !key.includes(':'))
        )
      }) && new Set(x.attempts.map((a) => a.id)).size === x.attempts.length,
  )
export const empty = () =>
  schema.parse({
    version: 1,
    items: {},
    attempts: [],
    goal: { target: 1, at: 0 },
  })

function latestPlan(a, b) {
  if (!a || !b) return a ?? b
  if (a.day !== b.day) return a.day > b.day ? a : b
  for (const k of ['finished', 'solved']) if (a[k] !== b[k]) return a[k] ? a : b
  return a.seconds <= b.seconds ? a : b
}
// Always merge into the newest stored data. An older device cannot unlearn a lesson.
export function merge(a, b) {
  const items = { ...a.items }
  for (const [key, v] of Object.entries(b.items)) {
    const old = items[key]
    if (!old) {
      items[key] = v
      continue
    }
    const visited = [...new Set([...old.visited, ...v.visited])].sort(
      (x, y) => x - y,
    )
    const l = lessons.get(key)
    const multi = l.tasks.length || (/^(statistics|ml):/.test(key) ? 2 : 0)
    const complete =
      old.complete ||
      v.complete ||
      !!(
        multi &&
        Array.from({ length: multi }, (_, i) => i + 1).every((i) =>
          visited.includes(i),
        )
      )
    const left = old.review,
      right = v.review
    const review = !left
      ? right
      : !right
        ? left
        : left.last !== right.last
          ? left.last > right.last
            ? left
            : right
          : v.at > old.at
            ? right
            : v.at < old.at
              ? left
              : right.missed
                ? right
                : left
    items[key] = { ...(v.at > old.at ? v : old), visited, complete, review }
  }
  const seen = new Map()
  for (const e of [...a.attempts, ...b.attempts])
    if (!seen.has(e.id)) seen.set(e.id, e)
  return schema.parse({
    version: 1,
    items,
    goal: b.goal.at > a.goal.at ? b.goal : a.goal,
    daily: latestPlan(a.daily, b.daily),
    attempts: [...seen.values()].sort(
      (x, y) => x.at - y.at || x.id.localeCompare(y.id),
    ),
  })
}
export function activity(data) {
  const passed = new Map()
  const missed = new Set()
  let comeback = false
  for (const e of data.attempts) {
    const key = e.key + '#' + e.task
    if (!e.ok) {
      missed.add(key)
      continue
    }
    if (missed.has(key)) comeback = true
    if (!passed.has(e.day)) passed.set(e.day, new Set())
    passed.get(e.day).add(key)
  }
  const days = [...passed.keys()].sort((a, b) => a - b)
  let best = 0,
    run = 0,
    last = -10
  for (const d of days) {
    run = last === d - 1 ? run + 1 : 1
    best = Math.max(best, run)
    last = d
  }
  const done = catalog.filter((l) => data.items[l.key]?.complete)
  const groups = new Set(done.map((l) => l.group))
  const badges = [
    ['first', 'First steps', 'Finish one lesson or project', done.length > 0],
    ['retry', 'Comeback', 'Fix a missed coding challenge', comeback],
    ['streak', 'On a roll', 'Pass challenges three days in a row', best >= 3],
    [
      'module',
      'Deep dive',
      'Finish every lesson in one module',
      [...groups].some((g) =>
        catalog
          .filter((l) => l.group === g)
          .every((l) => data.items[l.key]?.complete),
      ),
    ],
    ['project', 'Builder', 'Complete a guided project', groups.has('Projects')],
    [
      'graduate',
      'All rounder',
      'Complete the full skill map',
      done.length === catalog.length,
    ],
  ].map(([id, title, detail, won]) => ({
    id: String(id),
    title: String(title),
    detail: String(detail),
    won: Boolean(won),
  }))
  return { passed, badges, best, done }
}
