<script setup lang="ts">
import { computed } from 'vue'
import { renderSVG } from 'uqr'

/** A QR code for a URL, dark on white so every phone camera reads it. Data only. */
const props = defineProps<{ value: string }>()
const svg = computed(() => props.value ? renderSVG(props.value, { border: 2, ecc: 'M', blackColor: '#0f1115', whiteColor: '#ffffff' }) : '')
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div class="qr-code" v-html="svg" />
</template>

<style scoped>
.qr-code { aspect-ratio: 1; background: #fff; border-radius: 0.4rem; overflow: hidden; }
.qr-code :deep(svg) { display: block; width: 100%; height: 100%; }
</style>
