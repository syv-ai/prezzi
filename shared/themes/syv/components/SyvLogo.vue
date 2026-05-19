<script setup lang="ts">
import logoUrl from '../assets/syv-logo-light.png'

defineProps<{
  class?: string
  alt?: string
}>()
</script>

<template>
  <img
    :src="logoUrl"
    :class="$props.class"
    :alt="alt ?? 'Syv.ai'"
    class="object-contain"
  />
</template>
