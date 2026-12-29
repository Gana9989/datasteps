'use client'
import PanelDivider from './PanelDivider'
import { DashboardLink } from './dashboard/Tracking'
import { logAttempt } from '@/lib/dashboard/attempts'
import Tutor from './tutor/Tutor'
import MLLink from './MLLink'
import ProjectsLink from './ProjectsLink'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  CodeXml,
  Database,
  Menu,
  Moon,
  Search,
  Sun,
  Trophy,
  X,
} from 'lucide-react'
import { MotionConfig } from 'framer-motion'
import course from '@/content/course.json'
import {
  example,
  starter,
  verifyAnswer,
  type Lesson,
  type PythonOutput,
  spec,
} from '@/lib/lessons'
import {
  emptyProgress,
  loadProgress,
  saveProgress,
  type Progress,
} from '@/lib/progress'
import { usePython } from '@/lib/usePython'
import { Brand, ModuleIcon } from './Art'
import CourseSidebar, { countAll } from './CourseSidebar'
import StepGuide from './StepGuide'
import SceneCanvas from './SceneCanvas'
import ArrayCanvas from './ArrayCanvas'
import CodeEditor from './CodeEditor'
import StudyPanel, { Credit } from './StudyPanel'
import Comparison from './Comparison'
import { diagnose, type Difference } from '@/lib/feedback'
import { useStudy, type Session } from '@/lib/useStudy'

