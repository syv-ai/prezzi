<script setup lang="ts">
import type { FieldSpec } from '../../schema'

const props = defineProps<{ spec: FieldSpec, modelValue: any }>()
const emit = defineEmits<{ 'update:modelValue': [value: any] }>()
</script>

<template>
  <div class="syvw-field">
    <label class="syvw-label">{{ spec.name }}<span v-if="spec.required" class="syvw-req">*</span></label>
    <select class="syvw-inp" :value="props.modelValue" @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)">
      <option v-for="opt in spec.enum" :key="opt" :value="opt">{{ opt }}</option>
    </select>
    <div v-if="spec.note" class="syvw-note">{{ spec.note }}</div>
  </div>
</template>
