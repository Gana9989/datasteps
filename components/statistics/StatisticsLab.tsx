'use client'
import LessonLab, { type WorkspaceProps } from '../LessonLab'
import PanelDivider from '../PanelDivider'
import {
  cursor,
  initial,
  lessonKey,
  type StudentData,
  type Lesson,
} from '@/lib/statistics/types'
import { useCalculation } from '@/lib/useCalculation'
import type { Analysis } from '@/lib/statistics/math'
import Guide from '../statistics/Guide'
import Experiment from './Experiment'
const create = (retry: number) =>
  new Worker(
    new URL('../../lib/statistics/compute.worker.ts', import.meta.url),
    { name: 'statistics-' + retry },
  )
function Workspace({
  lesson,
  data,
  change,
  ...guide
}: WorkspaceProps<Lesson, StudentData>) {
  const { last, pending, error, restart } = useCalculation<
    StudentData,
    Analysis
  >(lesson.id, data, create)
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
          error || !last
            ? undefined
            : { module: 'statistics', cases: last.value.cases }
        }
        {...guide}
      />
    </main>
  )
}
export default function StatisticsLab({ lessons }: { lessons: Lesson[] }) {
  return (
    <LessonLab
      lessons={lessons}
      mode="statistics"
      initial={initial}
      Workspace={Workspace}
      cursor={cursor}
      lessonKey={lessonKey}
    />
  )
}
