import { useMemo, type ReactNode } from 'react'
import {
  Database,
  Download,
  FileSpreadsheet,
  FileUp,
  RotateCcw,
} from 'lucide-react'
import type { Project, Table } from '@/lib/projects/types'
import { useExplorer } from '@/lib/projects/useExplorer'
import PanelDivider from '../PanelDivider'
import ProfilePanel from './ProfilePanel'
import { ChartPanel, Filters, TableView } from './Controls'

function download(table: Table, name: string) {
  // Only bundled, synthetic examples can be downloaded.
  const csv = [table.columns, ...table.rows]
    .map((row) =>
      row
        .map((value) =>
          value === null ? '' : '"' + String(value).replaceAll('"', '""') + '"',
        )
        .join(','),
    )
    .join('\r\n')
  const url = URL.createObjectURL(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
type Props = {
  p: Project
  file?: File
  guide?: ReactNode
  upload: () => void
  clear: () => void
  onDrop: (file: File) => void
  goExplore: () => void
}
export default function DatasetView({
  p,
  file,
  guide,
  upload,
  clear,
  onDrop,
  goExplore,
}: Props) {
  const source = useMemo(
    () => (file ? { file } : { table: p.table }),
    [p, file],
  )
  const { options, setOptions, pending, reply, retry } = useExplorer(
    source,
    file ? undefined : p.chart,
  )
  const r = reply?.report
  const controls = r ? { report: r, options, change: setOptions } : null
  return (
    <main id="learning-content" tabIndex={-1} className="lab-main">
      <section className="proj-data" aria-label="Dataset workspace">
        <div className="proj-heading">
          <h1>
            {guide ? <Database size={21} /> : <FileSpreadsheet size={22} />}
            {guide ? p.short : 'Data Explorer'}
          </h1>
          {guide ? (
            <button type="button" className="secondary" onClick={goExplore}>
              Explore data
            </button>
          ) : (
            <button type="button" className="secondary" onClick={upload}>
              <FileUp />
              Import CSV
            </button>
          )}
        </div>
        <div className="proj-content" aria-busy={pending}>
          <button
            className="proj-jump"
            type="button"
            onClick={() => {
              const rail = document.getElementById('lab-rail')
              rail?.scrollIntoView({ block: 'start' })
              rail
                ?.querySelector<HTMLElement>(
                  guide ? 'button[aria-current="step"]' : 'select',
                )
                ?.focus({ preventScroll: true })
            }}
          >
            {guide ? 'Skip to project tasks ↓' : 'Skip to column statistics ↓'}
          </button>
          <div className="proj-source">
            <div>
              <FileSpreadsheet size={17} />
              <strong title={file?.name ?? p.id + '.csv'}>
                {file?.name ?? p.id + '.csv'}
              </strong>
            </div>
            {!file && (
              <button
                type="button"
                className="icon-button"
                title="Download sample CSV"
                aria-label="Download sample CSV"
                onClick={() => download(p.table, p.id)}
              >
                <Download />
              </button>
            )}
            <span>{file ? 'Local file' : 'Sample'}</span>
            {r && (
              <button
                type="button"
                className="proj-reset"
                onClick={() =>
                  setOptions({
                    filters: [],
                    page: 0,
                    chart: file ? undefined : p.chart,
                  })
                }
              >
                <RotateCcw size={14} />
                Reset view
              </button>
            )}
          </div>
          {reply?.error ? (
            <div className="panel proj-error" role="alert">
              <h2>Couldn’t open this data</h2>
              <p>{reply.error}</p>
              <button className="secondary" type="button" onClick={retry}>
                Retry
              </button>
              {file && (
                <button type="button" className="secondary" onClick={clear}>
                  Use sample
                </button>
              )}
            </div>
          ) : r && controls ? (
            <>
              <div className="proj-summary" role="status">
                <div>
                  <span>Rows</span>
                  <strong>
                    {r.count.toLocaleString('en-US')}
                    {r.count !== r.total && <small> / {r.total}</small>}
                  </strong>
                </div>
                <div>
                  <span>Columns</span>
                  <strong>{r.profiles.length}</strong>
                </div>
                <div className={r.missing ? 'has-missing' : ''}>
                  <span>Missing cells</span>
                  <strong>{r.missing.toLocaleString('en-US')}</strong>
                </div>
              </div>
              <Filters {...controls} />
              <ChartPanel {...controls} />
              <TableView {...controls} />
            </>
          ) : (
            <p className="proj-empty" role="status">
              Reading data on your device…
            </p>
          )}
        </div>
      </section>
      <PanelDivider />
      {guide ?? (
        <ProfilePanel
          report={r}
          upload={upload}
          local={!!file}
          clear={clear}
          onDrop={onDrop}
        />
      )}
    </main>
  )
}
