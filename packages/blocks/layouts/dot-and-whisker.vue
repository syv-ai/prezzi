<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import PlotChart from '../components/PlotChart.vue'
defineOptions({ inheritAttrs: false })
defineProps<{ title?:string;subtitle?:string;eyebrow?:string;source?:string;data?: Array<{label:string;low:number;value:number;high:number}>; yBounds?:number[]; xLabel?:string; yLabel?:string; uncertaintyLabel?:string }>()
</script>
<template>
  <SlideFrame :title="$frontmatter.title" :subtitle="$frontmatter.subtitle" :eyebrow="$frontmatter.eyebrow" :source="$frontmatter.source">
    <PlotChart kind="whisker" :data="$frontmatter.data" :y-bounds="$frontmatter.yBounds" :x-label="$frontmatter.xLabel" :y-label="$frontmatter.yLabel" :uncertainty-label="$frontmatter.uncertaintyLabel"/>
  </SlideFrame>
</template>
