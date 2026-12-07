import Anthropic from '@anthropic-ai/sdk'

// One endpoint for every Claude feature in the app.
//   mode "json": returns the parsed JSON object Claude wrote (simplify, summary, coverage check)
//   mode "text": streams plain text as it is written (questions about a document)

const MODEL = 'claude-opus-5-5'
const EFFORT = { quick: 'low', default: 'medium', complex: 'high' } as const
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const
const MAX_PROMPT = 250_000
// Thinking counts toward max_tokens on this model, so leave plenty of room. Streaming avoids HTTP timeouts.
const MAX_TOKENS = 64_000
const DROPPED = '\n\n[The connection to Claude dropped, so this answer may be cut short. Ask again to get the rest.]'

type Body = {
  mode?: 'json' | 'text'
  prompt?: string
  tier?: string
  image?: { media_type?: string; data?: string }
}

let client: Anthropic | null = null

export default defineEventHandler(async (event) => {
  if (!hasClaudeKey()) {
    throw createError({ statusCode: 503, statusMessage: 'not_configured', message: 'ANTHROPIC_API_KEY is not set on the server' })
  }
  const body = await readBody<Body>(event)
  const prompt = typeof body?.prompt === 'string' ? body.prompt : ''
  if (!prompt) throw createError({ statusCode: 400, statusMessage: 'bad_request', message: 'Missing prompt' })
  if (prompt.length > MAX_PROMPT) throw createError({ statusCode: 413, statusMessage: 'too_large', message: 'Prompt is too long' })
  const mode = body.mode === 'text' ? 'text' : 'json'
  const effort = body.tier && Object.hasOwn(EFFORT, body.tier) ? EFFORT[body.tier as keyof typeof EFFORT] : 'medium'

  const content: Anthropic.Beta.BetaContentBlockParam[] = []
  if (body.image) {
    const mt = body.image.media_type as (typeof IMAGE_TYPES)[number]
    if (!IMAGE_TYPES.includes(mt) || typeof body.image.data !== 'string') throw createError({ statusCode: 400, statusMessage: 'bad_image', message: 'Unsupported image' })
    content.push({ type: 'image', source: { type: 'base64', media_type: mt, data: body.image.data } })
  }
  content.push({ type: 'text', text: prompt })

  client ||= new Anthropic()
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    output_config: { effort },
    // If a safety classifier declines, the API retries on a suitable fallback model in the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content }],
  })

  if (mode === 'text') {
    // Wait for the first event before sending headers, so an early failure
    // (rate limit, bad key, overload) still reaches the page as a proper error.
    const events = stream[Symbol.asyncIterator]()
    let first: IteratorResult<Anthropic.Beta.Messages.BetaRawMessageStreamEvent>
    try { first = await events.next() } catch (e) { throw toHttpError(e) }

    setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
    setResponseHeader(event, 'cache-control', 'no-store')
    const enc = new TextEncoder()
    return new ReadableStream<Uint8Array>({
      async start(ctrl) {
        try {
          for (let r = first; !r.done; r = await events.next()) {
            const ev = r.value
            if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') ctrl.enqueue(enc.encode(ev.delta.text))
          }
          const msg = await stream.finalMessage()
          if (msg.stop_reason === 'refusal') ctrl.enqueue(enc.encode('\n\n[Claude declined to answer this one.]'))
        } catch {
          // Headers are already sent: say what happened in the text and keep what arrived.
          ctrl.enqueue(enc.encode(DROPPED))
        }
        ctrl.close()
      },
      cancel() { stream.abort() },
    })
  }

  try {
    const msg = await stream.finalMessage()
    if (msg.stop_reason === 'refusal') throw createError({ statusCode: 422, statusMessage: 'refused', message: 'Claude declined this request' })
    if (msg.stop_reason === 'max_tokens') throw createError({ statusCode: 502, statusMessage: 'too_long', message: 'Claude’s answer was too long to finish' })
    const text = msg.content.map(b => (b.type === 'text' ? b.text : '')).join('')
    const json = parseJson(text)
    if (json === undefined) throw createError({ statusCode: 502, statusMessage: 'bad_json', message: 'Claude’s answer was not valid JSON' })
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
  if (e instanceof Anthropic.PermissionDeniedError) return createError({ statusCode: 503, statusMessage: 'bad_key', message: e.message })
  if (e instanceof Anthropic.BadRequestError) {
    // Out of credit comes back as a 400 whose message mentions the credit balance.
    const credit = /credit balance/i.test(e.message)
    return createError({ statusCode: credit ? 402 : 400, statusMessage: credit ? 'no_credit' : 'bad_request', message: e.message })
  }
  if (e instanceof Anthropic.APIError && (e.status === 529 || e.status === 503)) return createError({ statusCode: 503, statusMessage: 'overloaded' })
  if (e instanceof Anthropic.APIError) return createError({ statusCode: 502, statusMessage: 'upstream', message: e.message })
  return createError({ statusCode: 500, statusMessage: 'server_error', message: 'Something went wrong' })
}
