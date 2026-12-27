import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

export type Datum = {
  name: string
  value: number
  highlight?: boolean
  muted?: boolean
  selected?: boolean
}
type Point = Datum & { x: number }
type Geometry = {
  width: number
  height: number
  left: number
  right: number
  top: number
  bottom: number
  duration: number
}
const ticks = [0, 25, 50, 75, 100]
const series = (n: number) => Array.from({ length: n }, (_, i) => i)
const text = (value: number) => String(+value.toFixed(2))
const hue = (d: Datum) =>
  d.highlight
    ? 'var(--plot-hot)'
    : d.muted
      ? 'var(--plot-muted)'
      : 'var(--plot-fill)'

// Shared SVG frame. Resize observers keep tick labels legible when a panel changes width.
function Frame({
  label,
  children,
}: {
  label: string
  children: (g: Geometry) => ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(560)
  const reduce = useReducedMotion()
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(248, Math.floor(entry.contentRect.width))),
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  const height = Math.min(304, Math.max(222, width * 0.46))
  const box = {
    width,
    height,
    left: 35,
    right: width - 13,
    top: 28,
    bottom: height - 32,
    duration: reduce ? 0 : 0.26,
  }
  return (
    <div className="plot-frame" ref={ref}>
      <svg
        role="img"
        aria-label={label}
        viewBox={'0 0 ' + width + ' ' + height}
      >
        <title>{label}</title>
        <g key={width}>{children(box)}</g>
      </svg>
    </div>
  )
}
function Grid({
  g,
  max = 100,
  percent = false,
}: {
  g: Geometry
  max?: number
  percent?: boolean
}) {
  const steps = max === 100 ? 4 : Math.min(4, max)
  const labels = Array.from(
    new Set(series(steps + 1).map((i) => Math.round((i * max) / steps))),
  )
  return (
    <g>
      {labels.map((v) => {
        const y = g.bottom - ((g.bottom - g.top) * v) / max
        return (
          <g key={v}>
            <line
              className="plot-line"
              x1={g.left}
              x2={g.right}
              y1={y}
              y2={y}
            />
            <text x={g.left - 8} y={y + 4} textAnchor="end">
              {v}
              {percent ? '%' : ''}
            </text>
          </g>
        )
      })}
    </g>
  )
}
export function ColumnPlot({
  data,
  rule,
  band,
  description,
}: {
  data: Datum[]
  rule?: number
  band?: number
  description: string
}) {
  return (
    <Frame label={description}>
      {(g) => {
        const y = (v: number) => g.bottom - (v / 100) * (g.bottom - g.top)
        const span = (g.right - g.left) / data.length
        const w = Math.min(span * 0.64, 50)
        const compact = span < 30
        return (
          <>
            <Grid g={g} />
            {band !== undefined && rule !== undefined && (
              <rect
                x={g.left}
                width={g.right - g.left}
                y={y(Math.min(100, rule + band))}
                height={
                  y(Math.max(0, rule - band)) - y(Math.min(100, rule + band))
                }
                fill="var(--plot-haze)"
              />
            )}
            {data.map((d, i) => {
              const x = g.left + span * (i + 0.5)
              const v = y(d.value)
              return (
                <g key={d.name}>
                  <title>{d.name + ' · ' + d.value}</title>
                  <motion.rect
                    initial={false}
                    x={x - w / 2}
                    width={w}
                    rx={Math.min(w * 0.2, 7)}
                    fill={hue(d)}
                    animate={{ y: v, height: g.bottom - v }}
                    transition={{ duration: g.duration }}
                  />
                  {d.selected && (
                    <rect
                      x={x - w / 2 - 3}
                      y={v - 3}
                      width={w + 6}
                      height={g.bottom - v + 6}
                      rx={9}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={2}
                    />
                  )}
                  <text
                    x={x}
                    y={g.bottom + 22}
                    textAnchor="middle"
                    style={span < 18 ? { fontSize: 9 } : undefined}
                    className={d.selected ? 'plot-selected' : ''}
                  >
                    {compact
                      ? d.name.slice(0, data.length > 9 ? 2 : 1)
                      : d.name}
                  </text>
                </g>
              )
            })}
            {rule !== undefined && (
              <g>
                <motion.line
                  initial={false}
                  x1={g.left}
                  x2={g.right}
                  animate={{ y1: y(rule), y2: y(rule) }}
                  transition={{ duration: g.duration }}
                  stroke="var(--plot-rule)"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
                <circle
                  cx={g.right}
                  cy={y(rule)}
                  r="4"
                  fill="var(--plot-rule)"
                />
              </g>
            )}
            {!compact &&
              data.map((d, i) => (
                <text
                  key={d.name}
                  x={g.left + span * (i + 0.5)}
                  y={y(d.value) - 9}
                  textAnchor="middle"
                  className="plot-number"
                >
                  {d.value}
                </text>
              ))}
          </>
        )
      }}
    </Frame>
  )
}
export function Histogram({
  values,
  tail,
  description,
}: {
  values: number[]
  tail?: number
  description: string
}) {
  const discrete = tail !== undefined
  return (
    <Frame label={description}>
      {(g) => {
        const ceiling = discrete
          ? Math.ceil(100 * Math.max(...values))
          : Math.max(1, ...values)
        const w = (g.right - g.left) / values.length
        const bars = values.map((value, i) => ({
          value,
          x: g.left + w * i,
          from: (100 * i) / values.length,
        }))
        return (
          <>
            <Grid g={g} max={ceiling} percent={discrete} />
            {bars.map(({ value, x, from }, i) => {
              const h =
                (((discrete ? 100 : 1) * value) / ceiling) * (g.bottom - g.top)
              const label = discrete ? i : text(from)
              return (
                <g key={x}>
                  <title>
                    {discrete
                      ? i + ' passes · ' + text(value * 100) + '%'
                      : text(from) +
                        ' to ' +
                        text(from + 100 / values.length) +
                        ' · ' +
                        value +
                        ' students'}
                  </title>
                  <motion.rect
                    initial={false}
                    animate={{ height: h, y: g.bottom - h }}
                    transition={{ duration: g.duration }}
                    x={x + 1}
                    width={w - 2}
                    rx={3}
                    fill={
                      discrete && i >= tail
                        ? 'var(--plot-rule)'
                        : 'var(--plot-fill)'
                    }
                  />
                  {!discrete && (
                    <text
                      className="plot-number"
                      x={x + w / 2}
                      y={g.bottom - h - 8}
                      textAnchor="middle"
                    >
                      {value}
                    </text>
                  )}
                  {(discrete ||
                    w >= 38 ||
                    (!(i % 2) && i < bars.length - 1)) && (
                    <text
                      x={x + (discrete ? w / 2 : 0)}
                      y={g.bottom + 20}
                      textAnchor="middle"
                    >
                      {w < 45 && !discrete ? Math.round(from) : label}
                    </text>
                  )}
                </g>
              )
            })}
            {!discrete && (
              <text x={g.right} y={g.bottom + 20} textAnchor="middle">
                100
              </text>
            )}
          </>
        )
      }}
    </Frame>
  )
}
export function BoxPlot({
  data,
  q1,
  q3,
  median,
  whiskers,
  description,
}: {
  data: Datum[]
  q1: number
  q3: number
  median: number
  whiskers: number[]
  description: string
}) {
  return (
    <Frame label={description}>
      {(g) => {
        const start = 15,
          end = g.width - 15
        const x = (v: number) => start + (v / 100) * (end - start)
        const y = g.height * 0.34
        const [lo, hi] = whiskers
        const levels: number[] = []
        return (
          <>
            {ticks.map((t) => (
              <g key={t}>
                <line
                  className="plot-line"
                  x1={x(t)}
                  x2={x(t)}
                  y1={g.top}
                  y2={g.bottom}
                />
                <text x={x(t)} y={g.bottom + 21} textAnchor="middle">
                  {t}
                </text>
              </g>
            ))}
            <g stroke="var(--accent)" strokeWidth={2.4}>
              <line x1={x(lo)} x2={x(hi)} y1={y} y2={y} />
              <path
                d={
                  'M' +
                  x(lo) +
                  ' ' +
                  (y - 14) +
                  'v28 M' +
                  x(hi) +
                  ' ' +
                  (y - 14) +
                  'v28'
                }
              />
              <motion.rect
                initial={false}
                animate={{ x: x(q1), width: x(q3) - x(q1) }}
                transition={{ duration: g.duration }}
                y={y - 24}
                height={48}
                rx="5"
                fill="var(--plot-light)"
              />
              <line
                stroke="var(--plot-rule)"
                x1={x(median)}
                x2={x(median)}
                y1={y - 24}
                y2={y + 24}
                strokeWidth={4}
              />
            </g>
            <text
              className="plot-number"
              x={Math.min(end - 40, Math.max(56, x(median)))}
              y={y - 36}
              textAnchor="middle"
            >
              Median {text(median)}
            </text>
            {data.map((d) => {
              let level = 0
              while (
                levels[level] !== undefined &&
                x(d.value) - levels[level] < 14
              )
                level++
              levels[level] = x(d.value)
              const cy =
                g.bottom -
                10 -
                level *
                  Math.min(
                    14,
                    (g.bottom - y - 53) / Math.max(1, data.length - 1),
                  )
              return (
                <motion.circle
                  key={d.name}
                  initial={false}
                  animate={{ cx: x(d.value), cy }}
                  transition={{ duration: g.duration }}
                  fill={hue(d)}
                  r={d.selected ? 7 : 5.5}
                  stroke={d.selected ? 'var(--ink)' : 'var(--panel)'}
                  strokeWidth={1.6}
                >
                  <title>
                    {d.name +
                      ' · ' +
                      d.value +
                      (d.highlight ? ' · outlier' : '')}
                  </title>
                </motion.circle>
              )
            })}
          </>
        )
      }}
    </Frame>
  )
}
export function ScatterPlot({
  points,
  xMean,
  mean,
  slope,
  description,
}: {
  points: Point[]
  xMean: number
  mean: number
  slope: number | null
  description: string
}) {
  return (
    <Frame label={description}>
      {(g) => {
        const x = (h: number) => g.left + (h / 12) * (g.right - g.left)
        const y = (v: number) => g.bottom - (v / 100) * (g.bottom - g.top)
        const at = (h: number) => mean + (h - xMean) * (slope ?? 0)
        const left = slope
          ? Math.max(0, xMean + ((slope > 0 ? 0 : 100) - mean) / slope)
          : 0
        const right = slope
          ? Math.min(12, xMean + ((slope > 0 ? 100 : 0) - mean) / slope)
          : 12
        return (
          <>
            <Grid g={g} />
            {[0, 2, 4, 6, 8, 10, 12].map((t) => (
              <text key={t} x={x(t)} y={g.bottom + 22} textAnchor="middle">
                {t}
              </text>
            ))}
            <g stroke="var(--second)" strokeDasharray="4 4">
              <line x1={x(xMean)} x2={x(xMean)} y1={g.top} y2={g.bottom} />
              <line x1={g.left} x2={g.right} y1={y(mean)} y2={y(mean)} />
            </g>
            {slope !== null && (
              <line
                stroke="var(--plot-rule)"
                strokeWidth={2.5}
                x1={x(left)}
                x2={x(right)}
                y1={y(at(left))}
                y2={y(at(right))}
              />
            )}
            {points
              .slice()
              .sort((a, b) => Number(!!a.selected) - Number(!!b.selected))
              .map((p) => (
                <motion.circle
                  key={p.name}
                  initial={false}
                  animate={{ cx: x(p.x), cy: y(p.value) }}
                  transition={{ duration: g.duration }}
                  r={p.selected ? 8 : 6}
                  fill={hue(p)}
                  stroke={p.selected ? 'var(--ink)' : 'var(--panel)'}
                  strokeWidth={2}
                >
                  <title>
                    {p.name + ' · ' + p.x + ' h · ' + p.value + ' points'}
                  </title>
                </motion.circle>
              ))}
          </>
        )
      }}
    </Frame>
  )
}
