import {
  AlarmClock,
  Check,
  ChevronRight,
  Clock3,
  RotateCw,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { ModuleIcon } from './Art'
import type { Lesson } from '@/lib/lessons'
import type { StudyState, Session } from '@/lib/useStudy'
import { clockText, nextDue } from '@/lib/study'

export function Credit() {
  return (
    <a
      className="creator"
      href="https://www.linkedin.com/in/jogi-gana-sai-surya-b6bb36315/"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Designed by ganasai on LinkedIn"
      title="Connect with ganasai on LinkedIn"
    >
      <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#0A66C2" />
        <circle cx="8.7" cy="8.8" r="2.2" fill="white" />
        <path
          fill="white"
          d="M6.8 13h3.8v12H6.8zm6.2 0h3.65v1.65h.06c.53-.94 1.78-1.99 3.7-1.99 3.95 0 4.7 2.42 4.7 6.06V25h-3.8v-5.85c0-1.46 0-3.27-2.01-3.27s-2.35 1.57-2.35 3.17V25H13z"
        />
      </svg>
      <span>
        designed by<strong>ganasai</strong>
      </span>
    </a>
  )
}

type Props = {
  lessons: Lesson[]
  study: StudyState
  revision: boolean
  tab: (revision: boolean) => void
  open: (lesson: Lesson, mode: Session) => void
  close: () => void
}
export default function StudyPanel({
  lessons,
  study,
  revision,
  tab,
  open,
  close,
}: Props) {
  const byId = (id: string) => lessons.find((l) => l.id === id)
  const reduced = useReducedMotion()
  const { daily, question, queue, due, reviews, day } = study
  const target = byId(daily.code)
  const topic = byId(daily.warm)
  if (!topic || !target)
    return (
      <p role="status">
        Today’s lesson is unavailable. Refresh the course to try again.
      </p>
    )
  return (
    <>
      <fieldset className="study-tabs" aria-label="Practice options">
        <button
          type="button"
          aria-pressed={!revision}
          onClick={() => tab(false)}
        >
          Daily challenge
        </button>
        <button type="button" aria-pressed={revision} onClick={() => tab(true)}>
          Smart revision {due.length > 0 && <b>{due.length}</b>}
        </button>
      </fieldset>
      {revision ? (
        <div className="revision">
          <div className="study-caption">
            <RotateCw size={16} />
            {due.length ? due.length + ' due now' : 'All caught up'}
          </div>
          <p>
            Missed questions come first. Correct reviews return after 1, 3, 7,
            14 and then 30 days.
          </p>
          {!queue.length && (
            <div className="no-reviews">
              <Sparkles size={25} />
              <strong>Start your first review list</strong>
              <p>
                Try a challenge and it will appear here with a date for your
                next practice.
              </p>
              <button
                type="button"
                className="secondary"
                onClick={() => tab(false)}
              >
                See today’s challenge
              </button>
            </div>
          )}
          <div className="review-items">
            {queue.map((id, k) => {
              const l = byId(id),
                r = reviews[id]
              if (!l || !r) return null
              return (
                <div key={id}>
                  {k === due.length && <h3>Coming up</h3>}
                  <button
                    type="button"
                    className="study-row"
                    onClick={() => open(l, 'revision')}
                  >
                    <ModuleIcon id={l.module} size={27} />
                    <span>
                      <strong>{l.title}</strong>
                      <small>
                        {r.missed
                          ? 'Last attempt missed'
                          : r.misses
                            ? 'Recovered after practice'
                            : 'Solved'}
                      </small>
                    </span>
                    <b className={r.due <= day ? 'due' : ''}>
                      {nextDue(r, day)}
                    </b>
                    <ChevronRight size={17} />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <>
          <div className="day-line">
            <span>
              <AlarmClock size={17} />
              {new Intl.DateTimeFormat('en', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                timeZone: 'UTC',
              }).format(new Date(day * 86400000))}
            </span>
            <span>
              <Clock3 size={15} />
              {daily.finished ? 'Complete' : clockText(daily.seconds)}
            </span>
          </div>
          <div
            className="day-meter"
            role="img"
            aria-label={
              Number(daily.solved) +
              Number(daily.finished) +
              ' of 2 tasks complete'
            }
          >
            <i className={daily.solved ? 'filled' : ''} />
            <i className={daily.finished ? 'filled' : ''} />
          </div>
          {daily.finished ? (
            <motion.div
              className="day-done"
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <span>
                <Trophy size={32} />
              </span>
              <h3>That’s both tasks done!</h3>
              <p>
                You practiced {topic.title} and {target.title}. A new challenge
                arrives tomorrow.
              </p>
              <button
                type="button"
                className="primary"
                onClick={due.length ? () => tab(true) : close}
              >
                {due.length
                  ? 'Review ' + due.length + ' due'
                  : 'Back to lessons'}
                <ChevronRight size={17} />
              </button>
            </motion.div>
          ) : (
            <>
              <div className="study-caption">
                {daily.solved ? <Check size={16} /> : <Sparkles size={16} />}1
                min · {topic.title}
              </div>
              <h3 className="question">{question.prompt}</h3>
              <pre className="warm-code">{question.code}</pre>
              <div className="choices">
                {question.choices.map((choice, i) => {
                  const picked = daily.choice === i
                  return (
                    <button
                      type="button"
                      key={choice}
                      aria-pressed={picked}
                      disabled={daily.solved}
                      className={picked ? (daily.solved ? 'pass' : 'miss') : ''}
                      onClick={() => study.answer(i)}
                    >
                      {picked &&
                        (daily.solved ? <Check size={15} /> : <X size={15} />)}
                      {choice}
                    </button>
                  )
                })}
              </div>
              <p
                role="status"
                className={
                  'prediction ' +
                  (daily.choice !== undefined && !daily.solved ? 'wrong' : '')
                }
              >
                {daily.solved
                  ? question.why
                  : daily.choice !== undefined
                    ? 'Try again. ' + question.why
                    : 'Choose a prediction to unlock your coding task.'}
              </p>
              <div className="coding-row">
                <ModuleIcon id={target.module} size={29} />
                <span>
                  <small>
                    4 min ·{' '}
                    {due.includes(target.id) ? 'Review' : 'Code practice'}
                  </small>
                  <strong>{target.title}</strong>
                </span>
                <button
                  type="button"
                  disabled={!daily.solved}
                  className="primary"
                  onClick={() => open(target, 'daily')}
                >
                  {reviews[target.id]?.missed ? 'Retry' : 'Start coding'}
                  <ChevronRight size={15} />
                </button>
              </div>
              <p className="study-note">
                Five minutes is a goal. Keep going if time runs out.
              </p>
            </>
          )}
        </>
      )}
      {study.isolated && (
        <p className="study-note">
          Practice mode · This session won’t change saved progress.
        </p>
      )}
    </>
  )
}
