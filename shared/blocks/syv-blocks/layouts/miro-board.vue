<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  board?: string
  title?: string
  source?: string
}>()

// Accepts a full Miro URL or just the board ID. Normalizes to the live-embed
// URL that Miro serves for public boards. The board must be set to
// "anyone with the link" for the embed to load without auth.
const embedSrc = computed(() => {
  const raw = props.board?.trim()
  if (!raw) return ''
  const idMatch = raw.match(/miro\.com\/app\/(?:board|live-embed)\/([^/?]+)/)
  const id = idMatch ? idMatch[1] : raw
  return `https://miro.com/app/live-embed/${id}/?embedMode=view_only_without_ui&embedAutoplay=true`
})
</script>

<template>
  <SlideFrame :title="title" :source="source">
    <div class="miro-board-wrap">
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
  </SlideFrame>
</template>

<style scoped>
.miro-board-wrap {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: stretch;
}
.miro-board-frame {
  width: 100%;
  height: 100%;
  min-height: 28rem;
  border: 1px solid var(--rule);
  border-radius: 0.4rem;
  background: var(--bg);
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
