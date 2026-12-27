import type { Lesson, Scene, Grid } from './lessons'

export type Beat = {
  input: number[]
  extra: number[]
  output: number[]
  label?: string
  rejected?: boolean
}
const seq = (n: number) => Array.from({ length: n }, (_, i) => i)
export function row(g: Grid, i: number) {
  const width = g.values[i]?.length ?? 0
  return seq(width).map((n) => width * i + n)
}
function column(g: Grid, i: number) {
  return g.values.flatMap((r, j) =>
    i >= 0 && i < r.length ? [j * r.length + i] : [],
  )
}
function tableTrace(scene: Scene, animation: string): Beat[] {
  const a = scene.input,
    b = scene.result!,
    extra = scene.extra
  const idx = a.columns.indexOf('Student')
  function sources(j: number) {
    const name = b.values[j][b.columns.indexOf('Student')] ?? b.rows[j]
    const k = a.values.findIndex((r) => r[idx] === name)
    if (animation === 'group') {
      const by = a.columns.findIndex((name) =>
        scene.expression.includes("groupby('" + name + "')"),
      )
      const key = by === -1 ? a.columns.indexOf('Team') : by
      return seq(a.values.length).filter((i) => a.values[i][key] === b.rows[j])
    }
    return [
      k >= 0
        ? k
        : a.rows.indexOf(b.rows[j]) >= 0
          ? a.rows.indexOf(b.rows[j])
          : j,
    ]
  }
  function step(j: number): Beat {
    const match = sources(j)
    const name = b.values[j][b.columns.indexOf('Student')] ?? b.rows[j]
    const second = extra?.values.findIndex((r) => r[0] === name) ?? -1
    let input = match.flatMap((i) => row(a, i))
    if (
      animation === 'table' &&
      b.columns.every((c) => a.columns.includes(c)) &&
      b.columns.length < a.columns.length
    )
      input = input.filter((i) =>
        b.columns.includes(a.columns[i % a.columns.length]),
      )
    return {
      input,
      extra: extra && second >= 0 ? row(extra, second) : [],
      output: row(b, j),
      label:
        animation === 'group'
          ? String(name) +
            ' · ' +
            match.length +
            ' student' +
            (match.length === 1 ? '' : 's')
          : animation === 'merge'
            ? String(name) + (second >= 0 ? ' · match' : ' · no match')
            : undefined,
    }
  }
  if (animation === 'filter-row') {
    return a.values.map((r, i) => {
      const j = b.rows.indexOf(a.rows[i])
      const name = String(r[idx] ?? a.rows[i])
      return j < 0
        ? {
            input: row(a, i),
            extra: [],
            output: [],
            rejected: true,
            label: name + ' · drop',
          }
        : { ...step(j), label: name + ' · keep' }
    })
  }
  return b.values.map((_, i) => step(i))
}
export function acrossStudents(scene: Scene) {
  return (
    /axis\s*=\s*(?:0|-2)\b/.test(scene.expression) ||
    /(?:sum|mean)\(\s*(?:marks\s*,\s*)?(?:0|-2)\s*\)/.test(scene.expression)
  )
}

function buildTrace(lesson: Lesson, index: number, scene: Scene): Beat[] {
  const config = lesson.steps[index] ?? lesson.challenge
  const animation = config.animation ?? lesson.animation ?? 'by-cell'
  const src = scene.input,
    values = src.values.flat(),
    result = scene.result
  const empty = { input: [], extra: [], output: [] }
  if (scene.plot) {
    const n = scene.parts ?? 1
    return seq(n).map((i) => {
      let input: number[] = []
      let extra: number[] = []
      if (animation === 'heatmap') input = [i]
      else if (['box', 'violin'].includes(animation)) {
        const chosen = src.columns
          .map((name, c) => (scene.expression.includes(name) ? c : -1))
          .filter((c) => c >= 0)
        const target = chosen.length
          ? chosen[i % chosen.length]
          : i % src.columns.length
        input = column(src, target)
      } else if (animation === 'points' && src.values.length > 1)
        input = row(src, i)
      else if (animation === 'line') {
        if (i < 3) input = [i]
        else if (i < 6) extra = [i - 3]
      } else if (['points', 'labels', 'bars'].includes(animation)) {
        input = [i]
        extra = [i]
      } else if (animation === 'bins') {
        const edges = (scene.operation ?? scene.expression)
          .match(/bins=\[([\d, .]+)\]/)?.[1]
          .split(',')
          .map(Number)
        if (edges)
          input = seq(values.length).filter(
            (k) =>
              Number(values[k]) >= edges[i] &&
              (Number(values[k]) < edges[i + 1] ||
                (i === edges.length - 2 && values[k] === edges[i + 1])),
          )
      } else if (animation === 'panels') {
        const which = src.columns.filter(
          (n) =>
            !scene.expression.includes('vars=') || scene.expression.includes(n),
        )
        const pair = which.flatMap((y, r) =>
          which.flatMap((x, c) =>
            scene.expression.includes('corner=True') && c > r ? [] : [[x, y]],
          ),
        )[i]
        if (pair)
          input = pair.flatMap((name) => column(src, src.columns.indexOf(name)))
      }
      return { input, extra, output: [] }
    })
  }
  if (!result) return [empty]
  if (lesson.module === 'pandas') return tableTrace(scene, animation)
  const dest = result.values.flat()
  if (animation === 'filter') {
    const remaining = new Set(seq(dest.length))
    return values.map((v, i) => {
      const k = dest.findIndex((x, j) => remaining.has(j) && x === v)
      remaining.delete(k)
      return {
        input: [i],
        extra: [],
        output: k < 0 ? [] : [k],
        label: k < 0 ? 'False · skip' : 'True · keep',
        rejected: k < 0,
      }
    })
  }
  return dest.map((v, i) => {
    let input = config.focus?.[i] ?? [i]
    if (lesson.id === 'axis' && dest.length > 1)
      input = acrossStudents(scene) ? column(src, i) : row(src, i)
    else if (
      !config.focus &&
      ['slicing', 'indexing', 'lists', 'shape', 'dictionaries'].includes(
        lesson.id,
      ) &&
      values.includes(v)
    ) {
      input = [values.indexOf(v)]
    }
    if (lesson.id === 'variables' && index === 0)
      input = [Math.max(values.indexOf(v), 0)]
    if (
      lesson.id === 'variables' &&
      index === lesson.steps.length &&
      values.includes(v)
    )
      input = [values.indexOf(v)]
    const label =
      animation === 'loop'
        ? 'Pass ' + (i + 1) + ' of ' + dest.length
        : animation === 'reshape'
          ? 'Position ' + i
          : undefined
    return { input, extra: [], output: [i], label }
  })
}

export function trace(lesson: Lesson, index: number, scene: Scene): Beat[] {
  const n = scene.input.values.flat().length,
    k = scene.extra?.values.flat().length ?? 0
  const beats = buildTrace(lesson, index, scene)
  if (!beats.length)
    return [
      { input: seq(n), extra: [], output: [], label: 'No matching values' },
    ]
  return beats.map((b) => ({
    ...b,
    input: b.input.filter((i) => i >= 0 && i < n),
    extra: b.extra.filter((i) => i >= 0 && i < k),
  }))
}
