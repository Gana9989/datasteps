/* A fresh namespace per run, one persistent Python runtime per lesson session. */
const base = new URL('/runtime/pyodide/', self.location.href).href
const harness = `
import ast, contextlib, io, json, traceback, numpy as np

def _run_lesson(source):
    scope = {"__name__": "__main__"}
    output = io.StringIO()
    def log():
        text = output.getvalue().rstrip()
        return text[:6000] + ("…" if len(text) > 6000 else "")
    try:
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
            tree = ast.parse(source, "<editor>", "exec")
            exec(compile(tree, "<editor>", "exec"), scope)
    except BaseException as e:
        trace = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == "<editor>"]
        line = getattr(e, "lineno", None) or (trace[-1].lineno if trace else None)
        msg = getattr(e, "msg", None) or str(e)
        return json.dumps(dict(log=log(), error=(f"Line {line} · " if line else "") + type(e).__name__ + ": " + msg[:1000]))
    try:
        a,b,c = (np.asarray(scope[k]) for k in ("marks","bonus","result"))
        if a.ndim != 2 or b.ndim > 2 or c.shape != a.shape or max(a.shape)>5 or min(a.shape)<1:
            raise ValueError()
        if any(x.dtype.kind not in "uif" or not np.isfinite(x).all() or not x.size or x.size>25 for x in (a,b,c)):
            raise ValueError()
        exp = "result"
        for n in tree.body:
            if isinstance(n, ast.Assign) and any(getattr(t,"id","") == "result" for t in n.targets):
                exp = ast.unparse(n.value)
        matches = np.array_equal(a+b,c)
        frame = dict(marks=a.tolist(),bonus=np.atleast_2d(b).tolist(),shape=list(b.shape),
                     result=c.tolist(),simple=bool(matches),expression="marks + bonus" if matches and exp=="marks + view" else exp[:70])
        return json.dumps(dict(log=log(),frame=frame),allow_nan=False)
    except Exception:
        return json.dumps(dict(log=log(),error="Code ran. To draw the arrays, use numeric marks up to 5 × 5, a compatible bonus, and a result the same shape as marks."))

_run_lesson(_lesson_source)
`
let runtime,
  statisticsLoaded = false,
  adapterLoaded = false
async function init() {
  try {
    importScripts(base + 'pyodide.js')
    runtime = await loadPyodide({ indexURL: base })
    await runtime.loadPackage('numpy')
    self.postMessage({ type: 'ready' })
  } catch (error) {
    self.postMessage({ type: 'failed', message: String(error) })
  }
}
self.onmessage = async ({ data }) => {
  try {
    runtime.globals.set('_lesson_source', data.code)
    const spec = data.spec
    const libs = new Set()
    if (spec?.module === 'seaborn') libs.add('seaborn')
    if (spec?.module === 'matplotlib') libs.add('matplotlib')
    if (spec?.module === 'pandas' || spec?.module === 'projects')
      libs.add('pandas')
    for (const m of data.code.matchAll(
      /(?:^|\n)\s*(?:from|import)\s+(pandas|matplotlib|seaborn)\b/g,
    ))
      libs.add(m[1])
    if (libs.size) {
      self.postMessage({ type: 'packages' })
      await runtime.loadPackage([...libs])
    }
    let raw
    if (
      spec?.module === 'statistics' ||
      spec?.module === 'projects' ||
      spec?.module === 'ml'
    ) {
      if (!statisticsLoaded) {
        const r = await fetch('/workers/statistics.py')
        if (!r.ok)
          throw Error('The exercise checker could not load. Try again.')
        await runtime.runPythonAsync(await r.text())
        statisticsLoaded = true
      }
      runtime.globals.set('_lesson_spec', JSON.stringify(spec))
      self.postMessage({ type: 'executing' })
      raw = await runtime.runPythonAsync(
        'run_statistics(_lesson_source, _lesson_spec)',
      )
    } else if (spec && spec.visual !== 'array-add') {
      if (!adapterLoaded) {
        const r = await fetch('/workers/course.py')
        if (!r.ok) throw Error('The lesson adapter could not load. Try again.')
        await runtime.runPythonAsync(await r.text())
        adapterLoaded = true
      }
      runtime.globals.set('_lesson_spec', JSON.stringify(spec))
      self.postMessage({ type: 'executing' })
      raw = await runtime.runPythonAsync(
        'run_course(_lesson_source, _lesson_spec)',
      )
    } else {
      if (libs.size) self.postMessage({ type: 'executing' })
      raw = await runtime.runPythonAsync(harness)
    }
    const response = JSON.parse(raw)
    self.postMessage({ type: 'result', response })
  } catch (error) {
    self.postMessage({
      type: 'result',
      response: { log: '', error: String(error).slice(-900) },
    })
  }
}
init()
