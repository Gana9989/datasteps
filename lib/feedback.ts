import type { Grid, Lesson, PythonOutput } from './lessons'

export type Difference = {
  focus?: number
  title: string
  actual: string
  target: string
  hint: string
  grid?: Grid
  correct?: Grid
  plot?: string
}
export function format(value: unknown) {
  if (value === undefined) return 'Missing'
  if (value === null) return 'NaN'
  if (typeof value === 'number') return String(Number(value.toFixed(3)))
  return String(value)
}
export function diagnose(
  lesson: Lesson,
  output: PythonOutput,
  hint: string,
): Difference {
  const submitted = output.scene
  const target = lesson.target
  if (lesson.visual === 'chart') {
    const keys = Object.keys(target?.details ?? {})
    const key = keys.find(
      (k) => submitted?.details?.[k] !== target?.details?.[k],
    )
    if (key)
      return {
        plot: submitted?.plot,
        title: key,
        actual: submitted?.details?.[key] || 'Missing',
        target: target?.details?.[key] || 'None',
        hint,
      }
    return {
      plot: submitted?.plot,
      title: 'Check the plotted data',
      actual: 'Current plot',
      target: 'Reference plot',
      hint,
    }
  }
  let grid = submitted?.result,
    correct = target?.result
  const check = lesson.challenge.check
  if (output.frame && check.type === 'add-by-column') {
    const shape = {
      kind: 'ndarray',
      shape: '(3, 3)',
      rows: lesson.data.students,
      columns: lesson.data.subjects,
    }
    grid = { ...shape, values: output.frame.result }
    correct = {
      ...shape,
      values: lesson.data.marks.map((r) =>
        r.map((v, c) => v + check.values[c]),
      ),
    }
  }
  const base = { grid, correct, hint }
  if (grid && correct) {
    const diff = (
      a: unknown,
      b: unknown,
      title: string,
      focus?: number,
    ): Difference => ({
      ...base,
      actual: format(a),
      target: format(b),
      title,
      focus,
    })
    if (
      grid.kind !== correct.kind &&
      (lesson.module === 'numpy' || lesson.module === 'pandas') &&
      ['ndarray', 'Series', 'DataFrame'].includes(correct.kind)
    )
      return diff(grid.kind, correct.kind, 'Result type')
    if (grid.kind === 'ndarray' && grid.shape !== correct.shape)
      return diff(grid.shape, correct.shape, 'Array shape')
    for (const key of ['columns', 'rows'] as const) {
      if (lesson.id === 'groupby') continue
      if (!correct[key].length) continue
      const i = correct[key].findIndex((x, j) => grid![key][j] !== x)
      if (i >= 0)
        return diff(
          grid[key][i],
          correct[key][i],
          (key === 'columns' ? 'Column ' : 'Row index at position ') +
            (i + (key === 'columns' ? 1 : 0)),
          key === 'columns' ? i : i * (grid.values[0]?.length || 1),
        )
    }
    const rows = Math.max(grid.values.length, correct.values.length)
    for (let r = 0; r < rows; r++) {
      const row = grid.values[r] ?? [],
        ref = correct.values[r] ?? []
      for (let c = 0; c < Math.max(row.length, ref.length); c++) {
        const v = row[c],
          want = ref[c]
        if (
          v === want ||
          (typeof v === 'number' &&
            typeof want === 'number' &&
            Math.abs(v - want) < 1e-8)
        )
          continue
        const student = correct.rows[r],
          field = correct.columns[c] ?? lesson.challenge.outHeaders?.[c]
        const title =
          student !== undefined
            ? (lesson.id === 'broadcasting' ? student : 'Row ' + student) +
              (field ? ' · ' + field : '')
            : field ||
              (rows > 1
                ? 'Cell [' + r + ', ' + c + ']'
                : ref.length > 1
                  ? 'Index ' + c
                  : 'Result')
        return diff(v, want, title, r * (grid.values[0]?.length || 1) + c)
      }
    }
  }
  return {
    ...base,
    title: 'The values match. Check the method.',
    actual: 'Same values',
    target: 'Required step',
    hint,
  }
}
export function explainError(error: string) {
  if (error.includes('SyntaxError') || error.includes('IndentationError'))
    return 'Check the highlighted line for indentation, quotes, brackets or a missing colon.'
  if (error.includes('NameError'))
    return 'Check the spelling and define the variable before using it.'
  if (error.includes('IndexError'))
    return 'Positions start at 0. Check the row and column numbers.'
  if (error.includes('KeyError'))
    return 'Check the spelling and capitalization of your key or column.'
  if (error.includes('TypeError'))
    return 'Check the types of the values you are combining.'
  return 'Compare the highlighted instruction with the example, then run it again.'
}
