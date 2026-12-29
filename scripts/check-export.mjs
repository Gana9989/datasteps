import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const routes = [
  '/',
  '/dashboard/',
  '/sql/',
  '/statistics/',
  '/projects/',
  '/explorer/',
  '/ml/',
]
// Count uncompressed files linked as scripts, including legacy fallbacks.
// This budget does not measure requests after hydration or connection speed.
const limit = 900 * 1024
function size(path) {
  const file = statSync(join('out', path))
  assert.ok(file.isFile() && file.size > 0, path + ' must be a nonempty file')
  return file.size
}
for (const path of routes) {
  const html = readFileSync(join('out', path, 'index.html'), 'utf8')
  assert.match(html, /<html[^>]*lang="en"/)
  assert.match(html, /Skip to learning content/)
  assert.match(html, /id="learning-content"/)
  const scripts = new Set()
  for (const [tag] of html.matchAll(/<(?:link|script)\b[^>]*>/g)) {
    const url = tag.match(/(?:src|href)="(\/[^"]+)"/)?.[1]?.split('?')[0]
    if (!url) continue
    assert.doesNotMatch(
      url,
      /^\/(?:runtime\/(?:vs|pyodide)|workers\/python\.js)\b/,
    )
    if (
      tag.startsWith('<script') ||
      tag.includes('as="script"') ||
      tag.includes('rel="modulepreload"')
    )
      scripts.add(url)
    if (tag.includes('rel="stylesheet"')) size(url)
  }
  assert.ok(scripts.size > 0, 'No application scripts at ' + path)
  const total = Array.from(scripts).reduce((n, url) => n + size(url), 0)
  console.log(path, Math.ceil(total / 1024), 'KiB of initial scripts')
  assert.ok(total <= limit, path + ' exceeds the 900 KiB initial script budget')
}
for (const path of [
  'workers/python.js',
  'workers/course.py',
  'workers/statistics.py',
  'workers/sql.js',
  'workers/sql-engine.mjs',
  'runtime/pyodide/pyodide.asm.wasm',
  'runtime/pyodide/python_stdlib.zip',
  'runtime/vs/editor/editor.main.js',
  'runtime/sql/sql-wasm-browser.wasm',
  'runtime/sql/targets.json',
])
  size(path)
console.log('Verified seven routes, linked scripts, styles and runtime assets.')
