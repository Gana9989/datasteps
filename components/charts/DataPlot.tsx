import { motion, useReducedMotion } from 'framer-motion'
import type { Plot, Point } from '@/lib/projects/types'

export function format(v: number | undefined) {
  if (v === undefined) return '—'
  if ((v !== 0 && Math.abs(v) < 0.001) || Math.abs(v) >= 1e9)
    return v.toExponential(2)
  return v.toLocaleString('en-US', { maximumFractionDigits: 3 })
}
export function extent(values: number[], includeZero = false) {
  let min = Math.min(...values),
    max = Math.max(...values)
  if (includeZero) {
    min = Math.min(0, min)
    max = Math.max(0, max)
  }
  if (max === min) {
    const pad = Math.abs(max) * 0.05 || 1
    min -= pad
    max += pad
  }
  return { min, max, scale: (v: number) => (v - min) / (max - min) }
}
function Scatter({ points, duration }: { points: Point[]; duration: number }) {
  const x = extent(points.map((p) => p.x)),
    y = extent(points.map((p) => p.y))
  return (
    <div className="data-scatter">
      <span>{format(y.max)}</span>
      <div className="scatter-paper">
        {points.map((p) => (
          <motion.span
            key={p.row}
            title={'Row ' + p.row + ' · ' + p.x + ', ' + p.y}
            initial={false}
            animate={{
              left: x.scale(p.x) * 100 + '%',
              bottom: y.scale(p.y) * 100 + '%',
            }}
            transition={{ duration }}
          />
        ))}
      </div>
      <span>{format(y.min)}</span>
      <div>
        <span>{format(x.min)}</span>
        <span>{format(x.max)}</span>
      </div>
    </div>
  )
}
export default function DataPlot({ plot }: { plot: Plot }) {
  const reduce = useReducedMotion()
  const duration = reduce ? 0 : 0.26
  const { spec, bars, points } = plot
  if (!bars.length && !points.length)
    return (
      <p className="proj-empty">
        No complete rows for this chart. Try another column or clear the
        filters.
      </p>
    )
  const dist = spec.kind === 'histogram'
  const scale = bars.length
    ? extent(
        bars.map((b) => b.value),
        true,
      ).scale
    : () => 0
  const zero = scale(0) * 100
  return (
    <figure>
      <h3>{plot.title}</h3>
      {spec.kind === 'scatter' ? (
        <div
          role="img"
          aria-label={
            plot.title +
            '. ' +
            plot.caption +
            '. ' +
            points
              .slice(0, 12)
              .map((p) => p.x + ', ' + p.y)
              .join('. ')
          }
        >
          <Scatter points={points} duration={duration} />
        </div>
      ) : dist ? (
        <div className="data-histogram">
          <div className="hist-bars">
            {bars.map(({ label, value }) => (
              <div
                className="hist-slot"
                key={label}
                title={label + ' · ' + value + ' rows'}
              >
                <motion.div
                  initial={false}
                  className="hist-bin"
                  animate={{ height: scale(value) * 100 + '%' }}
                  transition={{ duration }}
                >
                  <span>{value}</span>
                </motion.div>
              </div>
            ))}
          </div>
          <div className="hist-range">
            <span>{bars[0].label.split(' to ')[0]}</span>
            {bars.length > 1 && (
              <span>{bars[bars.length - 1].label.split(' to ').at(-1)}</span>
            )}
          </div>
          <details>
            <summary>Interval counts</summary>
            {bars.map(({ label, value }) => (
              <div key={label}>
                {label} · {value} {value === 1 ? 'row' : 'rows'}
              </div>
            ))}
          </details>
        </div>
      ) : (
        <div className="data-bars">
          {bars.map(({ label, value }) => {
            const pct = scale(value) * 100
            return (
              <div
                className="data-bar"
                key={label}
                title={label + ' · ' + value}
              >
                <span>{label}</span>
                <div>
                  <motion.i
                    initial={false}
                    animate={{
                      left: Math.min(pct, zero) + '%',
                      width: Math.abs(pct - zero) + '%',
                    }}
                    transition={{ duration }}
                    className={value < 0 ? 'negative' : ''}
                  />
                  {zero > 0 && zero < 100 && <b style={{ left: zero + '%' }} />}
                </div>
                <strong>{format(value)}</strong>
              </div>
            )
          })}
        </div>
      )}
      <figcaption>{plot.caption}</figcaption>
      {dist && (
        <span className="sr-only">Each interval includes its left edge.</span>
      )}
    </figure>
  )
}
