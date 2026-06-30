<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'

defineOptions({ inheritAttrs: false })

// `title` is stripped by Slidev's frontmatterToProps() so we read it from
// $frontmatter in the template; other fields come through as props normally.
const props = defineProps<{
  board?: string
  source?: string
}>()

// Accepts a full Miro URL (including `?share_link_id=…` share tokens) or
// just the board ID. Normalizes to the live-embed URL. Query params from
// the original URL are preserved — share_link_id in particular is required
// for boards that grant view access via the share link rather than
// "anyone with link" public visibility.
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
  <SlideFrame :title="$frontmatter.title" :source="source">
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
