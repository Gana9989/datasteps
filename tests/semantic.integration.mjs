import test from 'node:test'
import assert from 'node:assert/strict'
import { studyAnswer } from '../lib/tutor/semantic.mjs'
import { tutorPrompt } from '../lib/tutor/generate.mjs'

test('An explicit comparison wins over the lesson open in the browser', async () => {
  const input = {
    lesson: 'SELECT',
    step: 'Pick two columns',
    goal: 'Keep name and math',
    question:
      'When should I use WHERE and when should I use HAVING to filter a team average?',
  }
  const notes = await studyAnswer(input, true)
  assert.match(notes, /^WHERE and HAVING\n/)
  const { user } = tutorPrompt(input, notes)
  assert.match(user, /AVG calculates/)
  assert.doesNotMatch(user, /Pick two columns|Keep name and math/)
})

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
