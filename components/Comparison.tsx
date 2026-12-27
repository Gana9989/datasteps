import { ArrowRight, CheckCircle2, CircleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { format, type Difference } from '@/lib/feedback'
import type { Grid, Lesson } from '@/lib/lessons'

function Table({ grid, focus }: { grid: Grid; focus?: number }) {
  return (
    <div className="diff-scroll">
      <table>
        <thead>
          <tr>
            {!!grid.rows.length && <th />}
            {grid.columns.map((name, i) => (
              <th key={i}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.values.map((row, r) => (
            <tr key={r}>
              {!!grid.rows.length && <th>{grid.rows[r]}</th>}
              {row.map((v, c) => (
                <td
                  className={focus === r * row.length + c ? 'first-diff' : ''}
                  title={
                    typeof v === 'number' && format(v) !== String(v)
                      ? String(v)
                      : undefined
                  }
                  key={c}
                >
                  {format(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!grid.values.flat().length && <small>Empty result</small>}
    </div>
  )
}
function Chart({ svg, label }: { svg: string; label: string }) {
  return (
    <img
      alt={label}
      src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)}
    />
  )
}
export function Delta({ diff }: { diff: Difference }) {
  return (
    <div className="delta">
      <span className="miss">
        <CircleAlert size={14} />
        {diff.actual || 'Empty'}
      </span>
      <ArrowRight size={16} />
      <span className="pass">
        <CheckCircle2 size={14} />
        {diff.target || 'Empty'}
      </span>
    </div>
  )
}
export default function Comparison({
  lesson,
  diff,
  close,
}: {
  lesson: Lesson
  diff: Difference
  close: () => void
}) {
  const [chart, setChart] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!diff.plot) return
    const controller = new AbortController()
    fetch('/runtime/lessons/' + lesson.id + '.json', {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data) => setChart(data.comparison.plot))
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [lesson.id, diff.plot])
  return (
    <div className="compare-content">
      <h3>{diff.title}</h3>
      <Delta diff={diff} />
      <div className="comparison">
        <div>
          <h4>
            <CircleAlert size={15} />
            Your result
          </h4>
          {diff.grid && <Table grid={diff.grid} focus={diff.focus} />}
          {diff.plot && <Chart svg={diff.plot} label="Your chart" />}
        </div>
        <div>
          <h4>
            <CheckCircle2 size={15} />
            Target
          </h4>
          {diff.correct && <Table grid={diff.correct} focus={diff.focus} />}
          {diff.plot &&
            (chart ? (
              <Chart svg={chart} label="Target chart" />
            ) : (
              <small>
                {failed
                  ? 'Chart unavailable. Check the values above.'
                  : 'Loading chart…'}
              </small>
            ))}
        </div>
      </div>
      <p>{diff.hint}</p>
      <button className="primary" onClick={close}>
        Back to code
        <ArrowRight size={16} />
      </button>
    </div>
  )
}
