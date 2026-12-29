'use client'
import { DashboardLink, Track } from '../dashboard/Tracking'
import { logAttempt } from '@/lib/dashboard/attempts'
import Tutor, { ReportIssue } from '../tutor/Tutor'
import MLLink from '../MLLink'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  BriefcaseBusiness,
  BusFront,
  ChartNoAxesColumn,
  Check,
  Database,
  FileSpreadsheet,
  GraduationCap,
  House,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShoppingBag,
  Sun,
  UsersRound,
  X,
} from 'lucide-react'
import { Brand } from '../Art'
import { Credit } from '../StudyPanel'
import {
  emptyProgress,
  openProgress,
  saveProgress,
  type Progress,
} from '@/lib/progress'
import { cursor, keyFor, type Project } from '@/lib/projects/types'
import ProjectGuide from './ProjectGuide'
import DatasetView from './DatasetView'
const icons = [ShoppingBag, GraduationCap, UsersRound, House, BusFront]
export default function Studio({
  projects,
  explorer,
}: {
  projects: Project[]
  explorer: boolean
}) {
  const [index, setIndex] = useState(0)
  const [free, setFree] = useState(explorer)
  const [practice, setPractice] = useState(true)
  const [progress, setProgress] = useState<Record<string, Progress>>({})
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [dark, setDark] = useState(false)
  const [open, setOpen] = useState(false)
  const [mini, setMini] = useState(false)
  const [query, setQuery] = useState('')
  const [upload, setUpload] = useState<{ file?: File; version: number }>({
    version: 0,
  })
  const input = useRef<HTMLInputElement>(null)
  const search = useRef<HTMLDialogElement>(null)
  const p = projects[index]
  const saved = progress[p.id] ?? emptyProgress
  const done = projects.filter((v) => progress[v.id]?.complete).length
  const params = practice ? '?practice=1' : ''
  const matches = projects.filter((v) =>
    (v.title + ' ' + v.short + ' ' + v.problem)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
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
          projects.map((v) => [
            v.id,
            openProgress(keyFor(v.id), v.tasks.length + 1),
          ]),
        ),
      )
      try {
        previous = localStorage.getItem(cursor) ?? ''
      } catch {}
    }
    const hash = location.hash.slice(1)
    const selected = projects.findIndex((v) => v.id === hash)
    setIndex(
      selected >= 0
        ? selected
        : Math.max(
            0,
            projects.findIndex((v) => v.id === previous),
          ),
    )
    setFree(explorer)
    setDark(document.documentElement.dataset.theme === 'dark')
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        showSearch()
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [projects, explorer, showSearch])
  function toggle() {
    const theme = dark ? 'light' : 'dark'
    setDark(!dark)
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('datasteps:theme', theme)
    } catch {}
  }
  function remember(id: string) {
    if (!practice)
      try {
        localStorage.setItem(cursor, id)
      } catch {}
  }
  function select(i: number, explore = false) {
    search.current?.close()
    setOpen(false)
    setFree(explore)
    setIndex(i)
    if (!explore) remember(projects[i].id)
    history.replaceState(
      null,
      '',
      (explore ? '/explorer/' : '/projects/') + params + '#' + projects[i].id,
    )
    window.scrollTo(0, 0)
  }
  function save(v: Progress) {
    setProgress((old) => ({ ...old, [p.id]: v }))
    if (!practice) saveProgress(keyFor(p.id), v)
    remember(p.id)
  }
  function choose(file?: File) {
    setUpload((old) => ({ file, version: old.version + 1 }))
    window.scrollTo(0, 0)
  }
  const [issue, report] = useState('')
  const task = p.tasks[saved.step - 1]
  const projectGuide = (
    <ReportIssue.Provider value={report}>
      <Track.Provider
        value={(ok) => logAttempt(keyFor(p.id), ok, practice, saved.step)}
      >
        <ProjectGuide
          project={p}
          progress={saved}
          save={save}
          dark={dark}
          drafts={drafts}
          edit={(id, value) => setDrafts((d) => ({ ...d, [id]: value }))}
          last={index === projects.length - 1}
          next={() =>
            index === projects.length - 1
              ? select(index, true)
              : select(index + 1)
          }
        />
      </Track.Provider>
    </ReportIssue.Provider>
  )
  return (
    <div className={'app lab-app projects' + (mini ? ' lab-mini' : '')}>
      <header className="top flex items-center">
        <button
          type="button"
          className="mobile-menu icon-button"
          aria-label="Project menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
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
            <Database size={17} />
            SQL
          </a>
          <a className="sql-entry" href={'/statistics/' + params}>
            <ChartNoAxesColumn size={17} />
            Stats
          </a>
          <button
            type="button"
            className={!free ? 'active' : ''}
            onClick={() => (free ? select(index) : showSearch())}
          >
            <BriefcaseBusiness />
            Projects
          </button>
          <button
            type="button"
            className={free ? 'active' : ''}
            onClick={() =>
              free
                ? document.getElementById('lab-rail')?.scrollIntoView()
                : select(index, true)
            }
          >
            <FileSpreadsheet />
            <span>
              <span className="sql-long">Data </span>Explorer
            </span>
          </button>
          <MLLink practice={practice} />
        </nav>
        <div className="tools flex items-center ml-auto">
          <button
            type="button"
            aria-label="Search projects"
            className="search"
            onClick={showSearch}
          >
            <Search />
            <span>Search projects…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            type="button"
            className="icon-button theme"
            aria-label={dark ? 'Light mode' : 'Dark mode'}
            onClick={toggle}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <DashboardLink />
          <Tutor
            context={{
              mode: free ? 'explorer' : 'projects',
              id: free ? 'explorer' : p.id,
              title: free ? 'Data Explorer' : p.title,
              step: free
                ? 'Local CSV'
                : (task?.title ?? (saved.step ? 'Insights' : 'Brief')),
              goal: free
                ? 'Choose a sample or a local CSV to explore. Your file stays outside the tutor.'
                : (task?.prompt ?? p.problem),
              clue: free
                ? 'Inspect missing values before applying one filter. Watch the row count change.'
                : 'Identify the unit of one row. Which columns should go into the calculation?',
              tip: free
                ? 'Use a histogram for a single numeric column or a scatter plot for two measurements.'
                : (task?.hint ?? p.description),
              code:
                !free && task
                  ? (drafts[p.id + '-' + saved.step] ?? task.starter)
                  : undefined,
              issue: !free && task ? issue : undefined,
              topics: projects.map((l) => ({
                id: l.id,
                title: l.title,
                progress: progress[l.id],
              })),
              jump: (id) => select(projects.findIndex((l) => l.id === id)),
            }}
          />
          <Credit />
        </div>
      </header>
      <div className="lab-workspace">
        <aside
          className={'lab-side' + (open ? ' reveal' : '')}
          aria-label="Projects"
        >
          <div className="lab-side-head">
            <BriefcaseBusiness size={20} />
            <h2>Projects</h2>
            <button
              type="button"
              className="icon-button"
              aria-label={mini ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => setMini(!mini)}
            >
              {mini ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
          </div>
          <div className="lab-topics">
            <div>
              <h3>Guided projects</h3>
              {projects.map((v, i) => {
                const Icon = icons[i] ?? BookOpen
                const state = progress[v.id] ?? emptyProgress
                const count = v.tasks.filter((_, j) =>
                  state.visited.includes(j + 1),
                ).length
                const active = i === index && !free
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    title={v.title}
                    aria-label={v.title}
                    className={active ? 'active' : ''}
                    onClick={() => select(i)}
                  >
                    <span className={state.complete ? 'complete' : ''}>
                      {state.complete ? (
                        <Check size={16} />
                      ) : (
                        <Icon size={17} />
                      )}
                    </span>
                    <strong>
                      {v.short}
                      <small>
                        {state.complete
                          ? 'Completed'
                          : count + ' / ' + v.tasks.length + ' tasks'}
                      </small>
                    </strong>
                  </button>
                )
              })}
            </div>
            <h3>Workspace</h3>
            <button
              type="button"
              aria-label="Data Explorer"
              title="Data Explorer"
              className={free ? 'active' : ''}
              aria-current={free ? 'page' : undefined}
              onClick={() => select(index, true)}
            >
              <span>
                <FileSpreadsheet size={17} />
              </span>
              <strong>
                Data Explorer
                <small>{upload.file ? 'Local CSV' : 'Import a CSV'}</small>
              </strong>
            </button>
          </div>
          <div className="lab-total">
            <div>
              <span>{practice ? 'Practice only' : 'Projects complete'}</span>
              <b>
                {done} / {projects.length}
              </b>
            </div>
            <progress
              value={done}
              max={projects.length}
              aria-label="Projects complete"
            />
          </div>
        </aside>
        <DatasetView
          key={free ? 'explorer-' + index + '-' + upload.version : p.id}
          p={p}
          guide={free ? undefined : projectGuide}
          file={free ? upload.file : undefined}
          clear={() => choose()}
          upload={() => input.current?.click()}
          onDrop={choose}
          goExplore={() => {
            if (upload.file) choose()
            select(index, true)
          }}
        />
      </div>
      <input
        type="file"
        ref={input}
        aria-label="CSV file"
        accept=".csv,text/csv"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) choose(file)
          e.target.value = ''
        }}
      />
      <dialog
        className="lab-dialog"
        ref={search}
        aria-labelledby="project-search"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) search.current?.close()
        }}
      >
        <div className="modal-content">
          <div className="flex items-center justify-between">
            <h2 id="project-search">Search projects</h2>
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
            <Search size={18} />
            <input
              aria-label="Find a project"
              placeholder="Find a project"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.nativeEvent.isComposing &&
                  matches[0]
                ) {
                  e.preventDefault()
                  select(projects.indexOf(matches[0]))
                }
              }}
            />
          </label>
          <div className="results">
            {matches.map((v) => (
              <button
                type="button"
                key={v.id}
                onClick={() => select(projects.indexOf(v))}
              >
                <BriefcaseBusiness size={16} />
                <span>{v.title}</span>
              </button>
            ))}
            {matches.length === 0 && <p>No matching projects.</p>}
          </div>
        </div>
      </dialog>
    </div>
  )
}
