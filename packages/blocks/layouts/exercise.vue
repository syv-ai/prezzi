<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import {
  validateEachMaxLength,
  validateFrameText,
  validateMaxCount,
  validateMaxLength,
} from '../utils/assert-count'
import { fieldMax, itemMax } from '../editor/schema'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  title?: string
  subtitle?: string
  eyebrow?: string
  source?: string
  label?: string
  steps?: Array<{ title: string; body?: string }>
  notesTitle?: string
  notes?: Array<{ title: string; body?: string }>
}>()

const validationError =
  validateMaxCount('exercise', 'steps', props.steps?.length ?? 0, 6) ??
  validateMaxCount('exercise', 'notes', props.notes?.length ?? 0, 4) ??
  validateFrameText('exercise', props) ??
  validateMaxLength('exercise', 'label', props.label, fieldMax('exercise', 'label')) ??
  validateMaxLength('exercise', 'notesTitle', props.notesTitle, fieldMax('exercise', 'notesTitle')) ??
  validateEachMaxLength('exercise', 'steps.title', props.steps?.map(s => s.title), itemMax('exercise', 'steps', 'title')) ??
  validateEachMaxLength('exercise', 'steps.body', props.steps?.map(s => s.body), itemMax('exercise', 'steps', 'body')) ??
  validateEachMaxLength('exercise', 'notes.title', props.notes?.map(n => n.title), itemMax('exercise', 'notes', 'title')) ??
  validateEachMaxLength('exercise', 'notes.body', props.notes?.map(n => n.body), itemMax('exercise', 'notes', 'body'))

// The notes rail is optional — without it the steps take the full width.
const hasNotes = (props.notes?.length ?? 0) > 0
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :source="$frontmatter.source"
  >
    <template #eyebrow>
      <span v-if="$frontmatter.label" class="chip is-accent exercise-chip">{{ $frontmatter.label }}</span>
      <span v-if="$frontmatter.eyebrow">{{ $frontmatter.eyebrow }}</span>
    </template>

    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="exercise-body" :class="{ 'has-notes': hasNotes }">
      <ol class="exercise-steps">
        <li v-for="(step, i) in $frontmatter.steps" :key="i" class="exercise-step">
          <div class="exercise-num">{{ i + 1 }}</div>
          <div>
            <div class="exercise-step-title">{{ step.title }}</div>
            <div v-if="step.body" class="exercise-step-body" v-html="step.body" />
          </div>
        </li>
      </ol>

      <div v-if="hasNotes" class="exercise-notes rule-left">
        <div v-if="$frontmatter.notesTitle" class="eyebrow exercise-notes-title">
          {{ $frontmatter.notesTitle }}
        </div>
        <div v-for="(note, i) in $frontmatter.notes" :key="i" class="exercise-note">
          <div class="exercise-note-title">{{ note.title }}</div>
          <div v-if="note.body" class="exercise-note-body" v-html="note.body" />
        </div>
      </div>
    </div>
  </SlideFrame>
</template>
