export type Value = string | number | null
export type Result = { columns: string[]; rows: Value[][] }
export type Table = Result & { name: string; types: string[]; extra: Value[] }
export type Database = {
  id: string
  title: string
  note: string
  tables: Table[]
}
export type Source = { table: string; alias?: string }
export type Link = number | number[] | null
export type Step = {
  title: string
  explanation: string
  code: string
  operation: string
  links: Link[][]
}
export type Challenge = {
  prompt: string
  starter: string
  hint: string
  ordered: boolean
  requires: string[]
  target: Result
  alternate: Result
}
export type SqlLesson = {
  id: string
  title: string
  group: string
  database: string
  sources: Source[]
  mysql: string
  mysqlExample?: string
  steps: Step[]
  challenge: Challenge
}
export type Response = {
  result?: Result
  passed?: boolean
  problem?: string
  error?: string
}
export type Request = { dataset: Database; code: string; challenge?: Challenge }
