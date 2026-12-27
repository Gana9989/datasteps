// This module runs in the SQLite worker and in the build/test harness.
const tokenPattern =
  /--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|'(?:''|[^'])*'|"(?:""|[^"])*"|\x60(?:\x60\x60|[^\x60])*\x60|\[[^\]]*\]/g

function statement(code) {
  if (typeof code !== 'string' || code.length > 12000 || code.includes('\0'))
    throw new Error(
      'Use a query of at most 12,000 characters without null bytes.',
    )
  const tokens = code
    .replace(tokenPattern, (token) =>
      token.startsWith('--') || token.startsWith('/*') ? ' ' : ' ? ',
    )
    .trim()
    .replace(/;$/, '')
    .trim()
    .toUpperCase()
  if (!/^(SELECT|WITH)\b/.test(tokens) || tokens.includes(';'))
    throw new Error('Run one read-only SELECT or WITH query at a time.')
  return tokens.replace(/\s+/g, ' ')
}

export function query(SQL, dataset, code, alternate = false) {
  statement(code)
  const db = new SQL.Database()
  try {
    db.run('PRAGMA hard_heap_limit=25165824; PRAGMA temp_store=MEMORY')
    for (const table of dataset.tables) {
      const spec = table.columns.map(
        (c, i) => c + ' ' + table.types[i] + (i === 0 ? ' PRIMARY KEY' : ''),
      )
      db.run('CREATE TABLE ' + table.name + '(' + spec.join(',') + ')')
      const insert =
        'INSERT INTO ' +
        table.name +
        ' VALUES (' +
        table.columns.map(() => '?').join(',') +
        ')'
      for (const row of table.rows) db.run(insert, row)
      if (alternate) db.run(insert, table.extra)
    }
    db.run('PRAGMA query_only=ON')
    const stmt = db.prepare(code)
    try {
      const columns = stmt.getColumnNames()
      if (
        !columns.length ||
        columns.length > 24 ||
        columns.some((c) => c.length > 180)
      )
        throw new Error(
          'Select 1–24 columns. Give long expressions short aliases with AS.',
        )
      const rows = []
      let size = 0
      while (stmt.step()) {
        if (rows.length >= 100)
          throw new Error('Over 100 rows. Filter with WHERE or add LIMIT 100.')
        const row = stmt.get()
        for (const value of row) {
          if (typeof value === 'string') size += value.length
          if (
            value instanceof Uint8Array ||
            (typeof value === 'number' && !Number.isFinite(value)) ||
            size > 64000 ||
            (typeof value === 'string' && value.length > 1000)
          )
            throw new Error(
              'Use finite numbers or short text. The viewer supports up to 1,000 characters per cell and 64,000 in total.',
            )
        }
        rows.push(row)
      }
      return { columns, rows }
    } finally {
      stmt.free()
    }
  } finally {
    db.close()
  }
}

function rowMatches(a, b) {
  return a.every(
    (value, i) =>
      value === b[i] ||
      (typeof value === 'number' &&
        typeof b[i] === 'number' &&
        Math.abs(value - b[i]) < 1e-7),
  )
}
export function compare(actual, expected, ordered) {
  const names = expected.columns
  if (
    names.length !== actual.columns.length ||
    names.some((c, i) => c.toLowerCase() !== actual.columns[i].toLowerCase())
  )
    return (
      'Expected columns in this order: ' +
      names.join(', ') +
      '. Check your SELECT list and aliases.'
    )
  if (expected.rows.length !== actual.rows.length)
    return (
      'Expected ' +
      expected.rows.length +
      ' rows. Your query returned ' +
      actual.rows.length +
      '.'
    )
  const remaining = [...expected.rows]
  for (const [index, row] of actual.rows.entries()) {
    const match = remaining.findIndex((candidate) => rowMatches(row, candidate))
    if (match < 0)
      return (
        'Check result row ' +
        (index + 1) +
        '. Its values or repeat count differ from the target.'
      )
    if (ordered && match !== 0)
      return 'Check the order starting at row ' + (index + 1) + '.'
    remaining.splice(match, 1)
  }
  return ''
}

export function evaluate(SQL, dataset, code, challenge) {
  const result = query(SQL, dataset, code)
  if (!challenge) return { result }
  const { target, alternate, requires, ordered } = challenge
  let problem = compare(result, target, ordered)
  if (!problem) {
    let normalized = statement(code)
    for (const keyword of requires) {
      const token = new RegExp('\\b' + keyword + '\\b')
      if (!token.test(normalized)) {
        problem =
          'Practice ' +
          keyword +
          ' in this exercise. ' +
          (requires.length === 2 && requires[0] === requires[1]
            ? 'Include a nested SELECT.'
            : '')
        break
      }
      normalized = normalized.replace(token, ' ')
    }
  }
  if (!problem && compare(query(SQL, dataset, code, true), alternate, ordered))
    problem =
      'This works for the visible rows. Check that the same rule works when another record is added.'
  return { result, passed: !problem, problem }
}
