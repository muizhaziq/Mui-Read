<script setup lang="ts">
import type { ReadResult } from '~/utils/readFile'

const { ui, dialogs, projects, docPrompt, saveDoc } = useDesk()

const el = ref<HTMLDialogElement>()
const fileInput = ref<HTMLInputElement>()
const file = ref<File | null>(null)
const paste = ref('')
const source = ref('')
const project = ref('')
const section = ref<SectionKey>('reference')
const prog = ref('')
const over = ref(false)
const isImage = computed(() => !!file.value && /\.(png|jpe?g|webp|gif)$/i.test(file.value.name))
// The document as read when the prompt was copied; saved with Claude's reply.
let got: ReadResult | null = null

watch(() => dialogs.add, (open) => {
  if (!open) { el.value?.open && el.value.close(); return }
  file.value = null; paste.value = ''; source.value = ''; prog.value = ''; got = null
  if (fileInput.value) fileInput.value.value = ''
  project.value = ui.pid && ui.pid !== '_loose' ? ui.pid : ''
  section.value = dialogs.addSec || (SEC[ui.tab as SectionKey] ? (ui.tab as SectionKey) : 'reference')
  nextTick(() => el.value?.showModal())
})

function pick(f?: File | null) { if (f) file.value = f }
watch([file, paste], () => { got = null })

async function build() {
  const pasted = paste.value.trim()
  if (!file.value && !pasted) throw new Error('Choose a file or paste some text first.')
  const read = file.value ? await readFile(file.value, t => { prog.value = t }) : { text: pasted }
  prog.value = ''
  if (!read.image && read.text.trim().length < 40) throw new Error('There’s almost no readable text in that. For a scanned PDF, use screenshots of the pages instead.')
  got = read
  return docPrompt(read, section.value)
}

function apply(reply: unknown) {
  if (!got) throw new Error('Copy the prompt first, so the site knows which document this reply is for.')
  saveDoc(got, { section: section.value, project: project.value, source: source.value.trim() || (file.value ? file.value.name : 'Pasted text') }, reply)
  dialogs.add = false
}
</script>

<template>
  <dialog
    ref="el" aria-labelledby="dAddT"
    class="m-auto max-h-[calc(100dvh-32px)] w-[min(680px,calc(100%-24px))] overflow-y-auto rounded-2xl border-0 bg-panel p-6 text-ink shadow-[0_24px_60px_-20px_rgb(0_0_0/.45)] sm:p-7"
    @close="dialogs.add = false"
  >
    <div class="flex flex-col gap-3">
      <h2 id="dAddT" class="text-[22px]">Add a document</h2>
      <p class="m-0 text-sm text-mute">Drop a file or paste text. Claude, in your own Claude.ai chat, turns it into a plain-language version with a diagram, key terms and what it means for your design.</p>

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
        <textarea v-model="paste" class="field min-h-28 resize-y" placeholder="A web page, proposal, requirement list or anything else" />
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

      <ClaudeHandoff
        :build="build" :apply="apply" apply-label="Make it easy to read"
        :note="isImage ? 'Attach your screenshot to that chat too' : ''"
      />
      <p v-if="prog" class="m-0 text-sm text-mute" role="status">{{ prog }}</p>

      <div class="flex justify-end">
        <button class="btn" type="button" @click="dialogs.add = false">Cancel</button>
      </div>
    </div>
  </dialog>
</template>
