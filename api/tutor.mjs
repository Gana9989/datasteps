import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'
import { getVercelOidcToken } from '@vercel/oidc'
import { cloud, tutorQuota } from '../lib/cloud.mjs'
import {
  allowance,
  issuePass,
  readPass,
  reserveCompute,
} from '../lib/tutor/allowance.mjs'
import { instructions, limits, scrub } from '../lib/tutor/privacy.mjs'

const json = (status, data, extra = {}) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  })
const unavailable = () => json(503, { error: 'Use local help for now.' })
const invalid = () =>
  json(400, { error: 'Check the selected message and consent.' })
const maxBytes = 10000

async function parseRequest(req, provider) {
  if (Number(req.headers.get('content-length')) > maxBytes || !req.body) return
  const reader = req.body.getReader(),
    decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0,
    text = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > maxBytes) {
        await reader.cancel()
        return
      }
      text += decoder.decode(value, { stream: true })
    }
    const data = JSON.parse(text + decoder.decode())
    if (
      data?.consent !== 'share-once' ||
      (data.provider ?? 'openai') !== provider ||
      Object.keys(data).some(
        (k) => k !== 'consent' && k !== 'provider' && !Object.hasOwn(limits, k),
      )
    )
      return
    const clean = {}
    for (const [key, limit] of Object.entries(limits)) {
      const raw = data[key]
      if (raw === undefined && (key === 'code' || key === 'error')) continue
      if (
        typeof raw !== 'string' ||
        !raw.trim() ||
        raw.length > limit ||
        raw !== scrub(raw)
      )
        return
      clean[key] = raw
    }
    return clean
  } catch {
    return
  } finally {
    reader.releaseLock()
  }
}
async function post(fetcher, url, token, body, timeout) {
  const r = await fetcher(url, {
    method: 'POST',
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  })
  if (!r.ok) throw Error('Service unavailable')
  return r.json()
}
// One transaction counts budget per guest per minute and per deployment per UTC day.
// Fail closed if the shared quota store does not accept every command.
async function allowed(ip, env, fetcher, now) {
  const minute = Math.floor(now / 60000),
    day = Math.floor(now / 86400000)
  const guest = createHmac('sha256', env.TUTOR_RATE_SECRET)
    .update(day + '/' + ip)
    .digest('hex')
  const key = 'tutor:m:' + minute + ':' + guest,
    global = 'tutor:d:' + day
  const res = await post(
    fetcher,
    env.UPSTASH_REDIS_REST_URL + '/multi-exec',
    env.UPSTASH_REDIS_REST_TOKEN,
    [
      ['INCR', key],
      ['EXPIRE', key, 120],
      ['INCR', global],
      ['EXPIRE', global, 172800],
    ],
    3000,
  )
  if (
    !Array.isArray(res) ||
    res.length !== 4 ||
    res.some(
      (item) =>
        item?.error || !Number.isSafeInteger(item?.result) || item.result < 1,
    )
  )
    throw Error('Missing quota')
  if (res[2].result > 200) return 86400 - (Math.floor(now / 1000) % 86400)
  return res[0].result > 5 ? 60 - (Math.floor(now / 1000) % 60) : 0
}

async function qwenReply(input, signal, canGenerate) {
  const { studyAnswer } = await import('../lib/tutor/semantic.mjs')
  const notes = await studyAnswer(input, true)
  const { tutorResponse } = await import('../lib/tutor/generate.mjs')
  return tutorResponse(input, notes, () => canGenerate, signal)
}

export async function serveLearner(
  req,
  input,
  sql,
  secret,
  ip,
  now,
  reply = qwenReply,
) {
  const pass = readPass(req, secret, now)
  if (!pass)
    return json(409, { error: 'Review again to refresh your daily allowance.' })
  const meter = allowance(sql, secret, pass, now)
  if (!(await meter.rate(ip)))
    return json(
      429,
      { error: 'Try again shortly.' },
      {
        'Retry-After': String(60 - (Math.floor(now / 1000) % 60)),
      },
    )
  const quota = await meter.read()
  const settle = await reserveCompute(sql, now)
  if (!settle)
    return json(429, {
      error: 'Hosting capacity reached.',
      reason: 'capacity',
      quota,
    })
  let result
  try {
    result = await reply(input, req.signal, quota.remaining > 0)
  } finally {
    await settle()
  }
  if (req.signal.aborted) return unavailable()
  if (result.source !== 'qwen') return json(200, { ...result, quota })
  const updated = await meter.charge()
  if (!updated)
    return json(200, {
      answer: result.reference,
      source: 'semantic',
      quota: { ...quota, remaining: 0 },
    })
  return json(200, { ...result, quota: updated })
}

