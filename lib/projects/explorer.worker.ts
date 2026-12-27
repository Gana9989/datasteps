import { readFile } from './csv'
import { analyze, numericColumns } from './analyze'
import type { ChartSpec, Job, Reply, Table } from './types'
let table: Table | undefined
let numeric: boolean[] = []
let sourceSerial = 0
let initialChart: ChartSpec | undefined
self.onmessage = async ({
  data: { serial, source, options },
}: MessageEvent<Job>) => {
  const reply: Reply = { serial }
  try {
    if (source) {
      sourceSerial = serial
      const next = 'file' in source ? await readFile(source.file) : source.table
      if (serial !== sourceSerial) return
      numeric = numericColumns(next)
      table = next
      initialChart = undefined
    }
    if (!table) throw Error('Choose a data source first.')
    reply.report = analyze(
      table,
      { ...options, chart: options.chart ?? initialChart },
      numeric,
    )
    initialChart ??= reply.report.plot.spec
  } catch (e) {
    reply.error =
      e instanceof Error ? e.message : 'Could not read this dataset.'
  }
  self.postMessage(reply)
}
