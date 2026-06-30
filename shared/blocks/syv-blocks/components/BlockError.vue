<script setup lang="ts">
defineProps<{
  message: string
}>()
</script>

<template>
  <div class="block-error">
    <div class="block-error-label">Block validation error</div>
    <div class="block-error-message">{{ message }}</div>
  </div>
</template>

<style scoped>
.block-error {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.8rem;
  padding: 1.4rem 1.8rem;
  border-left: 4px solid #ef4444;
  background: rgba(239, 68, 68, 0.08);
  border-radius: 0 4px 4px 0;
  max-width: 80ch;
}
.block-error-label {
  font-family: var(--font-body);
  text-transform: uppercase;
  letter-spacing: 0.16em;
  font-size: 0.7rem;
  font-weight: 600;
  color: #ef4444;
}
.block-error-message {
  font-family: var(--font-mono);
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--fg);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
