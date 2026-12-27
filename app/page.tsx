import fs from 'node:fs'
import path from 'node:path'
import type { Lesson } from '@/lib/lessons'
import course from '@/content/course.json'
import Classroom from '@/components/Classroom'

export default function Home() {
  const root = path.join(process.cwd(), 'content')
  const base = path.join(root, 'lessons')
  const lessons: Lesson[] = fs
    .readdirSync(base, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const lesson = JSON.parse(fs.readFileSync(path.join(base, file), 'utf8'))
      const data = JSON.parse(
        fs.readFileSync(
          path.join(root, 'datasets', lesson.dataset + '.json'),
          'utf8',
        ),
      )
      const scenePath = path.join(
        process.cwd(),
        'public',
        'runtime',
        'lessons',
        lesson.id + '.json',
      )
      const prepared =
        lesson.visual === 'array-add'
          ? null
          : JSON.parse(fs.readFileSync(scenePath, 'utf8'))
      const scenes = lesson.visual === 'grid' ? prepared.scenes : undefined
      const target = prepared?.comparison
      return {
        ...lesson,
        data,
        scenes,
        target: target && { result: target.result, details: target.details },
      }
    })
  const order = course.flatMap((m) => m.lessons.map((t) => m.id + '/' + t))
  lessons.sort(
    (a, b) =>
      order.indexOf(a.module + '/' + a.title) -
      order.indexOf(b.module + '/' + b.title),
  )
  return <Classroom lessons={lessons} />
}
