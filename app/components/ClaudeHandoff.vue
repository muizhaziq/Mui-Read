<script setup lang="ts">
// Runs one Claude step through the user's own Claude.ai chat:
// 1. copy a prompt, paste it into Claude.ai   2. paste Claude's JSON reply back here.
const props = withDefaults(defineProps<{
  build: () => string | Promise<string>
  apply: (reply: unknown) => void | Promise<void>
  note?: string
  applyLabel?: string
}>(), { note: '', applyLabel: 'Save' })
const emit = defineEmits<{ done: [] }>()

const copied = ref(false)
const manual = ref('')
const reply = ref('')
const msg = ref('')
const copyMsg = ref('')
const busy = ref(false)
const box = ref<HTMLTextAreaElement>()

async function copy() {
  if (busy.value) return
  busy.value = true
  copyMsg.value = ''
  try {
    const prompt = await props.build()
    if (await copyText(prompt)) { copied.value = true; manual.value = '' }
    else {
      // Some browsers block copying after a file has been read. Let the user copy by hand.
      manual.value = prompt
      nextTick(() => box.value?.select())
    }
  } catch (e) {
    copyMsg.value = errText(e)
  } finally {
    busy.value = false
  }
}

async function save() {
  msg.value = ''
  try {
    await props.apply(parseReply(reply.value))
    reply.value = ''
    copied.value = false
    emit('done')
  } catch (e) {
    msg.value = errText(e)
  }
}
</script>

<template>
  <div class="rounded-xl border border-line bg-panel p-4 text-[15px] sm:p-5">
    <ol class="m-0 flex list-none flex-col gap-5 p-0">
      <li class="flex gap-3">
        <span class="grid size-6 flex-none place-items-center rounded-full bg-panel2 text-xs font-medium tabular-nums">1</span>
        <div class="flex-1">
          <p class="m-0 mb-3">Copy the prompt and paste it into a new Claude.ai chat<template v-if="note">. {{ note }}</template></p>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn" :class="!copied && 'btn-pri'" :disabled="busy" @click="copy">
              <AppIcon name="copy" />{{ busy ? 'Preparing…' : copied ? 'Copied' : 'Copy prompt' }}
            </button>
            <a class="btn" :href="CLAUDE_URL" target="_blank" rel="noopener">Open Claude.ai<AppIcon name="external" :size="16" /></a>
          </div>
          <p v-if="copyMsg" class="mt-2 mb-0 text-sm font-medium text-accent" role="status">{{ copyMsg }}</p>
          <template v-if="manual">
            <p class="mt-3 mb-1 text-sm text-mute">Your browser blocked copying. Select all of this and copy it</p>
            <textarea ref="box" readonly :value="manual" class="field h-28 w-full resize-y font-mono text-xs" @focus="box?.select()" />
          </template>
        </div>
      </li>
      <li class="flex gap-3">
        <span class="grid size-6 flex-none place-items-center rounded-full bg-panel2 text-xs font-medium tabular-nums">2</span>
        <div class="flex-1">
          <p class="m-0 mb-3">Claude answers with a block of JSON. Copy it with the block’s copy button and paste it here</p>
          <textarea v-model="reply" class="field min-h-28 w-full resize-y font-mono text-sm" placeholder="Paste Claude’s reply" aria-label="Claude’s reply" />
          <button type="button" class="btn btn-pri mt-2" :disabled="!reply.trim()" @click="save">{{ applyLabel }}</button>
          <p v-if="msg" class="mt-2 mb-0 text-sm font-medium text-accent" role="status">{{ msg }}</p>
        </div>
      </li>
    </ol>
  </div>
</template>
