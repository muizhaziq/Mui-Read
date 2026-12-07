<script setup lang="ts">
// Overview: the binder spine (one divider per section) beside the product summary.
const { project, pdocs, coverage, sectionDocs, newest, go, summaryPrompt, saveSummary, openAdd } = useDesk()
const explaining = ref(false)
watch(project, () => { explaining.value = false })

const rows = computed(() => SECS.filter(s => s.k !== 'other').map((s, i) => {
  const list = sectionDocs(s.k)
  const summarised = s.k === 'overview' && !!project.value?.summary
  const label = list.length
    ? list.map(d => d.title.split(':')[0]).slice(0, 3).join(', ')
    : summarised ? `Summary built from ${plural(pdocs.value.length, 'document')}` : 'Nothing here yet'
  return { s, i, label, n: list.length, empty: !list.length && !summarised }
}))
const counts = computed(() => covCounts(coverage.value))
const total = computed(() => counts.value.ok + counts.value.pt + counts.value.no + counts.value.un)
const sm = computed(() => project.value?.summary)
const others = computed(() => newest(pdocs.value.filter(d => !SEC[d.section] || d.section === 'other' || d.section === 'overview')))
const hubDiagram = computed<Diagram>(() => ({ type: 'hub', title: 'The main parts', center: project.value?.name || '', items: sm.value?.parts || [] }))
</script>

<template>
  <div>
    <div class="grid grid-cols-1 items-start gap-8 lg:grid-cols-[5fr_6fr] lg:gap-10">
      <!-- spine -->
      <div>
        <h2 class="mb-1 text-[22px]">This project at a glance</h2>
        <p class="mb-5 max-w-[65ch] text-mute">Each divider is a section. Click one to open it</p>
        <div class="flex flex-col gap-8 pt-6">
          <button
            v-for="r in rows" :key="r.s.k"
            class="tabbed block w-full cursor-pointer rounded-xl rounded-l-sm border px-5 pt-4 pb-4 text-left transition-colors duration-150 hover:border-mute"
            :class="[`s-${r.s.k}`, r.empty ? 'border-dashed border-line bg-panel2' : 'border-line bg-panel']"
            :style="{ '--tab-x': `min(${r.i * 19}%, calc(100% - 96px))` }" :data-tab="r.s.l" @click="go(r.s.k as TabKey)"
          >
            <b class="flex justify-between gap-3 font-medium" :class="r.empty && 'text-mute'">
              <span class="truncate">{{ r.label }}</span><span class="text-mute tabular-nums">{{ r.n }}</span>
            </b>
            <small class="mt-1 block truncate text-[13px] text-mute">{{ r.s.d }}</small>
          </button>
          <button
            class="tabbed s-compare block w-full cursor-pointer rounded-xl rounded-l-sm border px-5 pt-4 pb-4 text-left transition-colors duration-150 hover:border-mute"
            :class="total ? 'border-line bg-panel' : 'border-dashed border-line bg-panel2'"
            style="--tab-x: min(76%, calc(100% - 96px))" data-tab="Ref vs Req" @click="go('compare')"
          >
            <b class="flex justify-between gap-3 font-medium" :class="!total && 'text-mute'">
              <span>{{ total ? `${counts.ok} of ${total} checks covered` : 'No coverage check yet' }}</span>
              <span v-if="total" class="text-mute tabular-nums">{{ Math.round((counts.ok / total) * 100) }}%</span>
            </b>
            <CoverageBar v-if="total" :counts="counts" />
            <small v-else class="mt-1 block text-[13px] text-mute">Compares each requirement with each reference product</small>
          </button>
        </div>
      </div>

      <!-- summary -->
      <div v-if="sm">
        <h2 class="mb-1 text-[22px]">What this product is</h2>
        <p class="mb-5 max-w-[40ch] text-[clamp(21px,2.3vw,26px)] leading-snug font-normal tracking-[-0.01em]">{{ sm.oneLiner }}</p>
        <div class="mb-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-x-6 gap-y-3">
          <div><h4 class="mb-1 text-[13px] text-mute">What it does</h4><p class="m-0">{{ sm.whatItIs }}</p></div>
          <div><h4 class="mb-1 text-[13px] text-mute">Who it’s for</h4><p class="m-0">{{ sm.whoItsFor }}</p></div>
        </div>
        <div class="s-overview"><DiagramFigure :diagram="hubDiagram" /></div>
        <div v-if="sm.openQuestions?.length" class="mt-8">
          <h3 class="mb-3 text-lg">Questions to clear up</h3>
          <ul class="mt-2 list-disc pl-5"><li v-for="(q, i) in sm.openQuestions" :key="i" class="my-1">{{ q }}</li></ul>
        </div>
        <p class="mt-6 flex flex-wrap items-center gap-2 text-[13px] text-mute">
          <span>{{ sm.sample ? 'Sample summary written by Claude from the sample documents. ' : '' }}Written {{ day(project?.summaryAt) }} from {{ plural(pdocs.length, 'document') }}</span>
          <button class="btn btn-ghost btn-sm" :aria-expanded="explaining" @click="explaining = !explaining"><AppIcon v-if="!explaining" name="refresh" :size="16" />{{ explaining ? 'Close' : 'Rewrite' }}</button>
        </p>
        <ClaudeHandoff v-if="explaining" :build="summaryPrompt" :apply="saveSummary" apply-label="Save summary" @done="explaining = false" />
      </div>
      <div v-else class="rounded-2xl bg-panel2 p-5">
        <h2 class="mb-1 text-[22px]">What this product is</h2>
        <p class="m-0 max-w-[65ch] text-mute">
          {{ pdocs.length ? `Claude can read all ${plural(pdocs.length, 'document')} in this project and explain the product in plain words, with a diagram of its main parts.` : 'Add documents to this project first. Then Claude can explain the whole product in one page.' }}
        </p>
        <template v-if="pdocs.length">
          <button v-if="!explaining" class="btn btn-pri mt-3" @click="explaining = true">Explain this product</button>
          <div v-else class="mt-4"><ClaudeHandoff :build="summaryPrompt" :apply="saveSummary" apply-label="Save summary" @done="explaining = false" /></div>
        </template>
        <button v-else class="btn btn-pri mt-3" @click="openAdd('overview')"><AppIcon name="plus" />Add a document</button>
      </div>
    </div>

    <div v-if="others.length" class="mt-10">
      <h3 class="mb-3 text-lg">Overview and other documents</h3>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-x-4 gap-y-10 pt-6">
        <DocCard v-for="d in others" :key="d.id" :doc="d" />
      </div>
    </div>
  </div>
</template>
