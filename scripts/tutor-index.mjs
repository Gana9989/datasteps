import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { embed } from '../lib/tutor/semantic.mjs'
import cards from '../content/tutor/drills.json' with { type: 'json' }
import extra from '../content/tutor/explanations.json' with { type: 'json' }

// Apache-2.0 MiniLM, distributed by Xenova. Only the build contacts the model host.
const base =
  'https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/'
const files = {
  'tokenizer.json':
    'da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0',
  'tokenizer_config.json':
    '9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3',
  'onnx/model_quantized.onnx':
    'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1',
}
mkdirSync('.tutor', { recursive: true })
await Promise.all(
  Object.entries(files).map(async ([file, digest]) => {
    const path = '.tutor/' + file.split('/').at(-1)
    const valid = (data) =>
      createHash('sha256').update(data).digest('hex') === digest
    if (existsSync(path) && valid(readFileSync(path))) return
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(base + file, {
          signal: AbortSignal.timeout(60000),
        })
        const buf = Buffer.from(await response.arrayBuffer())
        if (!response.ok || !valid(buf))
          throw Error('Invalid tutor asset ' + file)
        writeFileSync(path, buf)
        return
      } catch (e) {
        if (attempt === 2) throw e
      }
    }
  }),
)
const examples = [...extra]
const clean = (s) =>
  s.replaceAll('**', '').replaceAll(String.fromCharCode(96), '')
for (const dir of [
  'content/lessons',
  'content/sql/lessons',
  'content/ml/lessons',
  'content/statistics/lessons',
  'content/projects',
]) {
  for (const file of readdirSync(dir, { recursive: true }).filter((f) =>
    f.endsWith('.json'),
  )) {
    const l = JSON.parse(readFileSync(join(dir, file), 'utf8'))
    const card = cards[l.id]
    if (!card || !l.title) continue
    if (l.steps) {
      for (const step of l.steps) {
        if (!step.explanation) continue
        examples.push({
          title: l.title,
          query: step.title,
          body: clean(step.explanation),
          check: card.question,
        })
      }
    } else if (l.concept) {
      examples.push({
        title: l.title,
        query: l.headline,
        body: l.concept + ' ' + l.experiment,
        check: card.question,
      })
    } else if (l.tasks) {
      examples.push({
        title: l.title,
        query: l.description,
        body: card.idea + ' ' + card.why,
        check: card.question,
      })
    }
  }
}
for (const [id, card] of Object.entries(cards)) {
  if (!examples.some((e) => e.title === card.title))
    examples.push({
      title: card.title,
      query: id,
      body: card.idea + ' ' + card.why,
      check: card.question,
    })
}
const result = []
for (const example of examples) {
  const { title, query, body, check } = example
  const embedding = await embed(
    [title, query, extra.includes(example) ? '' : body].join(' '),
  )
  result.push({
    title,
    query,
    body,
    check,
    embedding: embedding.map((v) => Number(v.toFixed(6))),
  })
}
writeFileSync('.tutor/examples.json', JSON.stringify(result))
console.log('Prepared', result.length, 'server-side tutor explanations.')
