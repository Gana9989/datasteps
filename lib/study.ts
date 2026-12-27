// Calendar arithmetic in local days keeps a learner's plan stable across clock changes.
export type Review = {
  due: number
  last: number
  stage: number
  missed: boolean
  misses: number
}
export type Schedule = Record<string, Review>
export type Plan = {
  day: number
  warm: string
  code: string
  choice?: number
  solved: boolean
  finished: boolean
  seconds: number
}
export type Study = { reviews: Schedule; daily?: Plan }
export type Question = {
  code: string
  prompt: string
  choices: string[]
  answer: number
  why: string
}
export const memoryKey = 'datasteps:study:v1'
export function localDay(date = new Date()) {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000,
  )
}
export function reviewOrder(reviews: Schedule, ids: string[], day: number) {
  return ids
    .filter((id) => reviews[id])
    .sort((a, b) => {
      const x = reviews[a],
        y = reviews[b]
      return (
        Number(y.missed) - Number(x.missed) ||
        x.due - y.due ||
        y.misses - x.misses ||
        x.last - y.last
      )
    })
}
export function record(
  reviews: Schedule,
  id: string,
  passed: boolean,
  day: number,
): Schedule {
  const prev = reviews[id],
    intervals = [1, 3, 7, 14, 30]
  if (passed && prev && !prev.missed && day < prev.due) return reviews
  const stage =
    passed && prev && !prev.missed
      ? Math.min(prev.stage + 1, intervals.length - 1)
      : 0
  return {
    ...reviews,
    [id]: {
      due: passed ? day + intervals[stage] : day,
      last: day,
      stage,
      missed: !passed,
      misses: (prev?.misses ?? 0) + Number(!passed),
    },
  }
}
export function makePlan(
  day: number,
  ids: string[],
  questions: string[],
  reviews: Schedule,
  completed: string[],
  last?: Plan,
): Plan {
  if (
    last?.day === day &&
    ids.includes(last.code) &&
    questions.includes(last.warm) &&
    ids.includes(last.warm) &&
    Number.isInteger(last.seconds) &&
    last.seconds >= 0 &&
    last.seconds <= 300 &&
    typeof last.solved === 'boolean' &&
    typeof last.finished === 'boolean' &&
    (!last.finished || last.solved)
  )
    return last
  const queue = reviewOrder(reviews, ids, day)
  const due = queue.find((id) => reviews[id].due <= day)
  const fresh = ids.filter((id) => !completed.includes(id) && !reviews[id])
  const code =
    due ??
    fresh.find((id) => id !== last?.code) ??
    fresh[0] ??
    queue.find((id) => id !== last?.code) ??
    ids[0]
  const pool = questions.filter(
    (x) =>
      ids.includes(x) &&
      x !== code &&
      x !== last?.warm &&
      (completed.includes(x) || !!reviews[x] || ids.indexOf(x) < 6),
  )
  const warm =
    pool[day % pool.length] ??
    questions.find((x) => ids.includes(x) && x !== code) ??
    questions[0]
  return { day, code, warm, solved: false, finished: false, seconds: 300 }
}
export function loadStudy(
  ids: string[],
  completed: string[],
  day: number,
): Study {
  let saved: Study = { reviews: {} }
  try {
    const raw = JSON.parse(localStorage.getItem(memoryKey) || '{}')
    if (
      raw?.reviews &&
      typeof raw.reviews === 'object' &&
      !Array.isArray(raw.reviews)
    ) {
      saved = { reviews: {}, daily: raw.daily }
      for (const id of ids) {
        const r = raw.reviews[id]
        if (
          Number.isInteger(r?.due) &&
          Number.isInteger(r?.last) &&
          Number.isInteger(r?.stage) &&
          r.stage >= 0 &&
          r.stage <= 4 &&
          Number.isInteger(r?.misses) &&
          typeof r.missed === 'boolean'
        )
          saved.reviews[id] = r
      }
    }
  } catch {}
  for (const id of completed)
    if (!saved.reviews[id])
      saved.reviews[id] = {
        due: day,
        last: day - 1,
        stage: 0,
        missed: false,
        misses: 0,
      }
  return saved
}
export const clockText = (seconds: number) =>
  seconds <= 0
    ? 'Extra time'
    : Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
export function nextDue(r: Review, today: number) {
  const distance = r.due - today
  return distance <= 0
    ? r.missed
      ? 'Try again'
      : 'Due today'
    : distance === 1
      ? 'Tomorrow'
      : 'In ' + distance + ' days'
}
