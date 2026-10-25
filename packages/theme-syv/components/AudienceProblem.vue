<script setup lang="ts">
/** A setup problem with an audience element, shown only while editing (dev server). Editor chrome, not slide text. */
defineProps<{ message: string }>()
const dev = import.meta.env.DEV
</script>

<template>
  <div v-if="dev && message" class="audience-problem">{{ message }}</div>
</template>

<style scoped>
.audience-problem {
  position: absolute; top: -0.4rem; right: 0; transform: translateY(-100%); z-index: 3;
  font: 600 0.8rem/1.3 system-ui, sans-serif; color: #fff; background: #b91c1c; padding: 0.25rem 0.55rem; border-radius: 0.35rem;
}
</style>
