import { allowReplay, usePreferences } from '@/lib/workspace'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDown, Link2 } from 'lucide-react'
import type { Lesson, Grid, Scene } from '@/lib/lessons'
import { acrossStudents, trace } from '@/lib/trace'
import { Viewer } from './ArrayCanvas'

function fmt(x: unknown) {
  if (x === null) return 'NaN'
  if (typeof x === 'boolean') return x ? 'True' : 'False'
  if (typeof x === 'number' && !Number.isInteger(x))
    return String(+x.toFixed(2))
  return String(x)
}

type CellsProps = {
  grid: Grid
  name: string
  hot: number[]
  columns?: string[]
  rows?: string[]
  visible?: Set<number>
  gridRole: 'input' | 'extra' | 'output'
  compact?: boolean
  split?: boolean
  rejected?: boolean
  press: (cell: number) => void
  focus?: number[]
  seed: number
  chart?: boolean
  mistake?: number
}
function Cells({
  grid: g,
  name,
  hot,
  columns,
  rows,
  visible,
  gridRole,
  compact,
  split,
  rejected,
  press,
  focus,
  seed,
  chart,
  mistake,
}: CellsProps) {
  const width = g.values[0]?.length || g.columns.length || 1
  const height = g.values.length
  const tab =
    g.kind === 'DataFrame' ||
    g.kind === 'Series' ||
    (height > 1 && !!g.columns.length)
  const labels = g.columns.length ? g.columns : (columns ?? [])
  const names = g.rows.length ? g.rows : (rows ?? [])
  const w = split ? 245 : chart ? 510 : 532
  const scalar = height * width === 1 && !tab
  const short = compact || tab || height > 1
  const cw = Math.floor(
    Math.min(
      scalar ? 137 : width === 1 ? 145 : short ? 107 : 119,
      (w - (names.length ? 45 : 0) - (width - 1) * 6) / width,
    ),
  )
  const tall = height > 4 && width === 1 && gridRole === 'output'
  const ch = tall
    ? Math.min(53, Math.floor(462 / height) - 6)
    : height > 4
      ? Math.floor(177 / height) - 4
      : chart
        ? height === 1
          ? 42
          : 28
        : short
          ? height === 1
            ? 58
            : 42
          : scalar
            ? 91
            : 74
  const gap = height > 4 ? 3 : short ? 5 : 10
  const reduced = useReducedMotion()
  const showIndex = !!names.length
  const font = chart
    ? 16
    : tall
      ? 23
      : height > 5
        ? 14
        : tab
          ? 17
          : short
            ? 20
            : scalar
              ? 34
              : 27
  return (
    <section
      className={
        'block-table ' +
        gridRole +
        (tab ? ' is-table' : '') +
        (rejected ? ' rejected' : '')
      }
      aria-label={name}
    >
      <div className="table-name">
        <b>{name}</b>
        {!chart && (
          <span>
            {tall && g.shape
              ? g.shape
              : g.kind + (g.shape ? ' · ' + g.shape : '')}
          </span>
        )}
      </div>
      <div
        className="matrix-grid"
        style={{
          gridTemplateColumns:
            (showIndex ? 'max-content ' : '') +
            'repeat(' +
            width +
            ', ' +
            cw +
            'px)',
          gap,
        }}
      >
        {labels.length > 0 && (
          <>
            {showIndex && <span />}
            {Array.from({ length: width }, (_, i) => (
              <span
                className="table-heading"
                // biome-ignore lint/suspicious/noArrayIndexKey: Fixed grid positions identify columns even when names repeat.
                key={i}
                style={{
                  fontSize: Math.min(
                    17,
                    (cw / Math.max(1, String(labels[i]).length)) * 1.65,
                  ),
                }}
              >
                {labels[i]}
              </span>
            ))}
          </>
        )}
        {g.values.map((values, r) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: Sorting moves values between fixed row positions.
          <div key={r} style={{ display: 'contents' }}>
            {showIndex && <span className="table-index">{names[r]}</span>}
            {values.map((v, c) => {
              const i = r * width + c,
                lit = hot.includes(i),
                hidden = visible && !visible.has(i),
                str = fmt(v)
              return (
                <motion.button
                  type="button"
                  // biome-ignore lint/suspicious/noArrayIndexKey: Keep focus on the cell while its value changes.
                  key={c}
                  className={
                    'datum' +
                    (i === mistake && !hidden ? ' mistake-cell' : '') +
                    (lit ? ' activated' : '') +
                    (focus?.includes(i) ? ' linked' : '') +
                    (v === null ? ' missing' : '') +
                    (hidden ? ' pending' : '') +
                    (v === false ? ' falsy' : '')
                  }
                  style={{
                    height: ch,
                    fontSize: Math.min(
                      font,
                      (cw * 1.43) / Math.max(1, str.length),
                      ch * 0.72,
                    ),
                  }}
                  animate={{
                    opacity:
                      lit || !hot.length || gridRole === 'output' ? 1 : 0.46,
                    y: lit && !reduced ? -2 : 0,
                    scale: lit && !reduced ? 1.035 : 1,
                  }}
                  transition={{ duration: reduced ? 0 : 0.21 }}
                  aria-label={
                    name +
                    ' ' +
                    (names[r] ?? r) +
                    ' ' +
                    (labels[c] ?? c) +
                    ' ' +
                    (hidden ? 'pending' : str)
                  }
                  onClick={() => press(i)}
                  title={hidden ? 'Reveal this value' : String(v ?? 'Missing')}
                >
                  {!hidden && (
                    <motion.span
                      key={seed + ':' + str}
                      initial={
                        reduced
                          ? false
                          : {
                              opacity: 0.15,
                              y: gridRole === 'output' ? -14 : 3,
                            }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.23 }}
                    >
                      {str}
                    </motion.span>
                  )}
                </motion.button>
              )
            })}
          </div>
        ))}
      </div>
      {(!height || g.values[0]?.length === 0) && (
        <div className="empty-result">No matching values</div>
      )}
    </section>
  )
}

