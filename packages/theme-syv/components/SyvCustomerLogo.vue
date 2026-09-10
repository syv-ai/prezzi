<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  name: string
  class?: string
}>()

// Eagerly resolve all customer logos at build time.
// Keys look like '../assets/customer-logos/logo-01.png'.
const all = import.meta.glob('../assets/customer-logos/*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>

const src = computed(() => {
  const match = Object.entries(all).find(([path]) =>
    path.endsWith(`/${props.name}.png`),
  )
  if (!match) {
    throw new Error(
      `SyvCustomerLogo: no logo named "${props.name}" (looked in packages/theme-syv/assets/customer-logos/)`,
    )
  }
  return match[1]
})
</script>

<template>
  <img :src="src" :class="$props.class" :alt="name" class="object-contain" />
</template>
