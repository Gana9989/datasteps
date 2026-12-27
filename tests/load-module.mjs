import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

export function loadModule(path, globals = {}, substitutes = {}) {
  const { outputText } = ts.transpileModule(readFileSync(path, 'utf8'), {
    fileName: path,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  })
  const exports = {}
  const fromTest = createRequire(import.meta.url)
  runInNewContext(outputText, {
    ...globals,
    exports,
    require: (name) => substitutes[name] ?? fromTest(name),
  })
  return exports
}
