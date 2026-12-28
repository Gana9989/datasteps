import type { Lesson as StatisticsLesson } from '../statistics/types'

export type Topic =
  | 'linear-regression'
  | 'logistic-regression'
  | 'knn'
  | 'decision-trees'
  | 'k-means'
  | 'train-test-split'
  | 'feature-scaling'
  | 'overfitting'
  | 'confusion-matrix'
  | 'accuracy'
  | 'precision'
  | 'recall'
  | 'f1'
export type Lesson = Omit<
  StatisticsLesson,
  'scores' | 'hours' | 'chart' | 'id'
> & { id: Topic }
export type Point = { x: number; y: number }
export type Student = Point & { name: string; mark: number; label: number }
export type Params = {
  hours: number
  attendance: number
  slopeOffset: number
  threshold: number
  neighbors: number
  scaled: boolean
  depth: number
  groups: number
  iterations: number
  testPercent: number
  seed: number
}
export type Example = {
  inputs: Record<string, number | number[]>
  target: number
}
export type MLSpec = { module: 'ml'; cases: Example[] }
export const cursor = 'datasteps:ml:current'
export const lessonKey = (id: string) => 'ml:' + id
export function initial(l: Pick<Lesson, 'id'>): Params {
  return {
    hours: 5,
    attendance: 85,
    slopeOffset: 0,
    threshold: 50,
    neighbors: 5,
    scaled: l.id !== 'feature-scaling',
    depth: l.id === 'overfitting' ? 6 : 2,
    groups: 3,
    iterations: 3,
    testPercent: 25,
    seed: l.id === 'overfitting' ? 5 : 2,
  }
}
export const evaluation = (id: Topic) =>
  ['confusion-matrix', 'accuracy', 'precision', 'recall', 'f1'].includes(id)
export function students(rows: (string | number | null)[][]): Student[] {
  return rows.map(([name, hours, attendance, math]) => ({
    name: String(name),
    x: Number(hours),
    y: Number(attendance),
    mark: Number(math),
    label: Number(Number(math) >= 70),
  }))
}
