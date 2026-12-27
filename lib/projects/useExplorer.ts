import { useEffect, useRef, useState } from 'react'
import type { ChartSpec, Job, Options, Reply, Source } from './types'

export function useExplorer(source: Source, chart?: ChartSpec) {
  const [options, setOptions] = useState<Options>({
    page: 0,
    filters: [],
    chart,
  })
  const [reply, setReply] = useState<Reply>()
  const [pending, setPending] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const worker = useRef<Worker | null>(null)
  const seq = useRef(0)
  useEffect(
    () => () => {
      worker.current?.terminate()
      worker.current = null
    },
    [],
  )
  useEffect(() => {
    const serial = ++seq.current
    let active = true
    setPending(true)
    function fail() {
      if (!active || serial !== seq.current) return
      worker.current?.terminate()
      worker.current = null
      setReply({
        serial,
        error: 'Data processing stopped. Retry or choose a smaller file.',
      })
      setPending(false)
    }
    const timeout = setTimeout(fail, 15000)
    try {
      const first = !worker.current
      const w =
        worker.current ??
        new Worker(new URL('./explorer.worker.ts', import.meta.url), {
          name: 'explorer-' + attempt,
        })
      worker.current = w
      w.onerror = fail
      w.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (!active || data.serial !== serial || w !== worker.current) return
        clearTimeout(timeout)
        setReply(data)
        setPending(false)
      }
      const job: Job = { serial, source: first ? source : undefined, options }
      w.postMessage(job)
    } catch {
      fail()
    }
    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [options, source, attempt])
  function retry() {
    worker.current?.terminate()
    worker.current = null
    setReply(undefined)
    setOptions({ page: 0, filters: [], chart })
    setAttempt((n) => n + 1)
  }
  return { options, setOptions, pending, reply, retry }
}
