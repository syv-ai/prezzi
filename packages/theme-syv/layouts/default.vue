<script setup lang="ts">
import SyvFooter from '../components/SyvFooter.vue'
</script>

<template>
  <div class="slidev-layout default">
    <slot />
    <SyvFooter :source="$frontmatter.source" />
  </div>
</template>
