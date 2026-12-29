import SimpleEditor, { useEditorMode } from './SimpleEditor'
import { useEffect, useRef, useState } from 'react'
import { Delta } from './Comparison'
import { explainError, type Difference } from '@/lib/feedback'
import Editor from '@monaco-editor/react'
import { configure } from '@/lib/monaco'
import {
  Check,
  CodeXml,
  Copy,
  LoaderCircle,
  Play,
  RotateCcw,
  Square,
  X,
} from 'lucide-react'
import type { PythonOutput } from '@/lib/lessons'
import type { usePython } from '@/lib/usePython'

type Props = {
  dark: boolean
  code: string
  update: (s: string) => void
  run: () => void
  reset: () => void
  python: ReturnType<typeof usePython>
  output?: PythonOutput
  dismiss: () => void
  test: boolean
  diff?: Difference
  compare: () => void
  feedback?: string
  playground?: boolean
}
export default function CodeEditor({
  dark,
  code,
  update,
  run,
  reset,
  python,
  output,
  dismiss,
  test,
  feedback,
  diff,
  compare,
  playground,
}: Props) {
  const { simple, large } = useEditorMode()
  const [copyError, setCopyError] = useState(false)
  const [copied, setCopied] = useState(false)
  const [compact, setCompact] = useState(false)
  const editor = useRef<
    import('monaco-editor').editor.IStandaloneCodeEditor | null
  >(null)
  useEffect(() => {
    const media = matchMedia('(min-width:1001px) and (max-height:840px)')
    function resize() {
      setCompact(media.matches)
    }
    resize()
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  useEffect(() => {
    const e = editor.current
    if (!e || simple) return
    if (!output) {
      e.layout()
      return
    }
    const errorLine = Number(output.error?.match(/^Line (\d+)/)?.[1])
    if (!(output.frame || output.scene || errorLine)) return
    const line =
      (errorLine || output.scene?.line) ??
      code.split('\n').findIndex((s) => /^result\s*=/.test(s)) + 1
    if (!line) return
    // The console changes the space available to Monaco on this render.
    e.layout()
    e.revealLineInCenter(line)
    const d = e.createDecorationsCollection([
      {
        range: {
          startLineNumber: line,
          endLineNumber: line,
          startColumn: 1,
          endColumn: 1,
        },
        options: {
          isWholeLine: true,
          className: errorLine ? 'error-line' : 'running-line',
        },
      },
    ])
    const timer = setTimeout(() => d.clear(), 3400)
    return () => {
      clearTimeout(timer)
      d.clear()
    }
  }, [output, code, simple])
  const shortcut = useRef(run)
  shortcut.current = run
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      const field = document.createElement('textarea')
      field.value = code
      document.body.append(field)
      field.select()
      let success = false
      try {
        success = document.execCommand('copy')
      } catch {
      } finally {
        field.remove()
      }
      if (!success) {
        setCopyError(true)
        return
      }
    }
    setCopyError(false)
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }
  const preview = code.split('\n').map((text, i) => ({ text, line: i + 1 }))
  const running = python.running
  const failed = output?.error || feedback
  return (
    <section className="editor panel">
      <div className="editor-head flex items-center">
        <CodeXml size={21} strokeWidth={2.3} />
        <h2>{playground ? 'Python playground' : 'Python editor'}</h2>
        <button
          type="button"
          className="icon-button ml-auto"
          title="Restore starter code"
          aria-label="Restore starter code"
          onClick={reset}
        >
          <RotateCcw />
        </button>
        <button
          type="button"
          className="icon-button"
          title={copied ? 'Copied' : 'Copy code'}
          aria-label="Copy code"
          onClick={copy}
        >
          {copied ? <Check /> : <Copy />}
        </button>
      </div>
      <div className="editor-area">
        {simple ? (
          <SimpleEditor language="python" code={code} edit={update} run={run} />
        ) : (
          <Editor
            height="100%"
            language="python"
            theme={dark ? 'data-night' : 'data-day'}
            value={code}
            onChange={(v) => update(v ?? '')}
            loading={
              <pre className="preload">
                {preview.map(({ text, line }) => (
                  <span key={line}>
                    <i>{line}</i>
                    {text}
                    {'\n'}
                  </span>
                ))}
              </pre>
            }
            beforeMount={configure}
            onMount={(e, m) => {
              editor.current = e
              e.onDidDispose(() => {
                if (editor.current === e) editor.current = null
              })
              e.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.Enter, () =>
                shortcut.current(),
              )
            }}
            options={{
              ariaLabel: 'Python code',
              automaticLayout: true,
              fontFamily: '"JetBrains Mono Variable", monospace',
              fontSize: large ? 16 : 14,
              lineHeight: large ? 25 : compact ? 20 : 24,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              renderLineHighlight: 'none',
              folding: false,
              lineNumbersMinChars: 3,
              glyphMargin: false,
              guides: { indentation: false },
              lineDecorationsWidth: 16,
              overviewRulerLanes: 0,
              overviewRulerBorder: false,
              scrollbar: {
                verticalScrollbarSize: 6,
                horizontalScrollbarSize: 6,
                alwaysConsumeMouseWheel: false,
                useShadows: false,
              },
              padding: { top: compact ? 9 : 15, bottom: compact ? 7 : 14 },
              tabSize: 4,
              wordWrap: 'on',
              wrappingIndent: 'indent',
              stickyScroll: { enabled: false },
              contextmenu: false,
              renderWhitespace: 'none',
              quickSuggestions: false,
              suggestOnTriggerCharacters: false,
              bracketPairColorization: { enabled: false },
              unicodeHighlight: { ambiguousCharacters: false },
              tabFocusMode: true,
            }}
          />
        )}
      </div>
      {copyError && (
        <p role="status">Select the code and copy it with your keyboard.</p>
      )}
      {output && (
        <div className={'console ' + (failed ? 'failure' : '')} role="status">
          <button
            type="button"
            className="icon-button"
            aria-label="Close output"
            onClick={dismiss}
          >
            <X />
          </button>
          <strong>
            {output.error
              ? 'Check your code'
              : feedback
                ? 'Try again'
                : test
                  ? 'Correct! Challenge passed.'
                  : 'Output'}
          </strong>
          {diff && feedback ? (
            <div className="diff-short">
              <button type="button" onClick={compare}>
                Compare <span aria-hidden="true">↗</span>
              </button>
              <span>{diff.title}</span>
              <Delta diff={diff} />
              <p>{diff.hint}</p>
            </div>
          ) : (
            <>
              <pre>
                {failed ||
                  output.log ||
                  (output.frame || output.scene
                    ? 'Result shown on canvas.'
                    : 'Code finished.')}
                {output.error && output.log ? '\n' + output.log : ''}
              </pre>
              {output.error && (
                <p className="python-tip">{explainError(output.error)}</p>
              )}
            </>
          )}
        </div>
      )}
      <div className="run-bar flex items-center justify-between">
        {python.status === 'error' ? (
          <button type="button" className="text-action" onClick={python.start}>
            Retry Python
          </button>
        ) : (
          <span className="status" role="status">
            {python.status === 'idle' ? (
              'Loads on run'
            ) : (
              <>
                {python.status === 'ready' && !running ? (
                  <i />
                ) : (
                  <LoaderCircle className="animate-spin" size={15} />
                )}
                {python.status === 'loading'
                  ? 'Loading Python'
                  : running
                    ? python.loadingPackages
                      ? 'Loading libraries'
                      : 'Running…'
                    : 'Python ready'}
              </>
            )}
          </span>
        )}
        <button
          type="button"
          className="primary"
          onClick={running ? python.cancel : run}
          title={running ? 'Stop Python' : 'Run Python (Ctrl / ⌘ + Enter)'}
        >
          {running ? (
            <Square fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
          {running ? 'Stop' : test ? 'Run & check' : 'Run code'}
        </button>
      </div>
    </section>
  )
}
