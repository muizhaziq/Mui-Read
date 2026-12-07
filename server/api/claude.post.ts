import Anthropic from '@anthropic-ai/sdk'

// One endpoint for every Claude feature in the app.
//   mode "json": returns the parsed JSON object Claude wrote (simplify, summary, coverage check)
//   mode "text": streams plain text as it is written (questions about a document)

const MODEL = 'claude-opus-5-5'
const EFFORT = { quick: 'low', default: 'medium', complex: 'high' } as const
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const
const MAX_PROMPT = 250_000

type Body = {
  mode?: 'json' | 'text'
  prompt?: string
  tier?: keyof typeof EFFORT
  image?: { media_type?: string; data?: string }
}

let client: Anthropic | null = null

export default defineEventHandler(async (event) => {
  if (!hasClaudeKey()) {
    throw createError({ statusCode: 503, statusMessage: 'not_configured', message: 'ANTHROPIC_API_KEY is not set on the server' })
  }
  const body = await readBody<Body>(event)
  const prompt = typeof body?.prompt === 'string' ? body.prompt : ''
  if (!prompt || prompt.length > MAX_PROMPT) throw createError({ statusCode: 400, message: 'Missing or oversized prompt' })
  const mode = body.mode === 'text' ? 'text' : 'json'
  const effort = EFFORT[body.tier || 'default'] ?? 'medium'

  const content: Anthropic.Beta.BetaContentBlockParam[] = []
  if (body.image) {
    const mt = body.image.media_type as (typeof IMAGE_TYPES)[number]
    if (!IMAGE_TYPES.includes(mt) || typeof body.image.data !== 'string') throw createError({ statusCode: 400, message: 'Unsupported image' })
    content.push({ type: 'image', source: { type: 'base64', media_type: mt, data: body.image.data } })
  }
  content.push({ type: 'text', text: prompt })

  client ||= new Anthropic()
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 32000,
    output_config: { effort },
    // If a safety classifier declines, the API retries on a suitable fallback model in the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content }],
  })

  if (mode === 'text') {
    setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
    setResponseHeader(event, 'cache-control', 'no-store')
    const enc = new TextEncoder()
    return new ReadableStream<Uint8Array>({
      async start(ctrl) {
        try {
          for await (const ev of stream) {
            if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') ctrl.enqueue(enc.encode(ev.delta.text))
          }
          const msg = await stream.finalMessage()
          if (msg.stop_reason === 'refusal') ctrl.enqueue(enc.encode('\n\n[Claude declined to answer this one.]'))
          ctrl.close()
        } catch (e) {
          ctrl.error(e)
        }
      },
      cancel() { stream.abort() },
    })
  }

  try {
    const msg = await stream.finalMessage()
    if (msg.stop_reason === 'refusal') throw createError({ statusCode: 422, statusMessage: 'refused', message: 'Claude declined this request' })
    const text = msg.content.map(b => (b.type === 'text' ? b.text : '')).join('')
    const json = parseJson(text)
    if (json === undefined) throw createError({ statusCode: 502, statusMessage: 'bad_json', message: 'Claude’s answer was not valid JSON. Please try again.' })
    return json
  } catch (e) {
    throw toHttpError(e)
  }
})

/** Pull the first JSON object out of a reply, tolerating code fences or stray words around it. */
function parseJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  try { return JSON.parse(t) } catch {}
  const a = t.indexOf('{'), b = t.lastIndexOf('}')
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)) } catch {} }
  return undefined
}

function toHttpError(e: unknown) {
  if (e && typeof e === 'object' && 'statusCode' in e) return e
  if (e instanceof Anthropic.RateLimitError) return createError({ statusCode: 429, statusMessage: 'rate_limited' })
  if (e instanceof Anthropic.AuthenticationError) return createError({ statusCode: 503, statusMessage: 'bad_key', message: 'The server’s ANTHROPIC_API_KEY was rejected' })
  if (e instanceof Anthropic.BadRequestError) return createError({ statusCode: 400, statusMessage: 'bad_request', message: e.message })
  if (e instanceof Anthropic.APIError) return createError({ statusCode: 502, statusMessage: 'upstream', message: e.message })
  return createError({ statusCode: 500, message: 'Something went wrong' })
}
