import { allowReplay, usePreferences } from '@/lib/workspace'
import course from '@/content/course.json'
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ChevronRight,
  Maximize,
  Minimize,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StepForward,
} from 'lucide-react'
import type { AnimationKind, Frame, Lesson } from '@/lib/lessons'
import { ModuleIcon } from './Art'

export function useFit() {
  const box = useRef<HTMLDivElement>(null)
  const [fit, set] = useState(1)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      set(Math.min(1.32, width / 646, height / 594))
    })
    if (box.current) observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  return { box, fit }
}
function pretty(n: number) {
  if (String(n).length <= 6) return String(n)
  if (Math.abs(n) > 9999 || (n !== 0 && Math.abs(n) < 0.01))
    return n.toExponential(1)
  return String(+n.toFixed(2))
}
function Shape({ name, dims }: { name: string; dims: number[] }) {
  return (
    <div className={'array-name ' + name}>
      <strong>{name}</strong>
      <span>
        ({dims.join(', ')}
        {dims.length === 1 ? ',' : ''})
      </span>
    </div>
  )
}

type Props = {
  frame: Frame
  mistake?: number
  lesson: Lesson
  index: number
  playId: number
  full: boolean
  toggleFull: () => void
}
export default function ArrayCanvas({
  frame,
  mistake,
  lesson,
  index,
  playId,
  full,
  toggleFull,
}: Props) {
  const step = lesson.steps[index]
  const { marks, bonus, result, shape, simple, expression } = frame
  const rows = marks.length,
    cols = marks[0].length
  const mode: AnimationKind = simple
    ? ((step?.animation as AnimationKind) ?? 'by-cell')
    : 'by-cell'
  const count =
    mode === 'by-cell'
      ? rows * cols
      : mode === 'by-column'
        ? cols
        : mode === 'expand'
          ? rows * 2
          : rows
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)
  const [pick, setPick] = useState<number[] | null>(null)
  const reduced = useReducedMotion()
  const { manual } = usePreferences()
  const last = useRef(playId)
  useEffect(() => {
    const run = last.current !== playId
    last.current = playId
    const auto =
      frame.marks.length > 0 &&
      allowReplay(manual, reduced) &&
      (run || (index > 0 && !!step))
    setPlaying(auto)
    setPos(auto ? 1 : 0)
    setPick(null)
  }, [index, step, playId, frame, reduced, manual])
  useEffect(() => {
    if (!playing) return
    const id = setTimeout(
      () => {
        if (pos >= count) {
          setPlaying(false)
          setPos(0)
        } else setPos(pos + 1)
      },
      mode === 'by-cell' ? 750 : mode === 'expand' ? 870 : 1250,
    )
    return () => clearTimeout(id)
  }, [pos, count, playing, mode])
  function reset() {
    setPlaying(false)
    setPos(0)
    setPick(null)
  }
  function play() {
    setPick(null)
    if (!playing && (!pos || pos >= count)) setPos(1)
    setPlaying(!playing)
  }
  function advance() {
    setPlaying(false)
    setPick(null)
    setPos((pos % count) + 1)
  }
  function inspect(r: number, c: number) {
    setPlaying(false)
    setPos(0)
    setPick(pick?.[0] === r && pick[1] === c ? null : [r, c])
  }
  const offset = mode === 'expand' ? rows : 0
  const seq = (r: number, c: number) =>
    mode === 'by-column' ? c + 1 : mode === 'by-cell' ? r * cols + c + 1 : r + 1
  const active = (r: number, c: number) =>
    pick
      ? pick[0] === r && pick[1] === c
      : !!pos && seq(r, c) === (pos <= offset ? pos : pos - offset)
  const getBonus = (r: number, c: number) =>
    bonus[r % bonus.length][c % bonus[0].length]
  const pair =
    pick ||
    (mode === 'by-cell' && pos
      ? [Math.floor((pos - 1) / cols), (pos - 1) % cols]
      : null)
  const subjects = lesson.data.subjects,
    students = lesson.data.students
  const equation = simple && pair
  const note = !simple
    ? 'Your code,|your result'
    : shape.length === 0
      ? 'One value|for all cells'
      : bonus.length > 1
        ? bonus[0].length === 1
          ? 'One bonus|per student'
          : 'Pair up|the cells'
        : (step?.note ?? 'Test your|bonus row!')
  const rowHeight = Math.min(50, (162 - (rows - 1) * 6) / rows)
  const cellWidth = Math.min(72, (222 - (cols - 1) * 6) / cols)
  const dims = [rows, cols]
  function matrix(kind: 'marks' | 'bonus' | 'result') {
    const out = kind === 'result',
      b = kind === 'bonus'
    return (
      <section
        className={'array ' + kind}
        aria-label={
          out ? 'Output matrix' : b ? 'Bonus input' : 'Student marks input'
        }
      >
        <Shape name={kind} dims={b ? shape : dims} />
        <div
          className="numbers"
          style={{
            gridTemplateColumns: 'repeat(' + cols + ', ' + cellWidth + 'px)',
            gridAutoRows: (out ? rowHeight - 20 / rows : rowHeight) + 'px',
          }}
        >
          {marks.map((row, r) =>
            row.map((mark, c) => {
              const val = b ? getBonus(r, c) : out ? result[r][c] : mark
              const clone = b && (r >= bonus.length || c >= bonus[0].length)
              const hot =
                active(r, c) ||
                (b &&
                  !clone &&
                  !!(pos || pick) &&
                  marks.some(
                    (_, i) =>
                      i % bonus.length === r &&
                      row.some(
                        (_, j) => j % bonus[0].length === c && active(i, j),
                      ),
                  ))
              const hidden =
                !!pos &&
                ((out && seq(r, c) > pos - offset) ||
                  (clone && mode === 'expand' && r + 1 > pos))
              const dim = (!!pos || !!pick) && !hot && !hidden && !out
              const name = students[r] ?? 'Row ' + (r + 1)
              const subject = subjects[c] ?? String(c + 1)
              return (
                <div className="cell-box" key={name + '-' + subject}>
                  {r === 0 && <span className="subject">{subject}</span>}
                  {c === 0 && !b && <span className="student">{name}</span>}
                  <motion.button
                    type="button"
                    aria-label={
                      name +
                      ' ' +
                      subject +
                      ' ' +
                      kind +
                      ' ' +
                      (hidden ? 'pending' : val)
                    }
                    aria-pressed={!!pick && hot}
                    className={
                      'cell ' +
                      (out && !hidden && mistake === r * cols + c
                        ? 'mistake-cell '
                        : '') +
                      (clone ? 'clone ' : '') +
                      (hot ? 'hot ' : '') +
                      (hidden ? 'waiting' : '')
                    }
                    onClick={() => inspect(r, c)}
                    style={{
                      fontSize: Math.min(
                        22,
                        rowHeight * 0.58,
                        cellWidth * 0.29,
                        (cellWidth * 1.38) / pretty(val).length,
                      ),
                    }}
                    animate={{
                      opacity: dim ? 0.48 : 1,
                      scale: hot && !hidden ? 1.065 : 1,
                      y: hot && !hidden ? -2 : 0,
                    }}
                    transition={{ duration: reduced ? 0 : 0.19 }}
                    title={
                      name +
                      ' · ' +
                      subject +
                      ' · ' +
                      (simple
                        ? mark + ' + ' + getBonus(r, c) + ' = ' + result[r][c]
                        : val)
                    }
                  >
                    {!hidden && (
                      <motion.span
                        key={String(val) + (hot && pos ? 'active' : '')}
                        initial={
                          reduced
                            ? false
                            : clone && hot && pos
                              ? {
                                  x:
                                    -((c % cols) - (c % bonus[0].length)) *
                                    (cellWidth + 6),
                                  y:
                                    -((r % rows) - (r % bonus.length)) *
                                    (rowHeight + 6),
                                  opacity: 0.5,
                                }
                              : out && hot
                                ? { y: -8, opacity: 0 }
                                : { y: 3, opacity: 0.45 }
                        }
                        animate={{ x: 0, y: 0, opacity: 1 }}
                        transition={{
                          duration: reduced ? 0 : clone ? 0.34 : 0.16,
                          delay: out && hot && !!pos && !reduced ? 0.2 : 0,
                        }}
                      >
                        {pretty(val)}
                      </motion.span>
                    )}
                  </motion.button>
                </div>
              )
            }),
          )}
        </div>
      </section>
    )
  }
  return (
    <Viewer
      {...{
        lesson,
        full,
        toggleFull,
        play,
        advance,
        reset,
        playing,
        pos,
        count,
      }}
    >
      <>
        <div className="stage-label inputs">Input</div>
        <div className="input-data">
          {matrix('marks')}
          <div className="add-sign">
            {simple ? <Plus size={28} strokeWidth={2.5} /> : <span>&amp;</span>}
          </div>
          {matrix('bonus')}
        </div>
        <section className="operation" aria-label="Operation">
          <div className="flow-line" />
          <div className="formula" role="status">
            {equation ? (
              <>
                <b className="ink-marks">{pretty(marks[pair[0]][pair[1]])}</b> +{' '}
                <b className="ink-bonus">
                  {pretty(getBonus(pair[0], pair[1]))}
                </b>{' '}
                ={' '}
                <b className="ink-result">{pretty(result[pair[0]][pair[1]])}</b>
              </>
            ) : !simple ? (
              <span className="custom-expr" title={expression}>
                {expression}
              </span>
            ) : (
              <>
                <b className="ink-marks">marks</b> +{' '}
                <b className="ink-bonus">bonus</b>
              </>
            )}
          </div>
          <div className="flow-line down" />
        </section>
        <div className="note" aria-hidden>
          <svg
            aria-hidden="true"
            width="54"
            height="55"
            viewBox="0 0 54 55"
            fill="none"
          >
            <path
              d="M48 49Q11 48 10 7m-7 9 7-11 10 9"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>
            {note.split('|').map((line) => (
              <span className="block" key={line}>
                {line}
              </span>
            ))}
          </span>
        </div>
        <div className="output-data">{matrix('result')}</div>
      </>
    </Viewer>
  )
}

