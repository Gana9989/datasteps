import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
const read = (file) =>
  JSON.parse(readFileSync('content/' + file + '.json', 'utf8'))
const all = readdirSync('content/lessons', {
  recursive: true,
  encoding: 'utf8',
})
  .filter((x) => x.endsWith('.json'))
  .map((x) => read('lessons/' + x.slice(0, -5)))
const rows = []
for (const m of read('course')) {
  for (const title of m.lessons) {
    const l = all.find((s) => s.title === title && s.module === m.id)
    rows.push({
      key: l.id,
      group: m.title,
      title,
      path: '/#' + l.id,
      max: l.steps.length,
      tasks: [],
    })
  }
}
for (const [area, group] of [
  ['sql', 'SQL'],
  ['statistics', 'Statistics'],
  ['ml', 'Machine learning'],
  ['projects', 'Projects'],
]) {
  for (const id of read(area + '/course')) {
    const project = area === 'projects'
    const lesson = read(area + (project ? '/' : '/lessons/') + id)
    rows.push({
      key: (project ? 'project' : area) + ':' + id,
      group,
      title: lesson.title,
      path: '/' + area + '/#' + id,
      max: project ? lesson.tasks.length + 1 : (lesson.steps?.length ?? 2),
      tasks: project ? lesson.tasks.map((t) => t.title) : [],
    })
  }
}
if (new Set(rows.map((r) => r.key)).size !== rows.length)
  throw Error('Duplicate dashboard lesson')
writeFileSync(
  'content/dashboard.json',
  '[\n' + rows.map((row) => '  ' + JSON.stringify(row)).join(',\n') + '\n]\n',
)
