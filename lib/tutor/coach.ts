import type { Context, Drill, Help } from './types'
import drills from '../../content/tutor/drills.json'

const bank: Record<string, Drill> = drills
const ids = Object.keys(bank)
export const clean = (text: string) =>
  text
    .replace(/\x60/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replaceAll('|', ' ')
    .trim()
export function card(c: Context) {
  return (
    bank[c.id] ?? {
      title: c.title,
      idea: c.goal,
      question: 'Which topic is this task practicing?',
      right: c.title,
      other: 'None of these',
      why: c.clue,
    }
  )
}
export function hints(c: Context) {
  const d = card(c)
  return [
    ['Find the pattern', d.idea],
    ['Trace one example', c.clue || d.why],
    [
      'Check your approach',
      c.tip ||
        'Try the smallest possible input. Which part of the result changes?',
    ],
  ].map(([title, body]) => ({ title, body: clean(body) }))
}
export function practice(c: Context, round: number) {
  const d = card(c)
  const rest = c.topics.filter(
    (t) => t.id !== c.id && Object.hasOwn(bank, t.id),
  )
  const alt =
    bank[rest[(round * 7 + 3) % rest.length]?.id] ??
    bank['exploratory-analysis']
  const index = round % 3
  const [question, right, other, why] =
    index === 0
      ? [d.question, d.right, d.other, d.why]
      : index === 1
        ? [
            d.idea + ' Which topic does this describe?',
            d.title,
            alt.title,
            d.idea,
          ]
        : [
            'Which statement best describes ' + d.title + '?',
            d.idea,
            alt.idea,
            d.why,
          ]
  const correct = (round + c.id.length + ids.indexOf(c.id)) % 2 === 0 ? 0 : 1
  return {
    question,
    choices: correct ? [other, right] : [right, other],
    correct,
    why,
  }
}
export function recommend(c: Context) {
  return c.topics
    .map((t, i) => {
      const p = t.progress
      const [rank, reason] =
        t.id === c.id && c.issue
          ? [0, 'Retry after the latest error']
          : t.missed
            ? [1, 'Last attempt needed another try']
            : t.due
              ? [2, 'Due for spaced review']
              : p && !p.complete && (p.step > 0 || p.visited.length > 1)
                ? [3, 'Finish the steps you started']
                : t.id === c.id && !p?.complete
                  ? [4, 'Continue your current topic']
                  : !p?.complete
                    ? [5, 'Build on your progress']
                    : [6, 'Refresh a completed topic']
      return { ...t, reason, rank, order: i }
    })
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .slice(0, 3)
}
type Rule = [RegExp, string, string]
const issues: Rule[] = [
  [
    /IndentationError|TabError/i,
    'The code block is out of line.',
    'Use the same indentation for each instruction inside a loop or function. Check the line just above it too.',
  ],
  [
    /SyntaxError|syntax error/i,
    'The interpreter could not read a statement.',
    'Look just before the highlighted position. Pair each quote and bracket, and end a loop or function header with a colon.',
  ],
  [
    /NameError/i,
    'A name has no value yet.',
    'Read the spelling in the error. Find the line that creates that name and check its capitalization and order.',
  ],
  [
    /KeyError/i,
    'That key or column is missing.',
    'Compare the text inside the brackets with the exact column heading or dictionary key. Check spaces and capitals.',
  ],
  [
    /IndexError|out of bounds/i,
    'That position is outside the data.',
    'Start counting at zero. A row with three items has positions 0, 1 and 2. Verify which axis you are indexing.',
  ],
  [
    /ZeroDivisionError|division by zero/i,
    'There is nothing to divide by.',
    'Inspect the denominator first. Decide what the result should be when the count is zero.',
  ],
  [
    /broadcast|shapes? .*aligned/i,
    'These shapes cannot line up.',
    'Compare the last dimensions first. Each pair must match or have a size of one. Then move one place left.',
  ],
  [
    /reshape/i,
    'The new shape has the wrong number of cells.',
    'Multiply the proposed dimensions and compare that product with the original element count.',
  ],
  [
    /TypeError/i,
    'This operation received an unexpected type.',
    'Check each input with type(). A quoted number is text, and a list behaves differently from a number.',
  ],
  [
    /AttributeError/i,
    'That object has no such method or property.',
    'Inspect the value before the dot. Did the previous call return a table, a list or None?',
  ],
  [
    /ValueError/i,
    'The type is usable but a value does not fit.',
    'Inspect the values going into the failing call. Check lengths, shapes and any requested conversions.',
  ],
  [
    /ModuleNotFoundError|ImportError/i,
    'A package or import could not load.',
    'Check the import spelling and use a library supported by this browser runtime.',
  ],
  [
    /no such column|unknown column/i,
    'A column name cannot be resolved.',
    'Open Tables, compare the column names and check which table alias is in scope. Use single quotes for text.',
  ],
  [
    /no such table/i,
    'SQLite cannot find that table.',
    'Open Tables and compare the selected database and the name after FROM or JOIN.',
  ],
  [
    /ambiguous/i,
    'Two sources provide the same name.',
    'Qualify that column with the table name or alias on both sides of the join.',
  ],
  [
    /misuse of aggregate|having clause/i,
    'The group calculation is in the wrong place.',
    'WHERE filters individual rows. Group the rows before testing a total or count with HAVING.',
  ],
  [
    /read.only|only.*select|one statement/i,
    'The practice database accepts one read-only query.',
    'Start with SELECT or WITH. Keep a single query and remove any command that writes to the database.',
  ],
  [
    /timeout|stopped|too long|timed out/i,
    'The run took too long.',
    'Check that each loop can stop. For a join, check how many pairs your join condition creates.',
  ],
  [
    /new inputs|different class|different set of rows|second (data|test)/i,
    'It worked on the example but failed on different inputs.',
    'Look for a typed-in answer, a fixed length or a row position. Compute it from the supplied variables every time.',
  ],
  [
    /finite number|assign.*result/i,
    'The checker needs a number in result.',
    'Printing a number only shows it. Save the final calculation in result and check that it is finite.',
  ],
]
export function diagnose(c: Context) {
  const error = c.issue?.trim() || ''
  const lines = c.code?.split('\n') ?? []
  const position = Number(error.match(/\bline\s+(\d+)/i)?.[1])
  const row = lines[position - 1]
  if (!error)
    return {
      title: 'No current error',
      note: c.code
        ? 'Run the current draft. If a check fails, open Debug again for a diagnosis.'
        : 'Open a coding task to debug a run.',
      position: 0,
      row: '',
    }
  const sql = c.mode === 'sql'
  const rule =
    sql && /syntax error|incomplete input|near "/i.test(error)
      ? [
          'Check the clause near the reported word.',
          'Check for a missing comma or quote before that word. Start with SELECT and FROM, then add one clause at a time.',
        ]
      : (issues.find(([pattern]) => pattern.test(error))?.slice(1) as
          string[] | undefined)
  const title = rule?.[0] ?? 'Compare your result with the task.'
  const note =
    rule?.[1] ??
    (sql
      ? 'Check the selected columns, row count, and sort order separately.'
      : c.mode === 'course'
        ? 'Compare a single changed value with the intended output. Check the order of the rows and columns.'
        : 'Compute one small case by hand. Check the denominator, units and rounding before changing your formula.')
  return { title, note, position: row ? position : 0, row }
}
const sqlRules: [RegExp, string][] = [
  [/\bWITH\b/i, 'Name a temporary result so later clauses can reuse it.'],
  [/\bSELECT\b/i, 'Choose the columns or calculations to display.'],
  [/\bDISTINCT\b/i, 'Keep each combination of selected values once.'],
  [/\bFROM\b/i, 'Choose the source of the rows.'],
  [
    /\bJOIN\b/i,
    'Combine rows from the two sources using the chosen join type.',
  ],
  [/\bON\b/i, 'Test which pairs of rows belong together.'],
  [/\bWHERE\b/i, 'Keep rows that pass the condition before grouping.'],
  [/\bGROUP\s+BY\b/i, 'Collect rows that share the grouping values.'],
  [/\bHAVING\b/i, 'Filter groups after computing their summaries.'],
  [/\bOVER\s*\(/i, 'Compute a window value without removing detail rows.'],
  [
    /\bORDER\s+BY\b/i,
    'Sort using the listed keys, breaking ties from left to right.',
  ],
  [/\bLIMIT\b/i, 'Cap the number of rows returned.'],
]
const effects: [RegExp, string][] = [
  [/\.groupby\(/, 'split the rows into groups with matching labels'],
  [/\.merge\(|pd.merge\(/, 'match table rows on a shared key'],
  [/\.fillna\(/, 'replace missing entries with the supplied value'],
  [/\.dropna\(/, 'drop entries with missing values'],
  [/\.reshape\(/, 'rearrange the same values into a new shape'],
  [/\.shape\b/, 'read the length of each dimension'],
  [/np\.array\(/, 'turn the values into a NumPy array'],
  [/pd\.DataFrame\(/, 'build a labeled table from these values'],
  [/\.copy\(/, 'make a copy that can be changed separately'],
  [/\.append\(/, 'add an item at the end of the list'],
  [/\.(head|tail)\(/, 'take rows from the indicated end of the table'],
  [/\bzip\(/, 'pair up corresponding items in the inputs'],
  [/\blen\(/, 'count the items'],
  [/\bsum\(/, 'add the values together'],
  [/\bmean\(/, 'calculate the arithmetic average'],
  [/\bmedian\(/, 'find the middle of the ordered values'],
  [/\bmax\(/, 'keep the largest value'],
  [/\bmin\(/, 'keep the smallest value'],
  [/\babs\(/, 'take the magnitude without its sign'],
  [/\b(sqrt|exp|std|var)\(/, 'apply the named mathematical function'],
  [/\bsubplots\(/, 'create a figure and plotting areas'],
  [
    /\b(plot|scatter|bar|hist|heatmap|pairplot|violinplot|boxplot|scatterplot)\(/,
    'draw the specified chart from the inputs',
  ],
  [/\b(xlabel|ylabel|title|set_title)\(/, 'label the chart or one of its axes'],
  [/\bprint\(/, 'display a value in the console'],
]
export function explain(line: string, sql = false) {
  const s = line.trim()
  if (!s) return 'Blank line separating steps.'
  if (s.startsWith(sql ? '--' : '#'))
    return 'A comment for the reader. It does not run.'
  if (sql)
    return (
      sqlRules
        .filter(([re]) => re.test(s))
        .map(([, msg]) => msg)
        .join(' ') || 'Continue the previous SQL expression or list of columns.'
    )
  if (/^(import|from) /.test(s))
    return (
      'Load the named library or function' +
      (s.includes(' as ') ? ' and give it a shorter name.' : '.')
    )
  if (s.startsWith('def '))
    return 'Define a function. Its body runs when you call it.'
  if (s.startsWith('for '))
    return 'Repeat the indented instructions for each item in the collection.'
  if (/^(if|elif|while) /.test(s))
    return 'Check the condition before running the indented block.'
  if (s.startsWith('return '))
    return 'Send the value of this expression back to the caller.'
  const assign = s.match(/^([\w.]+(?:\[[^\]]+\])?)\s*([+\-*/]?=)(?!=)\s*(.*)/)
  const expr = assign?.[3] ?? s
  const actions = effects
    .filter(([re]) => re.test(expr))
    .map(([, message]) => message)
  if (/\[[^\]]+:[^\]]*\]/.test(expr))
    actions.push('select a range of positions')
  else if (/\b\w+\[/.test(expr))
    actions.push('select data using the item inside brackets')
  if (/>=|<=|!=|==|>|</.test(expr)) actions.push('test a condition')
  if (/\/(?!\/)/.test(expr))
    actions.push('divide the numerator by the denominator')
  if (/\*\*/.test(expr)) actions.push('raise a value to a power')
  else if (/\*/.test(expr)) actions.push('multiply the factors')
  if (/\+/.test(expr)) actions.push('combine values with addition')
  if (!actions.length) {
    if (expr === 'None') actions.push('use the empty value None')
    else if (/-/.test(expr)) actions.push('use subtraction or a negative value')
    else if (expr.startsWith('[')) actions.push('build an ordered list')
    else if (expr.startsWith('{')) actions.push('group these entries in braces')
    else if (expr.includes('('))
      actions.push('call the named function with the supplied arguments')
    else actions.push('read the value of this expression')
  }
  const action = actions.join(' and ')
  return (
    action[0].toUpperCase() +
    action.slice(1) +
    (assign
      ? (assign[2] === '=' ? '. Store the result in ' : '. Update ') +
        assign[1] +
        '.'
      : '.')
  )
}
// Build the term index once, when the learner first opens the tutor.
const stop = new Set(
  'a an are at be by for from how i if in is it my of on or the to what which why with do does and can show explain please about help me between'.split(
    ' ',
  ),
)
function words(text: string) {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter((w) => !stop.has(w))
    .map((w) => (w.length > 4 ? w.replace(/s$/, '') : w))
}
const index = ids.map((id) => {
  const d = bank[id],
    head = words(d.title + ' ' + id)
  const terms = new Set([
    ...head,
    ...words(d.idea + ' ' + d.question + ' ' + d.why),
  ])
  return { id, head, terms }
})
const weights = new Map<string, number>()
for (const { terms } of index)
  for (const term of terms) weights.set(term, 1 + (weights.get(term) ?? 0))
export function reply(
  c: Context,
  question: string,
): { title: string; note: string; action?: Help } {
  const input = question.toLowerCase()
  if (/\b(review|revise|revision|next lesson)\b/.test(input)) {
    const best = recommend(c)[0]
    if (best)
      return {
        title: best.title,
        note:
          best.reason +
          '. Try explaining the main idea without looking, then do one practice question.',
        action: 'Review',
      }
  }
  if (/\b(quiz|question|practice|test me)\b/.test(input))
    return {
      title: 'Try a quick check',
      note: 'Make a prediction first. You can try again without affecting progress.',
      action: 'Practice',
    }
  if (c.issue && /error|fail|wrong|debug|problem|fix|stuck/.test(input)) {
    const { title, note } = diagnose(c)
    return { title, note, action: 'Debug' }
  }
  const n = Number(input.match(/\bline\s*#?(\d+)/)?.[1])
  const row = c.code?.split('\n')[n - 1]
  if (row)
    return {
      title: 'Line ' + n,
      note: explain(row, c.mode === 'sql'),
      action: 'Explain',
    }
  if (c.code && /my code|each line|my query|line by line/.test(input))
    return {
      title: 'Trace your draft',
      note: 'Follow the editor one instruction at a time and predict what it changes.',
      action: 'Explain',
    }
  const terms = new Set(words(input))
  const scored = index
    .map((entry) => {
      let score = 0
      for (const w of terms)
        if (entry.terms.has(w)) {
          const idf = Math.log((ids.length + 1) / (1 + (weights.get(w) ?? 0)))
          score += idf * (entry.head.includes(w) ? 4 : 1)
        }
      if (entry.id === c.id) score *= 1.12
      return { id: entry.id, score }
    })
    .sort((a, b) => b.score - a.score)
  const [one, two] = scored
  if (one.score < 3.3 || /\bhint\b/.test(input))
    return {
      title: 'Start with ' + c.title,
      note:
        card(c).idea +
        ' Try asking about a topic by name or a specific line number.',
      action: 'Hints',
    }
  const a = bank[one.id],
    b = bank[two.id]
  if (
    two.score > 3.3 &&
    (/versus|\bvs\b|difference|compare|between/.test(input) ||
      (/\band\b/.test(input) &&
        [a, b].every((item) => input.includes(item.title.toLowerCase()))))
  )
    return {
      title: a.title + ' and ' + b.title,
      note: a.title + ' — ' + a.idea + '\n\n' + b.title + ' — ' + b.idea,
    }
  return {
    title: a.title,
    note: a.idea + (c.id === one.id ? '\n\n' + clean(c.clue) : ''),
    action: c.id === one.id ? 'Practice' : undefined,
  }
}
