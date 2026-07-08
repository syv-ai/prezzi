import type { Component } from 'vue'
import type { FieldSpec } from '../schema'
import TextWidget from './widgets/TextWidget.vue'
import TextareaWidget from './widgets/TextareaWidget.vue'
import NumberWidget from './widgets/NumberWidget.vue'
import BooleanWidget from './widgets/BooleanWidget.vue'
import ArrayWidget from './widgets/ArrayWidget.vue'
import EnumWidget from './widgets/EnumWidget.vue'
import ImageWidget from './widgets/ImageWidget.vue'

const TEXTAREA_THRESHOLD = 120

export function resolveWidget(spec: FieldSpec): Component {
  switch (spec.type) {
    case 'number': return NumberWidget
    case 'boolean': return BooleanWidget
    case 'array': return ArrayWidget
    case 'enum': return EnumWidget
    case 'image': return ImageWidget
    case 'string':
    default:
      return (spec.max ?? 0) > TEXTAREA_THRESHOLD ? TextareaWidget : TextWidget
  }
}
