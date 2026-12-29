import { useState, useEffect, useRef } from 'react'
import {
  ArrowDown,
  Check,
  ChevronDown,
  Database,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Table2,
  Workflow,
} from 'lucide-react'
import { allowReplay, usePreferences } from '@/lib/workspace'
import { useReducedMotion } from 'framer-motion'
import type {
  Database as Data,
  Result,
  Source,
  Step,
  Link,
  Value,
} from '@/lib/sql/types'

function format(value: Value) {
  if (value === null) return <em>NULL</em>
  if (typeof value === 'number') return String(value)
  return value === '' ? '""' : value
}
type GridProps = {
  title: string
  data: Result
  source?: boolean
  active?: Link
  focus?: number
  visible?: number
  emphasize?: string[]
  inspect?: (index: number) => void
}
export function Grid({
  title,
  data,
  source,
  active,
  focus,
  visible,
  emphasize,
  inspect,
}: GridProps) {
  const selected = Array.isArray(active) ? active : [active]
  const count = data.rows.length
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = scroller.current
    if (!box || !visible) return
    const row = box.querySelector('tr.lit')
    if (!row) return
    const bounds = box.getBoundingClientRect()
    const bottom = row.getBoundingClientRect().bottom
    if (visible === 1) box.scrollTop = 0
    else if (bottom > bounds.bottom) box.scrollTop += bottom - bounds.bottom
  }, [visible])
  // Query rows and column headings can repeat. Identities are stable for each immutable result.
  const columnKeys = data.columns.map((label, index) => label + '-' + index)
  const rowKeys = data.rows.map((_, index) => 'row-' + index)
  return (
    <section
      className={
        'sql-grid ' +
        (source ? 'sql-source' : 'sql-result') +
        (active === null ? ' no-match' : '')
      }
    >
      <div className="sql-table-name">
        <Table2 aria-hidden="true" size={16} />
        <strong>{title}</strong>
        <span>
          {active === null
            ? 'No match'
            : count + (count === 1 ? ' row' : ' rows')}
        </span>
      </div>
      <div className="sql-overflow" ref={scroller}>
        <table aria-label={title}>
          <thead>
            <tr>
              {data.columns.map((col, i) => (
                <th
                  scope="col"
                  key={columnKeys[i]}
                  className={emphasize?.includes(col) ? 'chosen-col' : ''}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, i) => {
              const lit = source
                ? selected.includes(Number(row[0]))
                : i === focus
              const hidden = visible !== undefined && i >= visible
              return (
                <tr
                  key={rowKeys[i]}
                  className={hidden ? 'pending' : lit ? 'lit' : ''}
                  aria-hidden={hidden}
                >
                  {row.map((value, j) => (
                    <td
                      key={columnKeys[j]}
                      className={
                        emphasize?.includes(data.columns[j]) ? 'chosen-col' : ''
                      }
                      title={String(value ?? 'NULL')}
                    >
                      {j === 0 && inspect ? (
                        <button
                          type="button"
                          tabIndex={hidden ? -1 : 0}
                          aria-label={
                            'Trace row ' + (i + 1) + ', ' + (value ?? 'NULL')
                          }
                          onClick={() => inspect(i)}
                        >
                          {format(value)}
                        </button>
                      ) : (
                        format(value)
                      )}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
        {!count && <p className="sql-empty">No rows matched this query.</p>}
      </div>
    </section>
  )
}
type Props = {
  dataset: Data
  sources: Source[]
  step?: Step
  result?: Result
  challenge: boolean
  busy: boolean
  auto: boolean
  openData: () => void
  title: string
  stale: boolean
  error?: string
}
export default function Results({
  dataset,
  sources,
  step,
  result,
  challenge,
  busy,
  auto,
  openData,
  title,
  stale,
  error,
}: Props) {
  const reduce = useReducedMotion()
  const count = result?.rows.length ?? 0
  const [zoom, setZoom] = useState(100)
  const { manual } = usePreferences()
  const autoplay = auto && allowReplay(manual, reduce) && count > 0
  const [index, setIndex] = useState(autoplay ? 0 : -1)
  const [playing, setPlaying] = useState(autoplay)
  useEffect(() => {
    if (!allowReplay(manual, reduce)) setPlaying(false)
  }, [manual, reduce])
  const [trace, setTrace] = useState(-1)
  const focused = trace >= 0 ? trace : index
  const links = step?.links[focused]
  const operation =
    step?.operation ?? (challenge ? 'Your answer' : 'Your query')
  const paused = () => {
    setPlaying(false)
    setTrace(-1)
  }
  function next() {
    paused()
    setIndex((i) => (i >= count - 1 ? 0 : i + 1))
  }
  useEffect(() => {
    if (!playing) return
    if (index >= count - 1) {
      setPlaying(false)
      return
    }
    const timeout = setTimeout(
      () => setIndex((i) => i + 1),
      count > 12 ? 180 : 925,
    )
    return () => clearTimeout(timeout)
  }, [index, playing, count])
  const message =
    links?.some((value) => value === null) &&
    result?.rows[focused]?.includes(null)
      ? 'Missing match → NULL'
      : operation
  const toShow = trace >= 0 || index < 0 ? undefined : index + 1
  return (
    <section className="sql-canvas" aria-label="Query visualization">
      <div className="sql-breadcrumb">
        <Database size={21} />
        <h1>{title}</h1>
        <button
          type="button"
          className="sql-pill"
          onClick={openData}
          title="View database tables"
        >
          {dataset.title}
          <ChevronDown size={15} />
        </button>
      </div>
      <div className="sql-viewport">
        <div className="sql-flow" style={{ fontSize: zoom + '%' }}>
          <div
            className={'sql-sources' + (sources.length === 2 ? ' paired' : '')}
          >
            {sources.map(({ table, alias }, i) => {
              const input = dataset.tables.find((t) => t.name === table)
              if (!input) return null
              const projection =
                step && sources.length === 1
                  ? result?.columns.filter((c) => input.columns.includes(c))
                  : []
              const fields =
                table === 'employees' && sources.length === 2 ? [0, 1, 4] : null
              const data = fields
                ? {
                    columns: fields.map((c) => input.columns[c]),
                    rows: input.rows.map((r) => fields.map((c) => r[c])),
                  }
                : input
              return (
                <Grid
                  key={alias ?? table}
                  source
                  title={table + (alias ? ' · ' + alias : '')}
                  data={data}
                  active={links?.[i]}
                  emphasize={
                    projection?.length === data.columns.length ? [] : projection
                  }
                />
              )
            })}
          </div>
          <div className="sql-pipe">
            <div>
              <Workflow size={17} />
              <span>{message}</span>
            </div>
            <ArrowDown size={18} />
          </div>
          {result ? (
            <Grid
              title={stale ? 'Last result' : 'Query result'}
              data={result}
              focus={focused}
              visible={toShow}
              inspect={
                step
                  ? (i) => {
                      setPlaying(false)
                      setIndex(-1)
                      setTrace(i === trace ? -1 : i)
                    }
                  : undefined
              }
            />
          ) : (
            <div className="sql-placeholder">
              {busy
                ? 'Running query…'
                : error
                  ? 'Edit your SQL and run again.'
                  : challenge
                    ? 'Run your answer to check the result.'
                    : 'Run a query to see the result.'}
            </div>
          )}
          {result && step && count > 0 && (
            <p className="sql-trace-note">
              {links ? (
                <>
                  <Check size={14} />
                  Row {focused + 1} of {count} ·{' '}
                  {links.some((x) => x === null)
                    ? 'Unmatched row'
                    : links.some(Array.isArray)
                      ? 'Source group highlighted'
                      : sources.length === 2
                        ? 'Matched pair'
                        : 'Source highlighted'}
                </>
              ) : (
                'Select a value in the first result column to trace its source.'
              )}
            </p>
          )}
        </div>
      </div>
      <div className="sql-controls">
        <button
          className="primary"
          type="button"
          disabled={!count}
          onClick={() => {
            if (playing) {
              setPlaying(false)
              return
            }
            setTrace(-1)
            if (index < 0 || index >= count - 1) setIndex(0)
            setPlaying(true)
          }}
        >
          {playing ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" disabled={!count} onClick={next}>
          <SkipForward size={16} />
          Step
        </button>
        <button
          type="button"
          aria-label="Reset animation"
          title="Reset animation"
          disabled={!count}
          onClick={() => {
            paused()
            setIndex(-1)
          }}
        >
          <RotateCcw size={16} />
        </button>
        <span className="divider" />
        <button
          type="button"
          aria-label="Zoom out"
          disabled={zoom <= 70}
          onClick={() => setZoom((z) => z - 10)}
        >
          <Minus size={16} />
        </button>
        <button
          type="button"
          aria-label="Reset zoom"
          onClick={() => setZoom(100)}
        >
          {zoom}%
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={zoom >= 150}
          onClick={() => setZoom((z) => z + 10)}
        >
          <Plus size={16} />
        </button>
      </div>
    </section>
  )
}
