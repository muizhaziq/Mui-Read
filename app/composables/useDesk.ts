// The library (projects, documents, originals, coverage checks) and the view state.
// Saved in this browser's localStorage. First visit starts with the sample project.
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
// Progress of Claude runs, kept per project so one project's run never shows on another.
type Progress = { summary: string; summarising: boolean; cover: string; covering: boolean }
const IDLE: Progress = Object.freeze({ summary: '', summarising: false, cover: '', covering: false })
const progressBy = reactive<Record<string, Progress>>({})
const progressFor = (pid: string) => (progressBy[pid] ||= { ...IDLE })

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
const progress = computed<Progress>(() => (ui.pid && progressBy[ui.pid]) || IDLE)

/** Share a character budget across documents so a big project can't overflow the prompt. */
const share = (total: number, n: number, cap: number) => Math.min(cap, Math.floor(total / Math.max(1, n)))

const newest = (a: Doc[]) => [...a].sort((x, y) => (y.added || 0) - (x.added || 0))
const sectionDocs = (k: SectionKey) => newest(pdocs.value.filter(d => (d.section || 'other') === k))

function matches(d: Doc) {
  const q = ui.q.trim().toLowerCase()
  if (!q) return true
  const s = d.simple || {}
  return [d.title, s.oneLiner, ...arr<any>(s.glossary).map(g => g.term + ' ' + g.meaning)].join(' ').toLowerCase().includes(q)
}

// ---------- actions ----------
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

const claude = useClaude()

async function addDocument(got: ReadResult, opts: { section: SectionKey; project: string; source: string }) {
  const lead = `You turn hard documents into an easy read. ${READER} This document is filed as: ${SEC[opts.section]?.l || 'Other'}.\n`
  const raw = got.image
    ? await claude.json(lead + 'Read the document in the attached image.\n' + SHAPE, { image: got.image })
    : await claude.json(lead + SHAPE + '\n\nDOCUMENT' + (got.text.length > LIMIT ? ' (first part only)' : '') + ':\n' + got.text.slice(0, LIMIT))
  const c = cleanSimple(raw)
  const id = uid()
  lib.originals[id] = (got.text || '').slice(0, 120000)
  lib.docs[id] = { project: opts.project, section: opts.section, title: c.title, source: opts.source, added: Date.now(), truncated: got.text.length > LIMIT, simple: c.simple }
  ui.pid = opts.project || '_loose'
  ui.doc = id
  return id
}

async function writeSummary() {
  const p = project.value
  if (!p) return
  const pg = progressFor(p.id)
  if (pg.summarising) return
  pg.summarising = true
  pg.summary = 'Claude is reading every document in this project…'
  const per = share(120000, pdocs.value.length, 6000)
  const ds = pdocs.value.map(d => `[${SEC[d.section]?.l || 'Other'}] ${d.title}\n${JSON.stringify(d.simple || {}).slice(0, per)}`).join('\n\n')
  try {
    const r = await claude.json<any>(`You explain a product to a new team member. ${READER}\nPROJECT NAME: ${p.name}\nPROJECT NOTE: ${p.intro || '(none)'}\nDOCUMENT SUMMARIES:\n${ds}\n\nReturn JSON only: {"oneLiner": what the product is in one plain sentence (max 35 words), "whatItIs": 2 to 3 plain sentences on what it does, "whoItsFor": 1 to 2 sentences on who uses it and for what, "parts": 3 to 6 items of {"label": a main part or module in max 4 words, "note": max 12 words}, "openQuestions": 2 to 5 things the documents leave unclear that a designer should ask about}. Where the documents are only references (other companies' products), say the product is still being defined and describe what the references show.`)
    const summary: ProjectSummary = {
      oneLiner: str(r?.oneLiner), whatItIs: str(r?.whatItIs), whoItsFor: str(r?.whoItsFor),
      parts: arr<any>(r?.parts).map(i => ({ label: str(i?.label), note: str(i?.note) })).filter(i => i.label).slice(0, 6),
      openQuestions: arr(r?.openQuestions).map(str).filter(Boolean),
    }
    const target = lib.projects[p.id]
    if (target) Object.assign(target, { summary, summaryAt: Date.now() })
    pg.summary = ''
  } catch (e) {
    pg.summary = errMsg(e)
  } finally {
    pg.summarising = false
  }
}

