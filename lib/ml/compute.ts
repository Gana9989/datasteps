import type { Example, Params, Student, Topic, Point } from './types'
import {
  split,
  logistic,
  linear,
  tree,
  knn,
  metrics,
  kmeans,
  gini,
  mean,
  sigmoid,
} from './models'

export type Request = { topic: Topic; rows: Student[]; params: Params }
export type Kind = 'linear' | 'clusters' | 'neighbors' | 'tree' | 'logistic'
type Dot = Student & {
  test: boolean
  prediction: number
  probability: number
  neighbor: boolean
}
export type Metric = ReturnType<typeof metrics>
export type Report = {
  kind: Kind
  dots: Dot[]
  query: Point
  prediction: number
  probability: number
  train: number
  test: number
  field: string[]
  centers: Point[]
  path: string[]
  sizes: number[]
  line?: {
    slope: number
    intercept: number
    trainError: number
    testError: number
  }
  cluster?: { inertia: number; round: number; converged: boolean }
  score?: Metric
  trainScore?: Metric
  curve: { train: number; test: number }[]
}
const example = (inputs: Example['inputs'], target: number): Example => ({
  inputs,
  target,
})
const extras: Record<Topic, Example> = {
  'linear-regression': example({ slope: 3, intercept: 48, hours: 4 }, 60),
  'logistic-regression': example({ z: -1.2 }, sigmoid(-1.2)),
  knn: example({ votes: [0, 1, 0, 0, 0] }, 0.2),
  'decision-trees': example({ positive: 2, total: 10 }, 0.32),
  'k-means': example({ hours: [1, 2, 8] }, 11 / 3),
  'train-test-split': example({ total: 60, test_count: 9 }, 51),
  'feature-scaling': example({ hours: 3, center: 6, sd: 2 }, -1.5),
  overfitting: example({ train_accuracy: 0.92, test_accuracy: 0.7 }, 0.22),
  'confusion-matrix': example(
    { actual: [1, 1, 0, 0, 0], predicted: [1, 0, 1, 1, 1] },
    3,
  ),
  accuracy: example({ tp: 3, tn: 2, fp: 1, fn: 1 }, 5 / 7),
  precision: example({ tp: 4, tn: 3, fp: 3, fn: 1 }, 4 / 7),
  recall: example({ tp: 3, tn: 2, fp: 2, fn: 4 }, 3 / 7),
  f1: example({ tp: 4, tn: 5, fp: 2, fn: 3 }, 8 / 13),
}
const fallback: Record<Topic, Example> = {
  'linear-regression': example({ slope: 2, intercept: 60, hours: 6 }, 72),
  'logistic-regression': example({ z: 1 }, sigmoid(1)),
  knn: example({ votes: [1, 0, 1] }, 2 / 3),
  'decision-trees': example({ positive: 1, total: 4 }, 0.375),
  'k-means': example({ hours: [5, 7, 9] }, 7),
  'train-test-split': example({ total: 30, test_count: 3 }, 27),
  'feature-scaling': example({ hours: 8, center: 5, sd: 2 }, 1.5),
  overfitting: example({ train_accuracy: 0.85, test_accuracy: 0.8 }, 0.05),
  'confusion-matrix': example({ actual: [0, 1, 1], predicted: [1, 0, 1] }, 1),
  accuracy: example({ tp: 2, tn: 2, fp: 1, fn: 3 }, 0.5),
  precision: example({ tp: 2, tn: 2, fp: 1, fn: 3 }, 2 / 3),
  recall: example({ tp: 2, tn: 2, fp: 1, fn: 3 }, 0.4),
  f1: example({ tp: 2, tn: 2, fp: 1, fn: 3 }, 0.5),
}
// Encode runs of identical predictions as rectangles. Each cell samples its center.
export const resolution = [96, 64] as const
export function region(classify: (p: Point) => number, n: number) {
  const [width, height] = resolution
  const paths = Array<string>(n).fill('')
  for (let j = 0; j < height; j++) {
    let from = 0,
      prior = -1
    for (let i = 0; i <= width; i++) {
      const next =
        i === width
          ? -1
          : classify({
              x: (12 * (i + 0.5)) / width,
              y: 100 - (40 * (j + 0.5)) / height,
            })
      if (next !== prior) {
        if (prior >= 0)
          paths[prior] += 'M' + from + ' ' + j + 'H' + i + 'v1H' + from + 'Z'
        prior = next
        from = i
      }
    }
  }
  return paths
}
function scoring(
  train: Student[],
  test: Student[],
  probability: (p: Point) => number,
  threshold: number,
) {
  const predict = (p: Point) => Number(probability(p) >= threshold)
  const measure = (set: Student[]) =>
    metrics(
      set.map((r) => r.label),
      set.map(predict),
    )
  return { predict, score: measure(test), trainScore: measure(train) }
}
export function runModel({ rows, topic, params: d }: Request) {
  if (
    rows.length < 20 ||
    rows.length > 100 ||
    rows.some((p) => !Number.isFinite(p.x + p.y + p.mark))
  )
    throw Error('Check the student records.')
  if (
    ![d.neighbors, d.depth, d.iterations, d.groups, d.seed].every(
      Number.isSafeInteger,
    ) ||
    d.hours < 0 ||
    d.hours > 12 ||
    d.attendance < 60 ||
    d.attendance > 100 ||
    Math.abs(d.slopeOffset) > 6 ||
    d.neighbors % 2 === 0 ||
    d.neighbors < 1 ||
    d.neighbors > 15 ||
    d.groups < 2 ||
    d.groups > 5 ||
    d.depth < 1 ||
    d.depth > 7 ||
    d.iterations < 0 ||
    d.iterations > 12 ||
    d.threshold < 5 ||
    d.threshold > 95 ||
    d.testPercent < 10 ||
    d.testPercent > 45 ||
    d.seed < 1 ||
    !Object.values(d).every((v) => typeof v === 'boolean' || Number.isFinite(v))
  )
    throw Error('Reset the controls to valid values.')
  const { train, test } = split(rows, d.testPercent, d.seed)
  const testNames = new Set(test.map((p) => p.name))
  const q = { x: d.hours, y: d.attendance }
  const result: Report = {
    kind: 'logistic',
    dots: [],
    query: q,
    prediction: 0,
    probability: 0,
    train: train.length,
    test: test.length,
    field: [],
    centers: [],
    path: [],
    sizes: [],
    curve: [],
  }
  function finish(live: Example) {
    // The live score can coincide with a fixture after moving a slider.
    const secondary = extras[topic]
    const other =
      Math.abs(live.target - secondary.target) < 0.0001
        ? fallback[topic]
        : secondary
    return { report: result, cases: [live, other] }
  }
  if (topic === 'linear-regression') {
    const m = linear(train, d.slopeOffset)
    result.kind = 'linear'
    result.prediction = m.predict(q)
    result.line = {
      slope: m.slope,
      intercept: m.intercept,
      trainError: m.error(train),
      testError: m.error(test),
    }
    result.dots = rows.map((p) => ({
      ...p,
      test: testNames.has(p.name),
      prediction: m.predict(p),
      probability: 0,
      neighbor: false,
    }))
    return finish(
      example(
        { slope: m.slope, intercept: m.intercept, hours: q.x },
        result.prediction,
      ),
    )
  }
  if (topic === 'k-means') {
    const m = kmeans(rows, d.groups, d.iterations, d.seed)
    result.kind = 'clusters'
    result.centers = m.centers
    result.cluster = {
      inertia: m.inertia,
      round: m.round,
      converged: m.converged,
    }
    result.sizes = m.centers.map(
      (_, i) => m.group.filter((g) => g === i).length,
    )
    result.prediction = m.closest(q)
    result.train = rows.length
    result.test = 0
    result.dots = rows.map((p, i) => ({
      ...p,
      test: false,
      prediction: m.group[i],
      neighbor: false,
      probability: 0,
    }))
    result.field = region(m.closest, d.groups)
    const hours = rows.filter((_, i) => m.group[i] === 0).map((r) => r.x)
    return finish(example({ hours }, mean(hours)))
  }
  let probability: (p: Point) => number
  let threshold = 0.5
  let live: Example | undefined
  let neighbors: Student[] = []
  if (topic === 'knn' || topic === 'feature-scaling') {
    const m = knn(train, d.neighbors, d.scaled)
    result.kind = 'neighbors'
    probability = m.probability
    neighbors = m.nearest(q)
    const votes = neighbors.map((p) => p.label)
    live =
      topic === 'knn'
        ? example({ votes }, mean(votes))
        : example(
            { hours: q.x, center: m.scale.x.center, sd: m.scale.x.sd },
            m.scale.transform(q).x,
          )
  } else if (topic === 'decision-trees' || topic === 'overfitting') {
    const m = tree(train, d.depth)
    result.kind = 'tree'
    probability = m.probability
    const leaf = m.leaf(q, result.path)
    result.sizes = [m.leaves, leaf.ones, leaf.n]
    if (topic === 'decision-trees')
      live = example(
        { positive: m.root.ones, total: m.root.n },
        gini(m.root.ones, m.root.n),
      )
    else
      result.curve = Array.from({ length: 7 }, (_, i) => {
        const { score, trainScore } = scoring(
          train,
          test,
          tree(train, i + 1).probability,
          0.5,
        )
        return { train: trainScore.accuracy, test: score.accuracy }
      })
  } else {
    const m = logistic(train)
    probability = m.probability
    threshold = d.threshold / 100
    if (topic === 'logistic-regression')
      live = example({ z: m.logit(q) }, probability(q))
  }
  const { predict, score, trainScore } = scoring(
    train,
    test,
    probability,
    threshold,
  )
  result.field = region(predict, 2)
  result.prediction = predict(q)
  result.probability = probability(q)
  result.score = score
  result.trainScore = trainScore
  result.dots = rows.map((p) => ({
    ...p,
    neighbor: neighbors.includes(p),
    test: testNames.has(p.name),
    prediction: predict(p),
    probability: probability(p),
  }))
  if (!live) {
    const { tp, tn, fp, fn } = score
    switch (topic) {
      case 'train-test-split':
        live = example(
          { total: rows.length, test_count: test.length },
          train.length,
        )
        break
      case 'overfitting':
        live = example(
          {
            train_accuracy: trainScore.accuracy,
            test_accuracy: score.accuracy,
          },
          trainScore.accuracy - score.accuracy,
        )
        break
      case 'confusion-matrix':
        live = example(
          { actual: test.map((p) => p.label), predicted: test.map(predict) },
          fp,
        )
        break
      case 'accuracy':
      case 'precision':
      case 'recall':
      case 'f1':
        live = example({ tp, tn, fp, fn }, score[topic])
        break
      default:
        throw Error('Choose a supported model.')
    }
  }
  return finish(live)
}
export type Analysis = ReturnType<typeof runModel>
