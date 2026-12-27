import { useEffect, useState } from 'react'
import CodeEditor from '../CodeEditor'
import { usePython } from '@/lib/usePython'
import type { PythonOutput } from '@/lib/lessons'
import type { Exercise, Lesson } from '@/lib/statistics/types'

type Props = {
  lesson: Lesson
  cases: Exercise[]
  dark: boolean
  code: string
  edit: (s: string) => void
  pass: () => void
}
export default function PythonExercise({
  lesson,
  cases,
  dark,
  code,
  edit,
  pass,
}: Props) {
  const python = usePython()
  const { cancel } = python
  const [attempt, setAttempt] = useState<{
    cases: Exercise[]
    response: PythonOutput
  }>()
  useEffect(() => {
    if (cases) cancel()
  }, [cases, cancel])
  const output = attempt?.cases === cases ? attempt.response : undefined
  function update(s: string) {
    if (s === code) return
    cancel()
    setAttempt(undefined)
    edit(s)
  }
  function run() {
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
    python.run(code, { module: 'statistics', cases }, (response) => {
      setAttempt({ cases, response })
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
        edit(lesson.challenge.starter)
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
