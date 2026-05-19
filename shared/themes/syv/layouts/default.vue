<script setup lang="ts">
import SyvFooter from '../components/SyvFooter.vue'
</script>

<template>
  <div class="slidev-layout default w-full h-full bg-[var(--syv-bg)] text-[var(--syv-fg)]">
    <div class="w-full h-full px-12 py-10">
      <slot />
    </div>
    <SyvFooter />
  </div>
</template>
