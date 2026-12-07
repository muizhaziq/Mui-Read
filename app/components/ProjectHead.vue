<script setup lang="ts">
const { ui, project, openProj } = useDesk()
</script>

<template>
  <div class="mb-5 flex flex-wrap items-end gap-x-5 gap-y-3">
    <div v-if="!ui.pid">
      <h1 class="text-[32px] tracking-[-0.01em]">Start your first project</h1>
      <p class="mt-2 max-w-[70ch] text-mute">A project keeps everything about one product together: its overview, proposal, requirements and the reference products you learn from.</p>
    </div>
    <div v-else-if="ui.pid === '_loose'">
      <h1 class="text-[32px] tracking-[-0.01em]">Unsorted documents</h1>
      <p class="mt-2 max-w-[70ch] text-mute">Documents that aren’t in a project yet. Open one and choose a project for it.</p>
    </div>
    <template v-else-if="project">
      <div>
        <h1 class="text-[32px] tracking-[-0.01em]">{{ project.name }}</h1>
        <p v-if="project.intro" class="mt-2 max-w-[70ch] text-mute">{{ project.intro }}</p>
      </div>
      <button class="btn ml-auto" @click="openProj(project)"><AppIcon name="edit" />Edit project</button>
    </template>
  </div>
</template>
