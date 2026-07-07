<script setup lang="ts">
import SyvFooter from '../components/SyvFooter.vue'
</script>

<template>
  <div class="slidev-layout two-columns w-full h-full grid grid-cols-2">
    <div class="col-left">
      <slot />
    </div>
    <div class="col-right">
      <slot name="right" />
    </div>
    <SyvFooter />
  </div>
</template>
