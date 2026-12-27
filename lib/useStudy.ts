import { useEffect, useState } from 'react'
import type { Lesson } from './lessons'
import {
  loadStudy,
  localDay,
  makePlan,
  memoryKey,
  record,
  reviewOrder,
  type Question,
  type Study,
} from './study'
import questions from '@/content/warmups.json'

export type Session = 'daily' | 'revision' | null
const bank: Record<string, Question> = questions
export function useStudy(
  lessons: Lesson[],
  completed: string[],
  runningClock: boolean,
) {
  const [day, setDay] = useState(0)
  const [store, setStore] = useState<Study>({ reviews: {} })
  const [isolated, setIsolated] = useState(true)
  const ids = lessons.map((l) => l.id)
  function init(practice: boolean, done: string[]) {
    const today = localDay()
    setIsolated(practice)
    setDay(today)
    if (!practice) setStore(loadStudy(ids, done, today))
  }
  const { reviews } = store
  const queue = reviewOrder(reviews, ids, day)
  const due = queue.filter((id) => reviews[id].due <= day)
  const daily = makePlan(
    day,
    ids,
    Object.keys(bank),
    reviews,
    completed,
    store.daily,
  )
  const question = bank[daily.warm]
  function start() {
    setStore((old) => (old.daily === daily ? old : { ...old, daily }))
  }
  function answer(index: number) {
    if (daily.solved) return
    const solved = index === question.answer
    setStore((old) => ({
      ...old,
      daily: {
        ...(old.daily?.day === day ? old.daily : daily),
        choice: index,
        solved,
      },
      reviews: solved
        ? old.reviews
        : record(old.reviews, daily.warm, false, day),
    }))
  }
  function check(id: string, ok: boolean, session: Session) {
    const today = localDay()
    setStore((old) => ({
      reviews: record(old.reviews, id, ok, today),
      daily:
        session === 'daily' &&
        old.daily?.day === today &&
        old.daily.solved &&
        old.daily.code === id &&
        ok
          ? { ...old.daily, finished: true }
          : old.daily,
    }))
  }
  useEffect(() => {
    const refresh = () => setDay(localDay())
    document.addEventListener('visibilitychange', refresh)
    const timer = setInterval(refresh, 15000)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  const ticking =
    runningClock &&
    !daily.finished &&
    daily.seconds > 0 &&
    store.daily?.day === day
  useEffect(() => {
    if (!ticking) return
    const t = setInterval(() => {
      if (document.hidden) return
      setStore((old) => {
        if (
          !old.daily ||
          old.daily.day !== localDay() ||
          old.daily.finished ||
          old.daily.seconds <= 0
        )
          return old
        return {
          ...old,
          daily: { ...old.daily, seconds: old.daily.seconds - 1 },
        }
      })
    }, 1000)
    return () => clearInterval(t)
  }, [ticking])
  useEffect(() => {
    if (isolated) return
    try {
      localStorage.setItem(memoryKey, JSON.stringify(store))
    } catch {}
  }, [store, isolated])
  return {
    init,
    day,
    check,
    daily,
    queue,
    due,
    reviews,
    question,
    answer,
    start,
    isolated,
  }
}
export type StudyState = ReturnType<typeof useStudy>
