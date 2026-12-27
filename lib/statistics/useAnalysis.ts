import { useEffect, useRef, useState } from 'react'
import type { Analysis } from './math'
import type { Topic, Dataset } from './types'

export function useAnalysis(topic: Topic, data: Dataset) {
  const [last, setLast] = useState<{ input: Dataset; value: Analysis }>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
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
    let alive = true
    setError('')
    const fail = () => {
      if (!alive) return
      worker.current?.terminate()
      worker.current = null
      setError('The calculation stopped. Check your connection and try again.')
    }
    const timer = setTimeout(fail, 12000)
    try {
      const w =
        worker.current ??
        new Worker(new URL('./compute.worker.ts', import.meta.url), {
          name: 'statistics-' + retry,
        })
      worker.current = w
      w.onerror = fail
      w.onmessage = ({ data: result }) => {
        if (!alive || serial !== result.serial || worker.current !== w) return
        clearTimeout(timer)
        if (result.error) setError(result.error)
        else setLast({ input: data, value: result.value })
      }
      w.postMessage({ topic, data, serial })
    } catch {
      fail()
    }
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [topic, data, retry])
  return {
    error,
    restart: () => setRetry((n) => n + 1),
    last,
    pending: last?.input !== data,
  }
}
