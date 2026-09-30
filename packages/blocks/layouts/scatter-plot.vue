<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import PlotChart from '../components/PlotChart.vue'
defineOptions({ inheritAttrs: false })
defineProps<{ title?:string;subtitle?:string;eyebrow?:string;source?:string;data?: Array<{label:string;x:number;y:number}>; xBounds?:number[]; yBounds?:number[]; xLabel?:string; yLabel?:string }>()
</script>
<template>
  <SlideFrame :title="$frontmatter.title" :subtitle="$frontmatter.subtitle" :eyebrow="$frontmatter.eyebrow" :source="$frontmatter.source">
    <PlotChart kind="scatter" :data="$frontmatter.data" :x-bounds="$frontmatter.xBounds" :y-bounds="$frontmatter.yBounds" :x-label="$frontmatter.xLabel" :y-label="$frontmatter.yLabel"/>
  </SlideFrame>
</template>
