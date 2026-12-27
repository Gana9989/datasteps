import { useState, useEffect } from 'react'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  LockKeyhole,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import course from '@/content/course.json'
import type { Lesson } from '@/lib/lessons'
import { Buddy, ModuleIcon } from './Art'

export const countAll = course.reduce((n, m) => n + m.lessons.length, 0)
type Props = {
  lesson: Lesson
  lessons: Lesson[]
  collapsed: boolean
  toggle: () => void
  select: (l: Lesson) => void
  done: string[]
  showProgress: () => void
}
export default function CourseSidebar({
  lesson,
  lessons,
  collapsed,
  toggle,
  select,
  done,
  showProgress,
}: Props) {
  const [opened, setOpened] = useState<string[]>([lesson.module])
  useEffect(() => {
    setOpened([lesson.module])
  }, [lesson.module])
  function expand(id: string) {
    if (collapsed) {
      setOpened([id])
      toggle()
    } else setOpened(opened.includes(id) ? [] : [id])
  }
  const pct = Math.round((done.length / countAll) * 100)
  return (
    <aside
      className={'sidebar ' + (collapsed ? 'collapsed' : '')}
      aria-label="Course outline"
    >
      <div className="course-head flex items-center justify-between">
        {!collapsed && <h2>Course outline</h2>}
        <button
          className="icon-button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={toggle}
        >
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        </button>
      </div>
      <div className="modules">
        {course.map((m) => {
          const isOpen = opened.includes(m.id) && !collapsed
          return (
            <div
              key={m.id}
              className={'module ' + (m.id === lesson.module ? 'chosen' : '')}
            >
              <button
                title={m.title}
                className="module-toggle"
                aria-expanded={isOpen}
                onClick={() => expand(m.id)}
              >
                <ModuleIcon id={m.id} />
                {!collapsed && (
                  <>
                    <strong>{m.title}</strong>
                    {isOpen ? (
                      <ChevronDown size={18} />
                    ) : (
                      <ChevronRight size={18} />
                    )}
                  </>
                )}
              </button>
              {isOpen && (
                <div className="lesson-list">
                  {m.lessons.map((name) => {
                    const found = lessons.find(
                      (l) => l.title === name && l.module === m.id,
                    )
                    const active = found === lesson
                    const complete = found && done.includes(found.id)
                    return (
                      <button
                        key={name}
                        disabled={!found}
                        title={found ? name : name + ' · Planned lesson'}
                        onClick={() => found && select(found)}
                        className={'lesson ' + (active ? 'current' : '')}
                        aria-current={active ? 'page' : undefined}
                      >
                        {complete ? (
                          <Check className="tick" strokeWidth={3} size={16} />
                        ) : active ? (
                          <span className="radio" />
                        ) : (
                          <Circle className="circle" size={15} />
                        )}
                        <span>{name}</span>
                        {active ? (
                          <span className="levels" aria-hidden>
                            <i />
                            <i />
                            <i />
                          </span>
                        ) : !found ? (
                          <LockKeyhole
                            className="planned"
                            aria-label="Planned lesson"
                            size={13}
                          />
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {!collapsed && (
        <div className="sidebar-end">
          <div className="buddy">
            <Buddy />
          </div>
          <button className="overall" onClick={showProgress}>
            <span className="flex justify-between items-center">
              <strong>Course progress</strong>
              <b>{pct}%</b>
            </span>
            <span className="track">
              <span style={{ width: pct + '%' }} />
            </span>
            <span className="completed">
              {done.length} of {countAll} lessons completed
            </span>
          </button>
        </div>
      )}
    </aside>
  )
}
