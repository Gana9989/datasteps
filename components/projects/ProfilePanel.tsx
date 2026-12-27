import { useState } from 'react'
import { ChartNoAxesColumn, FileUp, LockKeyhole } from 'lucide-react'
import type { Report } from '@/lib/projects/types'
import { limitText } from '@/lib/projects/types'
import { format } from '../charts/DataPlot'
type Props = {
  report?: Report
  upload: () => void
  local: boolean
  clear: () => void
  onDrop: (file: File) => void
}
export default function ProfilePanel({
  report: r,
  upload,
  local,
  clear,
  onDrop,
}: Props) {
  const [name, setName] = useState('')
  const [over, setOver] = useState(false)
  const p =
    r?.profiles.find((v) => v.name === name) ??
    r?.profiles.find((v) => v.numeric) ??
    r?.profiles[0]
  return (
    <aside id="lab-rail" className="right proj-guide" aria-label="Explore data">
      <section className={'panel import-box' + (over ? ' file-over' : '')}>
        <div className="proj-kicker">
          <LockKeyhole size={16} />
          On this device
        </div>
        <h2>{local ? 'Explore your CSV' : 'Bring your own data'}</h2>
        <p>
          Drop a CSV on the button or choose a file. It stays in this tab and
          clears on reload.
        </p>
        <button
          type="button"
          onClick={upload}
          onDragOver={(e) => {
            e.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setOver(false)
            const file = e.dataTransfer.files[0]
            if (file) onDrop(file)
          }}
          className="primary wide-btn"
        >
          <FileUp />
          {local ? 'Choose another CSV' : 'Choose CSV'}
        </button>
        {local && (
          <button type="button" onClick={clear} className="proj-link">
            Remove file and use sample
          </button>
        )}
        <small>{limitText}</small>
      </section>
      {r && p && (
        <section className="panel column-info">
          <div className="proj-kicker">
            <ChartNoAxesColumn size={17} />
            Column statistics
          </div>
          <select
            aria-label="Inspect column"
            value={p.name}
            onChange={(e) => setName(e.target.value)}
          >
            {r.profiles.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name} · {v.missing} missing
              </option>
            ))}
          </select>
          <dl>
            {[
              ['Type', p.numeric ? 'Number' : 'Text'],
              ['Present', r.count - p.missing],
              ['Missing', p.missing],
              ['Distinct', p.distinct],
              ...(p.numeric
                ? [
                    ['Mean', format(p.mean)],
                    ['Median', format(p.median)],
                    ['Minimum', format(p.min)],
                    ['Maximum', format(p.max)],
                    ['Sum', format(p.sum)],
                    ['Std. dev.', format(p.sd)],
                  ]
                : []),
            ].map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <small>
            Statistics use the filtered rows. Blanks, NA, N/A and null count as
            missing. Standard deviation uses the population formula.
          </small>
        </section>
      )}
      {r && (
        <section className="panel column-info">
          <h3>Missing values</h3>
          {r.missing ? (
            r.profiles
              .filter((v) => v.missing)
              .map((v) => (
                <button
                  type="button"
                  className="missing-row"
                  key={v.name}
                  onClick={() => setName(v.name)}
                >
                  <span>{v.name}</span>
                  <b>
                    {v.missing} / {r.count}
                  </b>
                </button>
              ))
          ) : (
            <p>
              {r.count
                ? 'No missing values in these rows.'
                : 'No rows to inspect.'}
            </p>
          )}
        </section>
      )}
    </aside>
  )
}
