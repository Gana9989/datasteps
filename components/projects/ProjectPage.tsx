import fs from 'node:fs'
import path from 'node:path'
import ids from '@/content/projects/course.json'
import type { Project } from '@/lib/projects/types'
import Studio from './Studio'
import '@/app/labs.css'
import '@/app/projects/projects.css'

function read(name: string) {
  return JSON.parse(
    fs.readFileSync(
      path.join(process.cwd(), 'content/projects', name + '.json'),
      'utf8',
    ),
  )
}
export default function ProjectPage({
  explorer = false,
}: {
  explorer?: boolean
}) {
  const projects: Project[] = ids.map((id) => ({
    ...read(id),
    table: read('data/' + id),
  }))
  return <Studio projects={projects} explorer={explorer} />
}
