import type { Dataset, Exercise, Request, Topic } from './types'

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0)
const average = (a: number[]) => sum(a) / a.length
const squares = (a: number[], mean: number) =>
  sum(a.map((v) => (v - mean) ** 2))
export function quantile(sorted: number[], p: number) {
  const pos = (sorted.length - 1) * p
  const floor = Math.floor(pos)
  return (
    sorted[floor] + (pos - floor) * (sorted[Math.ceil(pos)] - sorted[floor])
  )
}
// A repeatable Fisher–Yates draw so moving a mark doesn't change the selected students.
export function drawIndices(n: number, size: number, seed: number) {
  const indices = Array.from({ length: n }, (_, i) => i)
  // Spread consecutive draw numbers across the generator's starting states.
  let state = Math.imul(seed, 0x9e3779b1) >>> 0
  for (let i = n - 1; i > 0; i--) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    const j = Math.floor((state / 4294967296) * (i + 1))
    const temp = indices[i]
    indices[i] = indices[j]
    indices[j] = temp
  }
  return indices.slice(0, size)
}
export function histogram(scores: number[], bins: number) {
  const counts = Array<number>(bins).fill(0)
  for (const value of scores)
    counts[Math.min(bins - 1, Math.floor((value * bins) / 100))]++
  return counts
}
export function binomial(n: number) {
  // C(n,i+1) = C(n,i) (n-i)/(i+1), with equal probability for all 2^n outcomes.
  const mass = [2 ** -n]
  for (let i = 0; i < n; i++) mass.push((mass[i] * (n - i)) / (i + 1))
  return mass
}
export function analyze(d: Dataset) {
  const {
    scores: a,
    hours,
    bins,
    cutoff,
    alpha,
    size,
    draw,
    sampleEstimate,
  } = d
  const n = a.length
  if (
    n < 2 ||
    n > 16 ||
    a.some((v) => !Number.isInteger(v) || v < 0 || v > 100)
  )
    throw Error('Use 2 to 16 whole marks from 0 to 100.')
  if (
    hours.length &&
    (hours.length !== n ||
      hours.some((v) => !Number.isInteger(v) || v < 0 || v > 12))
  )
    throw Error('Add one study time from 0 to 12 whole hours for every mark.')
  if (
    !Number.isInteger(size) ||
    size < 1 ||
    size > n ||
    !Number.isInteger(bins) ||
    bins < 2 ||
    bins > 10 ||
    !Number.isInteger(cutoff) ||
    cutoff < 0 ||
    cutoff > 100 ||
    !Number.isInteger(alpha) ||
    alpha < 1 ||
    alpha > 20
  )
    throw Error('Check the experiment settings.')
  const order = a.map((_, i) => i).sort((i, j) => a[i] - a[j])
  const sorted = order.map((i) => a[i])
  const mean = average(a),
    median = quantile(sorted, 0.5),
    q1 = quantile(sorted, 0.25),
    q3 = quantile(sorted, 0.75),
    iqr = q3 - q1
  const low = q1 - 1.5 * iqr,
    high = q3 + 1.5 * iqr
  const inside = sorted.filter((x) => x >= low && x <= high)
  const outliers = sorted.filter((x) => x < low || x > high)
  const unique = Array.from(new Set(sorted))
  const freq = unique.map((value) => a.filter((x) => x === value).length)
  const peak = Math.max(...freq)
  const modes = peak === 1 ? [] : unique.filter((_, i) => freq[i] === peak)
  const divisor = n - Number(sampleEstimate)
  const ss = squares(a, mean)
  const variance = ss / divisor,
    sd = Math.sqrt(variance)
  const xMean = hours.length ? average(hours) : 0,
    xSS = squares(hours, xMean)
  const cross = sum(hours.map((x, i) => (x - xMean) * (a[i] - mean)))
  const covariance = cross / divisor
  const r =
    xSS && ss ? Math.max(-1, Math.min(1, cross / Math.sqrt(ss * xSS))) : null
  const slope = xSS ? cross / xSS : null
  const chosen = drawIndices(n, size, draw)
  const sample = chosen.map((i) => a[i]),
    sampleMean = average(sample)
  const counts = histogram(a, bins)
  const hits = a.filter((s) => s >= cutoff).length
  const mass = binomial(n)
  const p = sum(mass.slice(hits))
  return {
    n,
    total: sum(a),
    order,
    mean,
    median,
    modes,
    peak,
    q1,
    q3,
    iqr,
    low,
    high,
    whiskers: [inside[0], inside[inside.length - 1]],
    outliers,
    divisor,
    ss,
    variance,
    sd,
    xMean,
    cross,
    covariance,
    r,
    slope,
    chosen,
    sample,
    sampleMean,
    counts,
    hits,
    probability: hits / n,
    mass,
    p,
    reject: p <= alpha / 100,
  }
}
export type Report = ReturnType<typeof analyze>
function exercise(topic: Topic, d: Dataset, r: Report): Exercise | null {
  const targets = {
    mean: r.mean,
    median: r.median,
    mode: r.peak,
    variance: r.ss / r.n,
    'standard-deviation': Math.sqrt(r.ss / r.n),
    outliers: r.iqr,
    probability: r.probability,
    distributions: Math.max(...r.counts),
    sampling: r.sampleMean,
    correlation: r.r,
    covariance: r.cross / r.n,
    'hypothesis-testing': r.p,
  }
  const target = targets[topic]
  if (target === null) return null
  return {
    scores: d.scores,
    hours: d.hours,
    cutoff: d.cutoff,
    bins: d.bins,
    sample: r.sample,
    k: r.hits,
    n: r.n,
    target,
  }
}
// Validate generalization on an odd-length class with ties and an extreme mark.
const alternate: Dataset = {
  scores: [82, 60, 82, 82, 98, 13, 80],
  hours: [1, 4, 5, 6, 3, 9, 8],
  size: 4,
  draw: 82,
  bins: 4,
  cutoff: 80,
  alpha: 5,
  sampleEstimate: false,
}
export function calculate({ topic, data }: Request) {
  const report = analyze(data)
  const current = exercise(topic, data, report)
  const second = exercise(topic, alternate, analyze(alternate))
  return { report, cases: current && second ? [current, second] : [] }
}
export type Analysis = ReturnType<typeof calculate>
