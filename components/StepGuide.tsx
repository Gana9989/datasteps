import { Fragment } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, ChevronLeft, ChevronRight, Flag, Trophy } from 'lucide-react'
import { clockText } from '@/lib/study'
import type { Session } from '@/lib/useStudy'
import type { Lesson } from '@/lib/lessons'

function Rich({ text }: { text: string }) {
  let offset = 0
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part) => {
        if (!part) return null
        const start = offset
        offset += part.length
        if (part.startsWith('**'))
          return <strong key={start}>{part.slice(2, -2)}</strong>
        if (part.startsWith('`'))
          return (
            <code key={start} className={'tag ' + part.slice(1, -1)}>
              {part.slice(1, -1)}
            </code>
          )
        return <Fragment key={start}>{part}</Fragment>
      })}
    </>
  )
}
type Props = {
  lesson: Lesson
  index: number
  go: (index: number) => void
  complete: boolean
  session: Session
  seconds: number
  exit: () => void
  success?: boolean
  hint: boolean
  toggleHint: () => void
  onNext?: () => void
}
export default function StepGuide({
  lesson,
  index,
  go,
  complete,
  success,
  session,
  seconds,
  exit,
  hint,
  toggleHint,
  onNext,
}: Props) {
  const reduced = useReducedMotion()
  const steps = lesson.steps
  const current = steps[index]
  const test = index === steps.length
  return (
    <section className="guide panel">
      <div className="guide-head flex items-center justify-between">
        <span>
          {session === 'daily'
            ? 'Daily · 2 of 2'
            : session === 'revision'
              ? 'Smart revision'
              : test
                ? 'Challenge'
                : 'Step ' + (index + 1) + ' of ' + steps.length}
        </span>
        {session ? (
          <span className="lesson-clock">
            {success
              ? '✓ Done'
              : session === 'daily'
                ? clockText(seconds)
                : 'Practice'}
          </span>
        ) : (
          <div className="segments flex items-center">
            {steps.map((s, i) => (
              <button
                type="button"
                key={s.title}
                title={s.title}
                aria-label={'Step ' + (i + 1) + ', ' + s.title}
                aria-current={index === i ? 'step' : undefined}
                className={i <= index ? 'filled' : ''}
                onClick={() => go(i)}
              />
            ))}
            <button
              type="button"
              className={'flag ' + (test || complete ? 'filled' : '')}
              title="Try the challenge"
              aria-label="Try the challenge"
              onClick={() => go(steps.length)}
            >
              {complete ? <Trophy /> : <Flag />}
            </button>
          </div>
        )}
      </div>
      <motion.div
        key={index}
        aria-live="polite"
        initial={reduced ? false : { opacity: 0.45, y: 3 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.24 }}
      >
        <h2>
          {test
            ? success
              ? 'Challenge complete!'
              : 'Your turn'
            : current.title}
        </h2>
        <p>
          <Rich
            text={
              test
                ? success
                  ? (lesson.challenge.success ??
                    'You used one bonus per subject and got all nine marks right.')
                  : lesson.challenge.prompt
                : current.explanation
            }
          />
        </p>
        {test && hint && !success && (
          <p className="hint">
            {lesson.challenge.hint ??
              'Put the three bonuses inside np.array([...]) in subject order. Run the code to check your answer.'}
          </p>
        )}
      </motion.div>
      <div className="guide-actions flex">
        {!(session && success) && (
          <button
            type="button"
            className="secondary"
            disabled={!index}
            onClick={session ? exit : () => go(index - 1)}
          >
            <ChevronLeft />
            Back
          </button>
        )}
        {session && success ? (
          <button type="button" className="primary" onClick={exit}>
            <Check />
            {session === 'daily' ? 'Finish day' : 'Review list'}
          </button>
        ) : test ? (
          success ? (
            <button
              type="button"
              className="primary"
              onClick={onNext ?? (() => go(0))}
            >
              <Check />
              {onNext ? 'Next lesson' : 'Review lesson'}
            </button>
          ) : (
            <button type="button" className="secondary" onClick={toggleHint}>
              {hint ? 'Hide hint' : 'Show hint'}
            </button>
          )
        ) : (
          <button
            type="button"
            className="primary"
            onClick={() => go(index + 1)}
          >
            {index === steps.length - 1 ? 'Challenge' : 'Next step'}
            <ChevronRight />
          </button>
        )}
      </div>
    </section>
  )
}
