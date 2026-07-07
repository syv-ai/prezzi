<script setup lang="ts">
import SyvFooter from '../components/SyvFooter.vue'
</script>

<template>
  <div class="slidev-layout section w-full h-full grid">
    <div class="my-auto text-center">
      <slot />
    </div>
    <SyvFooter />
  </div>
</template>
