<script lang="ts">
// One id per page load of presenter view: the session counts presenter view open while it hears
// from one, and only a window's first hello opens a room (so after End now it stays closed).
const windowId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
  ? crypto.randomUUID()
  : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { audienceEvents, PRESENTER_HELLO_MS } from './setup/audience-events'
import { useNav } from '@slidev/client/composables/useNav.ts'
import { audienceStatusLabel, audienceUi } from './setup/audience-ui'
import { isEndSlide } from './setup/presenter-flow'
import { t } from './i18n'

// Presenter view's audience panel, above the notes (the engine renders it through
// `#slidev/presenter-panel`). During a talk it is the only place with session controls: the
// projected window shows none.
const snapshot = computed(() => audienceUi.snapshot)
const status = computed(() => snapshot.value?.status ?? 'no-config')
const label = computed(() => audienceStatusLabel(snapshot.value))
const tone = computed(() => ({ connected: 'good', connecting: 'busy', idle: 'off' } as Record<string, string>)[status.value] ?? 'bad')
const roomOpen = computed(() => ['connecting', 'connected', 'error'].includes(status.value))
const phaseLabel = computed(() => (t.audience.phase as Record<string, string>)[snapshot.value?.phase ?? ''] ?? '')
const joinAddress = computed(() => snapshot.value?.joinUrl?.replace(/^https?:\/\//, '') ?? '')

// Only presenter view reports the end slide: flicking to it in the deck tab while testing with a
// phone thanks nobody and closes nothing.
const { currentSlideNo, slides } = useNav()
const atEnd = computed(() => isEndSlide(currentSlideNo.value, slides.value.map(route => route.meta?.slide?.frontmatter?.layout)))
function hello() {
  import.meta.hot?.send(audienceEvents.presenting, { window: windowId, atEnd: atEnd.value })
}
watch(atEnd, hello)
let helloTimer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  hello()
  helloTimer = setInterval(hello, PRESENTER_HELLO_MS)
  // A restarted dev server hears from this window as soon as Vite reconnects.
  import.meta.hot?.on('vite:ws:connect', hello)
  window.addEventListener('pagehide', goodbye)
})
onBeforeUnmount(() => {
  clearInterval(helloTimer)
  import.meta.hot?.off?.('vite:ws:connect', hello)
  window.removeEventListener('pagehide', goodbye)
})
// Closing or reloading presenter view: it stops counting as open at once, so a reload on an
// audience slide doesn't go live because the old window still seemed open.
function goodbye() {
  import.meta.hot?.send(audienceEvents.presenting, { window: windowId, atEnd: false, gone: true })
}

/** A button that asks twice: the first press arms it for a few seconds, without a dialog. */
function useArmed(ms = 3000) {
  const armed = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  function disarm() {
    clearTimeout(timer)
    armed.value = false
  }
  function press(run: () => void) {
    if (!armed.value) {
      armed.value = true
      timer = setTimeout(disarm, ms)
      return
    }
    disarm()
    run()
  }
  onBeforeUnmount(disarm)
  return { armed, press, disarm }
}
const end = useArmed()
const reset = useArmed()

// The audience element on the shown slide: its answers so far, a quiz's time, and Reset.
const active = computed(() => roomOpen.value ? snapshot.value?.active : undefined)
watch(() => active.value?.id, () => reset.disarm())
const summary = computed(() => active.value ? snapshot.value?.summaries[active.value.id] : undefined)
const quiz = computed(() => snapshot.value?.quiz?.id === active.value?.id ? snapshot.value?.quiz : undefined)
const answers = computed(() => {
  const s = summary.value
  switch (s?.kind) {
    case 'poll': return t.presenter.answers(s.total)
    case 'cloud': return t.presenter.words(s.words.reduce((sum, w) => sum + w.count, 0))
    case 'qa': return t.presenter.questions(s.items.length)
    case 'quiz': return t.presenter.answered(s.answered, snapshot.value?.count ?? 0)
    default: return ''
  }
})
const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | undefined
onMounted(() => { tick = setInterval(() => { now.value = Date.now() }, 250) })
onBeforeUnmount(() => clearInterval(tick))
const timeLeft = computed(() => quiz.value?.endsAt && !quiz.value.revealed
  ? Math.max(0, Math.ceil((quiz.value.endsAt - now.value) / 1000))
  : null)
