<script setup lang="ts">
import { computed } from 'vue'
import VerticalDivider from '@slidev/client/internals/VerticalDivider.vue'
import { audienceStatusLabel, audienceUi } from './setup/audience-ui'

// The audience session's status and controls in the editing view's nav bar (rendered by
// custom-nav-controls.vue, never in presenter view or stage view: nothing about the session goes
// on the projector), for a deck with `audience: true`. Presenter view opens the room and runs the
// talk from its panel (presenter-panel.vue); here a room can be tried out with a phone and closed.
// While the editor is locked only the status shows.
const props = defineProps<{ locked: boolean }>()
const snapshot = computed(() => audienceUi.snapshot)
const status = computed(() => snapshot.value?.status ?? 'no-config')
const running = computed(() => ['connecting', 'connected', 'error', 'taken-over'].includes(status.value))
const label = computed(() => audienceStatusLabel(snapshot.value))
const tone = computed(() => ({ connected: 'good', connecting: 'busy', idle: 'off' } as Record<string, string>)[status.value] ?? 'bad')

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
        <span v-if="running && snapshot?.phase" class="syv-audience-chip">{{ snapshot.phase === 'live' ? 'Live' : 'Øvelse' }}</span>
        <span v-if="snapshot?.code && running" class="syv-audience-code">{{ snapshot.code }}</span>
      </div>
      <template v-if="props.locked" />
      <template v-else-if="status === 'idle'">
        <button class="syv-audience-btn syv-audience-quiet" title="Åbn rummet i Øvelse og prøv det med din egen telefon; svarene vises ikke i eksporter" @click="act(() => audienceUi.act({ type: 'test' }), $event)">
          <div class="i-carbon:mobile" /> Test med telefon
        </button>
      </template>
      <template v-else-if="running">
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
</style>
