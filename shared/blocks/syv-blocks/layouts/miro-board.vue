<script setup lang="ts">
import { computed } from 'vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  board?: string
}>()

// Accepts a full Miro URL (including ?share_link_id=… share tokens) or
// just the board ID. Normalizes to the live-embed URL while preserving
// query params so share-link auth still works.
const embedSrc = computed(() => {
  const raw = props.board?.trim()
  if (!raw) return ''
  const idMatch = raw.match(/miro\.com\/app\/(?:board|live-embed)\/([^/?]+)/)
  const id = idMatch ? idMatch[1] : raw
  const queryMatch = raw.match(/\?(.+)$/)
  const params = new URLSearchParams(queryMatch ? queryMatch[1] : '')
  if (!params.has('embedMode')) params.set('embedMode', 'view_only_without_ui')
  if (!params.has('embedAutoplay')) params.set('embedAutoplay', 'true')
  return `https://miro.com/app/live-embed/${id}/?${params.toString()}`
})
</script>

<template>
  <div class="slidev-layout miro-board-layout">
    <iframe
      v-if="embedSrc"
      :src="embedSrc"
      class="miro-board-frame"
      loading="lazy"
      allowfullscreen
      frameborder="0"
      scrolling="no"
    />
    <div v-else class="miro-board-empty">
      No <code>board</code> supplied.
    </div>
  </div>
</template>

<style scoped>
.miro-board-layout {
  padding: 0;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: var(--bg);
}
.miro-board-frame {
  position: absolute;
  inset: 0;
  width: 100%;
  /* Height extends by 56px past the slide so Miro's persistent
     "Title | Modified" bar (~56px) moves below the visible area and
     gets clipped by overflow:hidden on the layout. */
  height: calc(100% + 56px);
  border: 0;
  /* --embed-filter resolves per-preset (tokens.css):
       night → invert(1) hue-rotate(180deg)  (matches dark theme)
       paper → none                          (cream matches Miro's white) */
  filter: var(--embed-filter);
}
.miro-board-empty {
  position: absolute;
  inset: 50%;
  width: auto;
  font-family: var(--font-body);
  font-size: 0.9rem;
  color: var(--muted);
  text-align: center;
}
</style>
