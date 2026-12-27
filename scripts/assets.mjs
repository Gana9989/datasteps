// Serve Python and the shared Monaco editor from our own origin. SQL stages its own language module.
import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const dist = 'public/runtime'
const py = join(dist, 'pyodide')
const vs = join(dist, 'vs')
await mkdir(py, { recursive: true })
for (const path of ['loader.js', 'base', 'basic-languages/python', 'editor']) {
  await cp(join('node_modules/monaco-editor/min/vs', path), join(vs, path), {
    recursive: true,
  })
}
for (const name of [
  'pyodide.js',
  'pyodide.asm.js',
  'pyodide.asm.wasm',
  'python_stdlib.zip',
  'pyodide-lock.json',
]) {
  await copyFile(join('node_modules/pyodide', name), join(py, name))
}
const lock = JSON.parse(
  await readFile(join('node_modules/pyodide', 'pyodide-lock.json'), 'utf8'),
)
const { packages, info } = lock
const seabornURL =
  'https://files.pythonhosted.org/packages/83/11/00d3c3dfc25ad54e731d91449895a79e4bf2384dc3ac01809010ba88f6d5/seaborn-0.13.2-py3-none-any.whl'
packages.seaborn = {
  name: 'seaborn',
  version: '0.13.2',
  file_name: seabornURL.split('/').pop(),
  depends: ['numpy', 'matplotlib', 'pandas'],
  imports: ['seaborn'],
  install_dir: 'site',
  package_type: 'package',
  sha256: '636f8336facf092165e27924f223d3c62ca560b1f2bb5dff7ab7fad265361987',
}
await writeFile(join(py, 'pyodide-lock.json'), JSON.stringify(lock))
const needed = new Set()
function add(name) {
  if (needed.has(name)) return
  needed.add(name)
  packages[name].depends.forEach(add)
}
add('seaborn')
const queue = [...needed]
async function download() {
  while (queue.length) {
    const name = queue.shift()
    const { file_name, sha256 } = packages[name]
    const target = join(py, file_name)
    const valid = (bytes) =>
      bytes && createHash('sha256').update(bytes).digest('hex') === sha256
    if (valid(await readFile(target).catch(() => null))) continue
    const urls =
      name === 'seaborn'
        ? [seabornURL]
        : ['cdn.jsdelivr.net', 'fastly.jsdelivr.net'].map(
            (host) =>
              'https://' +
              host +
              '/pyodide/v' +
              info.version +
              '/full/' +
              file_name,
          )
    for (const url of urls) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(150000) })
        if (!res.ok) throw Error('HTTP ' + res.status)
        const bytes = Buffer.from(await res.arrayBuffer())
        if (!valid(bytes)) throw Error('Checksum mismatch')
        await writeFile(target, bytes)
        console.log('Staged', name)
        break
      } catch (err) {
        if (url === urls.at(-1))
          throw new Error('Could not stage ' + name + ' ' + String(err), {
            cause: err,
          })
      }
    }
  }
}
await Promise.all(Array.from({ length: 5 }, download))
