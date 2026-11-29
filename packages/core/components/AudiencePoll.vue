<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAudienceElement } from '../setup/use-audience-element'
import { useSlotRows } from '../setup/use-slot-rows'

/**
 * A poll. Its question and options are the slot's text in slides.md (`ul > li`
 * are the options); live results are bars drawn behind those rows.
 */
const props = defineProps<{ audienceId?: string; multi?: boolean; noJoin?: boolean }>()
const body = ref<HTMLElement>()
const slot = ref<HTMLElement>()
const { mode, summary, problem, code, joinUrl } = useAudienceElement('poll', props, slot, () => (props.multi ? { multi: true } : {}))
const rows = useSlotRows(body, slot)
const results = computed(() => mode.value === 'live' || mode.value === 'final')
const counts = computed(() => summary.value?.kind === 'poll' ? summary.value.counts : rows.value.map(() => 0))
</script>

<template>
  <div class="audience-element audience-poll">
    <AudienceProblem :message="problem" />
    <div ref="body" class="audience-body">
      <BarChart v-if="results" :values="counts" :rows="rows" scale="total" />
      <div ref="slot" class="audience-slot"><slot /></div>
    </div>
    <AudienceJoinCorner v-if="mode === 'live' && !noJoin && code" :code="code" :url="joinUrl" />
  </div>
</template>

<style scoped>
.audience-element { position: relative; display: flex; align-items: center; gap: 4rem; }
.audience-body { position: relative; isolation: isolate; flex: 1; min-width: 0; }
.audience-slot { position: relative; z-index: 1; }
.audience-slot :deep(h2) { font-family: var(--prezzi-font-display); font-weight: 300; font-size: 2.25rem; line-height: 1.2; margin: 0 0 2rem; color: var(--prezzi-fg); }
.audience-slot :deep(ul) { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
/* A soft track per option; the result bar fills it from behind (the fill shows through). */
.audience-slot :deep(li) {
  margin: 0; padding: 0.8rem 7rem 0.8rem 1.4rem; font-size: 1.4rem; line-height: 1.3; color: var(--prezzi-fg);
  background: var(--prezzi-surface); border-radius: 0.7rem;
}
.audience-slot :deep(li)::before, .audience-slot :deep(li)::marker { content: none; }
</style>
