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
    align="high"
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

<style scoped>
/* The chip sits inline with the eyebrow text; .frame-eyebrow supplies the
   shared uppercase tracking, so only the gap is set here. */
.exercise-chip {
  margin-right: 0.9rem;
}

.exercise-body {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr;
  gap: 3.5rem;
}
.exercise-body.has-notes {
  grid-template-columns: 1.15fr 1fr;
}

/* One grid for the whole list rather than one per row: the numeral column is
   then exactly as wide as the widest number and every title lines up on the
   same edge. The rows are <li>, which inherit the default theme's list indent
   (margin-left plus padding-left) — `display: contents` drops that box, and
   the numeral rail lands flush with the headline above it. */
.exercise-steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: max-content 1fr;
  column-gap: 0.9rem;
  row-gap: 1.35rem;
  align-items: baseline;
}
.exercise-step {
  display: contents;
}
.exercise-num {
  font-family: var(--font-display);
  font-variation-settings: var(--display-variation);
  font-variant-numeric: tabular-nums;
  font-size: 1.35rem;
  line-height: 1.2;
  color: var(--accent);
}
.exercise-step-title {
  font-family: var(--font-display);
  font-size: 1.25rem;
  line-height: 1.2;
  color: var(--fg);
}
.exercise-step-body {
  font-family: var(--font-body);
  font-size: 0.95rem;
  line-height: 1.45;
  color: var(--muted);
  margin-top: 0.3rem;
}

.exercise-notes {
  padding-left: 3rem;
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}
.exercise-notes-title {
  margin-bottom: -0.35rem;
}
.exercise-note-title {
  font-family: var(--font-display);
  font-size: 1.1rem;
  line-height: 1.2;
  color: var(--accent);
  margin-bottom: 0.3rem;
}
.exercise-note-body {
  font-family: var(--font-body);
  font-size: 0.95rem;
  line-height: 1.45;
  color: var(--fg);
}
</style>
