import { readFileSync } from 'node:fs'
import { Tokenizer } from '@huggingface/tokenizers'
import * as ort from 'onnxruntime-web'

function read(name) {
  return JSON.parse(readFileSync('.tutor/' + name, 'utf8'))
}
let encoder, examples
async function init() {
  ort.env.wasm.numThreads = 1
  ort.env.wasm.proxy = false
  const tokenizer = new Tokenizer(
    read('tokenizer.json'),
    read('tokenizer_config.json'),
  )
  const model = await ort.InferenceSession.create(
    readFileSync('.tutor/model_quantized.onnx'),
    { executionProviders: ['wasm'] },
  )
  return { tokenizer, model }
}

// MiniLM produces a vector per token. Mean-pool the unpadded tokens and
// normalize once so a dot product measures semantic similarity.
export async function embed(text) {
  encoder ??= init().catch((error) => {
    encoder = undefined
    throw error
  })
  const { tokenizer, model } = await encoder
  const ids = tokenizer.encode(text).ids.slice(0, 128)
  const n = ids.length
  const tensor = (data) => new ort.Tensor('int64', data, [1, n])
  const output = await model.run({
    input_ids: tensor(BigInt64Array.from(ids, BigInt)),
    attention_mask: tensor(new BigInt64Array(n).fill(1n)),
    token_type_ids: tensor(new BigInt64Array(n)),
  })
  const states = output.last_hidden_state.data
  const vector = new Float64Array(states.length / n)
  for (let i = 0; i < states.length; i++) vector[i % vector.length] += states[i]
  const length = Math.hypot(...vector)
  return Array.from(vector, (x) => x / length)
}

export async function studyAnswer(input, anchor = false) {
  examples ??= read('examples.json')
  const line = Number(input.question.match(/\bline\s+(\d+)/i)?.[1])
  const code = (input.code?.split('\n')[line - 1] ?? input.code ?? '').slice(
    0,
    190,
  )
  const query = [input.question, input.error?.slice(0, 120), code]
    .filter(Boolean)
    .join(' ')
  const vague =
    /^(help|explain|why|how|what|give me|show me|can you)\b/i.test(query) &&
    query.split(/\s+/).length < 6
  const vector = await embed(query)
  const words = new Set(query.toLowerCase().match(/[a-z0-9]+/g))
  const asked = new Set(input.question.toLowerCase().match(/[a-z0-9]+/g))
  const best = examples
    .map((example) => {
      const similarity = vector.reduce(
        (sum, v, i) => sum + v * example.embedding[i],
        0,
      )
      const topic = example.title.toLowerCase()
      const related = topic === input.lesson.toLowerCase()
      const terms = topic.split(/\s+/).filter((w) => w !== 'and')
      const named = terms.filter((t) => words.has(t)).length
      // A comparison explicitly named in the question outweighs the open lesson.
      const comparison =
        topic.includes(' and ') && terms.every((t) => asked.has(t))
      const hits = new Set(example.query.toLowerCase().match(/[a-z]{4,}/g))
      const overlap = [...hits].filter((w) => words.has(w)).length
      const score =
        similarity +
        (comparison ? 0.45 : 0) +
        (related ? (anchor ? 0.32 : vague ? 0.2 : 0.1) : 0) +
        named * 0.13 +
        Math.min(3, overlap) * 0.055
      return { example, score, similarity }
    })
    .sort((a, b) => b.score - a.score)[0]
  if (best.similarity < 0.15 && (anchor || best.score < 0.3))
    return 'Could you name the data science idea or the line that is confusing? Try asking how a change to one mark affects the result.'
  const { title, body, check } = best.example
  return title + '\n\n' + body + '\n\n' + check
}
