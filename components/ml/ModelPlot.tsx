import { motion, useReducedMotion } from 'framer-motion'
import { useId } from 'react'
import type { Report } from '@/lib/ml/compute'

export const letter = (i: number) => String.fromCharCode(65 + i)
export type Cell = 'tn' | 'tp' | 'fp' | 'fn'
export function cellOf(actual: number, predicted: number): Cell {
  return actual === 1
    ? predicted === 1
      ? 'tp'
      : 'fn'
    : predicted === 1
      ? 'fp'
      : 'tn'
}
const color = (i: number) => 'var(--class-' + i + ')'
const w = 440,
  h = 202
const mapX = (x: number) => (x * w) / 12
type Props = {
  r: Report
  selected?: Cell
  place?: (hours: number, attendance: number) => void
}
export default function ModelPlot({ r, selected, place }: Props) {
  const clip = useId()
  const transition = { duration: useReducedMotion() ? 0 : 0.22 }
  const line = r.line
  const cluster = !!r.cluster
  const queryY = line ? r.prediction : r.query.y
  const low = line ? Math.min(0, Math.floor(queryY / 20) * 20) : 60
  const high = line ? Math.max(110, Math.ceil(queryY / 20) * 20) : 100
  const mapY = (y: number) => (h * (high - y)) / (high - low)
  const x = mapX(r.query.x),
    y = mapY(queryY)
  const misses = (r.score?.fp ?? 0) + (r.score?.fn ?? 0)
  const summary = line
    ? 'Hours and math marks with a fitted line'
    : cluster
      ? 'Study habits in ' + r.centers.length + ' clusters'
      : 'Class predictions by study hours and attendance. ' +
        r.test +
        ' test students, ' +
        misses +
        (misses === 1 ? ' mistake.' : ' mistakes.')
  const dots = [...r.dots].sort((a, b) => Number(a.test) - Number(b.test))
  const plot = (
    <svg
      viewBox="0 0 500 268"
      role="img"
      aria-label={summary}
      className="ml-map"
    >
      <title>{summary}</title>
      <defs>
        <clipPath id={clip}>
          <rect width={w} height={h} />
        </clipPath>
      </defs>
      <g transform="translate(43 28)">
        <text y={-12} x={-25}>
          {line ? 'Math mark' : 'Attendance (%)'}
        </text>
        <text y={-12} x={w} textAnchor="end">
          {cluster ? '48 students' : r.train + ' train  ·  ' + r.test + ' test'}
        </text>
        <svg
          width={w}
          height={h}
          aria-hidden="true"
          viewBox="0 0 96 64"
          preserveAspectRatio="none"
        >
          {r.field.map((d, i) => (
            <path
              key={letter(i)}
              d={d}
              shapeRendering="crispEdges"
              fill={color(i)}
              opacity=".14"
            />
          ))}
        </svg>
        {(line
          ? Array.from(
              { length: Math.floor((high - low) / 20) + 1 },
              (_, i) => low + i * 20,
            )
          : [60, 70, 80, 90, 100]
        ).map((v) => (
          <g key={v}>
            <line x2={w} y1={mapY(v)} y2={mapY(v)} className="plot-line" />
            <text x={-9} y={mapY(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {[0, 2, 4, 6, 8, 10, 12].map((v) => (
          <g key={v}>
            <line x1={mapX(v)} x2={mapX(v)} y2={h} className="plot-line" />
            <text x={mapX(v)} y={h + 16} textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        <text x={w / 2} y={h + 35} textAnchor="middle">
          Study hours
        </text>
        {line && (
          <g clipPath={'url(#' + clip + ')'}>
            {r.dots.map((p) => (
              <line
                key={p.name}
                x1={mapX(p.x)}
                x2={mapX(p.x)}
                y1={mapY(p.mark)}
                y2={mapY(p.prediction)}
                stroke="var(--second)"
                strokeDasharray="3 2"
                opacity=".5"
              />
            ))}
            <motion.line
              initial={false}
              transition={transition}
              animate={{
                y1: mapY(line.intercept),
                y2: mapY(line.slope * 12 + line.intercept),
              }}
              x1={0}
              x2={w}
              stroke="var(--accent)"
              strokeWidth="2.5"
            />
          </g>
        )}
        {place && (
          <path
            d={'M' + x + ' ' + h + 'V' + y + 'H0'}
            fill="none"
            stroke="var(--ink)"
            strokeDasharray="4 4"
            opacity=".55"
          />
        )}
        {dots.map((p) => {
          const mismatch = !!r.score && p.test && p.label !== p.prediction
          const muted =
            selected && (!p.test || cellOf(p.label, p.prediction) !== selected)
          const fill = line
            ? color(p.test ? 1 : 0)
            : color(cluster ? p.prediction : p.label)
          const label =
            p.name +
            ' · ' +
            p.x +
            ' h · ' +
            p.y +
            '% attendance' +
            (cluster
              ? ' · group ' + letter(p.prediction)
              : ' · math ' +
                p.mark +
                ' · ' +
                (p.test ? 'test' : 'train') +
                ' · predicts ' +
                (line
                  ? p.prediction.toFixed(1)
                  : p.prediction
                    ? '70+'
                    : 'below 70'))
          return (
            <g
              key={p.name}
              transform={
                'translate(' + mapX(p.x) + ' ' + mapY(line ? p.mark : p.y) + ')'
              }
              opacity={muted ? 0.12 : 1}
            >
              <title>{label}</title>
              {p.neighbor && (
                <line
                  x2={x - mapX(p.x)}
                  y2={y - mapY(p.y)}
                  stroke="var(--accent)"
                  strokeWidth="1.7"
                  strokeDasharray="3 2"
                />
              )}
              {mismatch && (
                <circle
                  r={8.8}
                  stroke="var(--miss)"
                  strokeWidth="1.8"
                  fill="none"
                />
              )}
              {p.test ? (
                <rect
                  x={-5}
                  y={-5}
                  width={10}
                  height={10}
                  rx="1.5"
                  stroke="var(--panel)"
                  strokeWidth="1.4"
                  fill={fill}
                />
              ) : (
                <circle
                  r={p.neighbor ? 6.5 : 4.8}
                  fill={fill}
                  stroke={p.neighbor ? 'var(--ink)' : 'var(--panel)'}
                  strokeWidth="1.3"
                />
              )}
            </g>
          )
        })}
        {r.centers.map((c, i) => (
          <g key={letter(i)}>
            <motion.circle
              initial={false}
              animate={{ cx: mapX(c.x), cy: mapY(c.y) }}
              transition={transition}
              r={10}
              stroke="var(--ink)"
              strokeWidth="2"
              fill="var(--panel)"
            />
            <text
              className="ml-letter"
              textAnchor="middle"
              x={mapX(c.x)}
              y={mapY(c.y) + 4}
            >
              {letter(i)}
            </text>
          </g>
        ))}
        {place && (
          <motion.circle
            initial={false}
            animate={{ cx: x, cy: y }}
            transition={transition}
            r={7.5}
            stroke="var(--panel)"
            strokeWidth="2.5"
            fill="var(--ink)"
          />
        )}
      </g>
    </svg>
  )
  return (
    <>
      {place ? (
        <button
          type="button"
          className="ml-place"
          aria-label={
            summary + ' Click to place your student, or press Enter to center.'
          }
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            if (e.detail === 0) {
              place(6, 80)
              return
            }
            const xp = ((e.clientX - rect.left) * 500) / rect.width - 43
            const yp = ((e.clientY - rect.top) * 268) / rect.height - 28
            if (xp >= 0 && xp <= w && yp >= 0 && yp <= h)
              place(
                Math.round((xp * 24) / w) / 2,
                Math.round(100 - (yp * 40) / h),
              )
          }}
        >
          {plot}
        </button>
      ) : (
        plot
      )}
      <div className="ml-key">
        {line ? (
          <>
            <span style={{ color: color(0) }}>● Train</span>
            <span style={{ color: color(1) }}>■ Test</span>
          </>
        ) : cluster ? (
          r.sizes.map((n, i) => (
            <span key={letter(i)} style={{ color: color(i) }}>
              ● {letter(i)} · {n}
            </span>
          ))
        ) : (
          <>
            <span style={{ color: color(0) }}>● Below 70</span>
            <span style={{ color: color(1) }}>● 70+</span>
            <span>■ Test</span>
            <span style={{ color: 'var(--miss)' }}>◯ Miss</span>
          </>
        )}
        {place && <span>⬤ Your student</span>}
      </div>
    </>
  )
}
