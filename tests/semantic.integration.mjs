import test from 'node:test'
import assert from 'node:assert/strict'
import { studyAnswer } from '../lib/tutor/semantic.mjs'

test('The real server encoder ranks answers from all six workspaces', async () => {
  for (const [lesson, question, expected] of [
    ['Variables', 'Why is Python indexing zero based?', /Indexing/],
    ['Broadcasting', 'Why do array dimensions need to match?', /Broadcasting/],
    [
      'SELECT',
      'When should I use HAVING instead of WHERE?',
      /WHERE and HAVING/,
    ],
    [
      'Mean',
      'Why is median better when I have an extreme mark?',
      /Mean and median/,
    ],
    ['Linear regression', 'How do I interpret the slope?', /slope/],
    ['Retail sales', 'How can I analyze retail sales?', /sales/i],
    [
      'Data Explorer',
      'Why are some marks missing from the average?',
      /Data Explorer/,
    ],
    ['Variables', 'Which is the capital of France?', /data science idea/],
  ]) {
    const answer = await studyAnswer({ lesson, question })
    assert.match(answer, expected, question + ' ' + answer.slice(0, 68))
    assert.match(answer, /\?/)
  }
})
