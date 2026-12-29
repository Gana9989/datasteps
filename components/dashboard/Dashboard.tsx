'use client'
import WorkspaceTools from '../WorkspaceTools'
import {
  useEffect,
  useState,
  useMemo,
  useCallback,
  type CSSProperties,
} from 'react'
import {
  ArrowRight,
  ArrowLeft,
  Cloud,
  Download,
  CalendarDays,
  Flame,
  ChevronRight,
  ChevronDown,
  BookOpen,
  Layers3,
  Check,
  Clock3,
  FolderKanban,
  Database,
  BrainCircuit,
  ChartNoAxesCombined,
  Trophy,
  Star,
  Target,
  RotateCcw,
  GraduationCap,
  Sun,
  Moon,
  LockKeyhole,
  Sparkles,
  History,
  RefreshCw,
} from 'lucide-react'
import { Brand, ModuleIcon } from '../Art'
import { empty } from '@/lib/dashboard/model.mjs'
import { goalKey } from '@/lib/dashboard/attempts'
import {
  read,
  overview,
  groups,
  type Snapshot,
  type Topic,
} from '@/lib/dashboard/local'
import { localDay } from '@/lib/study'
import Summit from './Summit'
import Transfer from './Transfer'

const slices = ['python', 'numpy', 'pandas', 'matplotlib', 'seaborn']
const icons = [Database, ChartNoAxesCombined, BrainCircuit, FolderKanban]
const colors = [
  '#367fd2',
  '#7952eb',
  '#d24693',
  '#df8316',
  '#0b9689',
  '#12869e',
  '#9a54c8',
  '#536bd7',
  '#da6844',
]
const awards = [Star, RotateCcw, Flame, Target, FolderKanban, GraduationCap]
const tag = (day: number, full = false) =>
  new Date(day * 86400000).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    ...(full ? { month: 'short', day: 'numeric' } : { weekday: 'short' }),
  })
const reviewURL = (l: Topic & { retryTask?: number }, task = l.retryTask) =>
  l.path.replace('#', '?review=' + (l.tasks.length ? task || 1 : l.max) + '#')
