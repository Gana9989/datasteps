import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ChevronRight,
  Lightbulb,
  ShieldCheck,
  MessagesSquare,
  RotateCcw,
  Send,
  LockKeyhole,
  TriangleAlert,
} from 'lucide-react'
import type { Context, Help, Message } from '@/lib/tutor/types'
import {
  hints,
  diagnose,
  explain,
  practice,
  recommend,
  reply,
  clean,
} from '@/lib/tutor/coach'
import {
  answer,
  canSend,
  hasModel,
  prepare,
  type Provider,
} from '@/lib/tutor/request'

type Tab = Help | 'Ask'
const labels = {
  lesson: 'Lesson',
  step: 'Step',
  goal: 'Task',
  question: 'Question',
  code: 'Code',
  error: 'Error',
}

function Ask({ c, go }: { c: Context; go: (tab: Tab) => void }) {
  const [question, setQuestion] = useState('')
  const [text, setText] = useState('')
  const [device, setDevice] = useState(false)
  const [review, setReview] = useState(false)
  const [availability, setAvailability] = useState<Provider | false>()
  const [withCode, includeCode] = useState(false)
  const [withError, includeError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [remote, setRemote] = useState('')
  const [notice, setNotice] = useState('')
  const [source, setSource] = useState('')
  const back = useRef<HTMLButtonElement>(null)
  const job = useRef<AbortController | null>(null)
  useEffect(() => {
    let active = true
    hasModel().then((value) => {
      if (active) setDevice(value)
    })
    return () => {
      active = false
      job.current?.abort()
      job.current = null
    }
  }, [])
  useEffect(() => {
    if (!review) return
    back.current?.focus()
    back.current?.scrollIntoView({ block: 'start' })
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4500)
    let active = true
    canSend(controller.signal).then((value) => {
      if (active) setAvailability(value)
    })
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [review])
  const message = prepare(c, text, withCode, withError)
  const match = text ? reply(c, text) : null
  function ask(value: string) {
    setQuestion(value)
    setText(value.trim())
    setRemote('')
    setNotice('')
    setSource('')
  }
  function cancel() {
    job.current?.abort()
    job.current = null
    setBusy(false)
    setReview(false)
    includeCode(false)
    includeError(false)
  }
  async function submit(online: boolean) {
    if (busy || !text || (online && (!review || !availability))) return
    setBusy(true)
    setNotice('')
    setRemote('')
    const active = new AbortController()
    job.current = active
    const timer = setTimeout(() => active.abort(), 20000)
    const outbound = online ? message : prepare(c, text, true, true)
    setReview(false)
    includeCode(false)
    includeError(false)
    try {
      const result = await answer(
        outbound,
        online,
        active.signal,
        availability || undefined,
      )
      if (job.current === active && !active.signal.aborted) {
        setRemote(result)
        setSource(
          online
            ? availability === 'semantic'
              ? 'Online AI · MiniLM'
              : 'Online AI · OpenAI'
            : 'On-device AI',
        )
      }
    } catch (e) {
      if (job.current === active)
        setNotice(
          e instanceof Error && e.message === 'limit'
            ? 'Online limit reached. Local help is still available.'
            : 'AI is unavailable. Here is the local guide.',
        )
    } finally {
      clearTimeout(timer)
      if (job.current === active) {
        setBusy(false)
        job.current = null
      }
    }
  }
  if (review)
    return (
      <div className="t-stack">
        <button ref={back} type="button" className="t-link" onClick={cancel}>
          <ArrowLeft size={15} />
          Keep it local
        </button>
        <h3>Review before sharing</h3>
        <div className="t-muted" role="status">
          {availability === undefined
            ? 'Checking availability without your message…'
            : availability === 'semantic'
              ? 'DataSteps runs MiniLM on Vercel to match your question to a course explanation and a practice question.'
              : availability
                ? (availability === 'gateway'
                    ? 'Vercel AI Gateway sends this request to OpenAI. '
                    : '') + 'OpenAI may retain content for abuse monitoring.'
                : 'Online AI is unavailable here. No message was sent. You can keep using local help.'}
        </div>

        <p>
          Only the fields below are shared for this reply. Remove private
          details first. Your CSV files and progress stay on this device.
        </p>
        {c.code?.trim() && (
          <label className="t-check">
            <input
              type="checkbox"
              checked={withCode}
              onChange={(e) => includeCode(e.currentTarget.checked)}
            />
            Include up to 1,600 characters of code
          </label>
        )}
        {c.issue && (
          <label className="t-check">
            <input
              type="checkbox"
              checked={withError}
              onChange={(e) => includeError(e.currentTarget.checked)}
            />
            Include up to 400 characters of the error
          </label>
        )}
        <div className="t-preview">
          {Object.entries(message).map(([k, value]) => (
            <div key={k}>
              <b>{labels[k as keyof Message]}</b>
              <pre>{value}</pre>
            </div>
          ))}
        </div>
        <button
          className="t-main"
          type="button"
          disabled={!availability}
          onClick={() => submit(true)}
        >
          <Send size={15} />
          {availability === 'semantic'
            ? 'Send once to DataSteps'
            : availability
              ? 'Send once to OpenAI'
              : 'Send once'}
        </button>
      </div>
    )
  return (
    <div className="t-stack">
      <h3>Ask about your lesson</h3>
      <p>Ask locally or review what to share with the online tutor.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          ask(question)
        }}
        className="t-stack"
      >
        <textarea
          aria-label="Your question"
          placeholder={
            c.code ? 'What happens on line 1?' : 'What should I review next?'
          }
          rows={3}
          maxLength={500}
          value={question}
          disabled={busy}
          onChange={(e) => {
            setQuestion(e.target.value)
            setText('')
            setNotice('')
            setRemote('')
          }}
        />
        <button
          className="t-main"
          type="submit"
          disabled={!question.trim() || busy}
        >
          <MessagesSquare size={16} />
          Ask locally
        </button>
        {!text && (
          <button
            type="button"
            className="t-option"
            disabled={!question.trim() || busy}
            onClick={() => {
              ask(question)
              setAvailability(undefined)
              setReview(true)
            }}
          >
            <LockKeyhole size={15} />
            Review for online AI
            <ChevronRight size={16} />
          </button>
        )}
      </form>
      {notice && <p role="status">{notice}</p>}
      {busy ? (
        <div role="status">
          Waiting for a reply…{' '}
          <button type="button" className="t-link" onClick={cancel}>
            Cancel
          </button>
        </div>
      ) : (
        match && (
          <>
            <div className="t-card" role="status">
              <div className="t-label">{remote ? source : 'Local guide'}</div>
              {!remote && <h3>{match.title}</h3>}
              <p className="t-answer">{remote || match.note}</p>
              {remote ? (
                <small>
                  Check the suggestion against the lesson before relying on it.
                </small>
              ) : (
                match.action && (
                  <button
                    type="button"
                    className="t-link"
                    onClick={() => go(match.action ?? 'Hints')}
                  >
                    Open {match.action}
                    <ChevronRight size={14} />
                  </button>
                )
              )}
            </div>
            {device && (
              <button
                type="button"
                className="t-option"
                onClick={() => submit(false)}
              >
                Ask on-device AI with my draft
              </button>
            )}
            <button
              type="button"
              className="t-option"
              onClick={() => {
                setAvailability(undefined)
                setReview(true)
              }}
            >
              <LockKeyhole size={15} />
              Review for online AI
              <ChevronRight size={16} />
            </button>
          </>
        )
      )}
    </div>
  )
}

