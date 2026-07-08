<script setup lang="ts">
import type { FieldSpec } from '../schema'
import { computed } from 'vue'
import { resolveWidget } from './resolveWidget'
import EnumWidget from './widgets/EnumWidget.vue'
import './form.css'

const props = defineProps<{ fields: FieldSpec[], modelValue: Record<string, any>, layouts?: string[] }>()
const emit = defineEmits<{ change: [key: string, value: any] }>()

const layoutField = computed<FieldSpec>(() => ({
  name: 'layout', type: 'enum', required: true, enum: props.layouts ?? [],
  note: 'Switch block layout',
}))
</script>

<template>
  <div class="syvw-form">
    <EnumWidget
      v-if="layouts?.length"
      :spec="layoutField"
      :model-value="modelValue.layout"
      @update:model-value="emit('change', 'layout', $event)"
    />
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
