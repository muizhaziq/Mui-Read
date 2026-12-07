// The library (projects, documents, originals, coverage checks) and the view state.
// Saved in this browser's localStorage. First visit starts with the sample project.
//
// The site never calls Claude itself. Each Claude step builds a prompt the user pastes
// into a Claude.ai chat (their own plan), then the user pastes Claude's reply back here.
import sample from '~/data/sample.json'
import type { ReadResult } from '~/utils/readFile'

type Lib = {
  projects: Record<string, Omit<Project, 'id'>>
  docs: Record<string, Omit<Doc, 'id'>>
  originals: Record<string, string>
  coverage: Record<string, Coverage>
}
const KEY = 'erd-library-v1'
const hasLS = typeof localStorage !== 'undefined'

const ls = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch { return d } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} },
}

function loadLib(): Lib {
  const empty: Lib = { projects: {}, docs: {}, originals: {}, coverage: {} }
  if (hasLS) {
    const saved = ls.get<Lib | null>(KEY, null)
    if (saved) return { ...empty, ...saved }
  }
  return { ...empty, ...structuredClone(sample as unknown as Lib) }
}

const lib = reactive<Lib>(loadLib())
const ui = reactive({
  pid: (hasLS ? ls.get<string | null>('erd-pid', null) : null),
  tab: (hasLS ? ls.get<TabKey>('erd-tab', 'overview') : 'overview') as TabKey,
  doc: null as string | null,
  q: '',
  status: '',
  rs: hasLS ? ls.get('erd-rs', 17) : 17,
})
const dialogs = reactive({ add: false, addSec: null as SectionKey | null, proj: false, editing: null as Project | null })

let saveQueued = false
watch(lib, () => {
  if (saveQueued || !hasLS) return
  saveQueued = true
  queueMicrotask(() => {
    saveQueued = false
    try { localStorage.setItem(KEY, JSON.stringify(lib)) }
    catch { ui.status = 'This browser is out of storage space. Delete a document to keep saving.' }
  })
}, { deep: true })
watch(() => [ui.pid, ui.tab, ui.rs] as const, ([pid, tab, rs]) => {
  ls.set('erd-pid', pid); ls.set('erd-tab', tab); ls.set('erd-rs', rs)
  if (typeof document !== 'undefined') document.documentElement.style.setProperty('--rs', rs + 'px')
}, { immediate: true })

// ---------- derived ----------
const projects = computed<Project[]>(() =>
  Object.entries(lib.projects).map(([id, p]) => ({ id, ...p })).sort((a, b) => (a.added || 0) - (b.added || 0)))
const docs = computed<Doc[]>(() => Object.entries(lib.docs).map(([id, d]) => ({ id, ...d })))
const hasLoose = computed(() => docs.value.some(d => !d.project))

watchEffect(() => {
  const ok = projects.value.some(p => p.id === ui.pid) || (ui.pid === '_loose' && hasLoose.value)
  if (!ok) ui.pid = projects.value[0]?.id || (hasLoose.value ? '_loose' : null)
  if (!['overview', 'proposal', 'requirement', 'reference', 'compare'].includes(ui.tab)) ui.tab = 'overview'
})

const project = computed(() => projects.value.find(p => p.id === ui.pid))
const pdocs = computed(() => docs.value.filter(d => (d.project || '') === (ui.pid === '_loose' ? '' : ui.pid)))
const coverage = computed(() => (ui.pid ? lib.coverage[ui.pid] : undefined))
const openDoc = computed(() => (ui.doc ? docs.value.find(d => d.id === ui.doc) : undefined))

const newest = (a: Doc[]) => [...a].sort((x, y) => (y.added || 0) - (x.added || 0))
const sectionDocs = (k: SectionKey) => newest(pdocs.value.filter(d => (d.section || 'other') === k))

/** Share a character budget across documents so a big project stays a sensible paste. */
const share = (total: number, n: number, cap: number) => Math.min(cap, Math.floor(total / Math.max(1, n)))

function matches(d: Doc) {
  const q = ui.q.trim().toLowerCase()
  if (!q) return true
  const s = d.simple || {}
  return [d.title, s.oneLiner, ...arr<any>(s.glossary).map(g => g.term + ' ' + g.meaning)].join(' ').toLowerCase().includes(q)
}

