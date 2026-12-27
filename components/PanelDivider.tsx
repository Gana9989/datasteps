import { useEffect, useRef, useState } from 'react'

// The grid owns the actual sizes so it can adapt to a narrower window or a collapsed sidebar.
export default function PanelDivider() {
  const handle = useRef<HTMLHRElement>(null)
  const [width, setWidth] = useState(0)
  const [maximum, setMaximum] = useState(0)
  const minimum = 340
  useEffect(() => {
    const main = handle.current?.parentElement
    const rail = handle.current?.nextElementSibling
    if (!main || !rail) return
    const observer = new ResizeObserver(() => {
      setWidth(Math.round(rail.getBoundingClientRect().width))
      setMaximum(Math.round(main.clientWidth * 0.55))
    })
    observer.observe(main)
    observer.observe(rail)
    return () => observer.disconnect()
  }, [])
  function resize(px?: number) {
    const style = handle.current?.parentElement?.style
    if (px === undefined) style?.removeProperty('--editor-width')
    else
      style?.setProperty(
        '--editor-width',
        Math.max(minimum, Math.min(maximum, px)) + 'px',
      )
  }
  return (
    <hr
      className="lab-divider"
      aria-label="Editor and explanation width"
      aria-orientation="vertical"
      aria-controls="lab-rail"
      aria-valuemin={minimum}
      aria-valuemax={Math.max(minimum, maximum)}
      aria-valuenow={Math.max(minimum, width)}
      aria-valuetext={width + ' pixels'}
      ref={handle}
      tabIndex={0}
      title="Drag or use the arrow keys to resize. Double-click to reset."
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        const box = e.currentTarget.parentElement?.getBoundingClientRect()
        if (box) resize(box.right - e.clientX)
      }}
      onDoubleClick={() => resize()}
      onKeyDown={(e) => {
        switch (e.key) {
          case 'ArrowLeft':
            resize(width + 20)
            break
          case 'ArrowRight':
            resize(width - 20)
            break
          case 'Home':
            resize(minimum)
            break
          case 'End':
            resize(maximum)
            break
          case 'Enter':
            resize()
            break
          default:
            return
        }
        e.preventDefault()
      }}
    />
  )
}
