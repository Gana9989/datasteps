import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  Plus,
  X,
} from 'lucide-react'
import {
  pageSize,
  type ChartSpec,
  type Filter,
  type Kind,
  type Options,
  type Profile,
  type Report,
} from '@/lib/projects/types'
import DataPlot from '../charts/DataPlot'
type ControlsProps = {
  report: Report
  options: Options
  change: (settings: Options) => void
}
const modes: Record<Kind, string> = {
  count: 'Row count',
  sum: 'Sum',
  mean: 'Mean',
  histogram: 'Histogram',
  scatter: 'Scatter plot',
}
const operators: Record<Filter['op'], string> = {
  contains: 'contains',
  equals: 'equals',
  gte: '≥',
  lte: '≤',
  missing: 'is missing',
  present: 'is present',
}
function Choices({ profiles }: { profiles: Profile[] }) {
  return (
    <>
      {profiles.map((p) => (
        <option key={p.name} value={p.name}>
          {p.name}
        </option>
      ))}
    </>
  )
}
export function ChartPanel({ report: r, options: o, change }: ControlsProps) {
  const { spec: s } = r.plot
  const numeric = r.profiles.filter((p) => p.numeric)
  const pair = s.kind === 'scatter' || s.kind === 'sum' || s.kind === 'mean'
  const types = (Object.keys(modes) as Kind[]).filter(
    (k) =>
      k === 'count' ||
      (numeric.length > 0 && (k !== 'scatter' || numeric.length > 1)),
  )
  function set(spec: ChartSpec) {
    if (
      (spec.kind === 'histogram' || spec.kind === 'scatter') &&
      !numeric.some((p) => p.name === spec.x)
    )
      spec.x = numeric[0]?.name
    if (
      !numeric.some((p) => p.name === spec.y) ||
      (spec.kind === 'scatter' && spec.x === spec.y)
    )
      spec.y =
        numeric.find((p) => p.name !== spec.x)?.name ?? numeric[0]?.name ?? ''
    change({ ...o, chart: spec })
  }
  return (
    <section className="panel proj-chart" aria-label="Create a chart">
      <div className="chart-select">
        <label>
          Chart
          <select
            value={s.kind}
            onChange={(e) => set({ ...s, kind: e.target.value as Kind })}
          >
            {types.map((k) => (
              <option key={k} value={k}>
                {modes[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {s.kind === 'scatter'
            ? 'X axis'
            : s.kind === 'histogram'
              ? 'Column'
              : 'Group by'}
          <select
            value={s.x}
            onChange={(e) => set({ ...s, x: e.target.value })}
          >
            <Choices
              profiles={
                s.kind === 'scatter' || s.kind === 'histogram'
                  ? numeric
                  : r.profiles
              }
            />
          </select>
        </label>
        {pair && (
          <label>
            {s.kind === 'scatter' ? 'Y axis' : 'Measure'}
            <select
              value={s.y}
              onChange={(e) => set({ ...s, y: e.target.value })}
            >
              <Choices
                profiles={
                  s.kind === 'scatter'
                    ? numeric.filter((p) => p.name !== s.x)
                    : numeric
                }
              />
            </select>
          </label>
        )}
      </div>
      <DataPlot plot={r.plot} />
    </section>
  )
}
export function Filters({ report: r, options: o, change }: ControlsProps) {
  const [open, setOpen] = useState(false)
  const [column, setColumn] = useState(r.profiles[0].name)
  const [op, setOp] = useState<Filter['op']>('contains')
  const [value, setValue] = useState('')
  const numeric = r.profiles.find((p) => p.name === column)?.numeric
  const noValue = op === 'missing' || op === 'present'
  const number = op === 'gte' || op === 'lte'
  function apply(filters: Filter[]) {
    change({ ...o, filters, page: 0 })
  }
  return (
    <div className="proj-filters">
      <div className="proj-tools">
        <button
          type="button"
          className="secondary"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <ListFilter />
          Filter
        </button>
        {o.filters.map((f, i) => (
          <button
            key={JSON.stringify(f)}
            className="filter-chip"
            title="Remove filter"
            type="button"
            onClick={() => apply(o.filters.filter((_, j) => j !== i))}
          >
            <span>
              {f.column} {operators[f.op]} {f.value}
            </span>
            <X size={14} />
          </button>
        ))}
        {o.filters.length > 0 && (
          <button type="button" className="proj-link" onClick={() => apply([])}>
            Clear filters
          </button>
        )}
      </div>
      {open && (
        <form
          className="proj-query"
          onSubmit={(e) => {
            e.preventDefault()
            const filter = { column, op, value: noValue ? '' : value.trim() }
            if (
              (!noValue && !filter.value) ||
              (number && !Number.isFinite(Number(filter.value)))
            )
              return
            if (
              !o.filters.some(
                (f) => JSON.stringify(f) === JSON.stringify(filter),
              )
            )
              apply([...o.filters, filter])
            setValue('')
            setOpen(false)
          }}
        >
          <select
            value={column}
            aria-label="Filter column"
            onChange={(e) => {
              setColumn(e.target.value)
              setOp('contains')
              setValue('')
            }}
          >
            <Choices profiles={r.profiles} />
          </select>
          <select
            value={op}
            aria-label="Filter condition"
            onChange={(e) => {
              setOp(e.target.value as Filter['op'])
              setValue('')
            }}
          >
            {(Object.keys(operators) as Filter['op'][])
              .filter((k) => numeric || !(k === 'gte' || k === 'lte'))
              .map((k) => (
                <option key={k} value={k}>
                  {operators[k]}
                </option>
              ))}
          </select>
          {!noValue && (
            <input
              type={number ? 'number' : 'text'}
              step={number ? 'any' : undefined}
              required
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={256}
              placeholder="Value"
              aria-label="Filter value"
            />
          )}
          <button
            className="primary"
            disabled={o.filters.length >= 8 || (!noValue && !value.trim())}
            type="submit"
          >
            <Plus />
            Apply
          </button>
          {o.filters.length >= 8 && (
            <span>Remove one of the eight filters before adding another.</span>
          )}
        </form>
      )}
    </div>
  )
}
export function TableView({ report: r, options: o, change }: ControlsProps) {
  function sort(name: string) {
    const old = o.sort?.name === name ? o.sort : undefined
    change({
      ...o,
      page: 0,
      sort: old && !old.ascending ? undefined : { name, ascending: !old },
    })
  }
  return (
    <section className="panel proj-table" aria-label="Data preview">
      <div className="proj-pages">
        <h3>Data preview</h3>
        <small>
          {r.count ? r.page * pageSize + 1 : 0}–
          {r.page * pageSize + r.rows.length} of {r.count}
        </small>
        <button
          type="button"
          className="icon-button"
          aria-label="Previous rows"
          disabled={r.page === 0}
          onClick={() => change({ ...o, page: r.page - 1 })}
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Next rows"
          disabled={(r.page + 1) * pageSize >= r.count}
          onClick={() => change({ ...o, page: r.page + 1 })}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="proj-overflow">
        <table aria-label="Dataset preview">
          <thead>
            <tr>
              <th scope="col">#</th>
              {r.profiles.map((p) => {
                const selected = o.sort?.name === p.name
                const Icon = selected
                  ? o.sort?.ascending
                    ? ArrowUp
                    : ArrowDown
                  : ArrowUpDown
                return (
                  <th
                    scope="col"
                    aria-sort={
                      !selected
                        ? 'none'
                        : o.sort?.ascending
                          ? 'ascending'
                          : 'descending'
                    }
                    key={p.name}
                  >
                    <button
                      type="button"
                      onClick={() => sort(p.name)}
                      title={p.name + ' · ' + (p.numeric ? 'number' : 'text')}
                    >
                      <span>{p.name}</span>
                      <Icon size={13} />
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {r.rows.map(({ id, cells }) => (
              <tr key={id}>
                <th scope="row">{id}</th>
                {r.profiles.map(({ name, numeric }, i) => (
                  <td key={name} className={numeric ? 'number' : ''}>
                    {cells[i] === null ? (
                      <em>Missing</em>
                    ) : String(cells[i]).length <= 20 &&
                      !String(cells[i]).includes('\n') ? (
                      cells[i]
                    ) : (
                      <details>
                        <summary title={String(cells[i])}>{cells[i]}</summary>
                        <p>{cells[i]}</p>
                      </details>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!r.count && (
        <p className="proj-empty">
          No rows match. Remove a filter to see more data.
        </p>
      )}
    </section>
  )
}