// Q&A moderation: every visible question with its votes; Hide removes it from the slide and the phones.
const questions = computed(() => summary.value?.kind === 'qa' ? summary.value.items : [])
const kindLabel = computed(() => t.presenter.kind[active.value?.kind ?? 'poll'])

// Slidev ignores its shortcuts while a button has focus, so focus leaves after a click: the
// clicker's next/previous keep working.
function act(run: () => void, event: Event) {
  run()
  ;(event.currentTarget as HTMLElement | null)?.blur()
}
</script>

<template>
  <section v-if="audienceUi.enabled && snapshot" class="prezzi-presenter-panel" :aria-label="t.audience.group">
    <div class="prezzi-pp-row">
      <span v-if="phaseLabel" class="prezzi-pp-phase" :data-phase="snapshot.phase">{{ phaseLabel }}</span>
      <span v-if="label" class="prezzi-pp-status" :data-tone="tone" role="status">
        <span class="prezzi-pp-dot" />
        <span>{{ label }}</span>
      </span>
      <span v-if="snapshot.code && roomOpen" class="prezzi-pp-join">
        <strong class="prezzi-pp-code">{{ snapshot.code }}</strong>
        <span class="prezzi-pp-address">{{ joinAddress }}</span>
      </span>
    </div>

    <div v-if="snapshot.autoLive" class="prezzi-pp-row prezzi-pp-autolive">
      <span>{{ t.presenter.autoLive(snapshot.autoLive.slide) }}</span>
      <span aria-hidden="true">·</span>
      <button class="prezzi-pp-btn prezzi-pp-quiet" @click="act(() => audienceUi.act({ type: 'back-to-rehearsal' }), $event)">
        <div class="i-carbon:undo" /> {{ t.presenter.backToRehearsal }}
      </button>
    </div>

    <div v-if="active" class="prezzi-pp-row prezzi-pp-element">
      <span class="prezzi-pp-kind">{{ kindLabel }}</span>
      <span>{{ answers }}</span>
      <template v-if="quiz">
        <span v-if="quiz.allAnswered" class="prezzi-pp-all">{{ t.presenter.allAnswered }}</span>
        <span v-if="timeLeft !== null">{{ t.presenter.timeLeft(timeLeft) }}</span>
        <span v-else-if="!quiz.endsAt" class="prezzi-pp-hint">{{ t.presenter.nextStarts }}</span>
      </template>
      <button
        class="prezzi-pp-btn prezzi-pp-quiet"
        :data-armed="reset.armed.value"
        :title="t.presenter.resetTitle"
        @click="act(() => reset.press(() => audienceUi.act({ type: 'reset', id: active!.id })), $event)"
      >
        {{ reset.armed.value ? t.presenter.resetConfirm : t.presenter.reset }}
      </button>
    </div>

    <ol v-if="active?.kind === 'qa' && questions.length" class="prezzi-pp-questions" :aria-label="t.presenter.questionList">
      <li v-for="item in questions" :key="item.id" class="prezzi-pp-question">
        <span class="prezzi-pp-votes" :title="t.presenter.votes(item.votes)">▲ {{ item.votes }}</span>
        <span class="prezzi-pp-question-text">{{ item.text }}</span>
        <button
          class="prezzi-pp-btn prezzi-pp-quiet"
          :title="t.presenter.hideTitle"
          @click="act(() => audienceUi.act({ type: 'hide', id: active!.id, itemId: item.id }), $event)"
        >
          {{ t.presenter.hide }}
        </button>
      </li>
    </ol>

    <div v-if="roomOpen" class="prezzi-pp-row prezzi-pp-actions">
      <button
        v-if="snapshot.phase === 'rehearsal' && snapshot.code"
        class="prezzi-pp-btn"
        :title="t.presenter.goLiveTitle"
        @click="act(() => audienceUi.act({ type: 'go-live' }), $event)"
      >
        <div class="i-carbon:play-filled-alt" /> {{ t.presenter.goLive }}
      </button>
      <button
        class="prezzi-pp-btn prezzi-pp-quiet"
        :data-armed="end.armed.value"
        :title="t.presenter.endTitle"
        @click="act(() => end.press(() => audienceUi.act({ type: 'stop' })), $event)"
      >
        <div class="i-carbon:stop-filled-alt" /> {{ end.armed.value ? t.presenter.endConfirm : t.presenter.end }}
      </button>
    </div>
  </section>
