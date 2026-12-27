export type Topic =
  | 'mean'
  | 'median'
  | 'mode'
  | 'variance'
  | 'standard-deviation'
  | 'outliers'
  | 'probability'
  | 'distributions'
  | 'sampling'
  | 'correlation'
  | 'covariance'
  | 'hypothesis-testing'
export type Lesson = {
  id: Topic
  title: string
  group: string
  chart: 'column' | 'scatter' | 'box' | 'histogram' | 'binomial'
  headline: string
  concept: string
  application: string
  experiment: string
  formula: string
  scores: number[]
  hours?: number[]
  prediction: {
    question: string
    options: string[]
    correct: number
    why: string
  }
  challenge: { prompt: string; starter: string; hint: string }
}
export type Dataset = {
  scores: number[]
  hours: number[]
  cutoff: number
  bins: number
  size: number
  draw: number
  sampleEstimate: boolean
  alpha: number
}
export type Exercise = {
  scores: number[]
  hours: number[]
  sample: number[]
  bins: number
  cutoff: number
  n: number
  k: number
  target: number
}
export type StatisticsSpec = { module: 'statistics'; cases: Exercise[] }
export type Request = { topic: Topic; data: Dataset }
export const names = [
  'Ava',
  'Ben',
  'Mia',
  'Leo',
  'Zoe',
  'Kai',
  'Ira',
  'Sam',
  'Jay',
  'Ada',
  'Max',
  'Noa',
  'Liv',
  'Ray',
  'Eli',
  'Uma',
]
export const labels = ['Explore', 'Predict', 'Code']
export function initial(lesson: Lesson): Dataset {
  return {
    scores: lesson.scores,
    hours: lesson.hours ?? [],
    cutoff: 80,
    bins: 5,
    size: Math.min(3, lesson.scores.length),
    draw: 1,
    sampleEstimate: false,
    alpha: 5,
  }
}
export const lessonKey = (id: string) => 'statistics:' + id
export const cursor = 'datasteps:statistics:current'