async function runCoverage() {
  const pid = ui.pid
  if (!pid) return
  const pg = progressFor(pid)
  if (pg.covering) return
  const reqs = pdocs.value.filter(d => d.section === 'requirement')
  const refs = pdocs.value.filter(d => d.section === 'reference')
  pg.covering = true
  pg.cover = `Claude is checking your requirements against ${plural(refs.length, 'reference')}. This takes a minute or two…`
  try {
    const reqTxt = reqs.map(d => `### ${d.title}\n${(lib.originals[d.id] || '').slice(0, 20000) || JSON.stringify(d.simple)}`).join('\n\n').slice(0, 45000)
    const per = share(140000, refs.length, 15000)
    const refTxt = refs.map((d, i) => `### R${i + 1}: ${d.title}\nSUMMARY: ${JSON.stringify(d.simple || {}).slice(0, Math.floor(per / 3))}\nORIGINAL: ${(lib.originals[d.id] || '').slice(0, per - Math.floor(per / 3))}`).join('\n\n')
    const r = await claude.json<any>(`You check product requirements against reference products. ${READER}\n\nREQUIREMENT DOCUMENTS:\n${reqTxt}\n\nREFERENCE PRODUCTS:\n${refTxt}\n\nList the distinct requirements (at most 15, each rewritten as one plain sentence of max 20 words). For each, judge every reference R1..R${refs.length}: "covered" (the reference clearly does it), "partly" (does some of it, or only with another product), "missing" (the material shows it doesn't, or it is clearly outside its job), or "unclear" (the material doesn't say). Judge only from the material given.\nReturn JSON only: {"summary": 1 to 2 plain sentences on the overall picture, "rows": [{"req": string, "results": [{"ref": "R1", "level": "covered|partly|missing|unclear", "note": why, max 18 words}]}]}`, { tier: 'complex' })
    if (!lib.projects[pid]) return // the project was deleted while Claude was checking
    lib.coverage[pid] = {
      at: Date.now(),
      docs: [...reqs, ...refs].map(d => d.id),
      summary: str(r?.summary),
      refs: refs.map((d, i) => ({ id: 'R' + (i + 1), doc: d.id, title: d.title.split(':')[0]! })),
      rows: arr<any>(r?.rows).slice(0, 15).map(x => ({
        req: str(x?.req),
        results: arr<any>(x?.results).map(y => ({ ref: str(y?.ref), level: (Object.hasOwn(LV, y?.level) ? y.level : 'unclear') as Level, note: str(y?.note) })),
      })).filter(x => x.req),
    }
    pg.cover = ''
  } catch (e) {
    pg.cover = errMsg(e)
  } finally {
    pg.covering = false
  }
}

async function askAbout(d: Doc, question: string, onText: (t: string) => void, signal: AbortSignal) {
  const others = pdocs.value.filter(x => x.id !== d.id).map(x => `- [${SEC[x.section]?.l || 'Other'}] ${x.title}: ${str(x.simple?.oneLiner)}`).join('\n').slice(0, 20000) || '(none)'
  const prompt = `You are a patient tutor. ${READER} Answer the question in plain text (no markdown symbols), short paragraphs, under 220 words unless asked for more. Base the answer on the document. If it doesn't cover something, say so, then give general background clearly labelled as general knowledge.\n\nPROJECT: ${project.value?.name || 'none'}\nDOCUMENT (${SEC[d.section]?.l || 'Other'}): ${d.title}\nPLAIN SUMMARY: ${JSON.stringify(d.simple || {})}\nORIGINAL TEXT (may be cut short):\n${(lib.originals[d.id] || '').slice(0, 45000) || '(not available)'}\n\nOTHER DOCUMENTS IN THIS PROJECT:\n${others}\n\nQUESTION: ${question}`
  return claude.stream(prompt, { signal, onText })
}

function openAdd(sec?: SectionKey) {
  if (!claude.available.value) { ui.status = 'Adding documents needs Claude, which isn’t set up on this site yet.'; return }
  dialogs.addSec = sec || null
  dialogs.add = true
}
function openProj(p?: Project | null) { dialogs.editing = p || null; dialogs.proj = true }

export function useDesk() {
  return {
    lib, ui, dialogs, progress, claude,
    projects, docs, hasLoose, project, pdocs, coverage, openDoc,
    newest, sectionDocs, matches,
    go, open, setRs, saveProject, deleteProject, updateDoc, deleteDoc,
    addDocument, writeSummary, runCoverage, askAbout, openAdd, openProj,
  }
}
