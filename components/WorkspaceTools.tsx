'use client'
import { useState, useCallback, useRef, useEffect } from 'react'
import {
  BookOpen,
  CodeXml,
  SlidersHorizontal,
  PanelsTopLeft,
  RotateCcw,
  X,
  Keyboard,
  Check,
} from 'lucide-react'
import {
  usePreferences,
  applySettings,
  jump,
  type Preferences,
} from '@/lib/workspace'
import { resetPanels } from './PanelDivider'

const options = [
  ['large', 'Larger text', 'Enlarge lesson text, controls and code.'],
  ['contrast', 'Higher contrast', 'Strengthen labels and panel borders.'],
  ['manual', 'Manual playback', 'Start course and SQL replays with Play.'],
  ['plain', 'Simple editor', 'Use the lightweight text editor on desktop.'],
] as const
const keyboard = [
  ['Search lessons', 'Ctrl / ⌘ K'],
  ['Run code in the editor', 'Ctrl / ⌘ Enter'],
  ['Focus an open visual, guide or editor', 'Alt 1 / 2 / 3'],
  ['Open study settings', '?'],
  ['Close a dialog', 'Esc'],
]
export default function WorkspaceTools({
  dashboard = false,
}: {
  dashboard?: boolean
}) {
  const prefs = usePreferences()
  const modal = useRef<HTMLDialogElement>(null)
  const [reset, setReset] = useState(false)
  const show = useCallback(() => {
    setReset(false)
    modal.current?.showModal()
  }, [])
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.repeat ||
        document.querySelector('dialog[open]')
      )
        return
      if (
        e.target instanceof HTMLElement &&
        e.target.closest(
          'input,textarea,select,[contenteditable=true],.monaco-editor',
        )
      )
        return
      if (e.ctrlKey || e.metaKey) return
      if (e.key === '?' && !e.altKey) {
        e.preventDefault()
        show()
      }
      if (dashboard) return
      const area = ({ 1: 'visual', 2: 'guide', 3: 'code' } as const)[
        Number(e.key) as 1 | 2 | 3
      ]
      if (e.altKey && area) {
        e.preventDefault()
        jump(area)
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [dashboard, show])
  function change(k: keyof Preferences) {
    applySettings({ ...prefs, [k]: !prefs[k] })
  }
  return (
    <>
      <button
        type="button"
        className="icon-button study-tools"
        aria-haspopup="dialog"
        aria-label="Study settings and shortcuts"
        title="Study settings and shortcuts (?)"
        onClick={show}
      >
        <SlidersHorizontal />
      </button>
      {!dashboard && (
        <fieldset className="jump-bar" aria-label="Jump to panel">
          <button type="button" onClick={() => jump('visual')}>
            <PanelsTopLeft />
            Visual
          </button>
          <button
            type="button"
            className="jump-guide"
            onClick={() => jump('guide')}
          >
            <BookOpen />
            Guide
          </button>
          <button
            type="button"
            className="jump-editor"
            onClick={() => jump('code')}
          >
            <CodeXml />
            Code
          </button>
          <button type="button" aria-haspopup="dialog" onClick={show}>
            <SlidersHorizontal />
            Settings
          </button>
        </fieldset>
      )}
      <dialog
        className="study-options"
        aria-labelledby="study-options-title"
        ref={modal}
        onKeyDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) modal.current?.close()
        }}
      >
        <div>
          <div className="option-head">
            <h2 id="study-options-title">Study settings</h2>
            <button
              type="button"
              className="icon-button"
              onClick={() => modal.current?.close()}
              aria-label="Close study settings"
            >
              <X />
            </button>
          </div>
          {options.map(([k, title, note]) => (
            <button
              type="button"
              className="study-toggle"
              key={k}
              aria-pressed={prefs[k]}
              onClick={() => change(k)}
            >
              <span>
                {title}
                <small>{note}</small>
              </span>
              <i>{prefs[k] && <Check size={13} />}</i>
            </button>
          ))}
          <button
            type="button"
            className="restore-layout"
            onClick={() => {
              resetPanels()
              setReset(true)
            }}
          >
            <RotateCcw size={15} />
            {reset ? 'Panel sizes reset' : 'Reset panel sizes'}
          </button>
          <h3>
            <Keyboard size={17} />
            Keyboard shortcuts
          </h3>
          <dl>
            {(dashboard ? keyboard.slice(3) : keyboard).map(
              ([title, shortcut]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>
                    <kbd>{shortcut}</kbd>
                  </dd>
                </div>
              ),
            )}
          </dl>
        </div>
      </dialog>
    </>
  )
}
