import {
  pageSize,
  type Bar,
  type Cell,
  type ChartSpec,
  type Filter,
  type Options,
  type Plot,
  type Profile,
  type Report,
  type Table,
} from './types'
type Row = Report['rows'][number]
function isNumber(v: Cell) {
  if (v === null) return false
  if (
    typeof v === 'string' &&
    !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v)
  )
    return false
  const a = Math.abs(Number(v))
  return a <= 1e100 && (a >= 1e-100 || a === 0)
}
export function numericColumns(table: Table) {
  return table.columns.map(
    (_, i) =>
      table.rows.some((r) => r[i] !== null) &&
      table.rows.every((r) => r[i] === null || isNumber(r[i])),
  )
}
function profile(
  name: string,
  i: number,
  rows: Row[],
  numeric: boolean,
): Profile {
  const values = rows.map((r) => r.cells[i]).filter((v) => v !== null)
  const a = numeric ? values.map(Number).sort((a, b) => a - b) : []
  const stats: Profile = {
    name,
    numeric,
    missing: rows.length - values.length,
    distinct: new Set(numeric ? a : values).size,
  }
  if (!a.length) return stats
  const n = a.length,
    sum = a.reduce((s, v) => s + v, 0),
    mean = sum / n
  return {
    ...stats,
    min: a[0],
    max: a[n - 1],
    mean,
    sum,
    median: (a[Math.floor(n / 2)] + a[Math.floor((n - 1) / 2)]) / 2,
    sd: Math.sqrt(a.reduce((s, v) => s + (v - mean) ** 2, 0) / n),
  }
}
function matches(f: Filter, v: Cell) {
  if (f.op === 'missing') return v === null
  if (f.op === 'present') return v !== null
  if (v === null) return false
  if (f.op === 'gte') return Number(v) >= Number(f.value)
  if (f.op === 'lte') return Number(v) <= Number(f.value)
  const s = String(v).toLowerCase(),
    test = f.value.toLowerCase()
  return f.op === 'equals' ? s === test : s.includes(test)
}
const label = (n: number) => String(+n.toPrecision(5))
const quantity = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`
function plot(rows: Row[], profiles: Profile[], requested?: ChartSpec): Plot {
  const numeric = profiles.filter((p) => p.numeric)
  const names = profiles.map((p) => p.name)
  // Avoid defaulting to an identifier when a repeated category is available.
  const group = profiles.find(
    (p) =>
      !p.numeric &&
      p.distinct > 1 &&
      p.distinct <= 20 &&
      p.distinct < rows.length - p.missing,
  )
  const spec: ChartSpec = requested ?? {
    kind: group || !numeric.length ? 'count' : 'histogram',
    x:
      group?.name ??
      numeric[0]?.name ??
      profiles.find((p) => p.distinct > 0)?.name ??
      names[0],
    y: numeric[0]?.name ?? '',
  }
  const { kind, x, y } = spec,
    ix = names.indexOf(x),
    iy = names.indexOf(y)
  const bars: Bar[] = []
  const result: Plot = { spec, title: '', caption: '', bars, points: [] }
  const pairs = kind !== 'count' && kind !== 'histogram'
  if (
    ix < 0 ||
    (pairs && !profiles[iy]?.numeric) ||
    ((kind === 'scatter' || kind === 'histogram') && !profiles[ix].numeric)
  )
    throw Error('Choose valid chart columns.')
  const valid = rows.filter(
    (r) => r.cells[ix] !== null && (!pairs || r.cells[iy] !== null),
  )
  const skipped = rows.length - valid.length
  const note = skipped ? ` · ${quantity(skipped, 'incomplete row')} omitted` : ''
  if (kind === 'scatter') {
    result.title = y + ' vs ' + x
    const n = Math.min(500, valid.length)
    for (let i = 0; i < n; i++) {
      const row = valid[Math.floor((i * valid.length) / n)]
      result.points.push({
        x: Number(row.cells[ix]),
        y: Number(row.cells[iy]),
        row: row.id,
      })
    }
    result.caption = `${x} →   /   ${y} ↑   ·   ${n} of ${quantity(valid.length, 'pair')}${note}`
  } else if (kind === 'histogram') {
    result.title = 'Distribution of ' + x
    const { min, max } = profiles[ix]
    if (min !== undefined && max !== undefined) {
      const n =
        min === max ? 1 : Math.min(10, Math.ceil(Math.sqrt(valid.length)))
      const w = (max - min) / n
      const edge = (i: number) => (i === n ? max : min + w * i)
      const precise =
        n > 1 &&
        new Set(Array.from({ length: n + 1 }, (_, i) => label(edge(i)))).size <=
          n
      const mark = (i: number) => (precise ? String(edge(i)) : label(edge(i)))
      for (let i = 0; i < n; i++)
        bars.push({
          label: n === 1 ? label(min) : mark(i) + ' to ' + mark(i + 1),
          value: 0,
        })
      for (const row of valid)
        bars[
          w ? Math.min(n - 1, Math.floor((Number(row.cells[ix]) - min) / w)) : 0
        ].value++
    }
    result.caption =
      'Rows per interval · last interval includes the maximum' + note
  } else {
    result.title =
      (kind === 'count'
        ? 'Rows'
        : (kind === 'sum' ? 'Total ' : 'Average ') + y) +
      ' by ' +
      x
    const groups = new Map<string, { total: number; n: number }>()
    for (const { cells } of valid) {
      const key = String(cells[ix])
      const g = groups.get(key) ?? { total: 0, n: 0 }
      g.total += kind === 'count' ? 1 : Number(cells[iy])
      g.n++
      groups.set(key, g)
    }
    const sorted = Array.from(groups, ([label, g]) => ({
      label,
      value: kind === 'mean' ? g.total / g.n : g.total,
    })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
    bars.push(...sorted.slice(0, 10))
    result.caption =
      (sorted.length > 10
        ? 'Top 10 of ' + sorted.length + ' groups'
        : `${quantity(valid.length, 'row')} across ${quantity(sorted.length, 'group')}`) + note
  }
  return result
}
export function analyze(
  table: Table,
  options: Options,
  numeric = numericColumns(table),
): Report {
  const { columns, rows: source } = table
  const filters = options.filters.map((f) => ({
    ...f,
    index: columns.indexOf(f.column),
  }))
  const rows: Row[] = []
  for (let i = 0; i < source.length; i++)
    if (filters.every((f) => matches(f, source[i][f.index])))
      rows.push({ id: i + 1, cells: source[i] })
  const profiles = columns.map((name, i) => profile(name, i, rows, numeric[i]))
  const chart = plot(rows, profiles, options.chart)
  const sort = options.sort
  if (sort) {
    const i = columns.indexOf(sort.name)
    rows.sort((a, b) => {
      const v = a.cells[i],
        w = b.cells[i]
      if (v === null || w === null)
        return Number(v === null) - Number(w === null)
      return (
        (sort.ascending ? 1 : -1) *
        (numeric[i]
          ? Number(v) - Number(w)
          : String(v).localeCompare(String(w)))
      )
    })
  }
  const page = Math.max(
    0,
    Math.min(options.page, Math.ceil(rows.length / pageSize) - 1),
  )
  return {
    total: source.length,
    count: rows.length,
    profiles,
    page,
    missing: profiles.reduce((total, p) => total + p.missing, 0),
    rows: rows.slice(page * pageSize, (page + 1) * pageSize),
    plot: chart,
  }
}
