<script setup lang="ts">
import type { FieldSpec } from '../schema'
import { resolveWidget } from './resolveWidget'
import './form.css'

defineProps<{ fields: FieldSpec[], modelValue: Record<string, any> }>()
const emit = defineEmits<{ change: [key: string, value: any] }>()
</script>

<template>
  <div class="syvw-form">
    <component
      :is="resolveWidget(field)"
      v-for="field in fields"
      :key="field.name"
      :spec="field"
      :model-value="modelValue[field.name]"
      @update:model-value="emit('change', field.name, $event)"
    />
  </div>
</template>
