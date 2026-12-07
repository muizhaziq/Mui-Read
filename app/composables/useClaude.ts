// Browser side of the /api/claude route.
import type { ImagePart } from '~/utils/readFile'

const available = ref<boolean | null>(null)

export function errMsg(e: any): string {
  const code = e?.data?.statusMessage || e?.statusMessage
  const status = e?.statusCode ?? e?.status
  if (e?.name === 'AbortError') return ''
  if (code === 'rate_limited' || status === 429) return 'Claude is busy. Wait a minute and try again.'
  if (code === 'not_configured' || code === 'bad_key') return 'Claude isn’t set up on this site yet. Add ANTHROPIC_API_KEY to the deployment.'
  if (code === 'refused') return 'Claude declined this one. Try different text.'
  if (status === 413) return 'That is too big to send. Try a smaller file or paste part of the text.'
  if (code === 'bad_json') return 'Claude’s answer came back garbled. Please try again.'
  if (e instanceof Error && !status && e.message) return e.message
  return 'Something went wrong. Please try again.'
}

export function useClaude() {
  async function check() {
    try { available.value = (await $fetch<{ claude: boolean }>('/api/status')).claude }
    catch { available.value = false }
  }

  async function json<T = unknown>(prompt: string, opts: { tier?: 'default' | 'complex'; image?: ImagePart } = {}): Promise<T> {
    try {
      return await $fetch<T>('/api/claude', { method: 'POST', body: { mode: 'json', prompt, ...opts } })
    } catch (e) {
      throw new Error(errMsg(e))
    }
  }

  async function stream(prompt: string, opts: { signal?: AbortSignal; onText: (all: string) => void }) {
    const res = await fetch('/api/claude', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode: 'text', tier: 'quick', prompt }),
      signal: opts.signal,
    })
    if (!res.ok) {
      const data = await res.json().catch(() => null)
      throw new Error(errMsg({ status: res.status, data }))
    }
    const reader = res.body!.getReader()
    const dec = new TextDecoder()
    let text = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      text += dec.decode(value, { stream: true })
      opts.onText(text)
    }
    return text
  }

  return { available, check, json, stream }
}
