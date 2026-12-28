import fs from 'node:fs'
import path from 'node:path'
import ids from '@/content/ml/course.json'
import MLLab from '@/components/ml/MLLab'
import type { Lesson } from '@/lib/ml/types'
import '../labs.css'
import '../statistics/statistics.css'
import './ml.css'

export const metadata = {
  title: 'Machine Learning Lab · DataSteps',
  description:
    'Train models in your browser, explore decision boundaries and check predictions in Python.',
}
export default function MachineLearningPage() {
  const lessons: Lesson[] = ids.map((id) =>
    JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), 'content/ml/lessons', id + '.json'),
        'utf8',
      ),
    ),
  )
  return <MLLab lessons={lessons} />
}
