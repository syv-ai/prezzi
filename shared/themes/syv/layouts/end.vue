<script setup lang="ts">
import SyvLogo from '../components/SyvLogo.vue'
</script>

<template>
  <div class="slidev-layout end w-full h-full bg-[var(--bg)] text-[var(--fg)] flex flex-col justify-center items-center gap-12">
    <SyvLogo class="h-20 w-auto" />
    <div
      v-if="$frontmatter.message"
      class="text-3xl font-light"
      style="color: var(--muted); font-family: var(--font-display);"
    >
      {{ $frontmatter.message }}
    </div>
    <slot />
  </div>
</template>
