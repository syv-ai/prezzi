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
    <div class="miro-board-outscale">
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
    <div v-if="$frontmatter.title" class="miro-board-overlay-title">
      {{ $frontmatter.title }}
    </div>
    <SyvFooter :source="source" class="miro-board-overlay-footer" />
    <!-- Hover-detection strip at the bottom of the slide. Cross-origin
         iframes do not bubble mousemove to the host page, so Slidev's
         "show nav controls on hover" trigger never fires while the cursor
         is over the Miro embed. This strip sits above the iframe and
         catches mouse events in the bottom 3rem so the toolbar appears
         when the user moves the cursor to the bottom of the slide. Costs
         3rem of Miro interaction area along the bottom edge. -->
    <div class="miro-board-hover-strip" />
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

/*
  Outscale technique (documented in slidevjs/slidev#1920): Slidev wraps
  every slide in `transform: scale(--slidev-slide-scale)` to fit the
  logical 1280×720 canvas into the viewport. That scaling rasterizes the
  iframe content at canvas pixels and then resamples it for the screen,
  which is the source of the blur.

  Counter the outer scale on this layout: size the wrapper UP by the
  same factor and `transform: scale(1 / scale)` it back DOWN. The two
  transforms cancel — net visual is identical, but the iframe inside
  now has the *viewport's* pixel budget to render into. Miro renders
  the board at the higher pixel density, the canvas scale composites
  over that, the result is crisp.

  Fallback to 1 when the variable is absent so the rule degrades
  cleanly in tests or non-Slidev hosts.
*/
.miro-board-outscale {
  position: absolute;
  top: 0;
  left: 0;
  width: calc(100% * var(--slidev-slide-scale, 1));
  height: calc(100% * var(--slidev-slide-scale, 1));
  transform: scale(calc(1 / var(--slidev-slide-scale, 1)));
  transform-origin: top left;
}

.miro-board-frame {
  position: absolute;
  inset: 0;
  width: 100%;
  /* Height extends by 56px past the wrapper so Miro's persistent
     "Title | Modified" bar (~56px) moves below the visible area and
     gets clipped by overflow:hidden on the outer layout. */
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

/* Overlays live outside the outscale wrapper so they render at the
   slide's native pixel space (not stretched by the inverse transform). */
.miro-board-overlay-title {
  position: absolute;
  top: 1.6rem;
  left: 2rem;
  z-index: 2;
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 1.4rem;
  line-height: 1.1;
  letter-spacing: -0.01em;
  color: var(--fg);
  font-variation-settings: var(--display-variation);
  pointer-events: none;
}
.miro-board-overlay-footer {
  z-index: 2;
}
.miro-board-hover-strip {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 3rem;
  z-index: 1;
  background: transparent;
}
</style>
