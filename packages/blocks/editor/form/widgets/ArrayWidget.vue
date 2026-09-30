<script setup lang="ts">
import type { FieldSpec } from '../../schema'
import { computed } from 'vue'
import { resolveWidget } from '../resolveWidget'

const props = defineProps<{ spec: FieldSpec, modelValue: any }>()
const emit = defineEmits<{ 'update:modelValue': [value: any] }>()

const rows = computed<any[]>(() => Array.isArray(props.modelValue) ? props.modelValue : [])
const isObjectArray = computed(() => !!props.spec.items?.length)
const scalarSpec = computed<FieldSpec>(() => ({ name: props.spec.name, type: props.spec.itemType ?? 'string', max: props.spec.max }))
const singular = computed(() => props.spec.name.replace(/s$/, ''))

function emitRows(next: any[]) { emit('update:modelValue', next) }
function updateScalar(i: number, value: any) { const n = rows.value.slice(); n[i] = value; emitRows(n) }
function updateSub(i: number, key: string, value: any) { const n = rows.value.slice(); n[i] = { ...n[i], [key]: value }; emitRows(n) }
function addRow() {
  const blank = isObjectArray.value
    ? Object.fromEntries(props.spec.items!.map(it => [it.name, it.type === 'boolean' ? false : '']))
    : props.spec.itemType === 'number' ? null : ''
  emitRows([...rows.value, blank])
}
function removeRow(i: number) { const n = rows.value.slice(); n.splice(i, 1); emitRows(n) }
</script>

<template>
  <div class="syvw-field">
    <div class="syvw-array-head">
      <label class="syvw-label">{{ spec.name }}</label>
      <button type="button" class="syvw-add" @click="addRow">+ add {{ singular }}</button>
    </div>
    <div v-if="spec.note" class="syvw-note">{{ spec.note }}</div>
    <div class="syvw-array">
      <div v-for="(row, i) in rows" :key="i" class="syvw-item">
        <div class="syvw-item-head">
          <span>{{ singular }} {{ i + 1 }}</span>
          <button type="button" class="syvw-rm" @click="removeRow(i)">✕</button>
        </div>
        <template v-if="isObjectArray">
          <component
            :is="resolveWidget(sub)"
            v-for="sub in spec.items"
            :key="sub.name"
            :spec="sub"
            :model-value="row?.[sub.name]"
            @update:model-value="updateSub(i, sub.name, $event)"
          />
        </template>
        <component
          v-else
          :is="resolveWidget(scalarSpec)"
          :spec="scalarSpec"
          :model-value="row"
          @update:model-value="updateScalar(i, $event)"
        />
      </div>
    </div>
  </div>
</template>
