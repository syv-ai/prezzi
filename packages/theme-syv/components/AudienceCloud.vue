<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAudienceElement } from '../setup/use-audience-element'

/** A word cloud. The slot's text is the prompt; the words people send grow with how often they come. */
const props = defineProps<{ audienceId?: string; noJoin?: boolean }>()
const slot = ref<HTMLElement>()
const { mode, summary, problem, code, joinUrl } = useAudienceElement('cloud', props, slot)
const words = computed(() => summary.value?.kind === 'cloud' ? summary.value.words : [])
</script>

<template>
  <div class="audience-element audience-cloud" :class="{ 'audience-joinable': mode === 'live' && !noJoin && code }">
    <AudienceProblem :message="problem" />
    <div ref="slot" class="audience-slot"><slot /></div>
    <WordCloud v-if="mode === 'live' || mode === 'final'" class="audience-cloud-words" :words="words" />
    <AudienceJoinCorner v-if="mode === 'live' && !noJoin && code" :code="code" :url="joinUrl" />
  </div>
</template>

<style scoped>
.audience-element { position: relative; display: flex; flex-direction: column; gap: 1.5rem; }
.audience-joinable { padding-right: 7.5rem; min-height: 8rem; }
.audience-slot :deep(h2) { font-family: var(--font-display); font-weight: 400; font-size: 1.9rem; line-height: 1.2; margin: 0; color: var(--fg); }
.audience-cloud-words { flex: 1; min-height: 10rem; }
</style>
