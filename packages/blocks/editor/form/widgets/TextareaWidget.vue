<script setup lang="ts">
import type { FieldSpec } from '../../schema'
import { computed, ref, watch } from 'vue'

const props = defineProps<{ spec: FieldSpec, modelValue: any }>()
const emit = defineEmits<{ 'update:modelValue': [value: any] }>()

const local = ref((props.modelValue ?? '').toString())
watch(() => props.modelValue, (v) => {
  const s = (v ?? '').toString()
  if (s !== local.value) local.value = s
})
function onInput(e: Event) {
  local.value = (e.target as HTMLTextAreaElement).value
  emit('update:modelValue', local.value)
}
const len = computed(() => local.value.length)
const over = computed(() => props.spec.max != null && len.value > props.spec.max)
</script>

<template>
  <div class="syvw-field">
    <label class="syvw-label">{{ spec.name }}<span v-if="spec.required" class="syvw-req">*</span></label>
    <textarea class="syvw-inp" rows="3" :value="local" @input="onInput" />
    <div v-if="spec.max != null" class="syvw-counter" :class="{ over }">{{ len }}/{{ spec.max }}</div>
    <div v-if="spec.note" class="syvw-note">{{ spec.note }}</div>
  </div>
</template>
