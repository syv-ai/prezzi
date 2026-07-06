<script setup lang="ts">
import { computed } from 'vue'
import BlockError from '../components/BlockError.vue'
import { validateMaxLength } from '../utils/assert-count'
import { fieldMax } from '../editor/schema'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  image?: string
  fit?: 'cover' | 'contain'
  caption?: string
  source?: string
  captionBg?: string
  captionText?: string
}>()

const validationError =
  validateMaxLength('image-full-bleed', 'caption', props.caption, fieldMax('image-full-bleed', 'caption')) ??
  validateMaxLength('image-full-bleed', 'source', props.source, fieldMax('image-full-bleed', 'source'))

const captionStyle = computed(() => ({
  background: props.captionBg || 'var(--bg)',
  color: props.captionText || 'var(--fg)',
}))
</script>

<template>
  <div class="slidev-layout image-full-bleed">
    <BlockError v-if="validationError" :message="validationError" />
    <template v-else>
      <img
        v-if="image"
        :src="image"
        class="image-full-bleed-img"
        :class="{ 'is-contain': fit === 'contain' }"
        :alt="caption || ''"
      />
      <div v-else class="image-full-bleed-placeholder">
        No <code>image</code> supplied.
      </div>
      <div v-if="caption" class="image-full-bleed-bar" :style="captionStyle">
        <div class="image-full-bleed-caption">{{ caption }}</div>
        <div v-if="source" class="image-full-bleed-source">{{ source }}</div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.image-full-bleed {
  padding: 0;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: var(--bg);
}
.image-full-bleed-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
/* fit: contain — show the full image letterboxed on --bg instead of
   cropping it to fill the slide. Leaves room above the caption bar. */
.image-full-bleed-img.is-contain {
  object-fit: contain;
  height: calc(100% - 5rem);
  padding: 2rem 2.5rem 0;
}
.image-full-bleed-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-body);
  font-size: 0.9rem;
  color: var(--muted);
}
.image-full-bleed-bar {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 1.4rem 2.5rem 1.6rem;
}
.image-full-bleed-caption {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.3rem;
  line-height: 1.15;
  letter-spacing: -0.005em;
}
.image-full-bleed-source {
  font-family: var(--font-body);
  font-size: 0.8rem;
  margin-top: 0.35rem;
  opacity: 0.7;
}
</style>
