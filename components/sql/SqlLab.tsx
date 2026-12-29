'use client'
import { DashboardLink } from '../dashboard/Tracking'
import { logAttempt } from '@/lib/dashboard/attempts'
import Tutor from '../tutor/Tutor'
import MLLink from '../MLLink'
import ProjectsLink from '../ProjectsLink'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  ChartNoAxesColumn,
  Check,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Database as DatabaseIcon,
  Flag,
  Lightbulb,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  Table2,
  Trophy,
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
import type { SqlLesson, Database, Response } from '@/lib/sql/types'
import { useSql } from '@/lib/sql/useSql'
import { cursor, lessonKey } from '@/lib/sql/progress'
import SqlEditor from './SqlEditor'
import PanelDivider from '../PanelDivider'
import Results, { Grid } from './Results'

type Mode = 'lessons' | 'playground'
type Dialog = 'data' | 'dialect' | 'search' | 'compare'
type Attempt = Response & {
  view: string
  code: string
  auto: boolean
  serial: number
}
const sectionTitles = {
  data: 'Database tables',
  dialect: 'SQLite and MySQL',
  search: 'Search SQL lessons',
  compare: 'Compare results',
}
const groups = (lessons: SqlLesson[]) =>
  Array.from(new Set(lessons.map((l) => l.group)))