// ---------- library actions ----------
function go(tab: TabKey) { ui.tab = tab; ui.doc = null }
function open(id: string) { ui.doc = id }
function setRs(n: number) { ui.rs = Math.max(15, Math.min(23, n)) }

function saveProject(name: string, intro: string, id?: string) {
  if (id && lib.projects[id]) { Object.assign(lib.projects[id], { name, intro }); return id }
  const nid = uid()
  lib.projects[nid] = { name, intro, added: Date.now() }
  ui.pid = nid; ui.tab = 'overview'; ui.doc = null
  return nid
}
function deleteProject(id: string) {
  for (const [did, d] of Object.entries(lib.docs)) if (d.project === id) { delete lib.docs[did]; delete lib.originals[did] }
  delete lib.coverage[id]
  delete lib.projects[id]
  ui.doc = null
}
function updateDoc(id: string, patch: Partial<Doc>) { if (lib.docs[id]) Object.assign(lib.docs[id], patch) }
function deleteDoc(id: string) { delete lib.docs[id]; delete lib.originals[id]; if (ui.doc === id) ui.doc = null }

// ---------- Claude.ai prompts and replies ----------

/** Prompt that turns one document into an easy read. */
function docPrompt(got: ReadResult, section: SectionKey) {
  const lead = `You turn hard documents into an easy read. ${READER} This document is filed as: ${SEC[section]?.l || 'Other'}.\n`
  if (got.image) return lead + 'Read the document in the attached image.\n' + SHAPE + JSON_REPLY
  return lead + SHAPE + JSON_REPLY + '\n\nDOCUMENT' + (got.text.length > LIMIT ? ' (first part only)' : '') + ':\n' + got.text.slice(0, LIMIT)
}
function saveDoc(got: ReadResult, opts: { section: SectionKey; project: string; source: string }, reply: unknown) {
  const c = cleanSimple(reply)
  if (!c.simple.oneLiner && !c.simple.sections.length) throw new Error('That reply has no summary in it. Copy Claude’s whole JSON block and try again.')
  const id = uid()
  lib.originals[id] = (got.text || '').slice(0, 120000)
  lib.docs[id] = { project: opts.project, section: opts.section, title: c.title, source: opts.source, added: Date.now(), truncated: got.text.length > LIMIT, simple: c.simple }
  ui.pid = opts.project || '_loose'
  ui.doc = id
  return id
}

/** Prompt for the project summary on the Overview. */
function summaryPrompt() {
  const p = project.value
  if (!p) return ''
  const per = share(120000, pdocs.value.length, 6000)
  const ds = pdocs.value.map(d => `[${SEC[d.section]?.l || 'Other'}] ${d.title}\n${JSON.stringify(d.simple || {}).slice(0, per)}`).join('\n\n')
  return `You explain a product to a new team member. ${READER}\nPROJECT NAME: ${p.name}\nPROJECT NOTE: ${p.intro || '(none)'}\nDOCUMENT SUMMARIES:\n${ds}\n\nReturn JSON only: {"oneLiner": what the product is in one plain sentence (max 35 words), "whatItIs": 2 to 3 plain sentences on what it does, "whoItsFor": 1 to 2 sentences on who uses it and for what, "parts": 3 to 6 items of {"label": a main part or module in max 4 words, "note": max 12 words}, "openQuestions": 2 to 5 things the documents leave unclear that a designer should ask about}. Where the documents are only references (other companies' products), say the product is still being defined and describe what the references show.${JSON_REPLY}`
}
function saveSummary(reply: unknown) {
  const p = project.value
  const r = (reply && typeof reply === 'object' ? reply : {}) as Record<string, any>
  const summary: ProjectSummary = {
    oneLiner: str(r.oneLiner), whatItIs: str(r.whatItIs), whoItsFor: str(r.whoItsFor),
    parts: arr<any>(r.parts).map(i => ({ label: str(i?.label), note: str(i?.note) })).filter(i => i.label).slice(0, 6),
    openQuestions: arr(r.openQuestions).map(str).filter(Boolean),
  }
  if (!summary.oneLiner) throw new Error('That reply has no summary in it. Copy Claude’s whole JSON block and try again.')
  const target = p && lib.projects[p.id]
  if (target) Object.assign(target, { summary, summaryAt: Date.now() })
}

