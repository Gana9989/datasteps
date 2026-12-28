import { useEffect, useRef, useState } from 'react'
export function useCalculation<Input, Output>(
  topic: string,
  data: Input,
  create: (retry: number) => Worker,
  delay = 0,
) {
  const [last, setLast] = useState<{ input: Input; value: Output }>()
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
    let dispatch: ReturnType<typeof setTimeout> | undefined
    try {
      const w = worker.current ?? create(retry)
      worker.current = w
      w.onerror = fail
      w.onmessage = ({ data: result }) => {
        if (!alive || serial !== result.serial || worker.current !== w) return
        clearTimeout(timer)
        if (result.error) setError(result.error)
        else setLast({ input: data, value: result.value })
      }
      // Coalesce slider events when recalculating thousands of nearest-neighbor votes.
      const submit = () => w.postMessage({ topic, data, serial })
      if (delay) dispatch = setTimeout(submit, delay)
      else submit()
    } catch {
      fail()
    }
    return () => {
      alive = false
      clearTimeout(dispatch)
      clearTimeout(timer)
    }
  }, [topic, data, retry, create, delay])
  return {
    error,
    restart: () => setRetry((n) => n + 1),
    last,
    pending: last?.input !== data,
  }
}
