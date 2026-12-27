export type Cell = string | number | null
export type Table = { columns: string[]; rows: Cell[][] }
export type Kind = 'count' | 'sum' | 'mean' | 'histogram' | 'scatter'
export type ChartSpec = { kind: Kind; x: string; y: string }
export type Task = {
  title: string
  prompt: string
  starter: string
  hint: string
  targets: [number, number]
}
export type Project = {
  id: string
  short: string
  title: string
  problem: string
  description: string
  chart: ChartSpec
  insight: string
  tasks: Task[]
  table: Table
}
export type ProjectSpec = {
  module: 'projects'
  cases: (Table & { target: number })[]
}
export function exercise(p: Project, index: number): ProjectSpec {
  const [first, second] = p.tasks[index].targets
  return {
    module: 'projects',
    cases: [
      { ...p.table, target: first },
      {
        columns: p.table.columns,
        rows: p.table.rows.filter((_, i) => i % 11 !== 3),
        target: second,
      },
    ],
  }
}
export const keyFor = (id: string) => 'project:' + id
export const cursor = 'datasteps:projects:current'
export const limits = {
  bytes: 2 * 1024 * 1024,
  rows: 10000,
  columns: 60,
  cells: 200000,
  field: 4096,
}
export const pageSize = 8
export const limitText =
  'UTF-8 CSV · 2 MiB · 10,000 rows · 60 columns · 200,000 cells'
export type Filter = {
  column: string
  op: 'contains' | 'equals' | 'gte' | 'lte' | 'missing' | 'present'
  value: string
}
export type Options = {
  filters: Filter[]
  sort?: { name: string; ascending: boolean }
  page: number
  chart?: ChartSpec
}
export type Source = { file: File } | { table: Table }
export type Job = { serial: number; source?: Source; options: Options }
export type Bar = { label: string; value: number }
export type Point = { x: number; y: number; row: number }
export type Profile = {
  name: string
  numeric: boolean
  missing: number
  distinct: number
  min?: number
  max?: number
  mean?: number
  median?: number
  sum?: number
  sd?: number
}
export type Plot = {
  spec: ChartSpec
  title: string
  caption: string
  bars: Bar[]
  points: Point[]
}
export type Report = {
  total: number
  count: number
  missing: number
  profiles: Profile[]
  page: number
  rows: { id: number; cells: Cell[] }[]
  plot: Plot
}
export type Reply = { serial: number; report?: Report; error?: string }
