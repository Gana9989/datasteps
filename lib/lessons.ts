export type Matrix = number[][]
export type Data = {
  students: string[]
  subjects: string[]
  marks: Matrix
  teams: string[]
}
export type AnimationKind = 'by-row' | 'by-column' | 'expand' | 'by-cell'
export type Grid = {
  values: (number | string | boolean | null)[][]
  columns: string[]
  rows: string[]
  kind: string
  shape: string
}
export type Scene = {
  source?: string
  extraName?: string
  assignment?: string
  operation?: string
  input: Grid
  extra?: Grid
  result?: Grid
  expression: string
  details?: Record<string, string>
  plot?: string
  parts?: number
  line?: number
}
export type VisualOptions = {
  animation?: string
  headers?: string
  rows?: string
  caption?: string
  source?: string
  extraSource?: string
  focus?: number[][]
  outHeaders?: string[]
}
export type Step = VisualOptions & {
  title: string
  explanation: string
  bonus?: number[]
  animation?: string
  code: string
  note: string
}
export type Lesson = VisualOptions & {
  id: string
  module: string
  title: string
  dataset: string
  visual: 'array-add' | 'grid' | 'chart'
  setup?: string
  scenes?: Scene[]
  target?: Pick<Scene, 'result' | 'details'>
  steps: Step[]
  challenge: VisualOptions & {
    prompt: string
    starter: string
    check:
      | { type: 'add-by-column'; values: number[] }
      | { type: 'expression'; test: string }
    hint?: string
    success?: string
  }
  data: Data
}
export type Frame = {
  marks: Matrix
  bonus: Matrix
  result: Matrix
  shape: number[]
  expression: string
  simple: boolean
}
export function example(lesson: Lesson, index: number): Frame {
  const marks = lesson.data.marks
  const bonus = lesson.steps[index]?.bonus ?? lesson.data.subjects.map(() => 0)
  return {
    marks,
    bonus: [bonus],
    result: marks.map((row) => row.map((x, i) => x + bonus[i])),
    shape: [bonus.length],
    expression: 'marks + bonus',
    simple: true,
  }
}
export function starter(lesson: Lesson, index: number) {
  if (lesson.setup) {
    const { students: names, subjects, marks, teams } = lesson.data
    const [ava, ben, mia] = marks
    const [math, science, english] = subjects.map((_, i) =>
      marks.map((row) => row[i]),
    )
    const columns = Object.fromEntries(
      subjects.map((s, i) => [s, marks.map((row) => row[i])]),
    )
    const values: Record<string, unknown> = {
      names,
      subjects,
      teams,
      math,
      science,
      english,
      ava,
      ben,
      mia,
      columns,
      flat: marks.flat(),
      dictionary: Object.fromEntries(names.map((n, i) => [n, math[i]])),
      records: { Student: names, ...columns },
      mathTable: { Student: names, Math: math },
      englishTable: {
        Student: [...names].reverse(),
        English: [...english].reverse(),
      },
    }
    const setup = lesson.setup.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      const fmt = (v: unknown) => JSON.stringify(v).replaceAll(',', ', ')
      if (key === 'matrix')
        return '[\n    ' + marks.map(fmt).join(',\n    ') + '\n]'
      const value = values[key]
      if (!value) throw Error('Unknown dataset field ' + key)
      if (!Array.isArray(value))
        return (
          '{\n    ' +
          Object.entries(value)
            .map(([k, v]) => JSON.stringify(k) + ': ' + fmt(v))
            .join(',\n    ') +
          '\n}'
        )
      return fmt(value)
    })
    const body = lesson.steps[index]?.code ?? lesson.challenge.starter
    return (
      setup +
      '\n\n' +
      body +
      (lesson.visual === 'grid' ? '\nprint(result)' : '')
    )
  }
  const rows = lesson.data.marks.map((row) => '    [' + row.join(', ') + ']')
  const setup = [
    'import numpy as np',
    '',
    'marks = np.array([',
    ...rows.map((r, i) => r + (i === rows.length - 1 ? '' : ',')),
    '])',
    '',
  ]
  return [...setup, lesson.steps[index]?.code ?? lesson.challenge.starter].join(
    '\n',
  )
}
export function verifyAnswer(frame: Frame, lesson: Lesson): string {
  const actual = frame.result
  if (lesson.challenge.check.type !== 'add-by-column')
    return 'Use the lesson check.'
  const { values } = lesson.challenge.check
  const { marks, subjects, students } = lesson.data
  if (
    frame.marks.some((row, r) => row.some((x, c) => x !== marks[r]?.[c])) ||
    frame.marks.length !== marks.length ||
    frame.marks[0].length !== marks[0].length
  )
    return 'Keep the original marks. Reset the code to start over.'
  if (frame.bonus.length !== 1 || frame.bonus[0].length !== values.length)
    return 'Use one row with a bonus for each subject.'
  for (let c = 0; c < values.length; c++) {
    for (let r = 0; r < marks.length; r++) {
      const expected = marks[r][c] + values[c]
      if (actual[r]?.[c] !== expected || frame.bonus[0][c] !== values[c])
        return (
          'Check ' +
          subjects[c] +
          '. ' +
          students[r] +
          ' should have ' +
          marks[r][c] +
          ' + ' +
          values[c] +
          ' = ' +
          expected +
          '.'
        )
    }
  }
  return ''
}
export type PythonOutput = {
  log: string
  error?: string
  frame?: Frame
  scene?: Scene
  passed?: boolean
}
export function spec(lesson: Lesson, index: number) {
  const step = lesson.steps[index] ?? lesson.challenge
  return {
    module: lesson.module,
    visual: lesson.visual,
    data: lesson.data,
    id: lesson.id,
    source: step.source ?? lesson.source,
    extra: step.extraSource ?? lesson.extraSource,
    animation: step.animation ?? lesson.animation,
    test:
      index === lesson.steps.length &&
      lesson.challenge.check.type === 'expression'
        ? lesson.challenge.check.test
        : undefined,
  }
}
