import { useEffect, useRef, useState } from 'react'
import { usePreferences } from '@/lib/workspace'

export function useEditorMode() {
  const { plain, large } = usePreferences()
  const [touch, setTouch] = useState(true)
  useEffect(() => {
    const media = matchMedia('(max-width: 760px), (pointer: coarse)')
    function update() {
      setTouch(media.matches)
    }
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return { simple: plain || touch, large }
}

type Props = {
  language: 'python' | 'sql'
  code: string
  edit: (value: string) => void
  run: () => void
}
const labels: Record<string, string> = {
  '()': 'Insert parentheses',
  '[]': 'Insert brackets',
  '""': 'Insert double quotes',
  ':': 'Insert colon',
  '=': 'Insert equals sign',
  '*': 'Insert star',
  ';': 'Insert semicolon',
}
export default function SimpleEditor({ language, code, edit, run }: Props) {
  const field = useRef<HTMLTextAreaElement>(null)
  const python = language === 'python'
  const shortcuts = python
    ? ['    ', '()', '[]', '""', ':', '=']
    : ['SELECT ', 'FROM ', 'WHERE ', '*', '()', ';']
  function insert(value: string) {
    const el = field.current
    if (!el) return
    const start = el.selectionStart,
      end = el.selectionEnd
    const pair = value.length === 2
    const text = pair ? value[0] + code.slice(start, end) + value[1] : value
    const offset = start + (pair ? 1 : text.length)
    edit(code.slice(0, start) + text + code.slice(end))
    el.focus({ preventScroll: true })
    requestAnimationFrame(() =>
      el.setSelectionRange(offset, pair ? end + 1 : offset),
    )
  }
  return (
    <div className="simple-code">
      <fieldset aria-label="Insert code">
        {shortcuts.map((key) => (
          <button
            key={key}
            aria-label={labels[key]}
            type="button"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => insert(key)}
          >
            {key.trim() || 'Indent'}
          </button>
        ))}
      </fieldset>
      <textarea
        ref={field}
        aria-label={python ? 'Python code' : 'SQL query'}
        value={code}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="none"
        autoComplete="off"
        onChange={(e) => edit(e.target.value)}
        onKeyDown={(e) => {
          if (
            e.key === 'Enter' &&
            (e.ctrlKey || e.metaKey) &&
            !e.nativeEvent.isComposing
          ) {
            e.preventDefault()
            run()
          }
        }}
      />
    </div>
  )
}