type Draft = {
  code: string
  output?: PythonOutput
  feedback?: string
  diff?: Difference
  lastScene?: PythonOutput['scene']
  lastFrame?: PythonOutput['frame']
}
type Popup = 'search' | 'progress' | 'daily' | 'revision' | 'compare' | null
const entries = course.flatMap((m) =>
  m.lessons.map((title) => ({ module: m, title })),
)
export default function Classroom({ lessons }: { lessons: Lesson[] }) {
  const [lesson, setLesson] = useState(lessons[0])
  const [data, setData] = useState<Record<string, Progress>>({})
  const progress = data[lesson.id] ?? emptyProgress
  const done = lessons.filter((l) => data[l.id]?.complete).map((l) => l.id)
  const [practice, setPractice] = useState(false)
  const [dark, setDark] = useState(false)
  const [full, setFull] = useState(false)
  const [mini, setMini] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [popup, setPopup] = useState<Popup>(null)
  const modal = useRef<HTMLDialogElement>(null)
  const [search, setSearch] = useState('')
  const [lab, setLab] = useState(false)
  const [hint, setHint] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [playId, setPlayId] = useState(0)
  const [hideOutput, setHide] = useState(false)
  const python = usePython()
  const [session, setSession] = useState<Session>(null)
  const [round, setRound] = useState(0)
  const [taskDay, setTaskDay] = useState(0)
  const study = useStudy(
    lessons,
    done,
    popup === 'daily' || (session === 'daily' && !popup),
  )
  // Read the latest study callbacks without restarting initialization on timer ticks.
  const initStudy = useEffectEvent(study.init)
  const startStudy = useEffectEvent(study.start)
  useEffect(() => {
    if (session === 'daily' && taskDay !== study.day) setSession('revision')
    if (popup === 'daily') startStudy()
  }, [study.day, popup, session, taskDay])
  const index = session ? lesson.steps.length : lab ? 0 : progress.step
  const test = lesson.steps.length === index
  const id =
    lesson.id +
    ':' +
    (session
      ? taskDay
        ? 'daily:' + taskDay
        : 'revision:' + round
      : lab
        ? 'lab'
        : index)
  const draft = drafts[id] ?? { code: starter(lesson, index) }
  const defaultFrame = useRef(new Map<string, ReturnType<typeof example>>())
  let fallback = defaultFrame.current.get(id)
  if (!fallback) {
    fallback = example(lesson, index)
    defaultFrame.current.set(id, fallback)
  }
  const frame = draft.output?.frame ?? draft.lastFrame ?? fallback
  const scene = draft.output?.scene ?? draft.lastScene
  const success = !!(
    test &&
    (draft.output?.frame || draft.output?.passed) &&
    !draft.feedback
  )
  const next = lessons[lessons.indexOf(lesson) + 1]
  const themeId = lesson.module
  useEffect(() => {
    const isolated =
      new URLSearchParams(location.search).get('practice') === '1'
    setPractice(isolated)
    if (isolated) initStudy(true, [])
    if (!isolated) {
      const stored = Object.fromEntries(
        lessons.map((l) => [l.id, loadProgress(l.id, l.steps.length)]),
      )
      setData(stored)
      initStudy(
        false,
        lessons.filter((l) => stored[l.id].complete).map((l) => l.id),
      )
      try {
        const last = localStorage.getItem('datasteps:current')
        const found = lessons.find((l) => l.id === last)
        if (found) setLesson(found)
      } catch {}
    }
    const linked = lessons.find((l) => l.id === location.hash.slice(1))
    if (linked) {
      setLesson(linked)
      if (new URLSearchParams(location.search).has('review'))
        setSession('revision')
      history.replaceState(
        null,
        '',
        location.pathname + (isolated ? '?practice=1' : ''),
      )
    }
    if (new URLSearchParams(location.search).get('daily') === '1')
      setPopup('daily')
    const media = matchMedia('(max-width: 1000px)')
    const change = () => setMobile(media.matches)
    change()
    media.addEventListener('change', change)
    setDark(document.documentElement.dataset.theme === 'dark')
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearch('')
        setPopup('search')
      }
      if (e.key === 'Escape') {
        setFull(false)
        setMobileOpen(false)
        setPopup(null)
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      media.removeEventListener('change', change)
      window.removeEventListener('keydown', key)
    }
  }, [lessons])
  useEffect(() => {
    const d = modal.current
    if (popup) {
      d?.scrollTo({ top: 0 })
      d?.showModal()
      d?.querySelector('input')?.focus()
    } else d?.close()
  }, [popup])
  function theme() {
    document.documentElement.dataset.theme = dark ? 'light' : 'dark'
    setDark(!dark)
    try {
      localStorage.setItem('datasteps:theme', dark ? 'light' : 'dark')
    } catch {}
  }
  function save(p: Progress) {
    setData((old) => ({ ...old, [lesson.id]: p }))
    if (!practice) saveProgress(lesson.id, p)
  }
  function go(step: number) {
    python.cancel()
    setSession(null)
    setHint(false)
    setHide(false)
    save({
      ...progress,
      step,
      visited: Array.from(new Set([...progress.visited, step])),
    })
    if (mobile)
      document.querySelector('.canvas')?.scrollIntoView({ block: 'start' })
  }
  function select(next: Lesson, kind: Session = null) {
    python.cancel()
    setSession(kind)
    setTaskDay(kind === 'daily' ? study.day : 0)
    if (kind === 'revision' && (session !== kind || lesson.id !== next.id))
      setRound((i) => i + 1)
    setLesson(next)
    try {
      if (!practice && !kind) localStorage.setItem('datasteps:current', next.id)
    } catch {}
    if (mobile) window.scrollTo({ top: 0 })
    setLab(false)
    setFull(false)
    setPopup(null)
    setMobileOpen(false)
    setHide(false)
    setHint(false)
  }
  function showStudy(revision = false) {
    setPopup(revision ? 'revision' : 'daily')
    setMobileOpen(false)
  }
  function leaveSession() {
    setSession(null)
    showStudy(session === 'revision')
  }
  function changeMode(next: boolean) {
    if (next === lab && !session) return
    setSession(null)
    python.cancel()
    setLab(next)
    setFull(false)
    setHide(false)
    setMobileOpen(false)
    if (mobile) window.scrollTo({ top: 0 })
  }
  function update(value: Draft) {
    setDrafts((prev) => ({ ...prev, [id]: value }))
  }
  function run() {
    if (python.running) return
    setHide(false)
    const code = draft.code
    python.run(code, spec(lesson, index), (output) => {
      const feedback =
        test && output.frame
          ? verifyAnswer(output.frame, lesson)
          : test && output.passed === false
            ? lesson.challenge.hint
            : undefined
      const diff = feedback ? diagnose(lesson, output, feedback) : undefined
      if (test) {
        const passed = !!(output.frame || output.passed) && !feedback
        if (passed)
          save({
            ...progress,
            complete: true,
            visited: Array.from(new Set([...progress.visited, index])),
          })
        if (!output.error || /^Line \d+/.test(output.error)) {
          logAttempt(lesson.id, passed, practice)
          study.check(lesson.id, passed, session)
        }
      }
      update({
        code,
        output,
        feedback,
        diff,
        lastFrame: frame,
        lastScene: scene,
      })
      if (output.frame || output.scene) {
        setPlayId((last) => last + 1)
        if (mobile && !test)
          document.querySelector('.canvas')?.scrollIntoView({ block: 'start' })
      }
    })
  }
  const results = entries.filter((e) =>
    (e.module.title + ' ' + e.title)
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  )
  return (
    <MotionConfig reducedMotion="user">
      <div
        data-module={themeId}
        className={'app' + (lab ? ' lab' : '') + (mini ? ' mini' : '')}
      >
        <header className="top flex items-center">
          <button
            type="button"
            className="icon-button mobile-menu"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close course' : 'Open course'}
            onClick={() => {
              if (lab) changeMode(false)
              setMobileOpen(!mobileOpen)
            }}
          >
            {mobileOpen ? <X /> : <Menu />}
          </button>
          <Brand />
          <nav className="flex items-center" aria-label="Main">
            <button
              type="button"
              className={!lab && !session ? 'active' : ''}
              onClick={() => changeMode(false)}
            >
              <BookOpen />
              Learn
            </button>
            <a
              className="sql-entry"
              href={practice ? '/sql/?practice=1' : '/sql/'}
              aria-label="SQL Lab"
            >
              <Database size={18} aria-hidden="true" />
              <span>
                SQL<span className="sql-long"> Lab</span>
              </span>
            </a>
            <a
              className="sql-entry"
              href={practice ? '/statistics/?practice=1' : '/statistics/'}
              aria-label="Statistics Lab"
            >
              <ChartNoAxesColumn size={18} />
              <span>
                Stats<span className="sql-long"> Lab</span>
              </span>
            </a>
            <ProjectsLink practice={practice} />
            <button
              type="button"
              className={'today-link' + (session ? ' active' : '')}
              title="Daily challenge and smart revision"
              onClick={() => showStudy(session === 'revision')}
            >
              <CalendarDays />
              Today
              {study.daily.finished ? (
                <Check size={14} />
              ) : study.due.length > 0 ? (
                <span className="due-dot" title={study.due.length + ' due'}>
                  {study.due.length}
                  <span className="sr-only"> due</span>
                </span>
              ) : (
                <i />
              )}
            </button>
            <button
              type="button"
              className={lab ? 'active' : ''}
              onClick={() => changeMode(true)}
            >
              <CodeXml />
              Playground
            </button>
            <button
              type="button"
              title={practice ? 'Practice without saving' : undefined}
              onClick={() => setPopup('progress')}
            >
              <ChartNoAxesColumn />
              {practice ? 'Practice' : 'Progress'}
            </button>
            <MLLink practice={practice} />
          </nav>
          <div className="tools flex items-center ml-auto">
            <button
              type="button"
              className="search"
              aria-label="Search lessons"
              onClick={() => {
                setSearch('')
                setPopup('search')
              }}
            >
              <Search />
              <span>Search lessons...</span>
              <kbd>Ctrl K</kbd>
            </button>
            <DashboardLink />
            <Tutor
              context={{
                mode: 'course',
                id: lesson.id,
                title: lesson.title,
                step: lab
                  ? 'Playground'
                  : test
                    ? 'Challenge'
                    : lesson.steps[index].title,
                goal: test
                  ? lesson.challenge.prompt
                  : lesson.steps[index].explanation,
                clue: test
                  ? 'Trace a single mark by hand. What should happen to it, and which marks should stay unchanged?'
                  : 'Use Step on the canvas. Follow one student’s data from the input through the highlighted operation.',
                tip: test
                  ? lesson.challenge.hint ||
                    'Match one bonus to each subject. Keep the bonuses in the same order as the columns.'
                  : lesson.visual === 'chart'
                    ? 'Change one label or one input value, run the code, and compare just that part of the plot. Restore the example when you finish.'
                    : 'Open Explain and find the line that sets result. Predict what would change if the first mark increased by one, then run a small edit to check.',
                code: draft.code,
                issue:
                  draft.output?.error || draft.diff?.title || draft.feedback,
                topics: lessons.map((l) => ({
                  id: l.id,
                  title: l.title,
                  progress: data[l.id],
                  due: study.due.includes(l.id),
                  missed: study.reviews[l.id]?.missed,
                })),
                jump: (key) =>
                  select(lessons.find((l) => l.id === key) ?? lesson),
              }}
            />
            <div className="divider" />
            <button
              type="button"
              className="icon-button theme"
              title={dark ? 'Light mode' : 'Dark mode'}
              aria-label={dark ? 'Light mode' : 'Dark mode'}
              onClick={theme}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <Credit />
          </div>
        </header>
        <div className="workspace">
          {!lab && (
            <div className={'sidebar-slot' + (mobileOpen ? ' open' : '')}>
              <CourseSidebar
                lesson={lesson}
                lessons={lessons}
                collapsed={!mobile && mini}
                toggle={() => (mobile ? setMobileOpen(false) : setMini(!mini))}
                select={select}
                done={done}
                showProgress={() => setPopup('progress')}
              />
            </div>
          )}
          <main
            id="learning-content"
            tabIndex={-1}
            className="workspace-content"
          >
            {lesson.visual === 'array-add' ? (
              <ArrayCanvas
                key={
                  id + ':' + frame.marks.length + ':' + frame.marks[0].length
                }
                mistake={draft.diff?.focus}
                frame={frame}
                index={index}
                lesson={lesson}
                playId={playId}
                full={full}
                toggleFull={() => setFull(!full)}
              />
            ) : (
              <SceneCanvas
                key={lesson.id + (lab ? 'lab' : '')}
                {...{ scene, lesson, index, playId, full }}
                mistake={draft.diff?.focus}
                toggleFull={() => setFull(!full)}
              />
            )}
            <PanelDivider />
            <div className="right" id="lab-rail">
              {!lab && (
                <StepGuide
                  {...{
                    lesson,
                    index,
                    go,
                    complete: progress.complete,
                    success,
                    hint,
                  }}
                  session={session}
                  seconds={study.daily.seconds}
                  exit={leaveSession}
                  onNext={next ? () => select(next) : undefined}
                  toggleHint={() => setHint(!hint)}
                />
              )}
              {!lab && <PanelDivider row />}
              <CodeEditor
                {...{ dark, run, test, python }}
                code={draft.code}
                update={(code) => {
                  if (python.running) python.cancel()
                  update({ code, lastFrame: frame, lastScene: scene })
                }}
                reset={() => {
                  python.cancel()
                  update({ code: starter(lesson, index) })
                  setHide(false)
                }}
                output={hideOutput ? undefined : draft.output}
                feedback={draft.feedback}
                diff={draft.diff}
                compare={() => setPopup('compare')}
                dismiss={() => setHide(true)}
                playground={lab}
              />
            </div>
          </main>
        </div>
        <dialog
          ref={modal}
          onCancel={() => setPopup(null)}
          onPointerDown={(e) => {
            if (e.currentTarget === e.target) setPopup(null)
          }}
          className={
            popup === 'compare'
              ? 'comparison-modal'
              : popup === 'daily' || popup === 'revision'
                ? 'study-modal'
                : ''
          }
          aria-labelledby="dialog-heading"
        >
          <div className="modal-content">
            <div className="flex items-center justify-between">
              <h2 id="dialog-heading">
                {popup === 'compare'
                  ? 'Compare results'
                  : popup === 'daily'
                    ? 'Today’s five minutes'
                    : popup === 'revision'
                      ? 'Smart revision'
                      : popup === 'progress'
                        ? practice
                          ? 'Practice session'
                          : 'Your progress'
                        : 'Search lessons'}
              </h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Close"
                onClick={() => setPopup(null)}
              >
                <X />
              </button>
            </div>
            {popup === 'compare' && draft.diff ? (
              <Comparison
                lesson={lesson}
                diff={draft.diff}
                close={() => setPopup(null)}
              />
            ) : popup === 'daily' || popup === 'revision' ? (
              <StudyPanel
                study={study}
                lessons={lessons}
                revision={popup === 'revision'}
                tab={showStudy}
                open={select}
                close={() => setPopup(null)}
              />
            ) : popup === 'search' ? (
              <>
                <label className="search-field">
                  <Search size={19} />
                  <input
                    aria-label="Lesson or module"
                    placeholder="Find a lesson or module"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return
                      const match = lessons.find((l) =>
                        results.some(
                          (r) =>
                            r.title === l.title && r.module.id === l.module,
                        ),
                      )
                      if (match) select(match)
                    }}
                  />
                </label>
                <div className="results">
                  {!results.length && <p>No matching lessons.</p>}
                  {[...results]
                    .sort(
                      (a, b) =>
                        Number(lessons.some((l) => l.title === b.title)) -
                        Number(lessons.some((l) => l.title === a.title)),
                    )
                    .map((r) => {
                      const target = lessons.find(
                        (l) => l.title === r.title && l.module === r.module.id,
                      )
                      return (
                        <button
                          type="button"
                          key={r.module.id + r.title}
                          disabled={!target}
                          onClick={() => target && select(target)}
                        >
                          <ModuleIcon id={r.module.id} size={19} />
                          <span>{r.title}</span>
                          <small>{target ? 'Open lesson' : 'Planned'}</small>
                        </button>
                      )
                    })}
                </div>
              </>
            ) : popup === 'progress' ? (
              <>
                <p>
                  {done.length} of {countAll} lessons completed
                </p>
                <a className="review-link" href="/dashboard/">
                  Learning dashboard <span>All modules →</span>
                </a>
                <span className="track">
                  <span
                    style={{ width: (100 * done.length) / countAll + '%' }}
                  />
                </span>
                <button
                  type="button"
                  className="review-link"
                  onClick={() => showStudy(true)}
                >
                  Smart revision <span>{study.due.length} due →</span>
                </button>
                <h3 className="mt-6 mb-3 font-bold">{lesson.title}</h3>
                {lesson.steps.map((s, i) => (
                  <button
                    type="button"
                    className="progress-step"
                    key={s.title}
                    onClick={() => {
                      select(lesson)
                      go(i)
                    }}
                  >
                    <span>
                      {progress.visited.includes(i) ? (
                        <Check size={15} />
                      ) : (
                        i + 1
                      )}
                    </span>
                    {s.title}
                  </button>
                ))}
                <button
                  type="button"
                  className="progress-step"
                  onClick={() => {
                    select(lesson)
                    go(lesson.steps.length)
                  }}
                >
                  <span>
                    <Trophy size={14} />
                  </span>
                  {progress.complete ? 'Challenge passed' : 'Try the challenge'}
                </button>
                <p className="caption">
                  {practice
                    ? 'Practice ends when you refresh or leave. Your saved progress stays unchanged.'
                    : 'Step checkmarks show which steps you’ve visited. Pass the challenge to complete the lesson.'}
                </p>
              </>
            ) : null}
          </div>
        </dialog>
      </div>
    </MotionConfig>
  )
}
