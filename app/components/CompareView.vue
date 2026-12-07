<script setup lang="ts">
// Reference vs Requirement: does each reference product cover each requirement?
const { pdocs, coverage: cov, coveragePrompt, saveCoverage, openAdd } = useDesk()

// The documents a copied prompt was built from, so the reply is saved against the same ones.
let used: { reqs: Doc[]; refs: Doc[] } | null = null
const checking = ref(false)
function build() { const c = coveragePrompt(); used = { reqs: c.reqs, refs: c.refs }; return c.prompt }
function apply(reply: unknown) {
  if (!used) throw new Error('Copy the prompt first, so the site knows which documents this reply is about.')
  saveCoverage(reply, used)
}

const reqs = computed(() => pdocs.value.filter(d => d.section === 'requirement'))
const refs = computed(() => pdocs.value.filter(d => d.section === 'reference'))
const ready = computed(() => reqs.value.length > 0 && refs.value.length > 0)
// Out of date when the set of requirement and reference documents changed since the check
// (added, deleted, moved to another section or project), or when the check predates them.
const stale = computed(() => {
  const c = cov.value
  if (!c) return false
  const now = [...reqs.value, ...refs.value].map(d => d.id).sort().join('|')
  if (c.docs) return now !== [...c.docs].sort().join('|')
  return [...reqs.value, ...refs.value].some(d => (d.added || 0) > (c.at || 0))
})
const perRef = computed(() => arr<Coverage['refs'][number]>(cov.value?.refs).map(r => {
  const c: Counts = { ok: 0, pt: 0, no: 0, un: 0 }
  arr<Coverage['rows'][number]>(cov.value?.rows).forEach(row => {
    const x = row.results.find(y => y.ref === r.id)
    c[(x && Object.hasOwn(LV, x.level) ? LV[x.level] : LV.unclear).k]++
  })
  return { r, c }
}))
const cell = (row: Coverage['rows'][number], ref: string) => row.results.find(y => y.ref === ref) || { level: 'unclear' as Level, note: '' }
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div>
        <h2 class="mb-1 text-[22px]">Reference vs Requirement</h2>
        <p class="m-0 text-mute">Which reference product already does each thing your product needs</p>
      </div>
      <button v-if="ready && cov" class="btn" :aria-expanded="checking" @click="checking = !checking">
        <AppIcon v-if="!checking" name="refresh" />{{ checking ? 'Close' : 'Check again' }}
      </button>
    </div>
    <div v-if="ready && checking" class="mt-5">
      <ClaudeHandoff :build="build" :apply="apply" apply-label="Save coverage check" @done="checking = false" />
    </div>

    <div v-if="!ready" class="mx-auto my-5 max-w-[620px] rounded-2xl border-[1.5px] border-dashed border-line p-8 text-center">
      <h3 class="mb-2 text-[19px]">Needs requirements and references</h3>
      <p class="mx-auto mb-4 max-w-[52ch] text-mute">
        This project has {{ plural(reqs.length, 'requirement document') }} and {{ plural(refs.length, 'reference') }}. Add at least one of each, and Claude will check every requirement against every reference.
      </p>
      <div class="flex flex-wrap justify-center gap-2">
        <button v-if="!reqs.length" class="btn" @click="openAdd('requirement')"><AppIcon name="plus" />Add requirements</button>
        <button v-if="!refs.length" class="btn" @click="openAdd('reference')"><AppIcon name="plus" />Add a reference</button>
      </div>
    </div>

    <div v-else-if="!cov && !checking" class="mx-auto my-5 max-w-[620px] rounded-2xl border-[1.5px] border-dashed border-line p-8 text-center">
      <h3 class="mb-2 text-[19px]">Ready to compare</h3>
      <p class="mx-auto mb-4 max-w-[52ch] text-mute">{{ plural(reqs.length, 'requirement document') }} and {{ plural(refs.length, 'reference') }} are in this project. Claude checks every requirement against every reference.</p>
      <button class="btn btn-pri" @click="checking = true">Run the coverage check</button>
    </div>

    <template v-else-if="cov">
      <div v-if="stale && !checking" class="mt-5 flex flex-wrap items-center gap-3 rounded-ctl bg-accent-soft px-4 py-3 text-sm">
        <AppIcon name="refresh" />Documents changed after this check
        <button class="btn btn-sm" @click="checking = true">Check again</button>
      </div>

      <div class="mt-6 mb-6">
        <p class="m-0 max-w-[60ch] text-xl leading-snug">{{ cov.summary }}</p>
        <p class="mt-2 text-[13px] text-mute tabular-nums">
          {{ cov.sample ? 'Sample check made from the sample requirements · ' : '' }}Checked {{ day(cov.at) }} · {{ cov.rows.length }} requirements × {{ cov.refs.length }} references
        </p>
      </div>

      <div class="mb-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-x-8 gap-y-4">
        <div v-for="{ r, c } in perRef" :key="r.id">
          <b class="flex justify-between gap-3 font-medium">
            <span>{{ r.title }}</span><span class="text-sm font-normal text-mute tabular-nums">{{ c.ok + c.pt }} of {{ cov.rows.length }} at least partly</span>
          </b>
          <CoverageBar :counts="c" tall />
        </div>
      </div>

      <div class="mb-6 flex flex-wrap gap-x-4 gap-y-2 text-[13px] text-mute">
        <span v-for="(v, k) in LV" :key="k" class="inline-flex items-center gap-2"><LevelIcon :level="k" />{{ v.label }}</span>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-sm">
          <thead class="max-sm:hidden">
            <tr>
              <th class="border-b border-line px-3 py-3 text-left align-bottom text-[13px] font-medium text-mute">Requirement</th>
              <th v-for="r in cov.refs" :key="r.id" class="border-b border-line px-3 py-3 text-left align-bottom text-[13px] font-medium text-mute">{{ r.title }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in cov.rows" :key="i" class="border-b border-line max-sm:grid max-sm:py-3">
              <td class="px-3 py-3 align-top font-medium sm:w-[34%] max-sm:px-0 max-sm:py-1">{{ row.req }}</td>
              <td v-for="r in cov.refs" :key="r.id" class="px-3 py-3 align-top max-sm:px-0 max-sm:py-1">
                <span class="mb-1 block text-xs text-mute sm:hidden">{{ r.title }}</span>
                <span class="flex items-center gap-2 text-[13px] font-medium"><LevelIcon :level="cell(row, r.id).level" />{{ (Object.hasOwn(LV, cell(row, r.id).level) ? LV[cell(row, r.id).level] : LV.unclear).label }}</span>
                <small v-if="cell(row, r.id).note" class="mt-1 block text-[13px] leading-snug text-mute">{{ cell(row, r.id).note }}</small>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
