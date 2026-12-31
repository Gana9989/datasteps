import type { Context, Message } from './types'
import { scrub, limits, instructions } from './privacy.mjs'

export function prepare(
  c: Context,
  question: string,
  code: boolean,
  error: boolean,
): Message {
  const field = (k: keyof Message, v: string) =>
    scrub(v).slice(0, limits[k]).trim()
  return {
    lesson: field('lesson', c.title),
    step: field('step', c.step),
    goal: field('goal', c.goal),
    question: field('question', question),
    ...(code && c.code?.trim() ? { code: field('code', c.code) } : {}),
    ...(error && c.issue?.trim() ? { error: field('error', c.issue) } : {}),
  }
}
type Model = {
  availability: () => Promise<string>
  create: (opts: { signal: AbortSignal }) => Promise<{
    prompt: (input: string, opts: { signal: AbortSignal }) => Promise<string>
    destroy: () => void
  }>
}
const browserModel = () =>
  (globalThis as typeof globalThis & { LanguageModel?: Model }).LanguageModel
export async function hasModel() {
  try {
    return (await browserModel()?.availability()) === 'available'
  } catch {
    return false
  }
}
export type Provider = 'semantic' | 'openai' | 'gateway' | 'qwen'
export type Allowance = {
  scope: 'browser' | 'account'
  limit: number
  remaining: number
  resetAt: number
}
export async function canSend(
  signal: AbortSignal,
  onQuota?: (quota?: Allowance) => void,
): Promise<Provider | false> {
  try {
    const r = await fetch('/api/tutor', {
      signal,
      redirect: 'error',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      credentials: 'same-origin',
    })
    if (!r.ok) return false
    const { available, provider, quota } = await r.json()
    if (available !== true) return false
    if (!signal.aborted) onQuota?.(provider === 'qwen' ? quota : undefined)
    return provider === 'qwen' ||
      provider === 'semantic' ||
      provider === 'openai' ||
      provider === 'gateway'
      ? provider
      : false
  } catch {
    return false
  }
}
export async function answer(
  message: Message,
  online: boolean,
  signal: AbortSignal,
  provider: Provider = 'openai',
  onSource?: (source: 'qwen' | 'semantic', reference: string) => void,
  onQuota?: (quota: Allowance) => void,
) {
  if (!online) {
    const model = browserModel()
    if (!model || !(await hasModel())) throw Error('No local model')
    const session = await model.create({ signal })
    try {
      const text = await session.prompt(
        instructions + '\n' + JSON.stringify(message),
        { signal },
      )
      if (!text?.trim()) throw Error('Empty reply')
      return scrub(text).slice(0, 2200)
    } finally {
      session.destroy()
    }
  }
  const r = await fetch('/api/tutor', {
    method: 'POST',
    signal,
    redirect: 'error',
    credentials: provider === 'qwen' ? 'same-origin' : 'omit',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...message, consent: 'share-once', provider }),
  })
  if (r.status === 409) throw Error('refresh')
  if (r.status === 429) {
    const body = await r.json().catch(() => null)
    throw Error(body?.reason === 'capacity' ? 'capacity' : 'limit')
  }
  if (!r.ok) throw Error('Unavailable')
  const { answer: text, source, reference, quota } = await r.json()
  if (typeof text !== 'string' || !text.trim()) throw Error('Empty reply')
  if (provider === 'qwen') {
    if (source !== 'semantic' && source !== 'qwen')
      throw Error('Unknown answer source')
    if (quota && !signal.aborted) onQuota?.(quota)
    onSource?.(
      source,
      source === 'qwen' && typeof reference === 'string'
        ? reference.slice(0, 2200)
        : '',
    )
  }
  return text.slice(0, 2200)
}
