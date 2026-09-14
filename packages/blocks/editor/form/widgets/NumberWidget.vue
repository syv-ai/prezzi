<script setup lang="ts">
import type { FieldSpec } from '../../schema'
import { ref, watch } from 'vue'

const props = defineProps<{ spec: FieldSpec, modelValue: any }>()
const emit = defineEmits<{ 'update:modelValue': [value: any] }>()

const local = ref(props.modelValue ?? '')
watch(() => props.modelValue, (v) => { if ((v ?? '') !== local.value) local.value = v ?? '' })
function onInput(e: Event) {
  const raw = (e.target as HTMLInputElement).value
  local.value = raw
  emit('update:modelValue', raw === '' ? null : Number(raw))
}
</script>

<template>
  <div class="syvw-field">
    <label class="syvw-label">{{ spec.name }}</label>
    <input class="syvw-inp" type="number" :value="local" @input="onInput">
    <div v-if="spec.note" class="syvw-note">{{ spec.note }}</div>
  </div>
</template>
