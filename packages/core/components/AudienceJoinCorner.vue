<script setup lang="ts">
/** How to join, beside an audience element: the QR code with the room code under it. Data only. */
defineProps<{ code: string; url: string }>()
</script>

<template>
  <div class="join-corner">
    <QrCode class="join-corner-qr" :value="url" />
    <span class="join-corner-code">{{ code }}</span>
  </div>
</template>

<style scoped>
.join-corner { flex: none; display: flex; flex-direction: column; align-items: center; gap: 0.9rem; }
.join-corner-qr { width: 10rem; border-radius: 0.75rem; }
.join-corner-code { font-family: var(--prezzi-font-display); font-weight: 600; letter-spacing: 0.2em; font-size: 1.3rem; line-height: 1; color: var(--prezzi-subtitle, var(--prezzi-fg)); padding-left: 0.2em; }
</style>
