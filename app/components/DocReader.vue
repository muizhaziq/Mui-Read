<script setup lang="ts">
// One document as an easy read: summary, analogy, diagram, points, design notes, glossary, questions.
const props = defineProps<{ doc: Doc }>()
const { ui, lib, projects, updateDoc, deleteDoc, setRs, askAbout, claude } = useDesk()

const s = computed(() => props.doc.simple || {})
const sec = computed(() => props.doc.section || 'other')
const back = computed(() => (SEC[sec.value] && sec.value !== 'other' && sec.value !== 'overview' ? SEC[sec.value].l : 'Overview'))
const link = computed(() => (/^https:\/\//.test(props.doc.source || '') ? props.doc.source : ''))

const section = computed({ get: () => sec.value, set: (v: SectionKey) => updateDoc(props.doc.id, { section: v }) })
const projectId = computed({ get: () => props.doc.project || '', set: (v: string) => updateDoc(props.doc.id, { project: v }) })

// copy
const copyLabel = ref('Copy')
async function copy() {
  const x = s.value
  const t = [props.doc.title, '', x.oneLiner, '', ...arr<any>(x.sections).flatMap(sc => [sc.heading, ...arr<string>(sc.points).map(p => '- ' + p), '']), 'What this means for the design:', ...arr<string>(x.forDesign).map(p => '- ' + p)].join('\n')
  try { await navigator.clipboard.writeText(t); copyLabel.value = 'Copied' } catch { copyLabel.value = 'Copy blocked' }
  setTimeout(() => { copyLabel.value = 'Copy' }, 1600)
}

// delete, with a second click to confirm
const armed = ref(false)
let disarm: ReturnType<typeof setTimeout> | undefined
function del() {
  if (!armed.value) { armed.value = true; disarm = setTimeout(() => { armed.value = false }, 3000); return }
  clearTimeout(disarm)
  deleteDoc(props.doc.id)
}

// questions
const CHIPS = ['Explain it like I am new to this field', 'Which screens and user tasks does this imply?', 'How does this connect to the other documents in this project?', 'What should I ask an expert about this?']
const question = ref('')
const answer = ref('')
let ctl: AbortController | null = null
async function ask(q: string) {
  if (!q.trim()) return
  ctl?.abort()
  ctl = new AbortController()
  answer.value = 'Thinking…'
  try { await askAbout(props.doc, q, t => { answer.value = t }, ctl.signal) }
  catch (e) { const m = errMsg(e); if (m) answer.value = m }
}
onBeforeUnmount(() => ctl?.abort())
watch(() => props.doc.id, () => { ctl?.abort(); answer.value = ''; question.value = '' })

const original = computed(() => lib.originals[props.doc.id] || 'No original text was saved for this one.')
</script>

<template>
  <div :class="`s-${sec}`" :style="{ fontSize: 'var(--rs)' }">
    <button class="btn btn-ghost -mt-2 mb-4 -ml-3 text-[15px]" @click="ui.doc = null"><AppIcon name="back" />{{ back }}</button>

    <div class="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
      <div>
        <h2 class="text-[clamp(26px,3vw,34px)] tracking-[-0.01em]">{{ doc.title }}</h2>
        <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-mute">
          <span class="inline-flex h-6 items-center rounded-md bg-sc px-2 text-xs font-medium text-st">{{ SEC[sec]?.l || 'Other' }}</span>
          <a v-if="link" :href="link" target="_blank" rel="noopener" class="text-accent [overflow-wrap:anywhere]">{{ link.replace(/^https:\/\/(www\.)?/, '') }}</a>
          <span v-else-if="doc.source">{{ doc.source }}</span>
          <span>Added {{ day(doc.added) }}</span>
          <span v-if="doc.truncated">Long document: the first part was simplified</span>
          <span v-if="doc.sample">Sample content</span>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2 text-sm">
        <label class="sr-only" for="mvSec">Section</label>
        <select id="mvSec" v-model="section" class="field min-h-9 py-1 text-sm">
          <option v-for="x in SECS" :key="x.k" :value="x.k">{{ x.l }}</option>
        </select>
        <label class="sr-only" for="mvProj">Project</label>
        <select id="mvProj" v-model="projectId" class="field min-h-9 py-1 text-sm">
          <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
          <option v-if="!doc.project" value="">No project</option>
        </select>
        <button class="btn min-h-9 px-3 text-sm" aria-label="Smaller text" @click="setRs(ui.rs - 1)">A−</button>
        <button class="btn min-h-9 px-3 text-sm" aria-label="Larger text" @click="setRs(ui.rs + 1)">A+</button>
        <button class="btn min-h-9 px-3 text-sm" @click="copy"><AppIcon name="copy" :size="16" />{{ copyLabel }}</button>
        <button class="btn min-h-9 px-3 text-sm" @click="del"><AppIcon name="trash" :size="16" />{{ armed ? 'Click again to delete' : 'Delete' }}</button>
      </div>
    </div>

    <p v-if="s.oneLiner" class="mt-6 mb-5 max-w-[34ch] text-[calc(var(--rs)*1.45)] leading-snug tracking-[-0.01em]">{{ s.oneLiner }}</p>

    <div v-if="s.analogy" class="mb-7 flex max-w-[75ch] items-start gap-3 rounded-xl bg-panel2 px-4 py-4">
      <span class="mt-1 text-accent"><AppIcon name="bulb" /></span>
      <div><b class="font-medium">Think of it like this:</b> {{ s.analogy }}</div>
    </div>

    <div v-if="s.diagram" class="mt-3 rounded-2xl border border-line p-5"><DiagramFigure :diagram="s.diagram" /></div>

    <div v-if="s.sections?.length" class="mt-7 grid grid-cols-[repeat(auto-fit,minmax(min(100%,290px),1fr))] gap-4">
      <section v-for="(x, i) in s.sections" :key="i" class="rounded-xl border border-line px-5 py-4">
        <h3 class="mb-2 text-[calc(var(--rs)*1.02)]">{{ x.heading }}</h3>
        <ul class="list-disc pl-5"><li v-for="(p, j) in x.points" :key="j" class="my-1">{{ p }}</li></ul>
      </section>
    </div>

    <div v-if="s.forDesign?.length" class="mt-8 rounded-2xl bg-accent-soft px-6 py-5">
      <h3 class="mb-2 text-[19px]">What this means for your design</h3>
      <ul class="list-disc pl-5"><li v-for="(t, i) in s.forDesign" :key="i" class="my-1.5 max-w-[75ch]">{{ t }}</li></ul>
    </div>

    <div v-if="s.takeaways?.length" class="mt-8">
      <h3 class="mb-3 text-[19px]">Worth remembering</h3>
      <ol class="list-decimal pl-5"><li v-for="(t, i) in s.takeaways" :key="i" class="my-1">{{ t }}</li></ol>
    </div>

    <div v-if="s.glossary?.length" class="mt-8">
      <h3 class="mb-3 text-[19px]">Words you’ll see</h3>
      <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,250px),1fr))] gap-x-6">
        <div v-for="(g, i) in s.glossary" :key="i" class="border-b border-line py-3">
          <b class="block text-[.95em] font-medium">{{ g.term }}</b>
          <span class="text-[.86em] text-mute">{{ g.meaning }}</span>
        </div>
      </div>
    </div>

    <div class="mt-8">
      <h3 class="mb-3 text-[19px]">Ask about this document</h3>
      <div class="mb-3 flex flex-wrap gap-2">
        <button v-for="c in CHIPS" :key="c" class="btn btn-sm font-normal" :disabled="!claude.available.value" @click="ask(c)">{{ c }}</button>
      </div>
      <form class="flex flex-wrap gap-2" @submit.prevent="ask(question)">
        <input v-model="question" class="field flex-[1_1_240px]" placeholder="Ask in plain words" aria-label="Your question">
        <button class="btn btn-pri" :disabled="!claude.available.value">Ask</button>
      </form>
      <p v-if="claude.available.value === false" class="mt-2 text-sm text-mute">Questions need Claude, which isn’t set up on this site yet</p>
      <div v-if="answer" class="mt-3 max-w-[75ch] rounded-xl bg-panel2 px-4 py-4 whitespace-pre-wrap" role="status">{{ answer }}</div>
    </div>

    <details class="mt-8">
      <summary class="flex min-h-11 cursor-pointer items-center font-medium">Show the original text</summary>
      <div class="max-h-[460px] overflow-auto rounded-ctl bg-panel2 p-4 text-sm whitespace-pre-wrap text-mute">{{ original }}</div>
    </details>
  </div>
</template>
