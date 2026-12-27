import fs from 'node:fs'
import path from 'node:path'
import ids from '@/content/statistics/course.json'
import StatisticsLab from '@/components/statistics/StatisticsLab'
import type { Lesson } from '@/lib/statistics/types'
import '../labs.css'
import './statistics.css'

export const metadata = {
  title: 'Statistics Lab · DataSteps',
  description:
    'Explore statistics through editable scores, interactive charts, predictions and real Python exercises.',
}
export default function StatisticsPage() {
  const lessons: Lesson[] = ids.map((id) =>
    JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), 'content/statistics/lessons', id + '.json'),
        'utf8',
      ),
    ),
  )
  return <StatisticsLab lessons={lessons} />
}