</template>

<style>
.prezzi-presenter-panel {
  display: flex; flex-direction: column; gap: 0.4rem; padding: 0.5rem 0.75rem;
  border-bottom: 1px solid rgba(127, 127, 127, 0.25);
  font: 13px/1.3 system-ui, sans-serif;
}
.prezzi-pp-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.6rem; }
.prezzi-pp-phase {
  font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;
  padding: 0.15rem 0.5rem; border-radius: 999px; background: rgba(127, 127, 127, 0.2);
}
.prezzi-pp-phase[data-phase='live'] { background: #dc2626; color: #fff; }
.prezzi-pp-status { display: flex; align-items: center; gap: 0.35rem; opacity: 0.85; }
.prezzi-pp-dot { width: 0.55rem; height: 0.55rem; border-radius: 50%; flex: none; background: #9ca3af; }
.prezzi-pp-status[data-tone='good'] .prezzi-pp-dot { background: #22c55e; }
.prezzi-pp-status[data-tone='busy'] .prezzi-pp-dot { background: #eab308; animation: prezzi-pp-pulse 1s ease-in-out infinite; }
.prezzi-pp-status[data-tone='bad'] .prezzi-pp-dot { background: #f87171; }
.prezzi-pp-status[data-tone='bad'] { color: #f87171; opacity: 1; }
@keyframes prezzi-pp-pulse { 50% { opacity: 0.35; } }
.prezzi-pp-join { display: flex; align-items: baseline; gap: 0.4rem; }
.prezzi-pp-code { font-weight: 700; letter-spacing: 0.1em; }
.prezzi-pp-address { opacity: 0.65; }
.prezzi-pp-kind { font-weight: 600; }
.prezzi-pp-all { font-weight: 600; color: #22c55e; }
.prezzi-pp-hint { opacity: 0.65; }
.prezzi-pp-questions { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.3rem; }
.prezzi-pp-question { display: flex; align-items: center; gap: 0.6rem; padding: 0.3rem 0.4rem; border-radius: 0.35rem; background: rgba(127, 127, 127, 0.1); }
.prezzi-pp-votes { flex: none; min-width: 2.6rem; font-weight: 600; font-variant-numeric: tabular-nums; opacity: 0.8; }
.prezzi-pp-question-text { flex: 1; overflow-wrap: anywhere; }
.prezzi-pp-autolive { padding: 0.3rem 0.5rem; border-radius: 0.35rem; background: rgba(234, 179, 8, 0.15); }
.prezzi-pp-btn {
  display: flex; align-items: center; gap: 0.3rem; padding: 0.3rem 0.6rem; border-radius: 0.35rem; cursor: pointer;
  background: var(--prezzi-accent, #0d9488); color: #fff; font-weight: 600;
}
.prezzi-pp-btn:hover { filter: brightness(1.1); }
.prezzi-pp-quiet { background: transparent; color: inherit; font-weight: 500; border: 1px solid rgba(127, 127, 127, 0.35); }
.prezzi-pp-quiet:hover { background: rgba(127, 127, 127, 0.15); filter: none; }
.prezzi-pp-quiet[data-armed='true'] { color: #f87171; border-color: currentColor; }
</style>
