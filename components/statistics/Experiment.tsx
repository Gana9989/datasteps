import { useState } from 'react'
import {
  ChartColumn,
  Dices,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { BoxPlot, ColumnPlot, Histogram, ScatterPlot } from '../charts/Plots'
import {
  initial,
  addStudent,
  removeStudent,
  names,
  type StudentData,
  type Lesson,
  type Topic,
} from '@/lib/statistics/types'
import type { Report } from '@/lib/statistics/math'

export const num = (v: number) => String(+v.toFixed(2))
const percent = (v: number) => num(v * 100) + '%'
function summaries(id: Topic, d: StudentData, r: Report): [string, string][] {
  const average: [string, string] = ['Mean', num(r.mean)]
  const middle: [string, string] = ['Median', num(r.median)]
  const varValue: [string, string] = ['Variance', num(r.variance)]
  const sd: [string, string] = ['Std. dev.', num(r.sd)]
  const corr: [string, string] = [
    'Pearson’s r',
    r.r === null ? 'Undefined' : num(r.r),
  ]
  const cov: [string, string] = ['Covariance', num(r.covariance)]
  switch (id) {
    case 'mean':
      return [average, ['Total', String(r.total)], ['Students', String(r.n)]]
    case 'median':
      return [
        middle,
        average,
        [
          'Middle ranks',
          r.n % 2 ? String((r.n + 1) / 2) : r.n / 2 + ' & ' + (r.n / 2 + 1),
        ],
      ]
    case 'mode':
      return [
        ['Mode', r.modes.join(', ') || 'None'],
        ['Top count', r.peak + '×'],
        ['Distinct', String(new Set(d.scores).size)],
      ]
    case 'variance':
      return [varValue, sd, average]
    case 'standard-deviation':
      return [sd, average, varValue]
    case 'outliers':
      return [
        ['Flagged', String(r.outliers.length)],
        ['IQR', num(r.iqr)],
        middle,
      ]
    case 'sampling':
      return [
        ['Sample mean', num(r.sampleMean)],
        ['Class mean', num(r.mean)],
        ['Difference', num(r.sampleMean - r.mean)],
      ]
    case 'probability':
      return [
        ['Probability', percent(r.probability)],
        ['Qualify', r.hits + ' / ' + r.n],
        ['Cutoff', '≥ ' + d.cutoff],
      ]
    case 'distributions':
      return [
        ['Tallest bin', String(Math.max(...r.counts))],
        ['Bin width', num(100 / d.bins)],
        ['Students', String(r.n)],
      ]
    case 'correlation':
      return [corr, ['Mean hours', num(r.xMean)], ['Mean score', num(r.mean)]]
    case 'covariance':
      return [cov, corr, ['Divisor', String(r.divisor)]]
    case 'hypothesis-testing':
      return [
        ['p-value', String(+r.p.toPrecision(4))],
        ['Passes', r.hits + ' / ' + r.n],
        ['α', d.alpha + '%'],
      ]
  }
}
function insight(id: Topic, d: StudentData, r: Report, focus: number) {
  const value = d.scores[focus]
  switch (id) {
    case 'mean':
      return (
        r.total +
        ' points ÷ ' +
        r.n +
        ' students = ' +
        num(r.mean) +
        ' points each.'
      )
    case 'median':
      return r.n % 2
        ? 'The middle score is ' + num(r.median) + '.'
        : 'The two middle scores are ' +
            d.scores[r.order[r.n / 2 - 1]] +
            ' and ' +
            d.scores[r.order[r.n / 2]] +
            '. Their average is ' +
            num(r.median) +
            '.'
    case 'mode':
      return r.peak === 1
        ? 'Each score appears once. There is no repeated mode.'
        : r.modes.length > 1
          ? 'The highlighted scores tie at ' + r.peak + ' appearances each.'
          : r.modes[0] +
            ' occurs ' +
            r.peak +
            ' times, more than any other score.'
    case 'variance':
      return (
        'Squared gaps total ' +
        num(r.ss) +
        '. Divide by ' +
        r.divisor +
        ' to get ' +
        num(r.variance) +
        ' points².'
      )
    case 'standard-deviation':
      return (
        '√' +
        num(r.variance) +
        ' ≈ ' +
        num(r.sd) +
        ' points. The band runs from ' +
        num(r.mean - r.sd) +
        ' to ' +
        num(r.mean + r.sd) +
        '.'
      )
    case 'outliers':
      return (
        'Q1 = ' +
        num(r.q1) +
        ' and Q3 = ' +
        num(r.q3) +
        '. Fences at ' +
        num(r.low) +
        ' and ' +
        num(r.high) +
        '. ' +
        (r.outliers.length
          ? 'Flagged marks include ' + r.outliers.join(', ') + '.'
          : 'No marks fall outside.')
      )
    case 'probability':
      return (
        r.hits +
        ' qualifying marks ÷ ' +
        r.n +
        ' students = ' +
        percent(r.probability) +
        '. Each student has the same chance of being picked.'
      )
    case 'distributions': {
      const b = Math.min(d.bins - 1, Math.floor((value * d.bins) / 100))
      return (
        d.students[focus] +
        ' scored ' +
        value +
        ', in bin ' +
        (b + 1) +
        ' with ' +
        r.counts[b] +
        ' of the ' +
        r.n +
        ' marks.'
      )
    }
    case 'sampling':
      return (
        'Draw ' +
        d.draw +
        ' includes ' +
        r.chosen.map((i) => d.students[i]).join(', ') +
        '. The sample average is ' +
        num(r.sampleMean) +
        '.'
      )
    case 'correlation':
      return r.r === null
        ? 'Correlation is undefined when either variable is constant. Change one value in that column.'
        : Math.abs(r.r) < 1e-10
          ? 'No linear trend in this class. Check the dots for other patterns.'
          : 'The fitted line ' +
            (r.r > 0 ? 'rises' : 'falls') +
            ' by ' +
            num(Math.abs(r.slope ?? 0)) +
            ' points per extra study hour.'
    case 'covariance':
      return (
        'Paired products sum to ' +
        num(r.cross) +
        '. Divide by ' +
        r.divisor +
        ' for ' +
        num(r.covariance) +
        ' hour-points.'
      )
    case 'hypothesis-testing':
      return r.reject
        ? 'p ≤ α. Reject the 50% benchmark in favor of a higher pass rate.'
        : 'p > α. There isn’t enough evidence to reject the 50% benchmark.'
  }
}
type ChartProps = {
  lesson: Lesson
  data: StudentData
  r: Report
  focus: number
}
function Plot({ lesson: l, data: d, r, focus }: ChartProps) {
  const id = l.id
  const data = d.scores.map((value, i) => ({
    name: d.students[i],
    value,
    selected: i === focus,
    x: d.hours[i],
    highlight:
      id === 'outliers'
        ? r.outliers.includes(value)
        : id === 'mode'
          ? r.modes.includes(value)
          : id === 'probability'
            ? value >= d.cutoff
            : id === 'median'
              ? r.order
                  .slice(Math.floor((r.n - 1) / 2), Math.floor(r.n / 2) + 1)
                  .includes(i)
              : id === 'covariance'
                ? (d.hours[i] - r.xMean) * (value - r.mean) < 0
                : false,
    muted:
      (id === 'sampling' && !r.chosen.includes(i)) ||
      (id === 'probability' && value < d.cutoff),
  }))
  const description =
    l.title +
    '. ' +
    insight(id, d, r, focus) +
    ' ' +
    data
      .map(
        (s) =>
          s.name + ' ' + (s.x !== undefined ? s.x + ' hours, ' : '') + s.value,
      )
      .join('. ')
  if (l.chart === 'box')
    return (
      <BoxPlot
        data={r.order.map((i) => data[i])}
        q1={r.q1}
        q3={r.q3}
        median={r.median}
        whiskers={r.whiskers}
        description={description}
      />
    )
  if (l.chart === 'scatter')
    return (
      <ScatterPlot
        points={data}
        xMean={r.xMean}
        mean={r.mean}
        slope={id === 'correlation' ? r.slope : null}
        description={description}
      />
    )
  if (l.chart === 'binomial')
    return (
      <Histogram
        values={r.mass}
        tail={r.hits}
        description={description + ' Tail starts at ' + r.hits + ' passes.'}
      />
    )
  if (l.chart === 'histogram')
    return (
      <Histogram
        values={r.counts}
        description={description + ' Bin counts ' + r.counts.join(', ')}
      />
    )
  const rule =
    id === 'median'
      ? r.median
      : id === 'mode'
        ? undefined
        : id === 'probability'
          ? d.cutoff
          : id === 'sampling'
            ? r.sampleMean
            : r.mean
  return (
    <ColumnPlot
      data={id === 'median' ? r.order.map((i) => data[i]) : data}
      rule={rule}
      band={id === 'standard-deviation' ? r.sd : undefined}
      description={description}
    />
  )
}
const legends: Record<Topic, string> = {
  mean: 'Dashed line · class mean',
  median: 'Sorted marks · middle highlighted',
  mode: 'Orange · most frequent',
  variance: 'Dashed line · class mean',
  'standard-deviation': 'Band · mean ± 1 SD',
  outliers: 'Box · middle 50%   /   Orange · outliers',
  probability: 'Orange · meets cutoff',
  sampling: 'Green · sample   /   Line · sample mean',
  distributions: 'Scores →   /   Student count ↑',
  correlation: 'Study hours →   /   Score ↑   /   Solid line · fit',
  covariance: 'Hours →   /   Score ↑   /   Orange · negative product',
  'hypothesis-testing': 'Passes →   /   Chance ↑   /   Orange · upper tail',
}
function Slider({
  label,
  value,
  min,
  max,
  set,
  unit = '',
}: {
  label: string
  value: number
  min: number
  max: number
  set: (n: number) => void
  unit?: string
}) {
  return (
    <label className="stat-range">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => set(+e.target.value)}
      />
      <b>
        {value}
        {unit}
      </b>
    </label>
  )
}
type Props = {
  lesson: Lesson
  data: StudentData
  r?: Report
  change: (v: StudentData) => void
  pending: boolean
}
export default function Experiment({
  lesson: l,
  data: d,
  r,
  change,
  pending,
}: Props) {
  const [focus, setFocus] = useState(
    l.chart === 'scatter' ? Math.min(2, d.scores.length - 1) : 0,
  )
  const [bad, setBad] = useState('')
  const n = d.scores.length
  const id = l.id
  function patch(fields: Partial<StudentData>) {
    setBad('')
    change({ ...d, ...fields })
  }
  function update(i: number, field: 'scores' | 'hours', v: number) {
    patch({ [field]: d[field].map((x, j) => (i === j ? v : x)) })
  }
  function edit(i: number, field: 'scores' | 'hours') {
    const max = field === 'scores' ? 100 : 12
    const name = d.students[i] + (field === 'hours' ? ' hours' : ' score')
    return (
      <input
        type="number"
        aria-label={name}
        inputMode="numeric"
        min="0"
        max={max}
        value={d[field][i]}
        onFocus={(e) => {
          setFocus(i)
          e.target.select()
        }}
        onChange={(e) => {
          const v = Number(e.target.value)
          if (v < 0 || v > max || !Number.isInteger(v)) {
            setBad('Use a whole number from 0 to ' + max + ' for ' + name + '.')
            return
          }
          update(i, field, v)
        }}
      />
    )
  }
  function add() {
    if (n >= names.length) return
    setFocus(n)
    patch(addStudent(d))
  }
  function remove() {
    if (n <= 2) return
    setFocus(Math.min(focus, n - 2))
    patch(removeStudent(d, focus))
  }
  const sampleToggle = [
    'variance',
    'standard-deviation',
    'covariance',
  ].includes(id)
  const control =
    id === 'probability' ? (
      <Slider
        label="Score cutoff"
        min={0}
        max={100}
        value={d.cutoff}
        set={(cutoff) => patch({ cutoff })}
      />
    ) : id === 'sampling' ? (
      <Slider
        label="Sample size"
        min={1}
        max={n}
        value={d.size}
        set={(size) => patch({ size })}
      />
    ) : id === 'distributions' ? (
      <Slider
        label="Histogram bins"
        min={2}
        max={10}
        value={d.bins}
        set={(bins) => patch({ bins })}
      />
    ) : id === 'hypothesis-testing' ? (
      <Slider
        label="Significance α"
        min={1}
        max={20}
        value={d.alpha}
        set={(alpha) => patch({ alpha })}
        unit="%"
      />
    ) : null
  const rows = d.students
  const ready = r && r.n === n
  return (
    <section className="stat-experiment" aria-label="Interactive experiment">
      <div className="stat-title">
        <h1>
          <ChartColumn size={22} />
          {l.title}
        </h1>
        <button
          type="button"
          className="stat-reset"
          onClick={() => {
            setFocus(0)
            setBad('')
            change(initial(l))
          }}
        >
          <RotateCcw size={15} />
          Reset
        </button>
      </div>
      <div className="stat-stack">
        <section
          className="stat-visual panel"
          aria-label="Live chart"
          aria-busy={pending}
        >
          {ready ? (
            <>
              <div className="stat-summary">
                {summaries(id, d, r).map(([label, v]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              <Plot lesson={l} data={d} r={r} focus={focus} />
              <div className="stat-legend">{legends[id]}</div>
              <div className="stat-insight" role="status">
                {insight(id, d, r, focus)}
              </div>
            </>
          ) : (
            <p className="stat-wait">Calculating…</p>
          )}
        </section>
        <section className="stat-data panel" aria-label="Edit student data">
          <div className="stat-data-head">
            <h2>
              <SlidersHorizontal size={17} />
              Student marks
            </h2>
            <div>
              <button
                type="button"
                title="Add student"
                aria-label="Add student"
                disabled={n >= names.length}
                onClick={add}
              >
                <Plus size={17} />
              </button>
              <button
                type="button"
                title={'Remove ' + d.students[focus]}
                aria-label={'Remove ' + d.students[focus]}
                disabled={n <= 2}
                onClick={remove}
              >
                <Minus size={17} />
              </button>
            </div>
          </div>
          <div className="stat-fields">
            {rows.map((name, i) => (
              <div key={name} className={focus === i ? 'picked' : ''}>
                <button
                  type="button"
                  aria-pressed={focus === i}
                  onClick={() => setFocus(i)}
                >
                  {name}
                </button>
                {edit(i, 'scores')}
                {d.hours.length > 0 && edit(i, 'hours')}
              </div>
            ))}
          </div>
          {d.hours.length > 0 && (
            <p className="stat-note">
              Top row shows marks. Bottom row shows study hours.
            </p>
          )}
          {bad && (
            <p className="stat-warn" role="alert">
              {bad}
            </p>
          )}
          <Slider
            label={d.students[focus] + '’s mark'}
            value={d.scores[focus]}
            min={0}
            max={100}
            set={(v) => update(focus, 'scores', v)}
          />
          {d.hours.length > 0 && (
            <Slider
              label="Study hours"
              value={d.hours[focus]}
              min={0}
              max={12}
              set={(v) => update(focus, 'hours', v)}
            />
          )}
          {control}
          {id === 'sampling' && (
            <button
              className="secondary"
              type="button"
              onClick={() => patch({ draw: d.draw + 1 })}
            >
              <Dices size={17} />
              Draw again
            </button>
          )}
          {sampleToggle && (
            <div className="stat-pop">
              {['Population', 'Sample'].map((name, i) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={Number(d.sampleEstimate) === i}
                  onClick={() => patch({ sampleEstimate: !!i })}
                >
                  {name} · {i ? 'n − 1' : 'n'}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </section>
  )
}
