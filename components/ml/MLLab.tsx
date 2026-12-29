'use client'
import LessonLab, { type WorkspaceProps } from '../LessonLab'
import PanelDivider from '../PanelDivider'
import {
  cursor,
  initial,
  lessonKey,
  type Params,
  type Lesson,
} from '@/lib/ml/types'
import { useCalculation } from '@/lib/useCalculation'
import type { Analysis } from '@/lib/ml/compute'
import Guide from '../statistics/Guide'
import Experiment from './Experiment'
const create = (retry: number) =>
  new Worker(new URL('../../lib/ml/compute.worker.ts', import.meta.url), {
    name: 'ml-' + retry,
  })
function Workspace({
  lesson,
  data,
  change,
  ...guide
}: WorkspaceProps<Lesson, Params>) {
  const { last, pending, error, restart } = useCalculation<Params, Analysis>(
    lesson.id,
    data,
    create,
    lesson.id === 'knn' || lesson.id === 'feature-scaling' ? 45 : 0,
  )
  return (
    <main id="learning-content" tabIndex={-1} className="lab-main">
      {error ? (
        <section className="stat-wait" role="alert">
          <p>{error}</p>
          <button type="button" className="secondary" onClick={restart}>
            Retry
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => change(initial(lesson))}
          >
            Reset data
          </button>
        </section>
      ) : (
        <Experiment
          lesson={lesson}
          data={data}
          r={last?.value.report}
          change={change}
          pending={pending}
        />
      )}
      <PanelDivider />
      <Guide
        pending={pending}
        lesson={lesson}
        spec={
          error || !last ? undefined : { module: 'ml', cases: last.value.cases }
        }
        {...guide}
      />
    </main>
  )
}
export default function MLLab({ lessons }: { lessons: Lesson[] }) {
  return (
    <LessonLab
      lessons={lessons}
      mode="ml"
      initial={initial}
      Workspace={Workspace}
      cursor={cursor}
      lessonKey={lessonKey}
    />
  )
}
