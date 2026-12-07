<script setup lang="ts">
// The binder's divider tabs. The active tab joins the sheet below it.
const { ui, pdocs, coverage, openDoc, go } = useDesk()

const tabs = computed(() => {
  const c = covCounts(coverage.value)
  const tot = c.ok + c.pt + c.no + c.un
  return [
    ...SECS.filter(s => s.k !== 'other').map(s => ({ k: s.k as TabKey, l: s.l, sm: s.l, n: String(pdocs.value.filter(d => (d.section || 'other') === s.k).length) })),
    { k: 'compare' as TabKey, l: 'Reference vs Requirement', sm: 'Ref vs Req', n: tot ? Math.round((c.ok / tot) * 100) + '%' : '' },
  ]
})
const current = computed(() => {
  const d = openDoc.value
  if (d) return d.section && d.section !== 'other' ? d.section : 'overview'
  return ui.tab
})

const list = ref<HTMLElement>()
function onKey(e: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
  const keys = tabs.value.map(t => t.k)
  const i = keys.indexOf(current.value as TabKey)
  const next = keys[(i + (e.key === 'ArrowRight' ? 1 : keys.length - 1)) % keys.length]!
  go(next)
  nextTick(() => list.value?.querySelector<HTMLElement>(`[data-k="${next}"]`)?.focus())
}
</script>

<template>
  <div
    ref="list" role="tablist" aria-label="Sections"
    class="flex items-end gap-1 overflow-x-auto border-b border-line px-0.5 max-sm:snap-x max-sm:[mask-image:linear-gradient(90deg,#000_calc(100%-32px),transparent)]"
    @keydown="onKey"
  >
    <button
      v-for="t in tabs" :key="t.k" role="tab" :data-k="t.k" :aria-selected="current === t.k" :tabindex="current === t.k ? 0 : -1"
      class="flex min-h-12 flex-none cursor-pointer snap-start items-center gap-2 rounded-t-[10px] border border-b-0 border-line px-4 font-medium whitespace-nowrap transition-colors duration-150 max-sm:px-3"
      :class="[`s-${t.k}`, current === t.k
        ? '-mb-px bg-panel pb-px text-ink shadow-[inset_0_4px_0_var(--sc)]'
        : 'bg-panel2 text-mute shadow-[inset_0_3px_0_var(--sc)] hover:text-ink']"
      @click="go(t.k)"
    >
      <span class="max-sm:hidden">{{ t.l }}</span><span class="sm:hidden">{{ t.sm }}</span>
      <span v-if="t.n && t.n !== '0'" class="text-xs text-mute tabular-nums">{{ t.n }}</span>
    </button>
  </div>
</template>
