<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import PlotChart from '../components/PlotChart.vue'
defineOptions({ inheritAttrs: false })
defineProps<{ title?:string;subtitle?:string;eyebrow?:string;source?:string;data?: Array<{label:string;value:number}>; xLabel?:string; valueLabel?:string }>()
</script>
<template>
  <SlideFrame :title="$frontmatter.title" :subtitle="$frontmatter.subtitle" :eyebrow="$frontmatter.eyebrow" :source="$frontmatter.source">
    <PlotChart kind="probability" variant="horizontal" :data="$frontmatter.data" :x-label="$frontmatter.xLabel" :value-label="$frontmatter.valueLabel"/>
  </SlideFrame>
</template>
