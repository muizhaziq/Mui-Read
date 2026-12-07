<script setup lang="ts">
const props = withDefaults(defineProps<{ counts: Counts; tall?: boolean }>(), { tall: false })
const total = computed(() => props.counts.ok + props.counts.pt + props.counts.no + props.counts.un || 1)
const parts = computed(() => (['ok', 'pt', 'no', 'un'] as const).filter(k => props.counts[k]).map(k => ({ k, w: (props.counts[k] / total.value) * 100 })))
const color = { ok: 'bg-ok', pt: 'bg-warn', no: 'bg-bad', un: 'bg-mute' }
</script>

<template>
  <div
    class="mt-2 flex gap-0.5 overflow-hidden rounded-full bg-line" :class="tall ? 'h-3' : 'h-2'" role="img"
    :aria-label="`${counts.ok} covered, ${counts.pt} partly, ${counts.no} missing, ${counts.un} not stated`"
  >
    <i v-for="p in parts" :key="p.k" class="block h-full" :class="color[p.k]" :style="{ width: p.w + '%' }" />
  </div>
</template>
