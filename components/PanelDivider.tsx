import { useEffect, useRef, useState } from 'react'
import { adjustedSize, panelSize, resetEvent } from '@/lib/workspace'
const prefix = 'datasteps:panels:v1:'
const spaces = ['course', 'sql', 'statistics', 'ml', 'projects', 'explorer']
export function resetPanels() {
  try {
    for (const s of spaces)
      for (const side of ['width', 'height'])
        localStorage.removeItem(prefix + s + ':' + side)
  } catch {}
  window.dispatchEvent(new Event(resetEvent))
}
export default function PanelDivider({ row = false }: { row?: boolean }) {
  const handle = useRef<HTMLHRElement>(null)
  const low = row ? 148 : 340
  const [bounds, set] = useState({ size: low, max: low })
  const preferred = useRef<number | null>(null)
  const key = useRef('')
  const prop = row ? '--guide-height' : '--editor-width'
  function apply(n: number | null, persist = true) {
    const container = handle.current?.parentElement
    if (!container) return
    preferred.current = n
    if (n === null) container.style.removeProperty(prop)
    else container.style.setProperty(prop, n + 'px')
    if (persist)
      try {
        if (n === null) localStorage.removeItem(key.current)
        else localStorage.setItem(key.current, String(n))
      } catch {}
  }
  useEffect(() => {
    const el = handle.current,
      container = el?.parentElement
    const panel = row ? el?.previousElementSibling : el?.nextElementSibling
    if (!container || !panel || !el) return
    key.current =
      prefix +
      (location.pathname.split('/')[1] || 'course') +
      ':' +
      (row ? 'height' : 'width')
    try {
      const value = Number(localStorage.getItem(key.current))
      if (Number.isFinite(value) && value >= low) preferred.current = value
    } catch {}
    function reset() {
      preferred.current = null
      container?.style.removeProperty(prop)
    }
    const observer = new ResizeObserver(() => {
      if (!el.getClientRects().length) return
      const max = Math.max(
        low,
        Math.floor(
          row
            ? Math.min(innerHeight * 0.6, container.clientHeight - 220)
            : Math.min(
                container.clientWidth * 0.55,
                container.clientWidth - 340,
              ),
        ),
      )
      if (preferred.current !== null)
        container.style.setProperty(
          prop,
          panelSize(preferred.current, low, max) + 'px',
        )
      const rect = panel.getBoundingClientRect()
      const size = panelSize(row ? rect.height : rect.width, low, max)
      set((old) => (old.size === size && old.max === max ? old : { size, max }))
    })
    observer.observe(container)
    observer.observe(panel)
    observer.observe(el)
    window.addEventListener(resetEvent, reset)
    return () => {
      observer.disconnect()
      window.removeEventListener(resetEvent, reset)
      container.style.removeProperty(prop)
    }
  }, [row, low, prop])
  const { max, size } = bounds
  return (
    <hr
      className={row ? 'guide-divider' : 'lab-divider'}
      aria-label={row ? 'Explanation height' : 'Editor and explanation width'}
      aria-orientation={row ? 'horizontal' : 'vertical'}
      aria-controls="lab-rail"
      aria-valuemin={low}
      aria-valuemax={max}
      aria-valuenow={size}
      aria-valuetext={size + ' pixels'}
      ref={handle}
      tabIndex={0}
      title="Drag or use arrow keys to resize. Double-click or press Enter to reset."
      onPointerDown={(e) => {
        if (e.button === 0) e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const target = e.currentTarget
        if (!target.hasPointerCapture(e.pointerId)) return
        const rect = (
          row ? target.previousElementSibling : target.parentElement
        )?.getBoundingClientRect()
        if (rect)
          apply(
            panelSize(
              row ? e.clientY - rect.top : rect.right - e.clientX,
              low,
              max,
            ),
            false,
          )
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          apply(preferred.current)
      }}
      onDoubleClick={() => apply(null)}
      onKeyDown={(e) => {
        const value = adjustedSize(e.key, size, low, max, row)
        if (value === undefined) return
        e.preventDefault()
        apply(value)
      }}
    />
  )
}
