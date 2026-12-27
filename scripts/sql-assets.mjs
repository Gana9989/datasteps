import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import initSqlJs from 'sql.js'
import { query } from '../public/workers/sql-engine.mjs'

const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
const dir = 'public/runtime/sql'
mkdirSync(dir, { recursive: true })
copyFileSync('node_modules/sql.js/LICENSE', dir + '/LICENSE.txt')
for (const extension of ['js', 'wasm']) {
  const file = 'sql-wasm-browser.' + extension
  copyFileSync('node_modules/sql.js/dist/' + file, dir + '/' + file)
}
const syntax = 'vs/basic-languages/sql'
mkdirSync('public/runtime/' + syntax, { recursive: true })
copyFileSync(
  'node_modules/monaco-editor/min/' + syntax + '/sql.js',
  'public/runtime/' + syntax + '/sql.js',
)
const ids = json('content/sql/course.json')
const answers = json('tests/sql-answers.json')
const dbs = json('content/sql/databases.json')
const SQL = await initSqlJs()
const targets = {}
for (const id of ids) {
  const lesson = json('content/sql/lessons/' + id + '.json')
  const data = dbs.find((d) => d.id === lesson.database)
  targets[id] = {
    target: query(SQL, data, answers[id]),
    alternate: query(SQL, data, answers[id], true),
  }
}
writeFileSync(dir + '/targets.json', JSON.stringify(targets))
console.log(ids.length + ' SQL challenges prepared.')
