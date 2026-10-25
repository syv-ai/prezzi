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
  <div class="audience-element audience-poll" :class="{ 'audience-joinable': mode === 'live' && !noJoin && code }">
    <AudienceProblem :message="problem" />
    <div ref="body" class="audience-body">
      <BarChart v-if="results" :values="counts" :rows="rows" />
      <div ref="slot" class="audience-slot"><slot /></div>
    </div>
    <AudienceJoinCorner v-if="mode === 'live' && !noJoin && code" :code="code" :url="joinUrl" />
  </div>
</template>

<style scoped>
.audience-element { position: relative; }
.audience-joinable { padding-right: 7.5rem; min-height: 8rem; }
.audience-body { position: relative; isolation: isolate; }
.audience-slot { position: relative; z-index: 1; }
.audience-slot :deep(h2) { font-family: var(--font-display); font-weight: 400; font-size: 1.9rem; line-height: 1.2; margin: 0 0 1.1rem; color: var(--fg); }
.audience-slot :deep(ul) { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.55rem; }
.audience-slot :deep(li) {
  margin: 0; padding: 0.65rem 6.5rem 0.65rem 1.1rem; font-size: 1.4rem; line-height: 1.3; color: var(--fg);
  border: 1px solid var(--surface-strong); border-radius: 0.45rem;
}
.audience-slot :deep(li)::before, .audience-slot :deep(li)::marker { content: none; }
</style>
