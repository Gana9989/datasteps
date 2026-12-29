'use client'
import dynamic from 'next/dynamic'
import { Sparkles, X } from 'lucide-react'
import { createContext, useRef, useState } from 'react'
import type { Context } from '@/lib/tutor/types'
export const ReportIssue = createContext<(issue: string) => void>(() => {})
const Panel = dynamic(() => import('./Panel'), {
  ssr: false,
  loading: () => <p role="status">Opening your tutor…</p>,
})
export default function Tutor({ context: c }: { context: Context }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const close = () => dialog.current?.close()
  return (
    <>
      <button
        type="button"
        className="tutor-open"
        title="Open DataSteps Tutor"
        aria-label={c.issue ? 'Open tutor for this error' : 'Open tutor'}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true)
          dialog.current?.showModal()
        }}
      >
        <Sparkles size={17} />
        <span>Tutor</span>
        {c.issue && <i />}
      </button>
      <dialog
        ref={dialog}
        className="tutor-window"
        aria-labelledby="tutor-name"
        onClose={() => setOpen(false)}
        onKeyDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          if (e.currentTarget === e.target) close()
        }}
      >
        <div className="tutor-box">
          <div className="tutor-head">
            <div className="tutor-symbol">
              <Sparkles size={21} />
            </div>
            <div>
              <h2 id="tutor-name">DataSteps Tutor</h2>
              <p>
                {c.title} · {c.step}
              </p>
            </div>
            <button type="button" onClick={close} aria-label="Close tutor">
              <X size={20} />
            </button>
          </div>
          {open && <Panel key={c.mode + c.id + c.step} c={c} close={close} />}
        </div>
      </dialog>
    </>
  )
}
