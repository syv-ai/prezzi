import type { Component } from 'vue'
import type { FieldSpec } from '../schema'
import TextWidget from './widgets/TextWidget.vue'
import TextareaWidget from './widgets/TextareaWidget.vue'

const TEXTAREA_THRESHOLD = 120

export function resolveWidget(spec: FieldSpec): Component {
  switch (spec.type) {
    case 'string':
    default:
      return (spec.max ?? 0) > TEXTAREA_THRESHOLD ? TextareaWidget : TextWidget
  }
}
