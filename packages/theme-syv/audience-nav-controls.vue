<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import VerticalDivider from '@slidev/client/internals/VerticalDivider.vue'
import { audienceUi } from './setup/audience-ui'

// The audience session's controls in Slidev's nav bar (rendered by custom-nav-controls.vue),
// shown for a deck with `audience: true`, in presenter view too: that is where a talk runs.
const snapshot = computed(() => audienceUi.snapshot)
const status = computed(() => snapshot.value?.status ?? 'no-config')
const running = computed(() => ['connecting', 'connected', 'error', 'taken-over'].includes(status.value))
const label = computed(() => {
  const s = snapshot.value
  switch (status.value) {
    case 'connected': return `Forbundet · ${s?.count ?? 0} ${s?.count === 1 ? 'deltager' : 'deltagere'}`
    case 'connecting': return 'Forbinder…'
    case 'no-config': return 'Ingen join-server konfigureret'
    case 'taken-over': return 'Session kører et andet sted'
    case 'error': return s?.error === 'unauthorized' ? 'Join-serveren afviste tokenet' : 'Forbindelsen fejlede'
    default: return ''
  }
})
const tone = computed(() => ({ connected: 'good', connecting: 'busy', idle: 'off' } as Record<string, string>)[status.value] ?? 'bad')

const active = computed(() => running.value ? snapshot.value?.active : undefined)
const quizReady = computed(() => active.value?.kind === 'quiz' && status.value === 'connected' && snapshot.value?.quiz?.id !== active.value.id)

// Reset asks twice: the first click arms it for a few seconds, without a dialog.
const armed = ref(false)
let disarm: ReturnType<typeof setTimeout> | undefined
function reset() {
  if (!active.value) return
  if (!armed.value) {
    armed.value = true
    disarm = setTimeout(() => { armed.value = false }, 3000)
    return
  }
  clearTimeout(disarm)
  armed.value = false
  audienceUi.act({ type: 'reset', id: active.value.id })
}
watch(() => active.value?.id, () => { armed.value = false })
onBeforeUnmount(() => clearTimeout(disarm))

// Slidev ignores its shortcuts while a nav button has focus, so focus leaves after a click.
function act(run: () => void, event: Event) {
  run()
  ;(event.currentTarget as HTMLElement | null)?.blur()
}
</script>

<template>
  <!-- Only with a session to talk to: a built or exported deck has none. -->
  <template v-if="audienceUi.enabled && snapshot">
    <VerticalDivider />
    <div class="syv-audience" role="group" aria-label="Publikum">
      <div v-if="label" class="syv-audience-status" :data-tone="tone" role="status" :title="label">
        <span class="syv-audience-dot" />
        <span class="syv-audience-label">{{ label }}</span>
        <span v-if="snapshot?.rehearsal && running" class="syv-audience-chip">Øvelse</span>
        <span v-if="snapshot?.code && running" class="syv-audience-code">{{ snapshot.code }}</span>
      </div>
      <template v-if="status === 'idle'">
        <button class="syv-audience-btn" title="Åbn et rum, som publikum kan deltage i" @click="act(() => audienceUi.act({ type: 'start', rehearsal: false }), $event)">
          <div class="i-carbon:play-filled-alt" /> Start publikum
        </button>
        <button class="syv-audience-btn syv-audience-quiet" title="Et rum til at øve i; svarene gemmes for sig og vises ikke i eksporter" @click="act(() => audienceUi.act({ type: 'start', rehearsal: true }), $event)">
          Start øvelse
        </button>
      </template>
      <template v-else-if="running">
        <button v-if="quizReady" class="syv-audience-btn" title="Start quizspørgsmålet og nedtællingen" @click="act(() => audienceUi.act({ type: 'start-quiz', id: active!.id }), $event)">
          <div class="i-carbon:timer" /> Start
        </button>
        <button v-if="active" class="syv-audience-btn syv-audience-quiet" :data-armed="armed" title="Slet svarene på dette spørgsmål" @click="act(reset, $event)">
          {{ armed ? 'Nulstil? Klik igen' : 'Nulstil' }}
        </button>
        <button class="syv-audience-btn syv-audience-quiet" title="Luk rummet; deltagerne får besked" @click="act(() => audienceUi.act({ type: 'stop' }), $event)">
          <div class="i-carbon:stop-filled-alt" /> Stop publikum
        </button>
      </template>
    </div>
  </template>
</template>

<style>
.syv-audience { display: flex; align-items: center; gap: 0.25rem; margin: 0 0.25rem; font: 13px/1.2 system-ui, sans-serif; white-space: nowrap; }
.syv-audience-status { display: flex; align-items: center; gap: 0.4rem; margin: 0 0.35rem; max-width: 22rem; }
.syv-audience-label { overflow: hidden; text-overflow: ellipsis; opacity: 0.85; }
.syv-audience-dot { width: 0.55rem; height: 0.55rem; border-radius: 50%; flex: none; background: #9ca3af; }
.syv-audience-status[data-tone='good'] .syv-audience-dot { background: #22c55e; }
.syv-audience-status[data-tone='busy'] .syv-audience-dot { background: #eab308; animation: syv-audience-pulse 1s ease-in-out infinite; }
.syv-audience-status[data-tone='bad'] .syv-audience-dot { background: var(--danger, #f87171); }
.syv-audience-status[data-tone='bad'] .syv-audience-label { color: var(--danger, #f87171); opacity: 1; }
@keyframes syv-audience-pulse { 50% { opacity: 0.35; } }
.syv-audience-code { font-weight: 700; letter-spacing: 0.1em; }
.syv-audience-chip { font-size: 11px; padding: 0.1rem 0.4rem; border-radius: 999px; background: var(--surface-strong, rgba(127, 127, 127, 0.2)); }
.syv-audience-btn {
  display: flex; align-items: center; gap: 0.3rem; padding: 0.3rem 0.55rem; border-radius: 0.35rem; cursor: pointer;
  background: var(--accent, #0d9488); color: #fff; font-weight: 600;
}
.syv-audience-btn:hover { filter: brightness(1.1); }
.syv-audience-quiet { background: transparent; color: inherit; font-weight: 500; opacity: 0.8; }
.syv-audience-quiet:hover { background: var(--surface-strong, rgba(127, 127, 127, 0.15)); opacity: 1; filter: none; }
.syv-audience-quiet[data-armed='true'] { color: var(--danger, #f87171); opacity: 1; }
</style>
