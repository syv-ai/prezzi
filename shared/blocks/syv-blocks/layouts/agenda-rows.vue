<script setup lang="ts">
import SyvFooter from 'slidev-theme-syv/components/SyvFooter.vue'

defineProps<{
  // frontmatter is provided by Slidev via $frontmatter; props mirror it for typing
}>()
</script>

<template>
  <div class="slidev-layout agenda agenda-rows w-full h-full px-20 py-16">
    <div class="grid grid-cols-[1fr_2fr] gap-20 h-full">
      <div class="flex flex-col justify-center">
        <h1 class="display-title">{{ $frontmatter.title }}</h1>
        <div v-if="$frontmatter.subtitle" class="mt-6 body-muted">
          {{ $frontmatter.subtitle }}
        </div>
      </div>
      <div class="flex flex-col justify-center">
        <div
          v-for="(item, i) in $frontmatter.items"
          :key="i"
          class="editorial-row"
        >
          <div class="eyebrow">{{ item.eyebrow }}</div>
          <div class="row-title mt-1">{{ item.title }}</div>
          <div v-if="item.body" class="body-muted mt-2">{{ item.body }}</div>
        </div>
      </div>
    </div>
    <SyvFooter />
  </div>
</template>
