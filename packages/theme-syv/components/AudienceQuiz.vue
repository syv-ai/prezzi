<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useAudienceElement } from '../setup/use-audience-element'
import { useSlotRows } from '../setup/use-slot-rows'

/**
 * A quiz question. The slot holds the question (text, images) and `ul > li`
 * options; `data-correct` marks the right one. Started from the nav bar; the
 * countdown runs on the slide and the answers are revealed when time is up.
 */
const props = defineProps<{ audienceId?: string; seconds?: number | string; noJoin?: boolean }>()
const body = ref<HTMLElement>()
const slot = ref<HTMLElement>()
const seconds = computed(() => {
  const n = Math.round(Number(props.seconds ?? 20))
  return Number.isFinite(n) && n > 0 ? Math.min(n, 600) : 20
})
const { mode, summary, problem, code, joinUrl, quiz } = useAudienceElement('quiz', props, slot, () => ({ seconds: seconds.value }))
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
  <div class="audience-element audience-quiz" :class="{ 'audience-joinable': mode === 'live' && !noJoin && code, 'quiz-revealed': revealed }">
    <AudienceProblem :message="problem" />
    <div v-if="left !== null" class="quiz-timer">{{ left }}</div>
    <div v-if="mode === 'live' && result && result.answered && !revealed" class="quiz-answered">
      <div class="i-carbon:user-multiple" /> {{ result.answered }}
    </div>
    <div ref="body" class="audience-body">
      <div ref="slot" class="audience-slot"><slot /></div>
      <template v-if="revealed && result">
        <div
          v-for="(row, index) in rows"
          :key="index"
          class="quiz-result"
          :class="result.correct.includes(index) ? 'quiz-correct' : 'quiz-wrong'"
          :style="{ top: `${row.top}px`, left: `${row.left}px`, width: `${row.width}px`, height: `${row.height}px` }"
        >
          <span class="quiz-count">{{ result.counts[index] ?? 0 }}</span>
        </div>
      </template>
    </div>
    <AudienceJoinCorner v-if="mode === 'live' && !noJoin && code" :code="code" :url="joinUrl" />
  </div>
</template>

<style scoped>
.audience-element { position: relative; }
.audience-joinable { padding-right: 7.5rem; min-height: 8rem; }
.audience-body { position: relative; isolation: isolate; }
.audience-slot :deep(h2) { font-family: var(--font-display); font-weight: 400; font-size: 1.9rem; line-height: 1.2; margin: 0 0 1.1rem; color: var(--fg); padding-right: 5rem; }
.audience-slot :deep(img) { max-height: 9rem; border-radius: 0.5rem; margin-bottom: 1rem; }
.audience-slot :deep(ul) { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 0.7rem; }
.audience-slot :deep(li) {
  margin: 0; padding: 1rem 3.5rem 1rem 1.2rem; font-size: 1.35rem; font-weight: 600; line-height: 1.25; color: #fff;
  border-radius: 0.55rem; min-height: 4rem; display: flex; align-items: center;
}
.audience-slot :deep(li)::before, .audience-slot :deep(li)::marker { content: none; }
/* The same four colours as the phone's buttons, so the room can match them. */
.audience-slot :deep(li:nth-child(4n+1)) { background: #0d9488; }
.audience-slot :deep(li:nth-child(4n+2)) { background: #b95433; }
.audience-slot :deep(li:nth-child(4n+3)) { background: #6366f1; }
.audience-slot :deep(li:nth-child(4n+4)) { background: #a16207; }
.quiz-timer {
  position: absolute; top: 0; right: 0; z-index: 2; min-width: 4rem; text-align: center;
  font-family: var(--font-display); font-weight: 700; font-size: 2.6rem; line-height: 1; color: var(--fg); font-variant-numeric: tabular-nums;
}
.quiz-answered { position: absolute; top: 0.7rem; right: 4.8rem; display: flex; gap: 0.35rem; align-items: center; color: var(--muted); font-size: 1rem; }
.quiz-result { position: absolute; z-index: 2; border-radius: 0.55rem; display: flex; align-items: center; justify-content: flex-end; padding-right: 1rem; transition: background 0.4s; }
.quiz-correct { box-shadow: inset 0 0 0 0.3rem #22c55e; }
.quiz-wrong { background: color-mix(in srgb, var(--bg) 62%, transparent); }
.quiz-count { font-family: var(--font-display); font-weight: 700; font-size: 1.6rem; color: #fff; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4); }
</style>