export async function handle(req, env, fetcher, now = Date.now()) {
  const origin = new URL(req.url).origin
  const provider = env.TUTOR_MODE ?? 'openai'
  const neon = env.ACCOUNT_STORAGE === 'neon'
  const quotaReady = neon
    ? !!env.DATABASE_URL
    : env.UPSTASH_REDIS_REST_TOKEN &&
      /^https:\/\/[a-z0-9-]+\.upstash\.io$/i.test(
        env.UPSTASH_REDIS_REST_URL ?? '',
      )
  const enabled = Boolean(
    (provider === 'semantic' ||
      (provider === 'qwen' && neon) ||
      (provider === 'gateway' && env.VERCEL === '1') ||
      (provider === 'openai' && env.OPENAI_API_KEY)) &&
      quotaReady &&
      env.TUTOR_RATE_SECRET?.length >= 32 &&
      origin === env.TUTOR_ORIGIN &&
      origin.startsWith('https://'),
  )
  if (req.method === 'GET' && enabled && provider === 'qwen') {
    try {
      const secret = env.TUTOR_RATE_SECRET
      const pass = readPass(req, secret, now) ?? issuePass(secret, now)
      const meter = allowance(
        pass.header ? null : cloud(env),
        secret,
        pass,
        now,
      )
      const quota = pass.header ? meter.empty() : await meter.read()
      return json(
        200,
        { available: true, provider, quota },
        pass.header ? { 'Set-Cookie': pass.header } : {},
      )
    } catch {
      return unavailable()
    }
  }
  if (req.method === 'GET')
    return json(
      200,
      enabled ? { available: true, provider } : { available: false },
    )
  if (req.method !== 'POST')
    return json(405, { error: 'Unsupported method.' }, { Allow: 'GET, POST' })
  if (
    req.headers.get('origin') !== origin ||
    !['same-origin', null].includes(req.headers.get('sec-fetch-site'))
  )
    return json(403, { error: 'Same origin required.' })
  if (
    req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !==
    'application/json'
  )
    return json(415, { error: 'JSON required.' })
  if (!enabled) return unavailable()
  const ip = req.headers.get('x-vercel-forwarded-for')
  if (!ip || !isIP(ip)) return unavailable()
  const input = await parseRequest(req, provider)
  if (!input) return invalid()
  try {
    if (provider === 'qwen')
      return await serveLearner(
        req,
        input,
        cloud(env),
        env.TUTOR_RATE_SECRET,
        ip,
        now,
      )
    const retry = neon
      ? await tutorQuota(cloud(env), env.TUTOR_RATE_SECRET, ip, now)
      : await allowed(ip, env, fetcher, now)
    if (retry)
      return json(
        429,
        { error: 'Request limit reached.' },
        { 'Retry-After': String(retry) },
      )
    if (provider === 'semantic') {
      const { studyAnswer } = await import('../lib/tutor/semantic.mjs')
      return json(200, { answer: await studyAnswer(input) })
    }
    const gateway = provider === 'gateway'
    const result = await post(
      fetcher,
      gateway
        ? 'https://ai-gateway.vercel.sh/v1/responses'
        : 'https://api.openai.com/v1/responses',
      gateway ? await getVercelOidcToken() : env.OPENAI_API_KEY,
      {
        model: gateway ? 'openai/gpt-4.1-mini' : 'gpt-4.1-mini',
        store: false,
        max_output_tokens: 360,
        instructions,
        input: JSON.stringify(input),
      },
      12000,
    )
    const text = result.output
      ?.find((o) => o.type === 'message' && o.role === 'assistant')
      ?.content?.find((o) => o.type === 'output_text')?.text
    if (
      typeof text !== 'string' ||
      !text.trim() ||
      result.status !== 'completed'
    )
      return unavailable()
    return json(200, { answer: scrub(text).slice(0, 2200) })
  } catch {
    return unavailable()
  }
}

export default { fetch: (request) => handle(request, process.env, fetch) }
