import { limits, type Table } from './types'
const missing = /^(?:n\/?a|null)$/i
// Only unquoted separators on the header line participate in detection.
function delimiter(text: string) {
  const counts = new Map([
    [',', 0],
    [';', 0],
    ['\t', 0],
  ])
  let quoted = false
  for (const c of text) {
    if (c === '"') quoted = !quoted
    if (quoted) continue
    if (c === '\n' || c === '\r') break
    if (counts.has(c)) counts.set(c, (counts.get(c) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0][0]
}
export async function readFile(file: File) {
  if (!/\.csv$/i.test(file.name)) throw Error('Choose a file ending in .csv.')
  if (file.size > limits.bytes)
    throw Error('This file exceeds 2 MiB. Try a smaller CSV.')
  const bytes = await file.arrayBuffer()
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw Error('Save the file as UTF-8 CSV and try again.')
  }
  return parseCsv(text)
}
export function parseCsv(raw: string): Table {
  const text = raw.replace(/^\uFEFF/, '')
  if (text.includes('\0'))
    throw Error('Use a UTF-8 CSV without binary characters.')
  const sep = delimiter(text)
  const table: Table = { columns: [], rows: [] }
  let record: string[] = [],
    field = '',
    quoted = false,
    closed = false,
    started = false
  function endCell() {
    if (record.length >= limits.columns) throw Error('Use at most 60 columns.')
    record.push(field.trim())
    field = ''
    closed = false
  }
  function endRecord() {
    if (!started) return
    endCell()
    if (!table.columns.length) {
      if (
        record.some((name) => !name || name.length > 100) ||
        new Set(record).size !== record.length
      )
        throw Error(
          'Use unique, nonempty column names up to 100 characters each.',
        )
      table.columns = record
    } else {
      if (record.length !== table.columns.length)
        throw Error(
          'Record ' +
            (table.rows.length + 2) +
            ' has ' +
            record.length +
            ' fields. Expected ' +
            table.columns.length +
            '. Check separators and quotes.',
        )
      if (
        table.rows.length >= limits.rows ||
        (table.rows.length + 1) * record.length > limits.cells
      )
        throw Error('Use at most 10,000 rows and 200,000 data cells.')
      table.rows.push(
        record.map((s) => (s === '' || missing.test(s) ? null : s)),
      )
    }
    record = []
    started = false
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') field += c
      else if (text[i + 1] === '"') {
        field += '"'
        i++
      } else {
        quoted = false
        closed = true
      }
    } else if (c === '\r' || c === '\n') {
      endRecord()
      if (c === '\r' && text[i + 1] === '\n') i++
    } else {
      started = true
      if (c === sep) endCell()
      else if (closed) {
        if (c !== ' ' && c !== '\t')
          throw Error('Unexpected characters after a closing quote.')
      } else if (c === '"') {
        if (field.length)
          throw Error(
            'Quotes must start a field. Escape a quote inside a value by doubling it.',
          )
        quoted = true
      } else field += c
    }
    if (field.length > limits.field)
      throw Error('Shorten fields to 4,096 characters or fewer.')
  }
  if (quoted) throw Error('A quoted field has no closing quote.')
  endRecord()
  if (!table.rows.length)
    throw Error('Include a header and at least one data row.')
  return table
}
