import fs from 'node:fs'
import path from 'node:path'
import catalog from '@/content/sql/course.json'
import databases from '@/content/sql/databases.json'
import type { SqlLesson } from '@/lib/sql/types'
import SqlLab from '@/components/sql/SqlLab'
import '../labs.css'

export const metadata = {
  title: 'Visual SQL Lab · DataSteps',
  description:
    'Explore SQLite queries on four sample databases, trace joins and practice SQL with 14 interactive challenges.',
}
export default function SQLPage() {
  const read = (file: string) =>
    JSON.parse(fs.readFileSync(path.join(process.cwd(), file), 'utf8'))
  const targets = read('public/runtime/sql/targets.json')
  const lessons: SqlLesson[] = catalog.map((id) => {
    const lesson = read('content/sql/lessons/' + id + '.json')
    return { ...lesson, challenge: { ...lesson.challenge, ...targets[id] } }
  })
  return <SqlLab lessons={lessons} databases={databases} />
}
