<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useSlideContext } from '@slidev/client'
import { useNav } from '@slidev/client/composables/useNav.ts'
import { audienceUi } from '../setup/audience-ui'
import { useAudienceElement } from '../setup/use-audience-element'
import { useSlotRows } from '../setup/use-slot-rows'

/**
 * A quiz question. The slot holds the question (text, images) and `ul > li`
 * options; `data-correct` marks the right one. In the live deck it takes one
 * click step: arriving shows the question ("Gør dig klar" on phones), Next starts
 * the countdown, and the answers are revealed when time is up or everyone answered.
 */
const props = defineProps<{ audienceId?: string; seconds?: number | string; noJoin?: boolean }>()
const body = ref<HTMLElement>()
const slot = ref<HTMLElement>()
const seconds = computed(() => {
  const n = Math.round(Number(props.seconds ?? 20))
  return Number.isFinite(n) && n > 0 ? Math.min(n, 600) : 20
})
const { mode, summary, problem, code, joinUrl, quiz, live } = useAudienceElement('quiz', props, slot, () => ({ seconds: seconds.value }))

// The click step that starts the quiz: dev server only, so builds and exports keep their clicks.
// Every window showing the slide sends start-quiz; the session starts it once and never again.
const { $clicksContext, $page } = useSlideContext()
const { currentSlideNo } = useNav()
const clickKey = `audience-quiz-${Math.random().toString(36).slice(2)}`
onMounted(() => {
  if (!import.meta.env.DEV || !audienceUi.enabled || !$clicksContext) return
  const info = $clicksContext.calculateSince('+1')
  if (!info) return
  $clicksContext.register(clickKey, info)
  // Only a step forward on this slide starts it: arriving (also from the next slide, at its last
  // click) or a jump past the slide never does.
  watch(() => $clicksContext.current, (now, before) => {
    if (before < info.start && now >= info.start && live.value && currentSlideNo.value === $page.value && quiz.value?.endsAt === undefined)
      audienceUi.act({ type: 'start-quiz', id: props.audienceId! })
  })
})
onBeforeUnmount(() => $clicksContext?.unregister(clickKey))
const rows = useSlotRows(body, slot)
const result = computed(() => summary.value?.kind === 'quiz' ? summary.value : null)
const revealed = computed(() => !!result.value?.revealed)

const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | undefined
watch(() => quiz.value?.endsAt, (endsAt) => {
  clearInterval(tick)
  if (endsAt) tick = setInterval(() => { now.value = Date.now() }, 200)
}, { immediate: true })
onBeforeUnmount(() => clearInterval(tick))
const left = computed(() => quiz.value?.endsAt && !revealed.value ? Math.max(0, Math.ceil((quiz.value.endsAt - now.value) / 1000)) : null)
</script>

<template>
  <div class="audience-element audience-quiz" :class="{ 'quiz-revealed': revealed }">
    <AudienceProblem :message="problem" />
    <div ref="body" class="audience-body">
      <div v-if="left !== null" class="quiz-timer">{{ left }}</div>
      <div v-if="mode === 'live' && result && result.answered && !revealed" class="quiz-answered">
        <div class="i-carbon:user-multiple" /> {{ result.answered }}
      </div>
      <div ref="slot" class="audience-slot"><slot /></div>
      <template v-if="revealed && result">
        <div
          v-for="(row, index) in rows"
          :key="index"
          class="quiz-result"
          :class="result.correct.includes(index) ? 'quiz-correct' : 'quiz-wrong'"
          :style="{ top: `${row.top}px`, left: `${row.left}px`, width: `${row.width}px`, height: `${row.height}px` }"
        >
          <span v-if="result.correct.includes(index)" class="quiz-mark">✓</span>
          <span class="quiz-count">{{ result.counts[index] ?? 0 }}</span>
        </div>
      </template>
    </div>
    <AudienceJoinCorner v-if="mode === 'live' && !noJoin && code" :code="code" :url="joinUrl" />
  </div>
</template>

<style scoped>
.audience-element { position: relative; display: flex; align-items: center; gap: 4rem; }
.audience-body { position: relative; isolation: isolate; flex: 1; min-width: 0; }
.audience-slot :deep(h2) { font-family: var(--prezzi-font-display); font-weight: 300; font-size: 2.25rem; line-height: 1.2; margin: 0 0 2rem; color: var(--prezzi-fg); padding-right: 5rem; }
.audience-slot :deep(img) { max-height: 9rem; border-radius: 0.6rem; margin-bottom: 1.2rem; }
.audience-slot :deep(ul) { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
.audience-slot :deep(li) {
  margin: 0; padding: 1.2rem 4.5rem 1.2rem 1.5rem; font-size: 1.4rem; font-weight: 600; line-height: 1.25; color: #fff;
  border-radius: 0.8rem; min-height: 4.6rem; display: flex; align-items: center;
}
.audience-slot :deep(li)::before, .audience-slot :deep(li)::marker { content: none; }
/* The same four colours as the phone's buttons, so the room can match them. */
.audience-slot :deep(li:nth-child(4n+1)) { background: #0d9488; }
.audience-slot :deep(li:nth-child(4n+2)) { background: #b95433; }
.audience-slot :deep(li:nth-child(4n+3)) { background: #6366f1; }
.audience-slot :deep(li:nth-child(4n+4)) { background: #a16207; }
.quiz-timer {
  position: absolute; top: 0; right: 0; z-index: 2; min-width: 4rem; text-align: right;
  font-family: var(--prezzi-font-display); font-weight: 600; font-size: 2.4rem; line-height: 1; color: var(--prezzi-fg); font-variant-numeric: tabular-nums;
}
.quiz-answered { position: absolute; top: 0.6rem; right: 5rem; display: flex; gap: 0.4rem; align-items: center; color: var(--prezzi-muted); font-size: 1rem; }
/* The reveal: wrong options fade under a veil, the right one keeps its colour and gets a tick. */
.quiz-result { position: absolute; z-index: 2; border-radius: 0.8rem; display: flex; align-items: center; justify-content: flex-end; gap: 0.7rem; padding-right: 1.3rem; transition: background 0.5s ease; }
.quiz-wrong { background: color-mix(in srgb, var(--prezzi-bg) 70%, transparent); }
.quiz-mark { font-size: 1.5rem; line-height: 1; color: #fff; }
.quiz-count { font-family: var(--prezzi-font-display); font-weight: 600; font-size: 1.6rem; color: #fff; font-variant-numeric: tabular-nums; }
.quiz-wrong .quiz-count { color: color-mix(in srgb, var(--prezzi-fg) 70%, transparent); }
</style>
