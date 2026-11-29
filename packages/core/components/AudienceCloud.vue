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
  <div class="audience-element audience-cloud">
    <AudienceProblem :message="problem" />
    <div class="audience-main">
      <div ref="slot" class="audience-slot"><slot /></div>
      <WordCloud v-if="mode === 'live' || mode === 'final'" class="audience-cloud-words" :words="words" />
    </div>
    <AudienceJoinCorner v-if="mode === 'live' && !noJoin && code" :code="code" :url="joinUrl" />
  </div>
</template>

<style scoped>
.audience-element { position: relative; display: flex; align-items: center; gap: 4rem; }
.audience-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2.2rem; }
.audience-slot :deep(h2) { font-family: var(--prezzi-font-display); font-weight: 300; font-size: 2.25rem; line-height: 1.2; margin: 0; color: var(--prezzi-fg); }
.audience-cloud-words { min-height: 10rem; }
</style>
