<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import logoLight from '../assets/syv-logo-light.png'
import logoDark from '../assets/syv-logo-dark.png'

defineProps<{
  class?: string
  alt?: string
}>()

const preset = ref<'paper' | 'night'>('night')

onMounted(() => {
  const update = () => {
    const value = document.documentElement.getAttribute('data-preset')
    preset.value = value === 'paper' ? 'paper' : 'night'
  }
  update()
  const observer = new MutationObserver(update)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-preset'] })
})

const logoUrl = computed(() => (preset.value === 'paper' ? logoDark : logoLight))
</script>

<template>
  <img
    :src="logoUrl"
    :class="$props.class"
    :alt="alt ?? 'Syv.ai'"
    class="object-contain"
  />
</template>
