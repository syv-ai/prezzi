<script setup lang="ts">
import SyvLogo from '../components/SyvLogo.vue'
</script>

<template>
  <div class="slidev-layout cover w-full h-full bg-[var(--syv-bg)] text-[var(--syv-fg)]">
    <div class="h-full grid grid-cols-[1fr_auto] items-center gap-16 px-20">
      <div>
        <h1 class="text-9xl font-light text-white leading-[0.95] tracking-tight">
          <slot>{{ $frontmatter.title }}</slot>
        </h1>
        <div v-if="$frontmatter.subtitle" class="mt-6 text-3xl text-gray-200 font-light">
          {{ $frontmatter.subtitle }}
        </div>
      </div>
      <div class="flex justify-end items-center">
        <SyvLogo class="h-40 mr-30 w-auto" />
      </div>
    </div>
  </div>
</template>
