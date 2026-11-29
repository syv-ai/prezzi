<script setup lang="ts">
// A YouTube clip that plays by itself while its slide is on screen. The player
// is only mounted when `active` (the slide is current), so it starts from
// `start` each time and stops when the slide is left. It ignores the pointer,
// so clicks and keys still drive the deck. Used full-bleed with class "bleed-img".
// Opened as a local file (the exported HTML), YouTube refuses the embed, so the
// slide shows `still` with a link to the clip instead.
const props = defineProps<{ id: string; start?: number; end?: number; active?: boolean; still?: string }>()
const local = typeof location !== 'undefined' && location.protocol === 'file:'
const link = () => `https://www.youtube.com/watch?v=${props.id}${props.start ? `&t=${props.start}s` : ''}`
const src = () => {
  const q = new URLSearchParams({ autoplay: '1', controls: '0', rel: '0', playsinline: '1', modestbranding: '1', iv_load_policy: '3', disablekb: '1' })
  if (props.start) q.set('start', String(props.start))
  if (props.end) q.set('end', String(props.end))
  return `https://www.youtube-nocookie.com/embed/${props.id}?${q}`
}
</script>

<template>
  <div class="yt" :style="{ backgroundImage: `url(${local && props.still ? props.still : `https://i.ytimg.com/vi/${props.id}/hqdefault.jpg`})` }">
    <a v-if="local" :href="link()" target="_blank" rel="noopener" class="yt-link">Watch the clip on YouTube</a>
    <iframe v-else-if="props.active" :src="src()" title="Video" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" />
  </div>
</template>

<style scoped>
.yt { background: #000 center / cover no-repeat; overflow: hidden; }
.yt iframe { width: 100%; height: 100%; border: 0; pointer-events: none; }
.yt { position: relative; }
.yt-link { position: absolute; right: 5rem; bottom: 5.5rem; padding: 0.5rem 0.9rem; border-radius: 6px; background: rgba(0, 0, 0, 0.6); color: #fff; font-size: 0.95rem; text-decoration: none; }
</style>
