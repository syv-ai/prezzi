<script setup lang="ts">
import type { FieldSpec } from '../../schema'

const props = defineProps<{ spec: FieldSpec, modelValue: any }>()
const emit = defineEmits<{ 'update:modelValue': [value: any] }>()
</script>

<template>
  <div class="syvw-field">
    <label class="syvw-toggle" :class="{ on: !!props.modelValue }">
      <input type="checkbox" :checked="!!props.modelValue" @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)">
      <span class="syvw-sw" />
      <span>{{ spec.name }}</span>
    </label>
    <div v-if="spec.note" class="syvw-note">{{ spec.note }}</div>
  </div>
</template>
