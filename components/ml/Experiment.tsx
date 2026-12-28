import { useState } from 'react'
import {
  Network,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  StepForward,
} from 'lucide-react'
import {
  initial,
  evaluation,
  type Lesson,
  type Params,
  type Topic,
} from '@/lib/ml/types'
import type { Metric, Report } from '@/lib/ml/compute'
import ModelPlot, { letter, cellOf, type Cell } from './ModelPlot'

const pct = (x: number) => Number((100 * x).toFixed(1)) + '%'
const f = (x: number) => x.toFixed(2)
const cells = {
  tn: ['True negatives', 'Correctly predicted below 70'],
  fp: ['False positives', 'Predicted 70+ but scored below 70'],
  fn: ['False negatives', 'Predicted below 70 but scored 70+'],
  tp: ['True positives', 'Correctly predicted 70+'],
}
const rates = ['accuracy', 'precision', 'recall', 'f1'] as const
function Matrix({
  r,
  score,
  selected,
  pick,
  topic,
}: {
  r: Report
  score: Metric
  selected?: Cell
  pick: (v?: Cell) => void
  topic: Topic
}) {
  function cell(key: Cell) {
    return (
      <td>
        <button
          type="button"
          className={key.startsWith('t') ? 'hit' : 'miss'}
          aria-pressed={key === selected}
          aria-label={cells[key][0] + ': ' + score[key]}
          onClick={() => pick(key === selected ? undefined : key)}
        >
          {key.toUpperCase()} <b>{score[key]}</b>
        </button>
      </td>
    )
  }
  const { tp, tn, fp, fn } = score
  const denominator = {
    accuracy: r.test,
    precision: tp + fp,
    recall: tp + fn,
    f1: 2 * tp + fp + fn,
  }
  const numerator = { accuracy: tp + tn, precision: tp, recall: tp, f1: 2 * tp }
  return (
    <div className="ml-eval">
      <table aria-label="Test confusion matrix">
        <thead>
          <tr>
            <th>Actual ↓</th>
            <th scope="col">Predict &lt;70</th>
            <th scope="col">Predict 70+</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Below 70</th>
            {cell('tn')}
            {cell('fp')}
          </tr>
          <tr>
            <th scope="row">70+</th>
            {cell('fn')}
            {cell('tp')}
          </tr>
        </tbody>
      </table>
      <div className="ml-rates">
        {rates.map((k) => (
          <div key={k} className={k === topic ? 'focus-rate' : ''}>
            <span>{k === 'f1' ? 'F1' : k[0].toUpperCase() + k.slice(1)}</span>
            <strong>{pct(score[k])}</strong>
            {k === topic && (
              <small>
                {denominator[k]
                  ? numerator[k] + ' / ' + denominator[k]
                  : 'No cases'}
              </small>
            )}
          </div>
        ))}
      </div>
      <p role="status">
        {selected ? (
          <>
            {cells[selected][1]} ·{' '}
            {r.dots
              .filter(
                (p) => p.test && cellOf(p.label, p.prediction) === selected,
              )
              .map((p) => p.name)
              .join(', ') || 'None'}{' '}
            <button type="button" onClick={() => pick()}>
              Clear
            </button>
          </>
        ) : (
          'Pick a cell to highlight its students. A zero denominator gives 0 here.'
        )}
      </p>
    </div>
  )
}
function readout(r: Report, id: Topic) {
  if (r.line)
    return [
      ['Prediction', f(r.prediction)],
      ['Train error', f(r.line.trainError)],
      ['Test error', f(r.line.testError)],
    ]
  if (r.cluster)
    return [
      ['Your group', letter(r.prediction)],
      ['Inertia', f(r.cluster.inertia)],
      ['Rounds run', String(r.cluster.round)],
    ]
  const train = pct(r.trainScore?.accuracy ?? 0),
    test = pct(r.score?.accuracy ?? 0)
  if (r.curve.length || id === 'train-test-split')
    return [
      ['Train accuracy', train],
      ['Test accuracy', test],
      ['Test misses', String((r.score?.fp ?? 0) + (r.score?.fn ?? 0))],
    ]
  return [
    ['Prediction', r.prediction ? '70+' : 'Below 70'],
    [
      r.kind === 'neighbors'
        ? '70+ votes'
        : r.kind === 'tree'
          ? '70+ in leaf'
          : 'P(70+)',
      pct(r.probability),
    ],
    ['Test accuracy', test],
  ]
}
function insight(r: Report, id: Topic) {
  if (r.line)
    return (
      'Mark = ' +
      f(r.line.slope) +
      ' × hours ' +
      (r.line.intercept >= 0 ? '+ ' : '− ') +
      f(Math.abs(r.line.intercept)) +
      '. Errors are average absolute gaps in marks.'
    )
  if (r.cluster)
    return r.cluster.converged
      ? 'Groups settled after ' +
          r.cluster.round +
          ' rounds. Try another starting point.'
      : 'Each letter marks a center. Step forward to update the groups.'
  if (r.kind === 'tree')
    return [...r.path, r.sizes[1] + ' of ' + r.sizes[2] + ' scored 70+'].join(
      ' → ',
    )
  if (r.kind === 'neighbors') {
    const near = r.dots.filter((p) => p.neighbor)
    return (
      near.filter((p) => p.label).length +
      ' of ' +
      near.length +
      ' neighbors scored 70+. Lines connect your student to the voters.'
    )
  }
  if (id === 'train-test-split')
    return (
      r.train +
      ' circles train the model. ' +
      r.test +
      ' squares test it on students it has never seen.'
    )
  return 'The shaded areas show what the model predicts. Dot colors show actual marks.'
}
function Records({ r, selected }: { r: Report; selected?: Cell }) {
  const rows = selected
    ? r.dots.filter(
        (row) => row.test && cellOf(row.label, row.prediction) === selected,
      )
    : r.dots
  return (
    <details className="ml-rows">
      <summary>
        {selected ? cells[selected][0] : 'Inspect student records'} (
        {rows.length})
      </summary>
      <div>
        <table aria-label="Model inputs and results">
          <thead>
            <tr>
              <th scope="col">Student</th>
              <th scope="col">Hours</th>
              {!r.line && <th scope="col">Attendance</th>}
              {r.cluster ? (
                <th scope="col">Group</th>
              ) : (
                <>
                  <th scope="col">Math</th>
                  <th scope="col">Prediction</th>
                  <th scope="col">Set</th>
                </>
              )}
              {r.score && <th scope="col">Outcome</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const cell = cellOf(row.label, row.prediction)
              return (
                <tr
                  key={row.name}
                  className={
                    row.neighbor
                      ? 'near'
                      : r.score && cell.startsWith('f')
                        ? 'miss'
                        : ''
                  }
                >
                  <th scope="row">
                    {row.name}
                    {row.neighbor ? ' · voter' : ''}
                  </th>
                  <td>{row.x}</td>
                  {!r.line && <td>{row.y}%</td>}
                  {r.cluster ? (
                    <td>{letter(row.prediction)}</td>
                  ) : (
                    <>
                      <td>{row.mark}</td>
                      <td>
                        {r.line
                          ? f(row.prediction)
                          : row.prediction
                            ? '70+'
                            : 'Below 70'}
                      </td>
                      <td>{row.test ? 'Test' : 'Train'}</td>
                    </>
                  )}
                  {r.score && <td>{cell.toUpperCase()}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </details>
  )
}
type Props = {
  lesson: Lesson
  data: Params
  r?: Report
  change: (d: Params) => void
  pending: boolean
}
export default function Experiment({
  lesson,
  data: d,
  r,
  change,
  pending,
}: Props) {
  const [selected, pick] = useState<Cell>()
  const id = lesson.id
  const evaluate = evaluation(id)
  const cluster = id === 'k-means'
  const line = id === 'linear-regression'
  const explore = !evaluate && id !== 'train-test-split'
  const update = (patch: Partial<Params>) => change({ ...d, ...patch })
  const range = (
    key: Exclude<keyof Params, 'scaled'>,
    label: string,
    min: number,
    max: number,
    step = 1,
    unit = '',
  ) => (
    <label className="stat-range">
      <span>{label}</span>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={d[key] + unit}
        value={d[key]}
        min={min}
        max={max}
        step={step}
        onChange={(e) => update({ [key]: e.currentTarget.valueAsNumber })}
      />
      <b>
        {d[key]}
        {unit}
      </b>
    </label>
  )
  return (
    <section className="stat-experiment" aria-label="Model experiment">
      <div className="stat-title">
        <h1>
          <Network size={21} />
          {lesson.title}
        </h1>
        <button
          type="button"
          className="stat-reset"
          onClick={() => {
            pick(undefined)
            change(initial(lesson))
          }}
        >
          <RotateCcw size={15} />
          Reset
        </button>
      </div>
      <div className="stat-stack">
        <button
          type="button"
          className="ml-jump"
          onClick={() => document.getElementById('lab-rail')?.scrollIntoView()}
        >
          Skip to lesson guide ↓
        </button>
        <div className="panel stat-visual" aria-busy={pending}>
          {!r ? (
            <p role="status">Fitting the model…</p>
          ) : (
            <>
              {evaluate && r.score ? (
                <Matrix
                  r={r}
                  score={r.score}
                  selected={selected}
                  pick={pick}
                  topic={id}
                />
              ) : (
                <div className="stat-summary" aria-live="polite">
                  {readout(r, id).map(([key, value]) => (
                    <div key={key}>
                      <span>{key}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
              )}
              <ModelPlot
                r={r}
                selected={selected}
                place={
                  explore
                    ? (hours, attendance) =>
                        update(line ? { hours } : { hours, attendance })
                    : undefined
                }
              />
              {!!r.curve.length && (
                <div className="ml-depth">
                  <div>
                    Depth<span>Train</span>
                    <span>Test</span>
                  </div>
                  {r.curve.map(({ train, test }, i) => (
                    <button
                      key={String(i + 1)}
                      type="button"
                      aria-label={
                        'Depth ' +
                        (i + 1) +
                        ', train ' +
                        pct(train) +
                        ', test ' +
                        pct(test)
                      }
                      aria-pressed={d.depth === i + 1}
                      onClick={() => update({ depth: i + 1 })}
                    >
                      {i + 1}
                      <span>{Math.round(train * 100)}%</span>
                      <span>{Math.round(test * 100)}%</span>
                    </button>
                  ))}
                </div>
              )}
              {!evaluate && (
                <div className="stat-insight">{insight(r, id)}</div>
              )}
            </>
          )}
        </div>
        <section className="panel stat-data">
          <div className="ml-head">
            <h2>
              <SlidersHorizontal size={17} />
              {cluster
                ? 'Clustering'
                : line
                  ? 'Fit & predict'
                  : r?.kind === 'tree'
                    ? 'Tree settings'
                    : r?.kind === 'neighbors'
                      ? 'Neighbor settings'
                      : 'Logistic model'}
            </h2>
            <button
              type="button"
              className="stat-reset"
              onClick={() => update({ seed: d.seed + 1 })}
            >
              <Shuffle size={15} />
              {cluster ? 'New start' : 'Reshuffle'}
            </button>
          </div>
          {line && range('slopeOffset', 'Slope tilt', -6, 6, 0.5)}
          {(id === 'logistic-regression' || evaluate) &&
            range('threshold', 'Cutoff', 5, 95, 5, '%')}
          {(id === 'knn' || id === 'feature-scaling') && (
            <>
              <div className="ml-toggle">
                {[false, true].map((v) => (
                  <button
                    type="button"
                    key={String(v)}
                    aria-pressed={v === d.scaled}
                    onClick={() => update({ scaled: v })}
                  >
                    {v ? 'Standardized' : 'Raw distance'}
                  </button>
                ))}
              </div>
              {range('neighbors', 'Neighbors (k)', 1, 15, 2)}
            </>
          )}
          {(id === 'decision-trees' || id === 'overfitting') &&
            range('depth', 'Max depth', 1, 7)}
          {cluster && (
            <>
              {range('groups', 'Groups (k)', 2, 5)}
              {range('iterations', 'Round limit', 0, 12)}
              <div className="ml-toggle">
                <button type="button" onClick={() => update({ iterations: 0 })}>
                  Start at 0
                </button>
                <button
                  type="button"
                  disabled={d.iterations === 12 || r?.cluster?.converged}
                  onClick={() => update({ iterations: d.iterations + 1 })}
                >
                  <StepForward size={15} />
                  Next round
                </button>
              </div>
            </>
          )}
          {explore && range('hours', 'Study hours', 0, 12, 0.5)}
          {explore &&
            !line &&
            range('attendance', 'Attendance', 60, 100, 1, '%')}
          {!cluster && range('testPercent', 'Test share', 10, 45, 5, '%')}
          <p className="ml-caption">
            48 synthetic students ·{' '}
            {cluster
              ? 'Hours and attendance only'
              : line
                ? 'Predict math marks from hours'
                : 'Predict math ≥ 70 from hours and attendance'}
            {explore ? ' · Tap the plot to move your student.' : ''}
          </p>
          {r && <Records r={r} selected={selected} />}
        </section>
      </div>
    </section>
  )
}
