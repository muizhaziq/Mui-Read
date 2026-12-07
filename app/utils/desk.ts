// Shared types, constants and pure helpers. Auto-imported by Nuxt.

export type SectionKey = 'overview' | 'proposal' | 'requirement' | 'reference' | 'other'
export type TabKey = Exclude<SectionKey, 'other'> | 'compare'
export type Level = 'covered' | 'partly' | 'missing' | 'unclear'

export interface DiagramItem { label: string; note: string }
export interface Diagram { type: 'flow' | 'layers' | 'hub'; title: string; center?: string; items: DiagramItem[] }
export interface Simple {
  oneLiner: string
  analogy: string
  diagram: Diagram | null
  sections: { heading: string; points: string[] }[]
  forDesign: string[]
  takeaways: string[]
  glossary: { term: string; meaning: string }[]
}
export interface Doc {
  id: string
  project: string
  section: SectionKey
  title: string
  source: string
  added: number
  truncated?: boolean
  sample?: boolean
  simple: Partial<Simple>
}
export interface ProjectSummary {
  oneLiner: string
  whatItIs: string
  whoItsFor: string
  parts: DiagramItem[]
  openQuestions: string[]
  sample?: boolean
}
export interface Project { id: string; name: string; intro?: string; added: number; summary?: ProjectSummary; summaryAt?: number }
export interface Coverage {
  at: number
  /** Ids of the requirement and reference documents the check was run on */
  docs?: string[]
  sample?: boolean
  summary: string
  refs: { id: string; doc: string; title: string }[]
  rows: { req: string; results: { ref: string; level: Level; note: string }[] }[]
}

export const SECS: { k: SectionKey; l: string; d: string }[] = [
  { k: 'overview', l: 'Overview', d: 'What the product is: introductions, briefs, pitch decks' },
  { k: 'proposal', l: 'Proposal', d: 'What is planned and why: proposals, scopes, plans' },
  { k: 'requirement', l: 'Requirements', d: 'What the product must do: requirement lists, specs, user stories' },
  { k: 'reference', l: 'References', d: 'Existing products and material to learn from: competitor pages, manuals, papers' },
  { k: 'other', l: 'Other', d: 'Anything else for this project' },
]
export const SEC = Object.fromEntries(SECS.map(s => [s.k, s])) as Record<SectionKey, (typeof SECS)[number]>

export const LV: Record<Level, { label: string; k: 'ok' | 'pt' | 'no' | 'un' }> = {
  covered: { label: 'Covered', k: 'ok' },
  partly: { label: 'Partly', k: 'pt' },
  missing: { label: 'Missing', k: 'no' },
  unclear: { label: 'Not stated', k: 'un' },
}

export const arr = <T = unknown>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
export const str = (v: unknown): string => (typeof v === 'string' ? v : '')
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
export const day = (t?: number) => new Date(t || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

export type Counts = { ok: number; pt: number; no: number; un: number }
export function covCounts(cov?: Coverage | null): Counts {
  const c: Counts = { ok: 0, pt: 0, no: 0, un: 0 }
  arr<Coverage['rows'][number]>(cov?.rows).forEach(r => arr<{ level: Level }>(r.results).forEach(x => { c[(Object.hasOwn(LV, x.level) ? LV[x.level] : LV.unclear).k]++ }))
  return c
}

// ---------- prompts (unchanged in meaning from the original app) ----------
export const LIMIT = 60000
export const READER = 'The reader is a UI/UX designer who is not a specialist in this field. Use short sentences and everyday words, explain any jargon you keep, keep every important fact, number and name, and never add facts the material does not contain.'
export const SHAPE = `Return JSON only, exactly this shape:
{"title": plain title, max 8 words,
 "oneLiner": the whole document in one plain sentence, max 35 words,
 "analogy": one everyday comparison that makes the core idea click, max 40 words, or "",
 "diagram": {"type": "flow" for steps or a process, "layers" for things stacked or nested, "hub" for one thing with parts, "title": what the diagram shows in max 7 words, "center": for hub only, the central thing in max 3 words, "items": 3 to 6 items of {"label": max 4 words, "note": max 12 words}},
 "sections": 3 to 6 items of {"heading": a plain heading that states its point, "points": 2 to 5 short plain sentences},
 "forDesign": 3 to 5 short points on what this means for designing a product in this space: who the users are, the tasks they do, the screens, inputs and outputs, and the data they need to see,
 "takeaways": 3 to 5 short things worth remembering,
 "glossary": up to 12 items of {"term": a jargon word or acronym used in the document, "meaning": plain meaning in max 25 words}}
If it is marketing, say what the thing does rather than repeating how good it claims to be.`

/** Sanitise whatever JSON Claude returned into the document shape. */
export function cleanSimple(raw: unknown): { title: string; simple: Simple } {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>
  const dg = r.diagram && typeof r.diagram === 'object' ? r.diagram : null
  return {
    title: str(r.title).slice(0, 120) || 'Untitled document',
    simple: {
      oneLiner: str(r.oneLiner),
      analogy: str(r.analogy),
      diagram: dg
        ? {
            type: ['flow', 'layers', 'hub'].includes(dg.type) ? dg.type : 'flow',
            title: str(dg.title),
            center: str(dg.center),
            items: arr<any>(dg.items).map(i => ({ label: str(i?.label), note: str(i?.note) })).filter(i => i.label).slice(0, 6),
          }
        : null,
      sections: arr<any>(r.sections).map(s => ({ heading: str(s?.heading), points: arr(s?.points).map(str).filter(Boolean) })).filter(s => s.heading || s.points.length),
      forDesign: arr(r.forDesign).map(str).filter(Boolean),
      takeaways: arr(r.takeaways).map(str).filter(Boolean),
      glossary: arr<any>(r.glossary).map(g => ({ term: str(g?.term), meaning: str(g?.meaning) })).filter(g => g.term),
    },
  }
}

// ---------- Claude.ai handoff ----------
export const CLAUDE_URL = 'https://claude.ai/new'
export const JSON_REPLY = '\nReply with the JSON only, inside one ```json code block, and nothing else.'

/** Read the JSON out of a pasted Claude reply, tolerating the code fence and words around it. */
export function parseReply(text: string): unknown {
  const t = text.trim()
  const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = (fenced ? fenced[1]! : t).trim()
  try { return JSON.parse(body) } catch {}
  const a = body.indexOf('{'), b = body.lastIndexOf('}')
  if (a >= 0 && b > a) { try { return JSON.parse(body.slice(a, b + 1)) } catch {} }
  throw new Error('That doesn’t look like Claude’s JSON reply. Use the copy button on Claude’s code block and paste it again.')
}

/** Copy to the clipboard; false when the browser blocks it. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { return false }
}

export const errText = (e: unknown) => (e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.')
