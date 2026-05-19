<script setup lang="ts">
import SyvLogo from '../components/SyvLogo.vue'
</script>

<template>
  <div class="slidev-layout end w-full h-full bg-[var(--syv-bg)] text-[var(--syv-fg)] flex flex-col justify-center items-center gap-12">
    <SyvLogo class="h-20 w-auto" />
    <div v-if="$frontmatter.message" class="text-3xl font-light text-gray-200">
      {{ $frontmatter.message }}
    </div>
    <slot />
  </div>
</template>
