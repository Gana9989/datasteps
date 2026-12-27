import { useRef, useState } from 'react'
import Editor from '@monaco-editor/react'
import {
  Check,
  CodeXml,
  Copy,
  LoaderCircle,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react'
import { configure } from '@/lib/monaco'

type Props = {
  code: string
  dark: boolean
  busy: boolean
  run: () => void
  stop: () => void
  edit: (value: string) => void
  restore: () => void
  check: boolean
}
export default function SqlEditor({
  code,
  dark,
  busy,
  run,
  stop,
  edit,
  restore,
  check,
}: Props) {
  const command = useRef(run)
  command.current = run
  const [copied, setCopied] = useState(false)
  const [plain, setPlain] = useState(false)
  const [copyError, setCopyError] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setCopyError(false)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      setCopyError(true)
    }
  }
  return (
    <section className="editor panel sql-editor" aria-label="SQL editor">
      <div className="editor-head flex items-center">
        <CodeXml size={20} />
        <h2>SQL editor</h2>
        <button
          className="icon-button ml-auto"
          type="button"
          onClick={restore}
          aria-label="Restore starter query"
          title="Restore starter query"
        >
          <RotateCcw />
        </button>
        <button
          className="icon-button"
          type="button"
          onClick={copy}
          aria-label="Copy query"
          title="Copy query"
        >
          {copied ? <Check /> : <Copy />}
        </button>
      </div>
      <div className="editor-area">
        {plain ? (
          <textarea
            className="plain-sql"
            aria-label="SQL query"
            value={code}
            spellCheck={false}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                run()
              }
            }}
          />
        ) : (
          <Editor
            language="sql"
            height="100%"
            beforeMount={configure}
            theme={dark ? 'data-night' : 'data-day'}
            value={code}
            onChange={(value) => edit(value ?? '')}
            onMount={(editor, monaco) =>
              editor.addCommand(
                monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
                () => command.current(),
              )
            }
            loading={
              <button
                type="button"
                className="text-action"
                onClick={() => setPlain(true)}
              >
                Use plain text while the editor loads
              </button>
            }
            options={{
              ariaLabel: 'SQL query',
              fontFamily: '"JetBrains Mono Variable", monospace',
              fontSize: 14,
              lineHeight: 23,
              automaticLayout: true,
              tabFocusMode: true,
              renderLineHighlight: 'none',
              minimap: { enabled: false },
              stickyScroll: { enabled: false },
              scrollBeyondLastLine: false,
              lineNumbersMinChars: 3,
              wordWrap: 'on',
              wrappingIndent: 'indent',
              folding: false,
              quickSuggestions: false,
              padding: { top: 14, bottom: 10 },
              scrollbar: {
                verticalScrollbarSize: 6,
                alwaysConsumeMouseWheel: false,
              },
              guides: { indentation: false },
              overviewRulerLanes: 0,
              overviewRulerBorder: false,
            }}
          />
        )}
      </div>
      {copyError && (
        <p role="status">Select the query and copy it with your keyboard.</p>
      )}
      <div className="run-bar flex items-center justify-between">
        <span className="status">
          {busy ? <LoaderCircle size={15} className="animate-spin" /> : <i />}
          {busy ? 'Running…' : 'SQLite · WASM'}
        </span>
        <button
          type="button"
          className="primary"
          onClick={busy ? stop : run}
          title="Ctrl / ⌘ + Enter"
        >
          {busy ? <Square fill="currentColor" /> : <Play fill="currentColor" />}
          {busy ? 'Stop' : check ? 'Run & check' : 'Run query'}
        </button>
      </div>
    </section>
  )
}
