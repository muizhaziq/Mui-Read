<script setup lang="ts">
const props = defineProps<{ doc: Doc }>()
const { open } = useDesk()
const sec = computed(() => props.doc.section || 'other')
</script>

<template>
  <button
    class="tabbed flex cursor-pointer flex-col gap-2 rounded-xl rounded-tl-sm border border-line bg-panel p-5 text-left transition-[border-color,transform] duration-150 ease-out hover:border-mute active:scale-[.985]"
    :class="`s-${sec}`" :data-tab="SEC[sec]?.l || 'Other'" @click="open(doc.id)"
  >
    <h3 class="text-[17px]">{{ doc.title }}</h3>
    <p v-if="doc.simple?.oneLiner" class="m-0 line-clamp-3 text-sm text-mute">{{ doc.simple.oneLiner }}</p>
    <DiagramFigure :diagram="doc.simple?.diagram" mini />
    <span class="mt-auto pt-2 text-xs text-mute tabular-nums">
      {{ plural(arr(doc.simple?.glossary).length, 'term') }} explained · added {{ day(doc.added) }}<template v-if="doc.sample"> · sample</template>
    </span>
  </button>
</template>
