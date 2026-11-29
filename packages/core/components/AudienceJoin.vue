<script setup lang="ts">
import { computed } from 'vue'
import { audienceMode, audienceUi } from '../setup/audience-ui'

/** How to join: a big QR code with the code and address, beside the slot's text. */
const mode = computed(audienceMode)
const code = computed(() => audienceUi.snapshot?.code ?? '')
const url = computed(() => audienceUi.snapshot?.joinUrl ?? '')
const address = computed(() => url.value.replace(/^https?:\/\//, ''))
</script>

<template>
  <div class="audience-element audience-join">
    <div class="audience-slot"><slot /></div>
    <div class="join-card">
      <QrCode v-if="mode === 'live' && url" class="join-qr" :value="url" />
      <div v-else-if="mode === 'idle'" class="join-qr join-qr-empty" />
      <div v-if="mode === 'live' && code" class="join-code">{{ code }}</div>
      <div v-if="mode === 'live' && url" class="join-address">{{ address }}</div>
    </div>
  </div>
</template>

<style scoped>
.audience-element { display: flex; align-items: center; gap: 4rem; }
.audience-slot { flex: 1; }
.audience-slot :deep(h2) { font-family: var(--prezzi-font-display); font-weight: 300; font-size: 2.6rem; line-height: 1.15; margin: 0 0 1rem; color: var(--prezzi-fg); }
.join-card { display: flex; flex-direction: column; align-items: center; gap: 1rem; }
.join-qr { width: 13.5rem; border-radius: 1rem; }
.join-qr-empty { aspect-ratio: 1; background: var(--prezzi-surface); border-radius: 1rem; }
.join-code { font-family: var(--prezzi-font-display); font-weight: 600; font-size: 2.6rem; letter-spacing: 0.2em; padding-left: 0.2em; color: var(--prezzi-fg); line-height: 1; margin-top: 0.3rem; }
.join-address { font-size: 1.1rem; color: var(--prezzi-muted); }
</style>
