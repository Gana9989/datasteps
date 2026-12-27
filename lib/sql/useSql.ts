import { useCallback, useEffect, useRef, useState } from 'react'
import type { Request, Response } from './types'

export function useSql() {
  const worker = useRef<Worker | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const stop = useCallback(() => {
    clearTimeout(timer.current)
    worker.current?.terminate()
    worker.current = null
    pending.current = false
    setBusy(false)
  }, [])
  useEffect(() => stop, [stop])
  const cancelPending = useCallback(() => {
    if (pending.current) stop()
  }, [stop])
  const run = useCallback(
    (request: Request, finish: (response: Response) => void) => {
      if (pending.current) stop()
      const fail = (error: string) => {
        stop()
        finish({ error })
      }
      try {
        const w = worker.current ?? new Worker('/workers/sql.js')
        worker.current = w
        pending.current = true
        setBusy(true)
        timer.current = setTimeout(
          () =>
            fail(
              'SQLite took too long to load. Check the connection and run again.',
            ),
          20000,
        )
        w.onerror = () => {
          if (w === worker.current)
            fail('SQLite could not load. Check your connection and run again.')
        }
        w.onmessage = ({ data }) => {
          if (w !== worker.current) return
          clearTimeout(timer.current)
          if (data.executing) {
            timer.current = setTimeout(
              () =>
                fail(
                  'Stopped after 3 seconds. Try fewer joins or limit the rows.',
                ),
              3000,
            )
            return
          }
          if (data.fatal) {
            fail(data.error)
            return
          }
          pending.current = false
          setBusy(false)
          finish(data)
        }
        w.postMessage(request)
      } catch {
        fail(
          'This browser could not start the SQLite worker. Reload and try again.',
        )
      }
    },
    [stop],
  )
  return { run, stop, cancelPending, busy }
}
