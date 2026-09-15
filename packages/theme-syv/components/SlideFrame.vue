<script setup lang="ts">
import SyvFooter from './SyvFooter.vue'

defineProps<{
  title?: string
  subtitle?: string
  eyebrow?: string
  source?: string
  /** 'high' seats the content a quarter of the way down the space left under
      the headline instead of halfway, for blocks that otherwise float low. */
  align?: 'center' | 'high'
}>()
</script>

<template>
  <div class="slidev-layout slide-frame">
    <div class="frame-body">
      <div v-if="title || subtitle || eyebrow || $slots.eyebrow" class="frame-title">
        <div v-if="eyebrow || $slots.eyebrow" class="frame-eyebrow">
          <slot name="eyebrow">{{ eyebrow }}</slot>
        </div>
        <h1 v-if="title" class="frame-title-text">{{ title }}</h1>
        <div v-if="subtitle" class="frame-subtitle">{{ subtitle }}</div>
      </div>
      <div class="frame-content" :class="{ 'is-high': align === 'high' }">
        <slot />
      </div>
    </div>
    <SyvFooter :source="source" />
  </div>
</template>