function getHint(msg: string) {
  if (/no such column/i.test(msg))
    return 'Check the column names in Database tables. Put text values in single quotes.'
  if (/no such table/i.test(msg))
    return 'Check the selected database and table names.'
  if (/ambiguous/i.test(msg))
    return 'Give the column a table prefix, such as c.id.'
  if (/syntax|incomplete/i.test(msg))
    return 'Check the commas, parentheses and order of SQL clauses.'
  if (/aggregate/i.test(msg))
    return 'Use HAVING to filter groups after aggregation.'
  return ''
}
export default function SqlLab({
  lessons,
  databases,
}: {
  lessons: SqlLesson[]
  databases: Database[]
}) {
  const [ready, setReady] = useState(false)
  const [practice, setPractice] = useState(false)
  const [progress, setProgress] = useState<Record<string, Progress>>({})
  const [selected, setSelected] = useState(lessons[0].id)
  const [mode, setMode] = useState<Mode>('lessons')
  const [db, setDb] = useState(databases[0].id)
  const [table, setTable] = useState('')
  const [sample, setSample] = useState('')
  const [dark, setDark] = useState(false)
  const [mini, setMini] = useState(false)
  const [open, setOpen] = useState(false)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [search, setSearch] = useState('')
  const [showHint, setShowHint] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [attempt, setAttempt] = useState<Attempt>()
  const modal = useRef<HTMLDialogElement>(null)
  const outline = useRef<HTMLDivElement>(null)
  const serial = useRef(0)
  const { run, stop, cancelPending, busy } = useSql()
  const lesson = lessons.find((l) => l.id === selected) ?? lessons[0]
  const current = progress[lesson.id] ?? emptyProgress
  const step = lesson.steps[current.step]
  const sandbox = mode === 'playground'
  const challenge = !sandbox && !step
  const dataset =
    databases.find((d) => d.id === (sandbox ? db : lesson.database)) ??
    databases[0]
  const primary =
    dataset.tables.find((t) => t.name === table) ?? dataset.tables[0]
  const sources = sandbox ? [{ table: primary.name }] : lesson.sources
  const key = sandbox
    ? 'sandbox-' + dataset.id + '-' + primary.name + sample
    : lesson.id + ':' + current.step
  const initial = sandbox
    ? sample || 'SELECT *\nFROM ' + primary.name + ';'
    : (step?.code ?? lesson.challenge.starter)
  const code = drafts[key] ?? initial
  const stale = !!attempt && (attempt.view !== key || attempt.code !== code)
  const done = lessons.filter((l) => progress[l.id]?.complete).length
  const following = lessons[lessons.indexOf(lesson) + 1]
  const matches = lessons.filter((l) =>
    [l.title, l.group, l.id, ...l.steps.map((s) => s.title)]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  )
  function persist(l: SqlLesson, p: Progress) {
    setProgress((prev) => ({ ...prev, [l.id]: p }))
    if (!practice) saveProgress(lessonKey(l.id), p)
  }
  function remember(id: string) {
    if (!practice)
      try {
        localStorage.setItem(cursor, id)
      } catch {}
  }
  function clear() {
    cancelPending()
    setAttempt(undefined)
    setShowHint(false)
    setDialog(null)
    setOpen(false)
  }
  function select(l: SqlLesson) {
    if (l.id === lesson.id && !sandbox) {
      setDialog(null)
      setOpen(false)
      return
    }
    clear()
    setSelected(l.id)
    setMode('lessons')
    remember(l.id)
    window.history.replaceState(null, '', '#' + l.id)
    window.scrollTo(0, 0)
  }
  function go(index: number) {
    if (index === current.step) return
    clear()
    persist(lesson, {
      ...current,
      step: index,
      visited: Array.from(new Set([...current.visited, index])),
    })
    remember(lesson.id)
    window.scrollTo(0, 0)
  }
  function playground(id: string, name = '', query?: string) {
    clear()
    setMode('playground')
    setDb(id)
    setTable(name)
    setSample(query ?? '')
    if (query)
      setDrafts((previous) => ({
        ...previous,
        ['sandbox-' + id + '-' + name + query]: query,
      }))
    window.scrollTo(0, 0)
  }
  function execute(sql: string, manual: boolean) {
    const check = manual && challenge
    setAttempt(undefined)
    run(
      { code: sql, dataset, challenge: check ? lesson.challenge : undefined },
      (response) => {
        setAttempt({
          ...response,
          view: key,
          code: sql,
          auto: manual,
          serial: ++serial.current,
        })
        if (check) logAttempt(lessonKey(lesson.id), !!response.passed, practice)
        if (check && response.passed)
          persist(lesson, { ...current, complete: true })
      },
    )
  }
  function edit(value: string) {
    if (value === code) return
    if (busy) stop()
    setDrafts((old) => ({ ...old, [key]: value }))
  }
  function restore() {
    edit(initial)
    if (challenge) setAttempt(undefined)
    else execute(initial, false)
  }
  function toggleTheme() {
    const theme = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    setDark(!dark)
    try {
      localStorage.setItem('datasteps:theme', theme)
    } catch {}
  }
  useEffect(() => {
    const isolated =
      new URLSearchParams(location.search).get('practice') === '1'
    setPractice(isolated)
    setDark(document.documentElement.dataset.theme === 'dark')
    let last = ''
    if (!isolated) {
      setProgress(
        Object.fromEntries(
          lessons.map((l) => [
            l.id,
            openProgress(lessonKey(l.id), l.steps.length),
          ]),
        ),
      )
      try {
        last = localStorage.getItem(cursor) ?? ''
      } catch {}
    }
    const hash = location.hash.slice(1)
    const match =
      lessons.find((l) => l.id === hash) ?? lessons.find((l) => l.id === last)
    if (match) setSelected(match.id)
    setReady(true)
    const shortcuts = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearch('')
        setDialog('search')
      }
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  }, [lessons])
  // Rebuild the example on navigation only. A draft runs on explicit request.
  useEffect(() => {
    if (!ready) return
    if (!challenge)
      run({ dataset, code: initial }, (response) =>
        setAttempt({
          ...response,
          view: key,
          code: initial,
          auto: false,
          serial: ++serial.current,
        }),
      )
    else setAttempt(undefined)
    return cancelPending
  }, [ready, challenge, dataset, initial, key, run, cancelPending])
  useEffect(() => {
    const panel = modal.current
    if (dialog) {
      panel?.showModal()
      panel?.scrollTo(0, 0)
      panel?.querySelector('input')?.focus()
    } else panel?.close()
  }, [dialog])
  useEffect(() => {
    const active = outline.current?.querySelector('[aria-current="page"]')
    if (
      !sandbox &&
      active &&
      outline.current &&
      lesson.id &&
      (open || mini || outline.current.clientHeight)
    ) {
      const item = active as HTMLElement
      const list = outline.current
      if (
        item.offsetTop < list.scrollTop ||
        item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight
      )
        list.scrollTop = Math.max(0, item.offsetTop - 120)
    }
  }, [lesson.id, open, mini, sandbox])
  const success = !!attempt?.passed && !stale
  const error = attempt?.error
  const selectedStep =
    attempt?.code === step?.code && !sandbox ? step : undefined
  const sourceName = lesson.sources[0]
  return (
    <div
      className={
        'app lab-app' + (mini ? ' lab-mini' : '') + (sandbox ? ' sql-free' : '')
      }
      data-module="sql"
    >
      <header className="top flex items-center">
        {!sandbox && (
          <button
            type="button"
            aria-label="SQL lessons"
            aria-expanded={open}
            className="mobile-menu icon-button"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        )}
        <Brand />
        <nav aria-label="Main" className="flex items-center">
          <a className="sql-entry" href={practice ? '/?practice=1' : '/'}>
            <ArrowLeft size={17} />
            Course
          </a>
          <button
            type="button"
            className={!sandbox ? 'active' : ''}
            onClick={() => (sandbox ? select(lesson) : setDialog('search'))}
          >
            <BookOpen />
            SQL Lab
          </button>
          <button
            type="button"
            className={sandbox ? 'active' : ''}
            onClick={() => !sandbox && playground(dataset.id, sourceName.table)}
          >
            <CodeXml />
            Playground
          </button>
          <a
            className="sql-entry"
            href={practice ? '/statistics/?practice=1' : '/statistics/'}
            aria-label="Statistics Lab"
          >
            <ChartNoAxesColumn size={18} />
            Stats<span className="sql-long">Lab</span>
          </a>
          <ProjectsLink practice={practice} />
          <MLLink practice={practice} />
        </nav>
        <div className="tools flex items-center ml-auto">
          <button
            type="button"
            className="search"
            aria-label="Search SQL lessons"
            onClick={() => {
              setSearch('')
              setDialog('search')
            }}
          >
            <Search />
            <span>Search SQL...</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            type="button"
            className="icon-button theme"
            aria-label={dark ? 'Light mode' : 'Dark mode'}
            onClick={toggleTheme}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <DashboardLink />
          <Tutor
            context={{
              mode: 'sql',
              id: sandbox ? 'select' : lesson.id,
              title: sandbox ? 'SQL playground' : lesson.title,
              step: sandbox ? dataset.title : (step?.title ?? 'Challenge'),
              goal: sandbox
                ? 'Explore the ' +
                  primary.name +
                  ' table using one read-only query.'
                : (step?.explanation ?? lesson.challenge.prompt),
              clue: sandbox
                ? 'Read the column names in Tables, then pick the fields you want to return.'
                : (step?.operation ??
                  'Decide which rows should survive. Check column names and order separately.'),
              tip: sandbox
                ? 'Start with a few rows using LIMIT before adding more clauses.'
                : step
                  ? lesson.mysql
                  : lesson.challenge.hint,
              code,
              issue: stale ? undefined : error || attempt?.problem,
              topics: lessons.map((l) => ({
                id: l.id,
                title: l.title,
                progress: progress[l.id],
              })),
              jump: (id) => select(lessons.find((l) => l.id === id) ?? lesson),
            }}
          />
          <Credit />
        </div>
      </header>
      <div className="lab-workspace">
        {!sandbox && (
          <aside
            className={'lab-side' + (open ? ' reveal' : '')}
            aria-label="SQL lessons"
          >
            <div className="lab-side-head">
              <DatabaseIcon size={20} />
              <h2>SQL lessons</h2>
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
              {groups(lessons).map((group) => (
                <div key={group}>
                  <h3>{group}</h3>
                  {lessons
                    .filter((l) => l.group === group)
                    .map((l) => (
                      <button
                        type="button"
                        key={l.id}
                        title={l.title}
                        aria-label={
                          l.title +
                          (progress[l.id]?.complete ? ', completed' : '')
                        }
                        aria-current={l === lesson ? 'page' : undefined}
                        className={l === lesson ? 'active' : ''}
                        onClick={() => select(l)}
                      >
                        <span
                          className={progress[l.id]?.complete ? 'complete' : ''}
                        >
                          {progress[l.id]?.complete ? (
                            <Check size={14} />
                          ) : (
                            lessons.indexOf(l) + 1
                          )}
                        </span>
                        <strong>{l.title}</strong>
                      </button>
                    ))}
                </div>
              ))}
            </div>
            <div className="lab-total">
              <div>
                <span>{practice ? 'Practice only' : 'SQL progress'}</span>
                <b>
                  {done} / {lessons.length}
                </b>
              </div>
              <progress
                value={done}
                max={lessons.length}
                aria-label="SQL progress"
              />
            </div>
          </aside>
        )}
        <main id="learning-content" tabIndex={-1} className="lab-main">
          <Results
            key={key + '-' + (attempt?.serial ?? 'new')}
            dataset={dataset}
            sources={sources}
            step={selectedStep}
            result={attempt?.result}
            busy={busy}
            stale={stale}
            error={error}
            challenge={challenge}
            auto={!!attempt?.auto}
            openData={() => setDialog('data')}
            title={sandbox ? 'Query playground' : lesson.title}
          />
          <PanelDivider />
          <div className="right lab-rail" id="lab-rail">
            {sandbox ? (
              <section className="panel sql-guide">
                <h2>Explore a database</h2>
                <p>{dataset.note}</p>
                <div className="sql-pickers">
                  <label>
                    Database
                    <select
                      value={dataset.id}
                      onChange={(e) => playground(e.target.value)}
                    >
                      {databases.map((d) => (
                        <option value={d.id} key={d.id}>
                          {d.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Preview table
                    <select
                      value={primary.name}
                      onChange={(e) => playground(dataset.id, e.target.value)}
                    >
                      {dataset.tables.map((t) => (
                        <option key={t.name}>{t.name}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <button
                  type="button"
                  className="sql-info"
                  onClick={() => setDialog('data')}
                >
                  <Table2 size={16} />
                  View all tables
                </button>
              </section>
            ) : (
              <section className="panel sql-guide">
                <div className="guide-head flex items-center justify-between">
                  <span>
                    {challenge
                      ? 'Challenge'
                      : 'Step ' +
                        (current.step + 1) +
                        ' of ' +
                        lesson.steps.length}
                  </span>
                  <div className="segments flex items-center">
                    {lesson.steps.map((s, i) => (
                      <button
                        type="button"
                        key={s.title}
                        className={i <= current.step ? 'filled' : ''}
                        aria-label={'Step ' + (i + 1) + ', ' + s.title}
                        aria-current={i === current.step ? 'step' : undefined}
                        title={s.title}
                        onClick={() => go(i)}
                      />
                    ))}
                    <button
                      type="button"
                      className={
                        'flag' +
                        (current.complete || challenge ? ' filled' : '')
                      }
                      aria-label="Try the SQL challenge"
                      onClick={() => go(lesson.steps.length)}
                    >
                      {current.complete ? <Trophy /> : <Flag />}
                    </button>
                  </div>
                </div>
                <h2>
                  {challenge
                    ? success
                      ? 'Challenge complete!'
                      : 'Your turn'
                    : step.title}
                </h2>
                <p>
                  {challenge
                    ? success
                      ? 'Your query returned the right columns and rows on both versions of the database.'
                      : lesson.challenge.prompt
                    : step.explanation}
                </p>
                {challenge && !success && (
                  <button
                    type="button"
                    className="sql-info"
                    aria-expanded={showHint}
                    onClick={() => setShowHint(!showHint)}
                  >
                    <Lightbulb size={15} />
                    {showHint ? 'Hide hint' : 'Show hint'}
                  </button>
                )}
                {showHint && !success && <p>{lesson.challenge.hint}</p>}
                <div className="guide-actions flex">
                  <button
                    type="button"
                    className="secondary"
                    disabled={!current.step}
                    onClick={() => go(current.step - 1)}
                  >
                    <ChevronLeft />
                    Back
                  </button>
                  {!challenge ? (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => go(current.step + 1)}
                    >
                      {current.step === lesson.steps.length - 1
                        ? 'Challenge'
                        : 'Next step'}
                      <ChevronRight />
                    </button>
                  ) : success ? (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => (following ? select(following) : go(0))}
                    >
                      {following ? 'Next lesson' : 'Review lesson'}
                      <ChevronRight />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => setDialog('compare')}
                    >
                      View target
                    </button>
                  )}
                </div>
              </section>
            )}
            <PanelDivider row />
            <div className="sql-resource">
              <button type="button" onClick={() => setDialog('data')}>
                <Table2 size={16} />
                Tables
              </button>
              <button type="button" onClick={() => setDialog('dialect')}>
                <BookOpen size={16} />
                SQLite &amp; MySQL
              </button>
            </div>
            <SqlEditor
              code={code}
              dark={dark}
              edit={edit}
              run={() => {
                if (!busy) execute(code, true)
              }}
              busy={busy}
              stop={stop}
              restore={restore}
              check={challenge}
            />
            <div
              role="status"
              className={
                'sql-feedback ' +
                (stale
                  ? ''
                  : error || attempt?.problem
                    ? 'bad'
                    : attempt?.passed
                      ? 'ok'
                      : '')
              }
            >
              {stale ? (
                'Edited · Run to update the result.'
              ) : error ? (
                <>
                  <b>Check your query</b> {error} {getHint(error)}
                </>
              ) : attempt?.problem ? (
                <>
                  <b>Try again. </b>
                  {attempt.problem}{' '}
                  <button type="button" onClick={() => setDialog('compare')}>
                    Compare
                  </button>
                </>
              ) : success ? (
                'Correct! Challenge passed.'
              ) : attempt?.result ? (
                attempt.result.rows.length === 1 ? (
                  '1 row returned'
                ) : (
                  attempt.result.rows.length + ' rows returned'
                )
              ) : busy ? (
                'Running query…'
              ) : (
                'Ctrl / ⌘ + Enter to run'
              )}
              {attempt?.result && !stale && (
                <button
                  type="button"
                  className="sql-scroll"
                  onClick={() =>
                    document
                      .querySelector('.sql-result')
                      ?.scrollIntoView({ block: 'center' })
                  }
                >
                  See result ↑
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
      <dialog
        ref={modal}
        aria-labelledby="lab-dialog"
        onCancel={() => setDialog(null)}
        className="lab-dialog"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) setDialog(null)
        }}
      >
        <div className="modal-content">
          <div className="flex items-center justify-between">
            <h2 id="lab-dialog">{dialog ? sectionTitles[dialog] : ''}</h2>
            <button
              type="button"
              className="icon-button"
              onClick={() => setDialog(null)}
              aria-label="Close"
            >
              <X />
            </button>
          </div>
          {dialog === 'data' && (
            <>
              <p>{dataset.title} · Synthetic data</p>
              <p>{dataset.note}</p>
              {dataset.tables.map((t) => (
                <Grid key={t.name} title={t.name} data={t} source />
              ))}
              {!sandbox && (
                <button
                  type="button"
                  className="primary"
                  onClick={() => playground(dataset.id, sourceName.table)}
                >
                  Open playground
                  <ChevronRight />
                </button>
              )}
            </>
          )}
          {dialog === 'dialect' && (
            <>
              <p>
                Queries run on SQLite in a browser worker. MySQL is a separate
                database server. This lab accepts one read-only SELECT or WITH
                statement with up to 100 result rows.
              </p>
              {!sandbox && (
                <>
                  <h3>{lesson.title}</h3>
                  <p>{lesson.mysql}</p>
                </>
              )}
              <h3>Try a MySQL 8 compatible example</h3>
              <pre>
                {sandbox
                  ? initial
                  : (lesson.mysqlExample ?? step?.code ?? lesson.steps[0].code)}
              </pre>
              <p>
                Use the same tables and column names on MySQL. This example runs
                locally in SQLite.
              </p>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  const example = sandbox
                    ? initial
                    : (lesson.mysqlExample ??
                      step?.code ??
                      lesson.steps[0].code)
                  setDialog(null)
                  if (!sandbox)
                    playground(dataset.id, sourceName.table, example)
                  else restore()
                }}
              >
                Run in playground
                <ChevronRight />
              </button>
            </>
          )}
          {dialog === 'compare' && (
            <>
              {attempt?.result && !stale && (
                <Grid data={attempt.result} title="Your result" />
              )}
              <Grid data={lesson.challenge.target} title="Target result" />
              <p>{lesson.challenge.hint}</p>
              <button
                type="button"
                className="primary"
                onClick={() => setDialog(null)}
              >
                Back to query
                <ChevronRight />
              </button>
            </>
          )}
          {dialog === 'search' && (
            <>
              <label className="search-field">
                <Search size={19} />
                <input
                  aria-label="Find a SQL topic"
                  placeholder="Find a SQL topic"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      !e.nativeEvent.isComposing &&
                      matches[0]
                    ) {
                      e.preventDefault()
                      select(matches[0])
                    }
                  }}
                />
              </label>
              <div className="results">
                {matches.map((l) => (
                  <button type="button" key={l.id} onClick={() => select(l)}>
                    <DatabaseIcon size={16} />
                    <span>{l.title}</span>
                    <small>{l.group}</small>
                  </button>
                ))}
                {!matches.length && <p>No matching lessons.</p>}
              </div>
            </>
          )}
        </div>
      </dialog>
    </div>
  )
}
