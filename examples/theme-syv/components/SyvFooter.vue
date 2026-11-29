<script setup lang="ts">
import SyvLogo from './SyvLogo.vue'

defineProps<{
  source?: string
}>()
</script>

<template>
  <footer
    v-if="$nav.currentLayout !== 'cover' && $nav.currentLayout !== 'end'"
    class="syv-footer"
    data-visual-ignore
  >
    <SyvLogo class="syv-footer-logo" />
    <div class="syv-footer-right">
      <span v-if="source" class="frame-source">{{ source }}</span>
      <span class="frame-pagenum">
        {{ String($nav.currentPage).padStart(2, '0') }} / {{ String($nav.total).padStart(2, '0') }}
      </span>
    </div>
  </footer>
</template>
