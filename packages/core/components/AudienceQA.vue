<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAudienceElement } from '../setup/use-audience-element'

/** Q&A. The slot's text is the prompt; questions from phones are ranked by upvotes. Presenter view's panel hides them. */
const props = defineProps<{ audienceId?: string; noJoin?: boolean; max?: number | string }>()
const slot = ref<HTMLElement>()
const { mode, summary, problem, code, joinUrl } = useAudienceElement('qa', props, slot)
const items = computed(() => (summary.value?.kind === 'qa' ? summary.value.items : [])
  .slice(0, Number(props.max ?? 4))
  .map(item => ({ id: item.id, label: item.text, value: item.votes })))
</script>

<template>
  <div class="audience-element audience-qa">
    <AudienceProblem :message="problem" />
    <div class="audience-main">
      <div ref="slot" class="audience-slot"><slot /></div>
      <RankedList v-if="mode === 'live' || mode === 'final'" :items="items" value-label="▲" />
    </div>
    <AudienceJoinCorner v-if="mode === 'live' && !noJoin && code" :code="code" :url="joinUrl" />
  </div>
</template>

<style scoped>
.audience-element { position: relative; display: flex; align-items: center; gap: 4rem; }
.audience-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1.6rem; }
.audience-slot :deep(h2) { font-family: var(--prezzi-font-display); font-weight: 300; font-size: 2.25rem; line-height: 1.2; margin: 0; color: var(--prezzi-fg); }
</style>
