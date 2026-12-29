import type { z } from 'zod'
import catalog from '../../content/dashboard.json'
import {
  localDay,
  memoryKey,
  record,
  type Study,
  type Schedule,
} from '../study'
import { logKey, goalKey, backupKey } from './attempts'
import { merge, schema, activity, empty } from './model.mjs'
export type Snapshot = z.infer<typeof schema>
export type Topic = (typeof catalog)[number]
export const groups = Array.from(new Set(catalog.map((l) => l.group)))
const prefix = 'datasteps:v1:'
export function read(store: Storage): Snapshot {
  const get = (key: string) => JSON.parse(store.getItem(key) ?? 'null')
  const study: Study = get(memoryKey) ?? { reviews: {} }
  const result = empty()
  result.goal = get(goalKey) ?? result.goal
  result.attempts = get(logKey) ?? []
  result.daily = study.daily
  for (const { key } of catalog) {
    const old = get(prefix + key)
    const review = study.reviews?.[key]
    if (!old && !review) continue
    result.items[key] = {
      at: old?.at ?? 0,
      step: old?.step ?? 0,
      visited: old?.visited ?? [0],
      complete: old?.complete ?? false,
      review,
    }
  }
  return schema.parse(result)
}
export function restore(store: Storage, incoming: unknown): Snapshot {
  const before = read(store)
  const data: Snapshot = merge(before, schema.parse(incoming))
  const updates = new Map<string, string>()
  updates.set(backupKey, JSON.stringify(before))
  const study: Study = JSON.parse(store.getItem(memoryKey) ?? 'null') ?? {
    reviews: {},
  }
  for (const [key, { review, ...p }] of Object.entries(data.items)) {
    const name = prefix + key
    const previous = JSON.parse(store.getItem(name) ?? '{}')
    updates.set(name, JSON.stringify({ ...previous, ...p }))
    if (review) study.reviews[key] = review
  }
  updates.set(memoryKey, JSON.stringify({ ...study, daily: data.daily }))
  updates.set(logKey, JSON.stringify(data.attempts))
  updates.set(goalKey, JSON.stringify(data.goal))
  const undo = new Map<string, string | null>()
  try {
    for (const [k, v] of updates) {
      const old = store.getItem(k)
      if (old === v) continue
      store.setItem(k, v)
      undo.set(k, old)
    }
  } catch (e) {
    for (const [k, old] of [...undo].reverse())
      if (old === null) store.removeItem(k)
      else store.setItem(k, old)
    throw e
  }
  return data
}
export function overview(data: Snapshot, today = localDay()) {
  const { passed, badges, best, done } = activity(data)
  let streak = 0
  for (let i = passed.has(today) ? today : today - 1; passed.has(i); i--)
    streak++
  const last = new Map<string, number>()
  let reviews: Schedule = {}
  const taskResults = new Map<string, Map<number, boolean>>()
  for (const a of data.attempts) {
    last.set(a.key, a.at)
    if (!taskResults.has(a.key)) taskResults.set(a.key, new Map())
    taskResults.get(a.key)?.set(a.task, a.ok)
    if (a.key.includes(':')) reviews = record(reviews, a.key, a.ok, a.day)
  }
  const topics = catalog.map((l) => {
    const p = data.items[l.key]
    const at = Math.max(p?.at ?? 0, last.get(l.key) ?? 0)
    const started = !!(
      p?.step ||
      p?.visited.some((i) => i > 0) ||
      last.has(l.key) ||
      p?.review
    )
    const review = p?.review ?? reviews[l.key]
    const retry = [...(taskResults.get(l.key) ?? [])].find(([, ok]) => !ok)?.[0]
    const missed = !!review?.missed || retry !== undefined
    const due = missed || (review ? review.due <= today : !!p?.complete)
    return {
      ...l,
      at,
      started,
      complete: !!p?.complete,
      missed,
      retryTask: retry ?? 0,
      due,
      when: review?.due ?? today,
    }
  })
  const queue = topics
    .filter((l) => l.due)
    .sort(
      (a, b) =>
        Number(b.missed) - Number(a.missed) || a.when - b.when || a.at - b.at,
    )
  const unfinished = topics.filter((l) => !l.complete)
  const resume = unfinished
    .filter((l) => l.started)
    .sort((a, b) => b.at - a.at)[0]
  const next =
    queue.find((l) => l.missed) ??
    resume ??
    queue[0] ??
    unfinished[0] ??
    [...topics].sort((a, b) => a.when - b.when)[0]
  const modules = groups.map((name) => {
    const rows = topics.filter((l) => l.group === name)
    const count = rows.filter((l) => l.complete).length
    const current = rows.filter((l) => l.complete && !l.due).length
    return {
      name,
      rows,
      count,
      current,
      percent: Math.round((count * 100) / rows.length),
    }
  })
  const week = Array.from({ length: 7 }, (_, i) => ({
    day: today - 6 + i,
    count: passed.get(today - 6 + i)?.size ?? 0,
  }))
  return {
    modules,
    topics,
    queue,
    next,
    week,
    streak,
    best,
    done: done.length,
    today: week[6].count,
    badges,
    percent: Math.round((done.length * 100) / catalog.length),
  }
}
