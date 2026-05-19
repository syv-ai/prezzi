<script setup lang="ts">
import SyvLogo from './SyvLogo.vue'
</script>

<template>
  <footer
    v-if="$nav.currentLayout !== 'cover' && $nav.currentLayout !== 'end'"
    class="absolute bottom-0 left-0 right-0 px-10 py-4 flex justify-between items-center text-xs text-gray-400 font-light tracking-wider"
  >
    <SyvLogo class="h-5 w-auto opacity-90" />
    <span class="tabular-nums">
      {{ String($nav.currentPage).padStart(2, '0') }} / {{ String($nav.total).padStart(2, '0') }}
    </span>
  </footer>
</template>
