<script setup lang="ts">
const { lib, dialogs, saveProject, deleteProject } = useDesk()

const el = ref<HTMLDialogElement>()
const nameInput = ref<HTMLInputElement>()
const name = ref('')
const intro = ref('')
const msg = ref('')
const armed = ref(false)
const editing = computed(() => dialogs.editing)
const docCount = computed(() => (editing.value ? Object.values(lib.docs).filter(d => d.project === editing.value!.id).length : 0))

watch(() => dialogs.proj, (open) => {
  if (!open) { el.value?.open && el.value.close(); return }
  name.value = editing.value?.name || ''
  intro.value = editing.value?.intro || ''
  msg.value = ''
  armed.value = false
  nextTick(() => { el.value?.showModal(); nameInput.value?.focus() })
})

function save() {
  const n = name.value.trim()
  if (!n) { msg.value = 'Give the project a name.'; nameInput.value?.focus(); return }
  saveProject(n, intro.value.trim(), editing.value?.id)
  dialogs.proj = false
}
function remove() {
  if (!editing.value) return
  if (!armed.value) { armed.value = true; return }
  deleteProject(editing.value.id)
  dialogs.proj = false
}
</script>

<template>
  <dialog
    ref="el" aria-labelledby="dProjT"
    class="m-auto w-[min(640px,calc(100%-24px))] rounded-2xl border-0 bg-panel p-6 text-ink shadow-[0_24px_60px_-20px_rgb(0_0_0/.45)] sm:p-7"
    @close="dialogs.proj = false"
  >
    <form class="flex flex-col gap-3" @submit.prevent="save">
      <h2 id="dProjT" class="text-[22px]">{{ editing ? 'Edit project' : 'New project' }}</h2>
      <label class="flex flex-col gap-1">
        <span class="text-[13px] font-medium">Project name</span>
        <input ref="nameInput" v-model="name" class="field" required placeholder="Basin modeling platform">
      </label>
      <label class="flex flex-col gap-1">
        <span class="text-[13px] font-medium">One line about it (optional)</span>
        <input v-model="intro" class="field" placeholder="What the product is and who it’s for">
      </label>
      <p class="m-0 min-h-[1.4em] text-sm font-medium text-accent" role="status">{{ msg }}</p>
      <div class="flex flex-wrap items-center justify-end gap-2">
        <button v-if="editing" class="btn btn-ghost mr-auto" type="button" @click="remove">
          <AppIcon name="trash" />{{ armed ? (docCount ? `Click again: also deletes ${plural(docCount, 'document')}` : 'Click again to delete') : 'Delete project' }}
        </button>
        <button class="btn" type="button" @click="dialogs.proj = false">Cancel</button>
        <button class="btn btn-pri" type="submit">{{ editing ? 'Save' : 'Create project' }}</button>
      </div>
    </form>
  </dialog>
</template>
