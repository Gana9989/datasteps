import type { MLSpec } from '@/lib/ml/types'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PythonOutput, spec } from './lessons'
import type { StatisticsSpec } from './statistics/types'

import type { ProjectSpec } from './projects/types'

type Job = {
  code: string
  spec: ReturnType<typeof spec> | StatisticsSpec | ProjectSpec | MLSpec
  finish: (response: PythonOutput) => void
}
export function usePython() {
  const worker = useRef<Worker | null>(null)
  const ready = useRef(false)
  const job = useRef<Job | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadingPackages, setLoadingPackages] = useState(false)
  const [running, setRunning] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const start = useCallback(() => {
    clearTimeout(timer.current)
    worker.current?.terminate()
    ready.current = false
    setStatus('loading')
    setLoadingPackages(false)
    const w = new Worker('/workers/python.js')
    worker.current = w
    const finish = (response: PythonOutput) => {
      clearTimeout(timer.current)
      const last = job.current
      job.current = null
      setRunning(false)
      setLoadingPackages(false)
      last?.finish(response)
    }
    const fail = () => {
      if (worker.current !== w) return
      w.terminate()
      ready.current = false
      setStatus('error')
      finish({
        error: "Python couldn't load. Check the connection and run again.",
        log: '',
      })
    }
    timer.current = setTimeout(fail, 60000)
    w.onerror = fail
    w.onmessage = ({ data }) => {
      if (worker.current !== w) return
      if (data.type === 'ready') {
        clearTimeout(timer.current)
        ready.current = true
        setStatus('ready')
        if (job.current) send()
      } else if (data.type === 'packages') {
        clearTimeout(timer.current)
        setLoadingPackages(true)
        timer.current = setTimeout(fail, 120000)
      } else if (data.type === 'executing') {
        setLoadingPackages(false)
        timeout()
      } else if (data.type === 'result') finish(data.response)
      else fail()
    }
    function send() {
      w.postMessage({ code: job.current?.code, spec: job.current?.spec })
      timeout()
    }
    function timeout() {
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        finish({
          log: '',
          error:
            'Run stopped after 20 seconds. Check for a loop that never ends.',
        })
        start()
      }, 20000)
    }
    sendJob.current = send
  }, [])
  const sendJob = useRef(() => {})
  const cancel = useCallback(() => {
    if (job.current) {
      job.current = null
      setRunning(false)
      if (ready.current) start()
    }
  }, [start])
  useEffect(() => {
    start()
    return () => {
      clearTimeout(timer.current)
      worker.current?.terminate()
      worker.current = null
      job.current = null
    }
  }, [start])
  function run(code: string, spec: Job['spec'], finish: Job['finish']) {
    if (job.current) return
    job.current = { code, spec, finish }
    setRunning(true)
    if (ready.current) sendJob.current()
    else if (status === 'error') start()
  }
  return { status, running, run, cancel, start, loadingPackages }
}
