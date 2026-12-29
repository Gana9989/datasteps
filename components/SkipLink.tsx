'use client'

// Lesson deep links use the URL fragment. Keep it intact when moving focus.
export default function SkipLink() {
  return (
    <button
      type="button"
      className="jump-main"
      onClick={() => {
        const target = document.getElementById('learning-content')
        if (!target) return
        target.focus({ preventScroll: true })
        target.scrollIntoView({ block: 'start', behavior: 'instant' })
      }}
    >
      Skip to learning content
    </button>
  )
}
