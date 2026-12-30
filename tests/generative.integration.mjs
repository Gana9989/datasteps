import test from 'node:test'
import assert from 'node:assert/strict'
import { studyAnswer } from '../lib/tutor/semantic.mjs'
import { generate, cleanReply } from '../lib/tutor/generate.mjs'

test('Generate an original answer on the actual CPU runtime', {
  skip: process.env.TUTOR_MODE !== 'qwen',
  timeout: 90000,
}, async () => {
  const question = {
    lesson: 'Mean',
    step: 'Center',
    goal: 'Compare the mean and the median.',
    question:
      'Why does a very large value affect the mean more than the median?',
  }
  const notes = await studyAnswer(question, true)
  const answer = cleanReply(
    await generate(question, notes, AbortSignal.timeout(60000)),
  )
  assert.ok(answer.length >= 24 && !notes.includes(answer))
  assert.match(answer, /mean|median|average|middle/i)
  console.log('Generated example:', answer)
})
