<script setup lang="ts">
const { ui, dialogs, projects, addDocument } = useDesk()

const el = ref<HTMLDialogElement>()
const fileInput = ref<HTMLInputElement>()
const file = ref<File | null>(null)
const paste = ref('')
const source = ref('')
const project = ref('')
const section = ref<SectionKey>('reference')
const prog = ref('')
const busy = ref(false)
const over = ref(false)

watch(() => dialogs.add, (open) => {
  if (!open) { el.value?.open && el.value.close(); return }
  file.value = null; paste.value = ''; source.value = ''; prog.value = ''
  if (fileInput.value) fileInput.value.value = ''
  project.value = ui.pid && ui.pid !== '_loose' ? ui.pid : ''
  section.value = dialogs.addSec || (SEC[ui.tab as SectionKey] ? (ui.tab as SectionKey) : 'reference')
  nextTick(() => el.value?.showModal())
})

function close() { if (!busy.value) dialogs.add = false }
function onCancel(e: Event) { e.preventDefault(); close() }
function pick(f?: File | null) { if (f) { file.value = f; prog.value = '' } }

async function go() {
  if (busy.value) return
  const pasted = paste.value.trim()
  if (!file.value && !pasted) { prog.value = 'Choose a file or paste some text first.'; return }
  busy.value = true
  try {
    const got = file.value ? await readFile(file.value, t => { prog.value = t }) : { text: pasted }
    if (!('image' in got && got.image) && got.text.trim().length < 40) throw new Error('There’s almost no readable text in that. For a scanned PDF, add screenshots of the pages instead.')
    prog.value = 'Claude is reading and simplifying it. Long documents take up to a minute…'
    await addDocument(got, { section: section.value, project: project.value, source: source.value.trim() || (file.value ? file.value.name : 'Pasted text') })
    busy.value = false
    dialogs.add = false
  } catch (e) {
    prog.value = errMsg(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <dialog
    ref="el" aria-labelledby="dAddT"
    class="m-auto w-[min(640px,calc(100%-24px))] rounded-2xl border-0 bg-panel p-6 text-ink shadow-[0_24px_60px_-20px_rgb(0_0_0/.45)] sm:p-7"
    @cancel="onCancel" @close="dialogs.add = false"
  >
    <form class="flex flex-col gap-3" @submit.prevent="go">
      <h2 id="dAddT" class="text-[22px]">Add a document</h2>
      <p class="m-0 text-sm text-mute">Drop a file or paste text. You get a plain-language version, a diagram, key terms and what it means for your design.</p>

      <div
        tabindex="0" role="button" aria-label="Choose a file to add"
        class="cursor-pointer rounded-xl border-[1.5px] border-dashed p-5 text-center transition-colors duration-150"
        :class="over ? 'border-accent bg-accent-soft' : 'border-line'"
        @click="fileInput?.click()" @keydown.enter.prevent="fileInput?.click()" @keydown.space.prevent="fileInput?.click()"
        @dragover.prevent="over = true" @dragleave="over = false" @drop.prevent="over = false; pick($event.dataTransfer?.files[0])"
      >
        <b class="block font-medium">{{ file ? 'Ready: ' + file.name : 'Drop a file here, or click to choose' }}</b>
        <small class="text-[13px] text-mute">PDF, Word (.docx), text, Markdown, saved web page (.html) or a screenshot</small>
        <input ref="fileInput" type="file" hidden accept=".pdf,.docx,.txt,.md,.markdown,.csv,.html,.htm,.png,.jpg,.jpeg,.webp,.gif" @change="pick(($event.target as HTMLInputElement).files?.[0])">
      </div>

      <label class="flex flex-col gap-1">
        <span class="text-[13px] font-medium">Or paste the text</span>
        <textarea v-model="paste" class="field min-h-32 resize-y" placeholder="A web page, proposal, requirement list or anything else" />
      </label>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label class="flex flex-col gap-1">
          <span class="text-[13px] font-medium">Project</span>
          <select v-model="project" class="field">
            <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
            <option value="">No project</option>
          </select>
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-[13px] font-medium">Where it came from (optional)</span>
          <input v-model="source" class="field" placeholder="A link or a note">
        </label>
      </div>

      <fieldset class="m-0 flex flex-col gap-1 border-0 p-0">
        <legend class="mb-1 text-[13px] font-medium">Section</legend>
        <div class="flex flex-wrap gap-2">
          <label v-for="s in SECS" :key="s.k" class="relative" :class="`s-${s.k}`">
            <input v-model="section" type="radio" name="sec" :value="s.k" class="peer absolute h-px w-px opacity-0">
            <span class="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-medium peer-checked:border-ink peer-checked:shadow-[inset_0_0_0_1px_var(--ink)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
              <i class="block size-2 rounded-xs bg-sc" />{{ s.l }}
            </span>
          </label>
        </div>
      </fieldset>

      <p class="m-0 text-sm text-mute">This page can’t open websites by itself. Copy a page’s text into the box instead.</p>
      <p class="m-0 min-h-[1.4em] text-sm font-medium text-accent" role="status">{{ prog }}</p>

      <div class="flex flex-wrap items-center justify-end gap-2">
        <button class="btn" type="button" :disabled="busy" @click="close">Cancel</button>
        <button class="btn btn-pri" type="submit" :disabled="busy">Make it easy to read</button>
      </div>
    </form>
  </dialog>
</template>
