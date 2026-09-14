<script setup lang="ts">
import SyvFooter from './SyvFooter.vue'

defineProps<{
  title?: string
  subtitle?: string
  eyebrow?: string
  source?: string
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
      <div class="frame-content">
        <slot />
      </div>
    </div>
    <SyvFooter :source="source" />
  </div>
</template>
