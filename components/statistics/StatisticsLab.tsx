'use client'
import ProjectsLink from '../ProjectsLink'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ChartNoAxesColumn,
  Check,
  Database,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sigma,
  Sun,
  X,
} from 'lucide-react'
import { Brand } from '../Art'
import { Credit } from '../StudyPanel'
import PanelDivider from '../PanelDivider'
import {
  emptyProgress,
  loadProgress,
  saveProgress,
  type Progress,
} from '@/lib/progress'
import {
  cursor,
  initial,
  lessonKey,
  type StudentData,
  type Lesson,
} from '@/lib/statistics/types'
import { useAnalysis } from '@/lib/statistics/useAnalysis'
import Guide from './Guide'
import Experiment from './Experiment'

function Workspace({
  lesson,
  data,
  change,
  ...guide
}: {
  lesson: Lesson
  data: StudentData
  change: (next: StudentData) => void
  progress: Progress
  save: (progress: Progress) => void
  next: () => void
  last: boolean
  dark: boolean
  code: string
  edit: (code: string) => void
}) {
  const { last, pending, error, restart } = useAnalysis(lesson.id, data)
  return (
    <main className="lab-main">
      {error ? (
        <section className="stat-wait" role="alert">
          <p>{error}</p>
          <button type="button" className="secondary" onClick={restart}>
            Retry
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => change(initial(lesson))}
          >
            Reset data
          </button>
        </section>
      ) : (
        <Experiment
          lesson={lesson}
          data={data}
          r={last?.value.report}
          change={change}
          pending={pending}
        />
      )}
      <PanelDivider />
      <Guide
        lesson={lesson}
        cases={error ? undefined : last?.value.cases}
        {...guide}
      />
    </main>
  )
}
export default function StatisticsLab({ lessons }: { lessons: Lesson[] }) {
  const [progress, setProgress] = useState<Record<string, Progress>>({})
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [datasets, setDatasets] = useState<Record<string, StudentData>>(() =>
    Object.fromEntries(lessons.map((l) => [l.id, initial(l)])),
  )
  const [practice, setPractice] = useState(true)
  const [index, setIndex] = useState(0)
  const [dark, setDark] = useState(false)
  const [mini, setMini] = useState(false)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const search = useRef<HTMLDialogElement>(null)
  const outline = useRef<HTMLDivElement>(null)
  const lesson = lessons[index]
  const matches = lessons.filter((l) =>
    (l.group + ' ' + l.title + ' ' + l.headline)
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  )
  const done = lessons.filter((l) => progress[l.id]?.complete).length
  const params = practice ? '?practice=1' : ''
  const showSearch = useCallback(() => {
    setQuery('')
    search.current?.showModal()
    search.current?.querySelector('input')?.focus()
  }, [])
  useEffect(() => {
    const isolated =
      new URLSearchParams(location.search).get('practice') === '1'
    setPractice(isolated)
    let previous = ''
    if (!isolated) {
      setProgress(
        Object.fromEntries(
          lessons.map((l) => [l.id, loadProgress(lessonKey(l.id), 2)]),
        ),
      )
      try {
        previous = localStorage.getItem(cursor) ?? ''
      } catch {}
    }
    const deepLink = lessons.findIndex((l) => l.id === location.hash.slice(1))
    setIndex(
      deepLink >= 0
        ? deepLink
        : Math.max(
            0,
            lessons.findIndex((l) => l.id === previous),
          ),
    )
    setDark(document.documentElement.dataset.theme === 'dark')
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        showSearch()
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [lessons, showSearch])
  useEffect(() => {
    const list = outline.current
    const entry = list?.querySelector<HTMLElement>('[aria-current="page"]')
    if (list && entry && index >= 0 && (open || list.clientHeight)) {
      if (
        entry.offsetTop < list.scrollTop ||
        entry.offsetTop + entry.offsetHeight >
          list.scrollTop + list.clientHeight
      )
        list.scrollTop = Math.max(0, entry.offsetTop - 100)
    }
  }, [index, open])
  function theme() {
    const value = dark ? 'light' : 'dark'
    setDark(!dark)
    document.documentElement.dataset.theme = value
    try {
      localStorage.setItem('datasteps:theme', value)
    } catch {}
  }
  function remember(id: string) {
    if (!practice)
      try {
        localStorage.setItem(cursor, id)
      } catch {}
  }
  function select(l: Lesson) {
    search.current?.close()
    setOpen(false)
    setIndex(lessons.indexOf(l))
    remember(l.id)
    history.replaceState(null, '', '#' + l.id)
    window.scrollTo(0, 0)
  }
  function save(p: Progress) {
    setProgress((old) => ({ ...old, [lesson.id]: p }))
    if (!practice) saveProgress(lessonKey(lesson.id), p)
    remember(lesson.id)
  }
  return (
    <div className={'app lab-app stats' + (mini ? ' lab-mini' : '')}>
      <header className="top flex items-center">
        <button
          type="button"
          aria-label="Statistics lessons"
          className="mobile-menu icon-button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>
        <Brand />
        <nav className="flex items-center" aria-label="Main">
          <a className="sql-entry" href={'/' + params}>
            <ArrowLeft size={17} />
            Course
          </a>
          <a className="sql-entry" href={'/sql/' + params}>
            <Database size={18} />
            SQL Lab
          </a>
          <button type="button" className="active" onClick={showSearch}>
            <ChartNoAxesColumn />
            Statistics Lab
          </button>
          <ProjectsLink practice={practice} />
        </nav>
        <div className="tools flex items-center ml-auto">
          <button
            type="button"
            className="search"
            aria-label="Search statistics"
            onClick={showSearch}
          >
            <Search />
            <span>Search statistics…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            type="button"
            className="icon-button theme"
            aria-label={dark ? 'Light mode' : 'Dark mode'}
            onClick={theme}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <Credit />
        </div>
      </header>
      <div className="lab-workspace">
        <aside
          className={'lab-side' + (open ? ' reveal' : '')}
          aria-label="Statistics lessons"
        >
          <div className="lab-side-head">
            <Sigma size={21} />
            <h2>Statistics</h2>
            <button
              type="button"
              aria-label={mini ? 'Expand sidebar' : 'Collapse sidebar'}
              className="icon-button"
              onClick={() => setMini(!mini)}
            >
              {mini ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
          </div>
          <div className="lab-topics" ref={outline}>
            {Array.from(new Set(lessons.map((l) => l.group))).map((group) => (
              <div key={group}>
                <h3>{group}</h3>
                {lessons
                  .filter((l) => l.group === group)
                  .map((l) => {
                    const complete = progress[l.id]?.complete
                    return (
                      <button
                        type="button"
                        key={l.id}
                        aria-label={l.title + (complete ? ', completed' : '')}
                        className={l === lesson ? 'active' : ''}
                        aria-current={l === lesson ? 'page' : undefined}
                        title={l.title}
                        onClick={() => select(l)}
                      >
                        <span className={complete ? 'complete' : ''}>
                          {complete ? (
                            <Check size={14} />
                          ) : (
                            lessons.indexOf(l) + 1
                          )}
                        </span>
                        <strong>{l.title}</strong>
                      </button>
                    )
                  })}
              </div>
            ))}
          </div>
          <div className="lab-total">
            <div>
              <span>{practice ? 'Practice only' : 'Statistics progress'}</span>
              <b>
                {done} / {lessons.length}
              </b>
            </div>
            <progress
              aria-label="Statistics progress"
              value={done}
              max={lessons.length}
            />
          </div>
        </aside>
        <Workspace
          key={lesson.id}
          lesson={lesson}
          data={datasets[lesson.id]}
          change={(d) => setDatasets((old) => ({ ...old, [lesson.id]: d }))}
          progress={progress[lesson.id] ?? emptyProgress}
          save={save}
          last={index === lessons.length - 1}
          next={() => select(lessons[(index + 1) % lessons.length])}
          code={drafts[lesson.id] ?? lesson.challenge.starter}
          edit={(code) => setDrafts((old) => ({ ...old, [lesson.id]: code }))}
          dark={dark}
        />
      </div>
      <dialog
        className="lab-dialog"
        ref={search}
        aria-labelledby="stats-search-title"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) search.current?.close()
        }}
      >
        <div className="modal-content">
          <div className="flex items-center justify-between">
            <h2 id="stats-search-title">Search statistics</h2>
            <button
              className="icon-button"
              type="button"
              aria-label="Close"
              onClick={() => search.current?.close()}
            >
              <X />
            </button>
          </div>
          <label className="search-field">
            <Search size={19} />
            <input
              aria-label="Find a statistics topic"
              placeholder="Find a statistics topic"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && matches[0]) select(matches[0])
              }}
            />
          </label>
          <div className="results">
            {matches.map((l) => (
              <button key={l.id} type="button" onClick={() => select(l)}>
                <Sigma size={16} />
                <span>{l.title}</span>
                <small>{l.group}</small>
              </button>
            ))}
            {!matches.length && <p>No matching lessons.</p>}
          </div>
        </div>
      </dialog>
    </div>
  )
}