/** Prompt for Reference vs Requirement, plus the documents it was built from. */
function coveragePrompt() {
  const reqs = pdocs.value.filter(d => d.section === 'requirement')
  const refs = pdocs.value.filter(d => d.section === 'reference')
  const reqTxt = reqs.map(d => `### ${d.title}\n${(lib.originals[d.id] || '').slice(0, 20000) || JSON.stringify(d.simple)}`).join('\n\n').slice(0, 45000)
  const per = share(140000, refs.length, 15000)
  const refTxt = refs.map((d, i) => `### R${i + 1}: ${d.title}\nSUMMARY: ${JSON.stringify(d.simple || {}).slice(0, Math.floor(per / 3))}\nORIGINAL: ${(lib.originals[d.id] || '').slice(0, per - Math.floor(per / 3))}`).join('\n\n')
  const prompt = `You check product requirements against reference products. ${READER}\n\nREQUIREMENT DOCUMENTS:\n${reqTxt}\n\nREFERENCE PRODUCTS:\n${refTxt}\n\nList the distinct requirements (at most 15, each rewritten as one plain sentence of max 20 words). For each, judge every reference R1..R${refs.length}: "covered" (the reference clearly does it), "partly" (does some of it, or only with another product), "missing" (the material shows it doesn't, or it is clearly outside its job), or "unclear" (the material doesn't say). Judge only from the material given.\nReturn JSON only: {"summary": 1 to 2 plain sentences on the overall picture, "rows": [{"req": string, "results": [{"ref": "R1", "level": "covered|partly|missing|unclear", "note": why, max 18 words}]}]}${JSON_REPLY}`
  return { prompt, reqs, refs }
}
function saveCoverage(reply: unknown, used: { reqs: Doc[]; refs: Doc[] }) {
  const pid = ui.pid
  if (!pid || !lib.projects[pid]) return
  const r = (reply && typeof reply === 'object' ? reply : {}) as Record<string, any>
  const rows = arr<any>(r.rows).slice(0, 15).map(x => ({
    req: str(x?.req),
    results: arr<any>(x?.results).map(y => ({ ref: str(y?.ref), level: (Object.hasOwn(LV, y?.level) ? y.level : 'unclear') as Level, note: str(y?.note) })),
  })).filter(x => x.req)
  if (!rows.length) throw new Error('That reply has no requirements in it. Copy Claude’s whole JSON block and try again.')
  lib.coverage[pid] = {
    at: Date.now(),
    docs: [...used.reqs, ...used.refs].map(d => d.id),
    summary: str(r.summary),
    refs: used.refs.map((d, i) => ({ id: 'R' + (i + 1), doc: d.id, title: d.title.split(':')[0]! })),
    rows,
  }
}

/** Prompt for a question about one document. The answer stays in Claude.ai. */
function questionPrompt(d: Doc, question: string) {
  const others = pdocs.value.filter(x => x.id !== d.id).map(x => `- [${SEC[x.section]?.l || 'Other'}] ${x.title}: ${str(x.simple?.oneLiner)}`).join('\n').slice(0, 20000) || '(none)'
  return `You are a patient tutor. ${READER} Answer in short paragraphs, under 220 words unless asked for more. Base the answer on the document. If it doesn't cover something, say so, then give general background clearly labelled as general knowledge.\n\nPROJECT: ${project.value?.name || 'none'}\nDOCUMENT (${SEC[d.section]?.l || 'Other'}): ${d.title}\nPLAIN SUMMARY: ${JSON.stringify(d.simple || {})}\nORIGINAL TEXT (may be cut short):\n${(lib.originals[d.id] || '').slice(0, 45000) || '(not available)'}\n\nOTHER DOCUMENTS IN THIS PROJECT:\n${others}\n\nQUESTION: ${question}`
}

function openAdd(sec?: SectionKey) { dialogs.addSec = sec || null; dialogs.add = true }
function openProj(p?: Project | null) { dialogs.editing = p || null; dialogs.proj = true }

export function useDesk() {
  return {
    lib, ui, dialogs,
    projects, docs, hasLoose, project, pdocs, coverage, openDoc,
    newest, sectionDocs, matches,
    go, open, setRs, saveProject, deleteProject, updateDoc, deleteDoc,
    docPrompt, saveDoc, summaryPrompt, saveSummary, coveragePrompt, saveCoverage, questionPrompt,
    openAdd, openProj,
  }
}