export function Viewer({
  lesson,
  full,
  toggleFull,
  play,
  advance,
  reset,
  playing,
  pos,
  count,
  children,
}: {
  lesson: Lesson
  full: boolean
  toggleFull: () => void
  play: () => void
  advance: () => void
  reset: () => void
  playing: boolean
  pos: number
  count: number
  children: React.ReactNode
}) {
  const [zoom, setZoom] = useState(100)
  const { box, fit } = useFit()
  const scale = (fit * zoom) / 100
  useEffect(() => {
    const div = box.current
    if (!div || scale <= 0) return
    div.scrollLeft = (div.scrollWidth - div.clientWidth) / 2
    div.scrollTop = (div.scrollHeight - div.clientHeight) / 2
  }, [scale, box])
  return (
    <section
      className={'canvas' + (full ? ' expanded' : '')}
      aria-label={lesson.title + ' visualization'}
    >
      <div className="canvas-head flex items-center justify-between">
        <div className="crumb flex items-center">
          <ModuleIcon id={lesson.module} size={23} />
          <span>{course.find((m) => m.id === lesson.module)?.title}</span>
          <ChevronRight size={17} />
          <h1>{lesson.title}</h1>
        </div>
        <button
          type="button"
          className="icon-button square"
          title={full ? 'Exit focus mode (Esc)' : 'Focus on canvas'}
          aria-label={full ? 'Exit focus mode' : 'Focus on canvas'}
          onClick={toggleFull}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
      </div>
      <div className="zoom-box" ref={box}>
        <div
          className="diagram-space"
          style={{ width: 646 * scale, height: 594 * scale }}
        >
          <div
            className="diagram"
            style={{ transform: 'scale(' + scale + ')' }}
          >
            {children}
          </div>
        </div>
      </div>
      <div className="canvas-foot flex items-center justify-center">
        <fieldset
          className="playback flex items-center"
          aria-label={
            pos
              ? 'Animation frame ' + pos + ' of ' + count
              : 'Animation controls, ' + count + ' frames'
          }
        >
          <button
            type="button"
            className="primary play"
            disabled={!count}
            onClick={play}
          >
            {playing ? (
              <Pause fill="currentColor" />
            ) : (
              <Play fill="currentColor" />
            )}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            className="step-once"
            title="Advance one animation frame"
            disabled={!count}
            onClick={advance}
          >
            <StepForward />
            Step
          </button>
          <button
            type="button"
            className="icon-button"
            title="Reset animation"
            aria-label="Reset animation"
            onClick={reset}
          >
            <RotateCcw />
          </button>
          <div className="divider" />
          <button
            type="button"
            className="icon-button"
            title="Zoom out"
            disabled={zoom <= 50}
            aria-label="Zoom out"
            onClick={() => setZoom(zoom - 10)}
          >
            <Minus />
          </button>
          <button
            type="button"
            className="percent"
            title="Reset zoom"
            onClick={() => setZoom(100)}
          >
            {zoom}%
          </button>
          <button
            type="button"
            className="icon-button"
            title="Zoom in"
            disabled={zoom >= 200}
            aria-label="Zoom in"
            onClick={() => setZoom(zoom + 10)}
          >
            <Plus />
          </button>
        </fieldset>
      </div>
    </section>
  )
}
