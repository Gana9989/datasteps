import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'

// Quantized Qwen3.5-0.8B (Apache-2.0). Fetch once at build time, never in a learner's browser.
const rev = '6ab461498e2023f6e3c1baea90a8f0fe38ab64d0'
const url =
  'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/' +
  rev +
  '/Qwen3.5-0.8B-Q4_K_M.gguf'
const expected =
  'bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517'
const file = '.tutor/qwen35.gguf'
if (process.env.TUTOR_MODE !== 'qwen' && !process.argv.includes('--prepare'))
  process.exit(0)
async function valid(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex') === expected
}
await mkdir('.tutor', { recursive: true })
if (!existsSync(file) || !(await valid(file))) {
  const part = file + '.part'
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(180000) })
      if (!response.ok) throw Error('Model fetch returned ' + response.status)
      await pipeline(response.body, createWriteStream(part))
      if (!(await valid(part))) throw Error('Model checksum mismatch')
      await rename(part, file)
      break
    } catch (err) {
      await rm(part, { force: true })
      if (attempt === 3) throw err
    }
  }
}
console.log('Verified Qwen3.5-0.8B weights')
