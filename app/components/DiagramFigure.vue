<script setup lang="ts">
// Diagrams drawn from data: a flow of steps, stacked layers, or a hub with its parts.
// "mini" is the compact version shown inside document cards.
const props = withDefaults(defineProps<{ diagram: Diagram | null | undefined; mini?: boolean }>(), { mini: false })

const items = computed(() => arr<DiagramItem>(props.diagram?.items).slice(0, 6))
const type = computed(() => props.diagram?.type || 'flow')

// Hub: the core sits in the middle cell of a 3×3 grid; parts fill the cells around it.
const SLOTS = [0, 1, 2, 3, 5, 6, 7, 8]
const POS: [number, number][] = [[50, 16], [150, 16], [250, 16], [50, 50], [250, 50], [50, 84], [150, 84], [250, 84]]
const ORDER: Record<number, number[]> = { 1: [1], 2: [3, 4], 3: [1, 3, 4], 4: [1, 3, 4, 6], 5: [0, 2, 3, 4, 6], 6: [0, 2, 3, 4, 5, 7] }
const hub = computed(() => {
  const order = ORDER[items.value.length] || []
  const cells: (DiagramItem | 'core' | null)[] = Array(9).fill(null)
  cells[4] = 'core'
  order.forEach((o, n) => { cells[SLOTS[o]!] = items.value[n]! })
  return { cells, lines: order.map(o => POS[o]!) }
})
</script>

<template>
  <figure v-if="items.length" class="m-0">
    <figcaption v-if="!mini" class="mb-3 font-medium">{{ diagram!.title }}</figcaption>

    <!-- layers -->
    <div v-if="type === 'layers'" class="flex flex-col">
      <div
        v-for="(it, n) in items" :key="n"
        class="-mt-px grid items-center border border-line first:mt-0 first:rounded-t-xl last:rounded-b-xl"
        :class="mini ? 'grid-cols-1 px-3 py-1.5' : 'grid-cols-1 gap-0.5 px-4 py-3 sm:grid-cols-[2fr_3fr] sm:gap-3'"
        :style="{ background: `color-mix(in srgb, var(--sc) ${Math.round(8 + n * (34 / Math.max(1, items.length - 1)))}%, var(--panel))` }"
      >
        <b class="font-medium" :class="mini ? 'text-xs' : 'text-sm'">{{ it.label }}</b>
        <span v-if="!mini" class="text-[13px] leading-snug text-ink/80">{{ it.note }}</span>
      </div>
    </div>

    <!-- hub -->
    <div v-else-if="type === 'hub'" class="relative grid grid-cols-1 items-center sm:grid-cols-3" :class="mini ? 'gap-2' : 'gap-x-4 gap-y-6'">
      <svg class="pointer-events-none absolute inset-0 hidden h-full w-full stroke-line sm:block" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
        <line v-for="(p, n) in hub.lines" :key="n" x1="150" y1="50" :x2="p[0]" :y2="p[1]" stroke-width="1.5" vector-effect="non-scaling-stroke" />
      </svg>
      <template v-for="(c, n) in hub.cells" :key="n">
        <div
          v-if="c === 'core'"
          class="relative order-first rounded-xl border border-sc bg-sc text-center font-medium text-st sm:order-none" :class="mini ? 'p-2 text-xs' : 'px-3 py-4'"
        >{{ diagram!.center || diagram!.title }}</div>
        <div v-else-if="c" class="relative rounded-xl border border-line bg-panel text-center" :class="mini ? 'px-2 py-1.5' : 'px-3 py-2.5'">
          <b class="block font-medium leading-tight" :class="mini ? 'text-xs' : 'text-sm'">{{ c.label }}</b>
          <span v-if="!mini && c.note" class="mt-1 block text-[13px] leading-snug text-mute">{{ c.note }}</span>
        </div>
        <div v-else class="invisible hidden sm:block" />
      </template>
    </div>

    <!-- flow -->
    <ol v-else-if="mini" class="m-0 flex list-none flex-wrap items-center gap-1 p-0">
      <li v-for="(it, n) in items" :key="n" class="rounded-lg border border-line bg-panel2 px-2 py-1 shadow-[inset_0_2px_0_var(--sc)] text-xs font-medium">
        {{ n + 1 }}. {{ it.label }}
      </li>
    </ol>
    <div v-else class="flex flex-col items-stretch gap-2 md:flex-row">
      <template v-for="(it, n) in items" :key="n">
        <div v-if="n" class="self-center text-mute max-md:rotate-90"><AppIcon name="arrow" /></div>
        <div class="flex-1 rounded-xl border border-line bg-panel2 p-3 shadow-[inset_0_3px_0_var(--sc)]">
          <b class="block text-sm font-medium leading-tight">{{ it.label }}</b>
          <span v-if="it.note" class="mt-1 block text-[13px] leading-snug text-mute">{{ it.note }}</span>
        </div>
      </template>
    </div>
  </figure>
</template>
