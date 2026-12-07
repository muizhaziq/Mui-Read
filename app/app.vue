<script setup lang="ts">
const { ui, openDoc, openProj, claude } = useDesk()

onMounted(async () => {
  await claude.check()
  if (!claude.available.value) ui.status = 'Saved in this browser only. Adding documents and asking questions need Claude, which isn’t set up on this site yet.'
  else ui.status = ''
})

// Scroll back to the tabs when a document opens.
const tabsTop = ref<HTMLElement>()
watch(() => ui.doc, (id) => { if (id && tabsTop.value) scrollTo({ top: tabsTop.value.offsetTop - 8 }) })

const view = computed(() => {
  if (!ui.pid) return 'start'
  if (openDoc.value) return 'doc'
  if (ui.q.trim()) return 'search'
  return ui.tab
})
</script>

<template>
  <div>
    <TopBar />
    <p v-if="ui.status" class="mx-auto mt-2 mb-0 max-w-[1280px] px-4 text-[13px] text-mute sm:px-6 lg:px-8">{{ ui.status }}</p>

    <main class="mx-auto max-w-[1280px] px-4 pt-6 pb-14 sm:px-6 lg:px-8">
      <ProjectHead />
      <div ref="tabsTop">
        <SectionTabs v-if="ui.pid" />
      </div>
      <section
        role="tabpanel"
        class="min-h-[420px] border border-line bg-panel p-[clamp(20px,3vw,36px)]"
        :class="ui.pid ? 'rounded-b-2xl border-t-0' : 'rounded-2xl'"
      >
        <div :key="view + (ui.doc || '')" class="rise">
          <div v-if="view === 'start'" class="mx-auto my-5 max-w-[620px] rounded-2xl border-[1.5px] border-dashed border-line p-8 text-center">
            <h3 class="mb-2 text-[19px]">Create a project to begin</h3>
            <p class="mx-auto mb-4 max-w-[52ch] text-mute">Name the product you’re working on. Then add its documents. Each one is turned into a short plain-language read with a diagram.</p>
            <button class="btn btn-pri" @click="openProj(null)"><AppIcon name="plus" />New project</button>
          </div>
          <DocReader v-else-if="view === 'doc' && openDoc" :doc="openDoc" />
          <SectionView v-else-if="view === 'search'" />
          <OverviewView v-else-if="view === 'overview'" />
          <CompareView v-else-if="view === 'compare'" />
          <SectionView v-else :section="view as SectionKey" />
        </div>
      </section>
    </main>

    <AddDocDialog />
    <ProjectDialog />
  </div>
</template>