// The SVG stays in an image resource. Only the indexed chart elements change during playback.
function picture(svg: string, phase: number) {
  let value = svg
  if (phase) {
    value = value.replace(/data-phase="(\d+)"/g, (_, n) =>
      Number(n) > phase ? 'opacity="0"' : '',
    )
    value = value.replace(
      /data-line="(\d+)"/g,
      (_, n) =>
        'stroke-dasharray="' +
        Math.min(100, Math.max(0, (phase - Number(n)) * 50)) +
        ' 100"',
    )
  }
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(value)
}
type Props = {
  scene?: Scene
  mistake?: number
  lesson: Lesson
  index: number
  playId: number
  full: boolean
  toggleFull: () => void
}
export default function SceneCanvas({
  scene: run,
  mistake,
  lesson,
  index,
  playId,
  full,
  toggleFull,
}: Props) {
  const [remote, setRemote] = useState<Scene[]>()
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const chart = lesson.visual === 'chart'
  useEffect(() => {
    if (!chart) return
    let current = true
    setError(false)
    fetch('/runtime/lessons/' + lesson.id + '.json', {
      cache: attempt ? 'reload' : 'default',
    })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then((d) => {
        if (current) setRemote(d.scenes)
      })
      .catch(() => {
        if (current) setError(true)
      })
    return () => {
      current = false
    }
  }, [lesson.id, chart, attempt])
  const scene = run ?? lesson.scenes?.[index] ?? remote?.[index]
  const step = lesson.steps[index],
    config = step ?? lesson.challenge
  const reduced = useReducedMotion()
  const [pos, setPos] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [selected, setSelected] = useState<{
    group: string
    cell: number
  } | null>(null)
  const { manual } = usePreferences()
  const previous = useRef(playId)
  const beats = useMemo(() => {
    const frames = scene ? trace(lesson, index, scene) : []
    if (frames.length === 1) {
      const one = frames[0]
      if (chart) return [one]
      return [
        { ...one, output: [], label: 'Read the input' },
        { ...one, output: [], label: 'Apply the operation' },
        one,
      ]
    }
    return frames
  }, [lesson, index, scene, chart])
  const count = beats.length
  useEffect(() => {
    const auto =
      !!scene &&
      allowReplay(manual, reduced) &&
      (previous.current !== playId || (!!step && index > 0))
    previous.current = playId
    setSelected(null)
    setPlaying(auto)
    setPos(auto ? 1 : 0)
  }, [scene, index, reduced, playId, step, manual])
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(
      () => {
        if (pos >= count) {
          setPos(0)
          setPlaying(false)
        } else setPos(pos + 1)
      },
      count > 7 ? 555 : count > 4 ? 780 : 1100,
    )
    return () => clearTimeout(timer)
  }, [playing, pos, count])
  function reset() {
    setPos(0)
    setPlaying(false)
    setSelected(null)
  }
  function advance() {
    setSelected(null)
    setPlaying(false)
    if (count) setPos((pos % count) + 1)
  }
  function play() {
    setSelected(null)
    if (!count) return
    if (!playing && (!pos || pos >= count)) setPos(1)
    setPlaying(!playing)
  }
  function inspect(group: 'input' | 'output' | 'extra', cell: number) {
    if (selected?.group === group && selected.cell === cell) {
      reset()
      return
    }
    setSelected({ group, cell })
    setPlaying(false)
    const found = beats.findLastIndex((b) => b[group].includes(cell))
    setPos(found + 1)
  }
  const beat = beats[pos - 1]
  const plot = useMemo(
    () => (scene?.plot ? picture(scene.plot, selected ? 0 : pos) : undefined),
    [scene?.plot, pos, selected],
  )
  const names = lesson.data.students,
    subjects = lesson.data.subjects
  const columns =
    lesson.headers === 'students'
      ? names
      : lesson.headers === 'subjects'
        ? subjects
        : lesson.headers === 'index'
          ? ['[0]', '[1]', '[2]']
          : undefined
  const label = scene?.source ?? config.source ?? lesson.source ?? 'input'
  const expression =
    scene?.operation ?? scene?.assignment ?? scene?.expression ?? ''
  const variable = lesson.id === 'variables'
  const focus = variable && beats[0]?.input
  const script = expression
  const note = step?.note ?? 'Try your|own code!'
  const output = scene?.result
  const long = script.length > 21
  const tall =
    output && output.values.length > 4 && output.values[0]?.length === 1
  const table = lesson.module === 'pandas'
  const activeIndex = selected?.cell
  let status = beat?.label
  if (selected && scene && activeIndex !== undefined) {
    const src =
      selected.group === 'input'
        ? scene.input
        : selected.group === 'extra'
          ? scene.extra
          : scene.result
    if (src) {
      const list = src.values.flat()
      const width = src.values[0]?.length || 1
      const addr = src.columns.length
        ? (src.rows[Math.floor(activeIndex / width)] ?? '') +
          ' ' +
          src.columns[activeIndex % width]
        : src.values.length > 1
          ? '[' +
            Math.floor(activeIndex / width) +
            ', ' +
            (activeIndex % width) +
            ']'
          : '[' + activeIndex + ']'
      status = addr + ' = ' + fmt(list[activeIndex])
    }
  }
  return (
    <Viewer
      {...{
        lesson,
        full,
        toggleFull,
        reset,
        play,
        advance,
        playing,
        pos,
        count,
      }}
    >
      {!scene ? (
        <div className="waiting-scene">
          {error ? (
            <button
              type="button"
              onClick={() => setAttempt(attempt + 1)}
              className="secondary"
            >
              Retry chart
            </button>
          ) : (
            'Preparing chart…'
          )}
        </div>
      ) : (
        <div
          className={
            'scene' +
            (table ? ' pandas-view' : '') +
            (chart ? ' chart-view' : '') +
            (variable ? ' variable-view' : '') +
            (tall ? ' tall-view' : '')
          }
        >
          {!chart && <div className="stage-label">Input</div>}
          {tall && <div className="stage-label end-label">Output</div>}
          <div className="source-zone">
            <Cells
              grid={scene.input}
              gridRole="input"
              name={lesson.caption ?? label}
              columns={columns}
              rows={lesson.rows === 'students' ? names : undefined}
              chart={chart}
              split={!!scene.extra}
              hot={
                beat?.input.length
                  ? beat.input
                  : selected?.group === 'input'
                    ? [selected.cell]
                    : []
              }
              focus={focus || undefined}
              compact={table}
              rejected={beat?.rejected}
              seed={playId}
              press={(i) => inspect('input', i)}
            />
            {scene.extra && (
              <>
                <span className="pair-icon">
                  {table ? <Link2 size={23} /> : <span>×</span>}
                </span>
                <Cells
                  grid={scene.extra}
                  gridRole="extra"
                  name={
                    scene.extraName ??
                    config.extraSource ??
                    lesson.extraSource ??
                    'other'
                  }
                  columns={columns}
                  compact={table}
                  hot={beat?.extra ?? []}
                  chart={chart}
                  split
                  seed={playId}
                  press={(i) => inspect('extra', i)}
                />
              </>
            )}
          </div>
          <div className={'scene-action' + (long ? ' wide' : '')}>
            <div className="stem" />
            <motion.div
              className="formula"
              key={script + playId}
              animate={{
                scale: !reduced && pos === 2 && count === 3 ? 1.035 : 1,
              }}
            >
              <span
                title={script}
                style={{
                  fontSize: Math.max(
                    14,
                    Math.min(19, 780 / Math.max(1, script.length)),
                  ),
                }}
              >
                {script}
              </span>
            </motion.div>
            <ArrowDown strokeWidth={1.7} size={28} />
            {!chart && !long && !tall && (
              <div className="aside-note" aria-hidden>
                <svg aria-hidden="true" viewBox="0 0 56 35">
                  <path
                    d="M50 30Q19 32 6 6m0 14L5 5l16 3"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.2"
                  />
                </svg>
                {note.split('|').map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            )}
          </div>
          <div className="destination">
            {output && (
              <Cells
                grid={output}
                mistake={mistake}
                name="result"
                gridRole="output"
                compact={table}
                hot={beat?.output ?? []}
                visible={
                  pos && !selected
                    ? new Set(beats.slice(0, pos).flatMap((b) => b.output))
                    : undefined
                }
                columns={
                  lesson.id === 'axis' && output.values.flat().length === 3
                    ? acrossStudents(scene)
                      ? subjects
                      : names
                    : config.outHeaders
                }
                press={(i) => inspect('output', i)}
                seed={playId}
              />
            )}
            {plot && (
              <div className="artboard">
                {/* biome-ignore lint/performance/noImgElement: Python produces local in-memory chart images with variable dimensions. */}
                <img
                  alt={
                    lesson.title +
                    ' · ' +
                    (step?.title ?? 'Challenge') +
                    ' · ' +
                    expression
                  }
                  src={plot}
                />
              </div>
            )}
          </div>
          <div className="scene-status" aria-live="polite">
            {status || (chart || long || tall ? note.replace('|', ' ') : '')}
          </div>
        </div>
      )}
    </Viewer>
  )
}
