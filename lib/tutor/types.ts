import type { Progress } from '../progress'
export type Mode =
  'course' | 'sql' | 'statistics' | 'ml' | 'projects' | 'explorer'
export type Topic = {
  id: string
  title: string
  progress?: Progress
  missed?: boolean
  due?: boolean
}
export type Context = {
  mode: Mode
  id: string
  title: string
  step: string
  goal: string
  clue: string
  tip: string
  code?: string
  issue?: string
  topics: Topic[]
  jump: (id: string) => void
}
export type Drill = {
  title: string
  idea: string
  question: string
  right: string
  other: string
  why: string
}
export type Help = 'Hints' | 'Debug' | 'Explain' | 'Practice' | 'Review'
export type Message = {
  lesson: string
  step: string
  goal: string
  question: string
  code?: string
  error?: string
}
