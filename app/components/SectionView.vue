<script setup lang="ts">
// One section's documents, or search results when the search box has text.
const props = defineProps<{ section?: SectionKey }>()
const { ui, pdocs, sectionDocs, newest, matches, openAdd } = useDesk()

const TIPS: Partial<Record<SectionKey, string>> = {
  proposal: 'Add the proposal or scope document. You will get the plan explained in plain words, with the steps drawn as a diagram.',
  requirement: 'Add your requirement list or spec. Claude uses it in Reference vs Requirement to check which products already cover each need.',
  reference: 'Add competitor or vendor pages, manuals or papers. Each becomes a short read with a diagram of how the product works.',
}
const q = computed(() => ui.q.trim())
const all = computed(() => (props.section ? sectionDocs(props.section) : []))
const shown = computed(() => (q.value ? newest(pdocs.value.filter(matches)) : all.value))
const s = computed(() => (props.section ? SEC[props.section] : null))
</script>

<template>
  <div>
    <div v-if="q" class="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div>
        <h2 class="mb-1 text-[22px]">Results for “{{ q }}”</h2>
        <p class="m-0 text-mute">{{ plural(shown.length, 'document') }} in this project mention it</p>
      </div>
      <button class="btn" @click="ui.q = ''">Clear search</button>
    </div>
    <div v-else-if="s" class="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div>
        <h2 class="mb-1 text-[22px]">{{ s.l }}</h2>
        <p class="m-0 text-mute">{{ s.d }}</p>
      </div>
      <button class="btn" @click="openAdd(s.k)"><AppIcon name="plus" />Add to {{ s.l }}</button>
    </div>

    <div v-if="shown.length" class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-x-4 gap-y-10 pt-10">
      <DocCard v-for="d in shown" :key="d.id" :doc="d" />
    </div>
    <div v-else class="mx-auto my-5 max-w-[620px] rounded-2xl border-[1.5px] border-dashed border-line p-8 text-center">
      <template v-if="q">
        <h3 class="mb-2 text-[19px]">No matches</h3>
        <p class="mx-auto mb-0 max-w-[52ch] text-mute">Try another word. Search looks at titles, summaries and explained terms.</p>
      </template>
      <template v-else-if="s">
        <h3 class="mb-2 text-[19px]">No {{ s.l.toLowerCase() }} yet</h3>
        <p class="mx-auto mb-4 max-w-[52ch] text-mute">{{ TIPS[s.k] || s.d }}</p>
        <button class="btn btn-pri" @click="openAdd(s.k)"><AppIcon name="plus" />Add to {{ s.l }}</button>
      </template>
    </div>
  </div>
</template>
