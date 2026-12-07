<script setup lang="ts">
const { ui, projects, hasLoose, openProj, openAdd } = useDesk()

const pid = computed({
  get: () => ui.pid || '',
  set: (v: string) => { ui.pid = v; ui.doc = null; ui.tab = 'overview' },
})
watch(() => ui.q, () => { ui.doc = null })
</script>

<template>
  <header class="border-b border-line bg-panel">
    <div class="mx-auto flex max-w-[1280px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
      <div class="mr-1 flex items-center gap-2 text-base font-semibold">
        <!-- Mark: a red binder with an amber divider tab -->
        <i class="relative mr-1 block h-6 w-5 flex-none rounded-[3px_6px_6px_3px] bg-accent after:absolute after:top-1 after:-right-1 after:h-2 after:w-1 after:rounded-r-[3px] after:bg-[var(--c-rq)] after:content-['']" />
        <span class="max-sm:hidden">Easy Read Desk</span>
      </div>

      <div class="flex items-center gap-2 max-sm:flex-1">
        <label for="proj" class="sr-only">Project</label>
        <select id="proj" v-model="pid" class="field max-w-[min(400px,34vw)] font-medium [field-sizing:content] max-sm:max-w-none max-sm:flex-1">
          <option v-if="!projects.length && !hasLoose" value="">No projects yet</option>
          <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
          <option v-if="hasLoose" value="_loose">Unsorted documents</option>
        </select>
        <button class="btn max-sm:px-3" aria-label="New project" @click="openProj(null)">
          <AppIcon name="plus" /><span class="max-sm:hidden">New project</span>
        </button>
      </div>

      <div class="relative ml-auto max-w-[340px] flex-[1_1_200px] max-sm:order-last max-sm:max-w-none max-sm:basis-full">
        <span class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mute"><AppIcon name="search" /></span>
        <input v-model="ui.q" type="search" placeholder="Search" aria-label="Search this project" class="field w-full pl-10">
      </div>

      <button class="btn btn-pri max-sm:px-3" @click="openAdd()">
        <AppIcon name="plus" /><span>Add<span class="max-sm:hidden"> document</span></span>
      </button>
    </div>
  </header>
</template>
