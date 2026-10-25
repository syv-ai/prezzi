<script setup lang="ts">
/** The small join hint on an audience element: QR code and code. Data only. */
defineProps<{ code: string; url: string }>()
</script>

<template>
  <div class="join-corner">
    <QrCode class="join-corner-qr" :value="url" />
    <span class="join-corner-code">{{ code }}</span>
  </div>
</template>

<style scoped>
.join-corner {
  position: absolute; right: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; gap: 0.3rem;
  padding: 0.45rem; background: var(--surface-strong); border-radius: 0.6rem; z-index: 2;
}
.join-corner-qr { width: 5.5rem; }
.join-corner-code { font-family: var(--font-display); font-weight: 700; letter-spacing: 0.14em; font-size: 0.95rem; color: var(--fg); }
</style>
