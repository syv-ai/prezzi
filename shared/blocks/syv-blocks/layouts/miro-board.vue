<script setup lang="ts">
import { computed } from 'vue'
import SyvFooter from 'slidev-theme-syv/components/SyvFooter.vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  board?: string
  source?: string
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
    <div v-if="$frontmatter.title" class="miro-board-title">
      {{ $frontmatter.title }}
    </div>
    <div class="miro-board-frame-wrap">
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
    <SyvFooter :source="source" />
  </div>
</template>

<style scoped>
.miro-board-layout {
  padding: 2.5rem 2.5rem 3rem;
  display: flex;
  flex-direction: column;
  height: 100%;
}
.miro-board-title {
  flex-shrink: 0;
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 1.75rem;
  line-height: 1.1;
  letter-spacing: -0.01em;
  color: var(--fg);
  font-variation-settings: var(--display-variation);
  margin: 0 0 1rem;
}

/* Wrapper clips the bottom 56px of the iframe so Miro's persistent
   "Title | Modified X ago" footer bar disappears. */
.miro-board-frame-wrap {
  flex: 1;
  min-height: 0;
  position: relative;
  overflow: hidden;
  border-radius: 0.3rem;
  background: var(--bg);
}
.miro-board-frame {
  position: absolute;
  top: 0;
  left: 0;
  /* Render the iframe at 2× the wrapper size and scale it back down.
     The iframe is given 2× the CSS pixels to lay out in, so Miro renders
     the board at 2× resolution; CSS scale(0.5) brings it back to the
     intended visual size. Net effect: 4× the rendered pixel area,
     which stays crisp when Slidev's outer transform scales the slide
     canvas up to fit the viewport.

     height extends by 112 raw px (= 56 visual after scale) so Miro's
     persistent footer bar moves below the wrapper and gets clipped. */
  width: 200%;
  height: calc(200% + 112px);
  border: 0;
  transform: scale(0.5);
  transform-origin: top left;
  /* --embed-filter resolves per-preset (tokens.css):
       night → invert(1) hue-rotate(180deg)  (matches dark theme)
       paper → none                          (cream matches Miro's white) */
  filter: var(--embed-filter);
}
.miro-board-empty {
  width: 100%;
  font-family: var(--font-body);
  font-size: 0.9rem;
  color: var(--muted);
  text-align: center;
  padding: 2rem;
  border: 1px dashed var(--rule);
  border-radius: 0.4rem;
}
</style>
