import { Track } from './dashboard/Tracking'
import type { MLSpec } from '@/lib/ml/types'
import { useContext, useEffect, useState } from 'react'
import { ReportIssue } from './tutor/Tutor'
import CodeEditor from './CodeEditor'
import { usePython } from '@/lib/usePython'
import type { PythonOutput } from '@/lib/lessons'
import type { StatisticsSpec } from '@/lib/statistics/types'
import type { ProjectSpec } from '@/lib/projects/types'

type Props = {
  pending?: boolean
  starter: string
  spec: StatisticsSpec | ProjectSpec | MLSpec
  dark: boolean
  code: string
  edit: (s: string) => void
  pass: () => void
}
export default function NumericExercise({
  pending = false,
  starter,
  spec,
  dark,
  code,
  edit,
  pass,
}: Props) {
  const { cases } = spec
  const python = usePython()
  const { cancel } = python
  const [attempt, setAttempt] = useState<{
    cases: Props['spec']['cases']
    response: PythonOutput
  }>()
  useEffect(() => {
    if (cases || pending) cancel()
  }, [cases, pending, cancel])
  const output =
    !pending && attempt?.cases === cases ? attempt.response : undefined
  const track = useContext(Track)
  const report = useContext(ReportIssue)
  useEffect(() => {
    report(output?.error || (output?.passed === false ? output.log : ''))
    return () => report('')
  }, [report, output])
  function update(s: string) {
    if (s === code) return
    cancel()
    setAttempt(undefined)
    edit(s)
  }
  function run() {
    if (pending) return
    if (code.length > 12000) {
      setAttempt({
        cases,
        response: {
          log: '',
          error: 'Use up to 12,000 characters in an exercise.',
        },
      })
      return
    }
    python.run(code, spec, (response) => {
      setAttempt({ cases, response })
      if (!response.error || /^Line \d+/.test(response.error))
        track(!!response.passed)
      if (response.passed) pass()
    })
  }
  return (
    <CodeEditor
      code={code}
      test
      dark={dark}
      update={update}
      python={python}
      run={run}
      reset={() => {
        setAttempt(undefined)
        cancel()
        edit(starter)
      }}
      output={output}
      feedback={
        output && !output.error && !output.passed ? output.log : undefined
      }
      compare={() => {}}
      dismiss={() => setAttempt(undefined)}
    />
  )
}
