<script setup lang="ts">
defineProps<{ level: Level }>()
</script>

<template>
  <svg width="18" height="18" viewBox="0 0 18 18" class="flex-none" aria-hidden="true">
    <template v-if="level === 'covered'">
      <circle cx="9" cy="9" r="8" fill="var(--ok)" />
      <path d="M5.5 9.2l2.3 2.3 4.7-4.9" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </template>
    <template v-else-if="level === 'partly'">
      <circle cx="9" cy="9" r="7" fill="none" stroke="var(--warn)" stroke-width="2" />
      <path d="M9 2a7 7 0 0 1 0 14z" fill="var(--warn)" />
    </template>
    <template v-else-if="level === 'missing'">
      <circle cx="9" cy="9" r="7" fill="none" stroke="var(--bad)" stroke-width="2" />
      <path d="M6.5 6.5l5 5M11.5 6.5l-5 5" stroke="var(--bad)" stroke-width="2" stroke-linecap="round" />
    </template>
    <template v-else>
      <circle cx="9" cy="9" r="7" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="3 2.5" />
      <circle cx="9" cy="9" r="1.6" fill="var(--mute)" />
    </template>
  </svg>
</template>
