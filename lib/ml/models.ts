import type { Point, Student } from './types'

export const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
export function split(rows: Student[], percent: number, seed: number) {
  if (percent <= 0 || percent >= 100 || rows.length < 2)
    throw Error('Keep at least one training and one test record.')
  const copy = rows.slice()
  let state = Math.imul(seed, 0x9e3779b1) >>> 0
  for (let i = copy.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const j = Math.floor((state / 4294967296) * (i + 1))
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  const n = Math.max(
    1,
    Math.min(rows.length - 1, Math.round((rows.length * percent) / 100)),
  )
  return { train: copy.slice(n), test: copy.slice(0, n) }
}
export function linear(train: Student[], offset = 0) {
  const x = mean(train.map((r) => r.x)),
    y = mean(train.map((r) => r.mark))
  const ss = train.reduce((s, r) => s + (r.x - x) ** 2, 0)
  const slope =
    (ss ? train.reduce((s, r) => s + (r.x - x) * (r.mark - y), 0) / ss : 0) +
    offset
  const intercept = y - slope * x
  const predict = (p: Point) => slope * p.x + intercept
  const error = (rows: Student[]) =>
    mean(rows.map((r) => Math.abs(r.mark - predict(r))))
  return { slope, intercept, predict, error }
}
export function scaler(train: Point[]) {
  function stats(v: number[]) {
    const center = mean(v)
    return { center, sd: Math.sqrt(mean(v.map((a) => (a - center) ** 2))) || 1 }
  }
  const x = stats(train.map((r) => r.x)),
    y = stats(train.map((r) => r.y))
  return {
    x,
    y,
    transform: (p: Point) => ({
      x: (p.x - x.center) / x.sd,
      y: (p.y - y.center) / y.sd,
    }),
  }
}
export const sigmoid = (v: number) => 1 / (1 + Math.exp(-v))
export function logistic(train: Student[]) {
  const { transform } = scaler(train)
  const data = train.map((r) => ({ ...transform(r), label: r.label }))
  let a = 0,
    b = 0,
    c = 0
  for (let i = 0; i < 500; i++) {
    let dx = 0,
      dy = 0,
      dc = 0
    for (const p of data) {
      const delta = sigmoid(a * p.x + b * p.y + c) - p.label
      dx += delta * p.x
      dy += delta * p.y
      dc += delta
    }
    a -= 0.4 * (dx / data.length + 0.02 * a)
    b -= 0.4 * (dy / data.length + 0.02 * b)
    c -= (0.4 * dc) / data.length
  }
  function logit(p: Point) {
    const q = transform(p)
    return a * q.x + b * q.y + c
  }
  return { a, b, c, logit, probability: (p: Point) => sigmoid(logit(p)) }
}
export const distance2 = (a: Point, b: Point) =>
  (a.x - b.x) ** 2 + (a.y - b.y) ** 2
export function knn(train: Student[], k: number, scaled: boolean) {
  if (k < 1 || k > train.length || !Number.isInteger(k))
    throw Error('Choose a valid number of neighbors.')
  const scale = scaler(train)
  const transform = scaled ? scale.transform : (p: Point) => p
  const points = train.map((row) => ({ row, p: transform(row) }))
  function nearest(point: Point) {
    const q = transform(point)
    return points
      .map(({ row, p }) => ({ row, d: distance2(p, q) }))
      .sort((u, v) => u.d - v.d || u.row.name.localeCompare(v.row.name))
      .slice(0, k)
      .map((t) => t.row)
  }
  return {
    scale,
    nearest,
    probability: (p: Point) => mean(nearest(p).map((r) => r.label)),
  }
}
export function gini(ones: number, n: number) {
  if (!n) return 0
  const p = ones / n
  return 2 * p * (1 - p)
}
type Node = {
  n: number
  ones: number
  split?: { axis: 'x' | 'y'; cut: number; left: Node; right: Node }
}
export function tree(train: Student[], depth: number) {
  function build(rows: Student[], remaining: number): Node {
    const n = rows.length,
      ones = rows.reduce((s, r) => s + r.label, 0)
    const node: Node = { n, ones }
    if (!remaining || !ones || ones === n) return node
    let best = gini(ones, n)
    let rule: { axis: 'x' | 'y'; cut: number } | undefined
    for (const axis of ['x', 'y'] as const) {
      const sorted = rows.slice().sort((a, b) => a[axis] - b[axis])
      let count = 0
      for (let i = 1; i < n; i++) {
        count += sorted[i - 1].label
        if (sorted[i - 1][axis] === sorted[i][axis]) continue
        const score =
          (i * gini(count, i) + (n - i) * gini(ones - count, n - i)) / n
        if (score < best - 1e-12) {
          rule = { axis, cut: (sorted[i - 1][axis] + sorted[i][axis]) / 2 }
          best = score
        }
      }
    }
    if (rule) {
      const { axis, cut } = rule
      node.split = {
        axis,
        cut,
        left: build(
          rows.filter((r) => r[axis] <= cut),
          remaining - 1,
        ),
        right: build(
          rows.filter((r) => r[axis] > cut),
          remaining - 1,
        ),
      }
    }
    return node
  }
  const root = build(train, depth)
  function leaf(q: Point, steps?: string[]) {
    let node = root
    while (node.split) {
      const s = node.split
      const left = q[s.axis] <= s.cut
      if (steps)
        steps.push(
          (s.axis === 'x' ? 'Hours' : 'Attendance') +
            (left ? ' ≤ ' : ' > ') +
            s.cut +
            (s.axis === 'y' ? '%' : ''),
        )
      node = left ? s.left : s.right
    }
    return node
  }
  const count = (node: Node): number =>
    node.split ? count(node.split.left) + count(node.split.right) : 1
  function probability(p: Point) {
    const n = leaf(p)
    return n.ones / n.n
  }
  return { root, leaf, probability, leaves: count(root) }
}
export function metrics(actual: number[], predicted: number[]) {
  if (actual.length !== predicted.length || !actual.length)
    throw Error('Use matching labels and predictions.')
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0
  actual.forEach((a, i) => {
    if (a === 1) {
      if (predicted[i] === 1) tp++
      else fn++
    } else if (predicted[i] === 1) fp++
    else tn++
  })
  const ratio = (a: number, b: number) => (b ? a / b : 0)
  return {
    tp,
    tn,
    fp,
    fn,
    accuracy: (tp + tn) / actual.length,
    precision: ratio(tp, tp + fp),
    recall: ratio(tp, tp + fn),
    f1: ratio(2 * tp, 2 * tp + fp + fn),
  }
}
export function kmeans(data: Point[], k: number, steps: number, seed: number) {
  const scale = scaler(data)
  const dist = (a: Point, b: Point) =>
    ((a.x - b.x) / scale.x.sd) ** 2 + ((a.y - b.y) / scale.y.sd) ** 2
  const first = data[(seed - 1) % data.length]
  let centers: Point[] = [{ x: first.x, y: first.y }]
  function closest(p: Point) {
    let index = 0
    for (let i = 1; i < centers.length; i++)
      if (dist(p, centers[i]) < dist(p, centers[index])) index = i
    return index
  }
  while (centers.length < k) {
    const best = data.reduce((a, b) =>
      dist(a, centers[closest(a)]) >= dist(b, centers[closest(b)]) ? a : b,
    )
    centers.push({ x: best.x, y: best.y })
  }
  let group = data.map(closest)
  let converged = false,
    round = 0
  for (; round < steps && !converged; round++) {
    centers = centers.map((c, i) => {
      const rows = data.filter((_, j) => group[j] === i)
      return rows.length
        ? { x: mean(rows.map((p) => p.x)), y: mean(rows.map((p) => p.y)) }
        : c
    })
    const next = data.map(closest)
    converged = next.every((c, i) => c === group[i])
    group = next
  }
  return {
    centers,
    group,
    closest,
    round,
    converged,
    inertia: data.reduce((s, p, i) => s + dist(p, centers[group[i]]), 0),
  }
}
