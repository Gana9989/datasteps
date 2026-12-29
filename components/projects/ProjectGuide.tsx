import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Lightbulb,
  Target,
  Trophy,
} from 'lucide-react'
import type { Progress } from '@/lib/progress'
import { exercise, type Project } from '@/lib/projects/types'

const Editor = dynamic(() => import('../NumericExercise'), {
  ssr: false,
  loading: () => <p role="status">Opening the Python editor…</p>,
})
type Props = {
  project: Project
  progress: Progress
  save: (p: Progress) => void
  dark: boolean
  drafts: Record<string, string>
  edit: (id: string, value: string) => void
  next: () => void
  last: boolean
}
import PanelDivider from '../PanelDivider'
export default function ProjectGuide({
  project: p,
  progress,
  save,
  dark,
  drafts,
  edit,
  next,
  last,
}: Props) {
  const [hint, setHint] = useState(false)
  const { step, visited, complete } = progress
  const task = p.tasks[step - 1]
  const result = p.tasks.length + 1
  const spec = useMemo(
    () => (task ? exercise(p, step - 1) : null),
    [task, p, step],
  )
  const key = p.id + '-' + step
  const done = visited.includes(step)
  const unfinished = p.tasks.findIndex((_, i) => !visited.includes(i + 1)) + 1
  function go(n: number) {
    setHint(false)
    save({ ...progress, step: n })
    const guide = document.getElementById('lab-rail')
    if (guide) guide.scrollTop = 0
    if (window.innerWidth <= 1000) guide?.scrollIntoView({ block: 'start' })
  }
  function pass() {
    const passed = Array.from(new Set([...visited, step]))
    save({
      step,
      visited: passed,
      complete: p.tasks.every((_, i) => passed.includes(i + 1)),
    })
  }
  return (
    <aside
      className="right proj-guide"
      aria-label="Project guide"
      id="lab-rail"
    >
      <div className="project-steps">
        {['Brief', ...p.tasks.map((_, i) => String(i + 1)), 'Insights'].map(
          (name, i) => (
            <button
              type="button"
              key={name}
              title={p.tasks[i - 1]?.title ?? name}
              aria-label={
                i > 0 && i < result
                  ? 'Task ' + i + ' · ' + p.tasks[i - 1].title
                  : name
              }
              aria-current={i === step ? 'step' : undefined}
              disabled={i === result && !complete}
              className={i === step ? 'active' : ''}
              onClick={() => go(i)}
            >
              {i > 0 && visited.includes(i) ? <Check size={15} /> : name}
            </button>
          ),
        )}
      </div>
      {step === 0 ? (
        <section className="panel project-brief">
          <div className="proj-kicker">
            <Target size={17} />
            Project brief
          </div>
          <h2>{p.title}</h2>
          <p>{p.problem}</p>
          <h3>Your objectives</h3>
          <ol>
            {p.tasks.map((t, i) => (
              <li key={t.title}>
                <button type="button" onClick={() => go(i + 1)}>
                  <span>
                    {visited.includes(i + 1) ? <Check size={15} /> : i + 1}
                  </span>
                  {t.title}
                  <ArrowRight size={15} />
                </button>
              </li>
            ))}
          </ol>
          <button
            className="primary wide-btn"
            type="button"
            onClick={() => go(complete ? result : unfinished)}
          >
            {complete
              ? 'View insights'
              : visited.length > 1
                ? 'Continue project'
                : 'Start project'}
            <ArrowRight />
          </button>
        </section>
      ) : task && spec ? (
        <>
          <section className="panel project-task">
            <div className="proj-kicker">
              Task {step} of {p.tasks.length}
              {done && (
                <span>
                  <Check size={15} />
                  Passed
                </span>
              )}
            </div>
            <h2>{task.title}</h2>
            <p>{task.prompt}</p>
            <p className="code-info">
              Use the full <code>df</code> even when the preview is filtered.
              Save one number in <code>result</code>. You have <code>pd</code>{' '}
              and <code>np</code>.
            </p>
            <button
              type="button"
              className="proj-link"
              aria-expanded={hint}
              onClick={() => setHint((v) => !v)}
            >
              <Lightbulb size={16} />
              {hint ? 'Hide hint' : 'Show hint'}
            </button>
            {hint && <p className="task-hint">{task.hint}</p>}
          </section>
          <PanelDivider row />
          <Editor
            spec={spec}
            starter={task.starter}
            dark={dark}
            code={drafts[key] ?? task.starter}
            edit={(v) => edit(key, v)}
            pass={pass}
          />
          <div className="project-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => go(step - 1)}
            >
              <ChevronLeft />
              Back
            </button>
            <button
              type="button"
              disabled={!done && step === p.tasks.length}
              className={done ? 'primary' : 'secondary'}
              onClick={() =>
                go(
                  complete
                    ? result
                    : step < p.tasks.length
                      ? step + 1
                      : unfinished || 1,
                )
              }
            >
              {complete
                ? 'View insights'
                : step < p.tasks.length
                  ? 'Next task'
                  : done
                    ? 'Task ' + unfinished
                    : 'Check code first'}
              <ArrowRight />
            </button>
          </div>
        </>
      ) : (
        <section className="panel project-brief">
          <div className="proj-kicker">
            <Trophy size={17} />
            Project complete
          </div>
          <h2>What the numbers tell us</h2>
          <p>{p.insight}</p>
          <h3>Your results</h3>
          <ul>
            {p.tasks.map((t) => (
              <li key={t.title}>
                {t.title}
                <b>
                  {t.targets[0].toLocaleString('en-US', {
                    maximumFractionDigits: 4,
                  })}
                </b>
              </li>
            ))}
          </ul>
          <button type="button" className="primary wide-btn" onClick={next}>
            {last ? 'Open Data Explorer' : 'Next project'}
            <ArrowRight />
          </button>
        </section>
      )}
      {step === 0 && (
        <section className="panel project-about">
          <h3>About the data</h3>
          <p>{p.description}</p>
          <small>Synthetic dataset · For practice</small>
        </section>
      )}
    </aside>
  )
}