type Summary = ReturnType<typeof overview>
function SkillMap({ summary: s }: { summary: Summary }) {
  const [opened, set] = useState('')
  return (
    <section className="ds-panel ds-map" id="skills">
      <div className="ds-section">
        <h2>
          <Layers3 />
          Skill map
        </h2>
        <span>
          {s.done} / {s.topics.length} completed
        </span>
      </div>
      <div className="ds-legend">
        <span>
          <i />
          Passed
        </span>
        <span>
          <i />
          In progress
        </span>
        <span>
          <i />
          New
        </span>
      </div>
      {s.modules.map(({ name, rows, percent, count, current }, i) => {
        const selected = opened === name,
          Icon = icons[i - 5]
        return (
          <div
            className="ds-module"
            key={name}
            style={{ '--track': colors[i] } as CSSProperties}
          >
            <button
              type="button"
              className="ds-row"
              aria-expanded={selected}
              onClick={() => set(selected ? '' : name)}
            >
              <span className="ds-modname">
                {Icon ? (
                  <Icon size={21} />
                ) : (
                  <ModuleIcon id={slices[i]} size={22} />
                )}
                {name}
              </span>
              <span className="ds-blocks" aria-hidden>
                {rows.map((l) => (
                  <i
                    key={l.key}
                    className={
                      l.complete ? 'is-done' : l.started ? 'is-started' : ''
                    }
                  />
                ))}
              </span>
              <span className="ds-score">
                {count}/{rows.length}
              </span>
              <b>{percent}%</b>
              <ChevronDown size={16} />
            </button>
            {selected && (
              <div className="ds-unfold">
                <p>
                  {current} of {rows.length} skills are current. A skill is
                  current after you pass it and until its next review.
                </p>
                {rows.map((l) => (
                  <a key={l.key} href={l.path}>
                    <span>
                      {l.complete ? (
                        <Check size={15} />
                      ) : (
                        <BookOpen size={15} />
                      )}
                      {l.title}
                    </span>
                    <small>
                      {l.missed
                        ? 'Retry'
                        : l.due
                          ? 'Review due'
                          : l.complete
                            ? 'Passed'
                            : l.started
                              ? 'Resume'
                              : 'Start'}{' '}
                      <ChevronRight size={14} />
                    </small>
                  </a>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}
function Attempts({ data, summary: s }: { data: Snapshot; summary: Summary }) {
  const [filter, setFilter] = useState(''),
    [limit, show] = useState(5)
  const list = data.attempts
    .slice()
    .reverse()
    .filter(
      (a) => !filter || s.topics.find((t) => t.key === a.key)?.group === filter,
    )
  return (
    <section className="ds-panel ds-history" id="history">
      <div className="ds-section">
        <h2>
          <History />
          Challenge history
        </h2>
        <select
          value={filter}
          aria-label="Filter challenge history"
          onChange={(e) => {
            setFilter(e.target.value)
            show(5)
          }}
        >
          <option value="">All modules</option>
          {groups.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {list.slice(0, limit).map((a) => {
        const t = s.topics.find((x) => x.key === a.key)
        if (!t) return null
        return (
          <a href={reviewURL(t, a.task)} key={a.id}>
            <span>
              <b>{t.tasks[a.task - 1] ?? t.title}</b>
              <small>
                {a.task ? t.title : t.group} · {tag(a.day, true)} ·{' '}
                {new Date(a.at).toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </small>
            </span>
            <strong className={a.ok ? 'ds-pass' : 'ds-retry'}>
              {a.ok ? 'Passed' : 'Retry'}
            </strong>
            <ChevronRight size={16} />
          </a>
        )
      })}
      {!list.length && (
        <p>
          {filter
            ? 'No recorded attempts in this module yet.'
            : 'Run a coding challenge to see your results here. Earlier completions still count in the skill map.'}
        </p>
      )}
      {limit < list.length && (
        <button
          type="button"
          className="ds-text"
          onClick={() => show(limit + 10)}
        >
          Show older attempts
        </button>
      )}
    </section>
  )
}
export default function Dashboard() {
  const [data, set] = useState<Snapshot>(empty),
    [today, day] = useState(0),
    [dark, theme] = useState(false),
    [problem, warn] = useState(''),
    [modal, open] = useState<'backup' | 'account' | null>(null),
    [loaded, ready] = useState(false)
  const [more, toggle] = useState(false),
    [badge, select] = useState(0)
  useEffect(() => {
    function load() {
      day(localDay())
      theme(document.documentElement.dataset.theme === 'dark')
      try {
        set(read(localStorage))
        ready(true)
        warn(
          sessionStorage.getItem('datasteps:save-error')
            ? 'Some recent attempts could not be saved. Check available browser storage.'
            : '',
        )
      } catch {
        ready(false)
        warn(
          'Could not read saved progress. Check browser storage or the backup format. Your data is unchanged.',
        )
      }
    }
    load()
    window.addEventListener('storage', load)
    window.addEventListener('pageshow', load)
    window.addEventListener('focus', load)
    const timer = setInterval(() => day(localDay()), 30000)
    return () => {
      clearInterval(timer)
      window.removeEventListener('storage', load)
      window.removeEventListener('pageshow', load)
      window.removeEventListener('focus', load)
    }
  }, [])
  const s = useMemo(() => overview(data, today), [data, today])
  const n = s.next,
    target = data.goal.target,
    met = s.today >= target
  const verb = n.missed
    ? 'Try again'
    : n.due || n.complete
      ? 'Review lesson'
      : n.started
        ? 'Continue'
        : 'Start learning'
  function setTarget(value: number) {
    try {
      localStorage.setItem(
        goalKey,
        JSON.stringify({ target: value, at: Date.now() }),
      )
      set(read(localStorage))
    } catch {
      warn(
        'Your browser could not save this goal. Check storage and try again.',
      )
    }
  }
  const close = useCallback(() => open(null), [])
  const badgeInfo = s.badges[badge]
  return (
    <div className="ds-page">
      <header className="ds-head">
        <div>
          <a href="/" aria-label="DataSteps home">
            <Brand />
          </a>
          <a className="ds-course" href="/">
            <ArrowLeft size={17} /> Course
          </a>
          <div className="ds-actions">
            <button
              type="button"
              className="icon-button"
              aria-label={dark ? 'Light mode' : 'Dark mode'}
              onClick={() => {
                const next = dark ? 'light' : 'dark'
                document.documentElement.dataset.theme = next
                theme(!dark)
                try {
                  localStorage.setItem('datasteps:theme', next)
                } catch {}
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              type="button"
              aria-label="Export or import progress"
              title="Export or import progress"
              disabled={!loaded}
              onClick={() => open('backup')}
            >
              <Download size={17} />
              <span>Backup</span>
            </button>
            <button
              type="button"
              aria-label="Account and sync"
              disabled={!loaded}
              onClick={() => open('account')}
              className="ds-account"
            >
              <Cloud size={18} /> Sync
            </button>
          </div>
        </div>
      </header>
      <main id="learning-content" tabIndex={-1}>
        {problem && (
          <div className="ds-warning" role="alert">
            {problem}
          </div>
        )}
        {!loaded ? (
          <p role="status">
            {problem ? 'Progress unavailable' : 'Reading your progress…'}
          </p>
        ) : (
          <>
            <div className="ds-intro">
              <h1>Learning dashboard</h1>
              <span>
                <CalendarDays size={16} />
                {new Date(today * 86400000).toLocaleDateString('en-US', {
                  timeZone: 'UTC',
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>
              <WorkspaceTools dashboard />
            </div>
            <div className="ds-grid">
              <div className="ds-col">
                <section className="ds-hero">
                  <Summit />
                  <div className="ds-pick">
                    <div className="ds-kicker">
                      <Sparkles size={15} />{' '}
                      {n.missed
                        ? 'Worth another try'
                        : n.due
                          ? 'Time to review'
                          : n.started
                            ? 'Pick up where you left off'
                            : 'Up next'}{' '}
                      <span>·</span> {n.group}
                    </div>
                    <h2>{n.title}</h2>
                    <a
                      className="ds-primary"
                      href={n.missed || n.due ? reviewURL(n) : n.path}
                    >
                      {verb}
                      <ArrowRight size={17} />
                    </a>
                  </div>
                  <div className="ds-total">
                    <div>
                      <b>{s.percent}% complete</b>
                      <span>
                        {s.done} of {s.topics.length} lessons and projects
                      </span>
                    </div>
                    <progress
                      aria-label="Overall progress"
                      value={s.done}
                      max={s.topics.length}
                    />
                  </div>
                </section>
                <SkillMap summary={s} />
              </div>
              <div className="ds-col">
                <section className="ds-panel ds-goal">
                  <div className="ds-section">
                    <h2>
                      <Target />
                      Daily goal
                    </h2>
                    <select
                      title="Set your daily goal"
                      aria-label="Daily challenge goal"
                      value={target}
                      onChange={(e) => setTarget(Number(e.target.value))}
                    >
                      {[1, 2, 3, 4, 5].map((v) => (
                        <option value={v} key={v}>
                          {v} per day
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="ds-goalbody">
                    <div className="ds-ring">
                      <svg viewBox="0 0 82 82" aria-hidden>
                        <circle cx="41" cy="41" r="35" />
                        <circle
                          cx="41"
                          cy="41"
                          r="35"
                          pathLength="100"
                          opacity={s.today ? 1 : 0}
                          strokeDasharray={
                            Math.min((s.today * 100) / target, 100) + ' 100'
                          }
                        />
                      </svg>
                      <b>
                        {s.today}
                        <small>/{target}</small>
                      </b>
                    </div>
                    <div>
                      <h3>
                        {met
                          ? 'Goal reached!'
                          : s.today
                            ? 'Keep going'
                            : 'Ready for today?'}
                      </h3>
                      <p>
                        {met
                          ? s.today === 1
                            ? 'One challenge passed today.'
                            : s.today + ' challenges passed today.'
                          : target === 1
                            ? 'Pass a coding challenge today.'
                            : 'Pass ' +
                              target +
                              ' different coding challenges today.'}
                      </p>
                      <a className="ds-text" href="/?daily=1">
                        <Clock3 size={14} />
                        {data.daily?.day === today && data.daily.finished
                          ? 'Daily challenge complete'
                          : '5-minute challenge'}{' '}
                        <ArrowRight size={14} />
                      </a>
                    </div>
                  </div>
                  <div className="ds-days">
                    {s.week.map(({ day, count }) => (
                      <span
                        key={day}
                        title={tag(day, true) + ' · ' + count + ' passed'}
                        className={
                          count ? 'ds-day-on' : day === today ? 'ds-now' : ''
                        }
                      >
                        <i>
                          {count ? (
                            <Check size={14} />
                          ) : (
                            new Date(day * 86400000).getUTCDate()
                          )}
                        </i>
                        {tag(day)}
                      </span>
                    ))}
                  </div>
                  <div className="ds-streak">
                    <Flame size={17} /> <b>{s.streak}-day streak</b>
                    <span>
                      Best · {s.best} {s.best === 1 ? 'day' : 'days'}
                    </span>
                  </div>
                </section>
                <section className="ds-panel ds-reviews">
                  <div className="ds-section">
                    <h2>
                      <RefreshCw />
                      Revision queue
                    </h2>
                    <em>{s.queue.length} due</em>
                  </div>
                  {!s.queue.length ? (
                    <>
                      <p>
                        {data.attempts.length
                          ? 'You’re caught up. Missed and due topics will appear here.'
                          : 'Missed challenges and lessons due for review will appear here.'}
                      </p>
                      <a href={n.path} className="ds-text">
                        Open {n.title}
                        <ArrowRight size={15} />
                      </a>
                    </>
                  ) : (
                    s.queue.slice(0, more ? undefined : 3).map((l) => (
                      <a className="ds-item" key={l.key} href={reviewURL(l)}>
                        <span>
                          <b>{l.title}</b>
                          <small>
                            {l.group} ·{' '}
                            {l.missed
                              ? 'Try again'
                              : l.when < today
                                ? 'Overdue'
                                : 'Due today'}
                          </small>
                        </span>
                        <ChevronRight size={16} />
                      </a>
                    ))
                  )}
                  {s.queue.length > 3 && (
                    <button
                      type="button"
                      className="ds-text"
                      onClick={() => toggle(!more)}
                    >
                      {more ? 'Show fewer' : 'See all ' + s.queue.length}
                    </button>
                  )}
                </section>
                <section className="ds-panel ds-awards">
                  <div className="ds-section">
                    <h2>
                      <Trophy />
                      Achievements
                    </h2>
                    <span>
                      {s.badges.filter((b) => b.won).length} / {s.badges.length}
                    </span>
                  </div>
                  <div>
                    {s.badges.map(({ won, title, detail }, i) => {
                      const Icon = awards[i]
                      return (
                        <button
                          type="button"
                          key={title}
                          title={title + ' · ' + detail}
                          aria-label={title + (won ? ' earned' : ' locked')}
                          aria-pressed={badge === i}
                          onClick={() => select(i)}
                          className={won ? 'ds-earned' : ''}
                        >
                          <Icon />
                        </button>
                      )
                    })}
                  </div>
                  <p aria-live="polite">
                    <b>
                      {badgeInfo.won ? (
                        <Check size={14} />
                      ) : (
                        <LockKeyhole size={13} />
                      )}
                      {badgeInfo.title}
                    </b>{' '}
                    · {badgeInfo.detail}
                  </p>
                </section>
              </div>
            </div>
            <Attempts summary={s} data={data} />
            <footer>
              Saved in this browser ·{' '}
              <button
                type="button"
                className="ds-text"
                onClick={() => open('backup')}
              >
                Export or import progress
              </button>
            </footer>
          </>
        )}
      </main>
      {modal && <Transfer mode={modal} close={close} update={set} />}
    </div>
  )
}