function Practice({ c }: { c: Context }) {
  const [round, setRound] = useState(0),
    [choice, pick] = useState<number>()
  const q = practice(c, round)
  const correct = choice === q.correct
  return (
    <div className="t-stack">
      <div className="t-label">Quick check · {round + 1} of 3</div>
      <h3>{q.question}</h3>
      {q.choices.map((a, i) => (
        <button
          type="button"
          key={a}
          aria-pressed={choice === i}
          className={
            't-option ' + (choice === i ? (correct ? 't-pass' : 't-wrong') : '')
          }
          onClick={() => pick(i)}
        >
          <b>{i ? 'B' : 'A'}</b>
          {a}
          {correct && choice === i && <Check size={16} />}
        </button>
      ))}
      {choice !== undefined && (
        <p role="status">
          <strong>{correct ? 'Correct. ' : 'Try again. '}</strong>
          {correct ? q.why : hints(c)[0].body}
        </p>
      )}
      {correct && (
        <button
          type="button"
          className="t-main"
          onClick={() => {
            pick(undefined)
            setRound((round + 1) % 3)
          }}
        >
          {round === 2 ? 'Practice again' : 'Next question'}
          <ArrowRight size={15} />
        </button>
      )}
      <p className="t-muted">
        Practice here leaves your course progress unchanged.
      </p>
    </div>
  )
}
export default function Panel({ c, close }: { c: Context; close: () => void }) {
  const [tab, go] = useState<Tab>(c.issue ? 'Debug' : 'Hints')
  const [level, setLevel] = useState(0)
  const [page, setPage] = useState(0)
  const previousIssue = useRef(c.issue)
  useEffect(() => {
    if (c.issue && !previousIssue.current && tab === 'Hints' && level === 0)
      go('Debug')
    previousIssue.current = c.issue
  }, [c.issue, tab, level])
  const steps = hints(c)
  const error = diagnose(c)
  const lines = (c.code || '').split('\n')
  const tabs: Tab[] = [
    'Hints',
    ...(c.code || c.issue ? (['Debug', 'Explain'] as const) : []),
    'Practice',
    'Review',
    'Ask',
  ]
  return (
    <>
      <div className="t-tabs">
        {tabs.map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={name === tab}
            onClick={() => go(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="t-body" key={tab + page}>
        {tab === 'Hints' ? (
          <div className="t-stack">
            <div className="t-label">Your task</div>
            <h3>{clean(c.goal)}</h3>
            <div className="t-card" aria-live="polite">
              <div className="t-label">
                <Lightbulb size={16} />
                Hint {level + 1} of 3
              </div>
              <h3>{steps[level].title}</h3>
              <p>{steps[level].body}</p>
            </div>
            <div className="t-actions">
              {level > 0 && (
                <button
                  type="button"
                  className="t-option"
                  onClick={() => setLevel(level - 1)}
                >
                  <ArrowLeft size={15} />
                  Back
                </button>
              )}
              <button
                className="t-main"
                type="button"
                onClick={() => (level < 2 ? setLevel(level + 1) : close())}
              >
                {level < 2 ? 'Next hint' : 'Try it now'}
                <ArrowRight size={15} />
              </button>
            </div>
            <button type="button" className="t-link" onClick={() => go('Ask')}>
              <MessagesSquare size={16} />
              Ask a question
            </button>
          </div>
        ) : tab === 'Debug' ? (
          <div className="t-stack">
            <div className="t-label">
              {c.issue ? (
                <>
                  <TriangleAlert size={16} />
                  Latest run
                </>
              ) : (
                <>
                  <Check size={15} />
                  Editor
                </>
              )}
            </div>
            <h3>{error.title}</h3>
            {error.row && (
              <pre>
                Line {error.position} · {error.row}
              </pre>
            )}
            <p>{error.note}</p>
            {c.issue && (
              <details>
                <summary>Original message</summary>
                <pre>{c.issue.slice(0, 650)}</pre>
              </details>
            )}
            <button
              type="button"
              className="t-main"
              onClick={() => go('Explain')}
            >
              Walk through my code
              <ArrowRight size={15} />
            </button>
            <button type="button" className="t-link" onClick={close}>
              Back to the lesson
            </button>
          </div>
        ) : tab === 'Explain' ? (
          <div className="t-stack">
            <div className="t-label">
              Line by line · {c.mode === 'sql' ? 'SQL' : 'Python'}
            </div>
            {!c.code?.trim() ? (
              <p>Enter code in the editor to walk through it here.</p>
            ) : (
              lines.slice(page * 8, page * 8 + 8).map((line, i) => {
                const num = page * 8 + i + 1
                return (
                  <div
                    className={
                      error.position === num ? 't-line t-flag' : 't-line'
                    }
                    key={String(num) + '-' + line}
                  >
                    <pre>
                      <b>{num}</b> {line}
                    </pre>
                    <p>{explain(line, c.mode === 'sql')}</p>
                  </div>
                )
              })
            )}
            {lines.length > 8 && (
              <div className="t-actions">
                <button
                  type="button"
                  className="t-option"
                  disabled={!page}
                  onClick={() => setPage(page - 1)}
                >
                  Previous lines
                </button>
                <button
                  type="button"
                  className="t-option"
                  disabled={(page + 1) * 8 >= lines.length}
                  onClick={() => setPage(page + 1)}
                >
                  More lines
                </button>
              </div>
            )}
            <small>
              Local walkthroughs recognize common patterns. Run your code to
              verify its behavior.
            </small>
          </div>
        ) : tab === 'Practice' ? (
          <Practice c={c} />
        ) : tab === 'Review' ? (
          <div className="t-stack">
            <div className="t-label">
              <RotateCcw size={15} />
              Study next
            </div>
            <h3>
              {c.topics.filter((t) => t.progress?.complete).length} of{' '}
              {c.topics.length}{' '}
              {c.mode === 'projects' || c.mode === 'explorer'
                ? 'projects'
                : 'lessons'}{' '}
              complete
            </h3>
            {recommend(c).map((t) => (
              <button
                className="t-option"
                type="button"
                key={t.id}
                onClick={() => {
                  close()
                  c.jump(t.id)
                }}
              >
                <span>
                  <strong>{t.title}</strong>
                  <small>{t.reason}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
            <p className="t-muted">
              Based on your progress in this workspace. Revisit a topic and try
              its challenge without a hint.
            </p>
          </div>
        ) : (
          <Ask c={c} go={go} />
        )}
      </div>
      <div className="t-foot">
        <ShieldCheck size={16} />
        Local by default · You choose what to share
      </div>
    </>
  )
}
