import dynamic from 'next/dynamic'
import { useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Target,
  Trophy,
  Undo2,
} from 'lucide-react'
import {
  labels,
  type Exercise,
  type StatisticsSpec,
  type Lesson as StatisticsLesson,
} from '@/lib/statistics/types'
import type { Progress } from '@/lib/progress'

import type { Lesson as MLLesson, MLSpec } from '@/lib/ml/types'
type Lesson = StatisticsLesson | MLLesson
const NumericExercise = dynamic(() => import('../NumericExercise'), {
  ssr: false,
  loading: () => <p role="status">Opening the editor…</p>,
})

function Prediction({
  lesson,
  passed,
  pass,
}: {
  lesson: Lesson
  passed: boolean
  pass: () => void
}) {
  const q = lesson.prediction
  const [choice, setChoice] = useState<number | null>(passed ? q.correct : null)
  return (
    <>
      <h2>{q.question}</h2>
      <div className="stat-options">
        {q.options.map((option, i) => (
          <button
            type="button"
            key={option}
            aria-pressed={choice === i}
            className={
              choice === i ? (choice === q.correct ? 'correct' : 'wrong') : ''
            }
            onClick={() => {
              setChoice(i)
              if (i === q.correct) pass()
            }}
          >
            <b>{String.fromCharCode(65 + i)}</b>
            {option}
            {choice === i && i === q.correct && <Check size={16} />}
          </button>
        ))}
      </div>
      {choice !== null && (
        <p
          role="status"
          className={
            'stat-answer ' + (q.correct === choice ? 'correct' : 'wrong')
          }
        >
          <b>{q.correct === choice ? 'Correct! ' : 'Try again. '}</b>
          {q.why}
        </p>
      )}
    </>
  )
}
function inputs(id: string, d: Exercise) {
  if (id === 'hypothesis-testing') return 'n = ' + d.n + '   k = ' + d.k
  if (id === 'sampling') return 'sample = [' + d.sample.join(', ') + ']'
  return (
    'scores = [' +
    d.scores.join(', ') +
    ']' +
    (id === 'correlation' || id === 'covariance'
      ? '\nhours = [' + d.hours.join(', ') + ']'
      : id === 'probability'
        ? '\ncutoff = ' + d.cutoff
        : id === 'distributions'
          ? '\nbins = ' + d.bins
          : '')
  )
}
type Props = {
  lesson: Lesson
  progress: Progress
  save: (p: Progress) => void
  next: () => void
  last: boolean
  pending: boolean
  spec?: StatisticsSpec | MLSpec
  dark: boolean
  code: string
  edit: (s: string) => void
}
import PanelDivider from '../PanelDivider'
export default function Guide({
  lesson: l,
  progress: p,
  save,
  next,
  last,
  pending,
  spec,
  dark,
  code,
  edit,
}: Props) {
  const cases = spec?.cases
  const [hint, setHint] = useState(false)
  function go(step: number) {
    save({ ...p, step })
    setHint(false)
    const rail = document.getElementById('lab-rail')
    if (rail) rail.scrollTop = 0
    if (window.innerWidth <= 1000) rail?.scrollIntoView({ block: 'start' })
  }
  function pass(step: number) {
    const visited = Array.from(new Set([...p.visited, step]))
    save({
      ...p,
      visited,
      complete: visited.includes(1) && visited.includes(2),
    })
  }
  const predict = p.visited.includes(1),
    coded = p.visited.includes(2)
  return (
    <aside id="lab-rail" className="right stat-rail" aria-label="Lesson guide">
      <div className="stat-tabs">
        {labels.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-current={p.step === i ? 'step' : undefined}
            className={p.step === i ? 'active' : ''}
            onClick={() => go(i)}
          >
            {i > 0 && p.visited.includes(i) ? (
              <Check size={14} />
            ) : (
              <span>{i + 1}</span>
            )}
            {name}
          </button>
        ))}
      </div>
      <section className="panel stat-guide">
        <div className="stat-kicker">
          {p.step === 0
            ? 'The idea'
            : p.step === 1
              ? 'Prediction'
              : 'Python exercise'}
          <span>{p.step + 1} / 3</span>
        </div>
        {p.step === 0 ? (
          <>
            <h2>{l.headline}</h2>
            <p>{l.concept}</p>
            <div className="stat-equation">{l.formula}</div>
            <h3>
              <Target size={17} />
              Try it
            </h3>
            <p>{l.experiment}</p>
          </>
        ) : p.step === 1 ? (
          <Prediction lesson={l} passed={predict} pass={() => pass(1)} />
        ) : (
          <>
            <p>{l.challenge.prompt}</p>
            {spec && cases?.length ? (
              <pre>
                {spec.module === 'ml'
                  ? Object.entries(spec.cases[0].inputs)
                      .map(([k, v]) => k + ' = ' + JSON.stringify(v))
                      .join('\n')
                  : inputs(l.id, spec.cases[0])}
              </pre>
            ) : null}
            <button
              type="button"
              className="stat-hint"
              aria-expanded={hint}
              onClick={() => setHint((v) => !v)}
            >
              <Lightbulb size={15} />
              {hint ? 'Hide hint' : 'Show hint'}
            </button>
            {hint && <p>{l.challenge.hint}</p>}
          </>
        )}
        {p.step < 2 && (
          <div className="stat-actions">
            {p.step > 0 && (
              <button type="button" className="secondary" onClick={() => go(0)}>
                <ChevronLeft />
                Back
              </button>
            )}
            <button
              type="button"
              className="primary"
              onClick={() => go(p.step + 1)}
            >
              {p.step === 0
                ? 'Make a prediction'
                : predict
                  ? 'Try Python'
                  : 'Go to code'}
              <ArrowRight />
            </button>
          </div>
        )}
      </section>
      {p.step === 2 && <PanelDivider row />}
      {p.step === 0 && (
        <section className="panel stat-application">
          <h3>
            <Lightbulb size={17} />
            In practice
          </h3>
          <p>{l.application}</p>
        </section>
      )}
      {p.step === 2 &&
        (spec && cases?.length ? (
          <NumericExercise
            starter={l.challenge.starter}
            pending={pending}
            spec={spec}
            dark={dark}
            code={code}
            edit={edit}
            pass={() => pass(2)}
          />
        ) : (
          <p className="stat-answer">
            {cases
              ? 'Change a score or study time so both lists vary before checking correlation.'
              : 'Preparing the exercise…'}
          </p>
        ))}
      {p.complete ? (
        <div className="stat-completed">
          <Trophy size={16} />
          Both tasks passed
        </div>
      ) : (
        <p className="stat-note">
          {predict || coded
            ? predict
              ? 'Prediction passed. Finish the Python task to complete this lesson.'
              : 'Code passed. Answer the prediction to complete this lesson.'
            : 'Pass the prediction and Python task to complete this lesson.'}
        </p>
      )}
      <div className="stat-foot">
        {p.step === 2 && (
          <button type="button" onClick={() => go(1)}>
            <Undo2 size={15} />
            Predict
          </button>
        )}
        <button
          type="button"
          className={p.complete ? 'primary' : ''}
          onClick={next}
        >
          {last ? 'First lesson' : 'Next lesson'}
          <ChevronRight size={17} />
        </button>
      </div>
    </aside>
  )
}
