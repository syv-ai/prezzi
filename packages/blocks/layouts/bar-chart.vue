<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import PlotChart from '../components/PlotChart.vue'
defineOptions({ inheritAttrs: false })
defineProps<{ title?:string;subtitle?:string;eyebrow?:string;source?:string;variant?: 'vertical' | 'horizontal' | 'grouped'; data?: Array<{label:string;value:number}>; series?: Array<{name:string;values:number[]}>; xLabel?:string; valueLabel?:string }>()
</script>
<template>
  <SlideFrame :title="$frontmatter.title" :subtitle="$frontmatter.subtitle" :eyebrow="$frontmatter.eyebrow" :source="$frontmatter.source">
    <PlotChart kind="bar" :variant="$frontmatter.variant || 'vertical'" :data="$frontmatter.data" :series="$frontmatter.series" :x-label="$frontmatter.xLabel" :value-label="$frontmatter.valueLabel"/>
  </SlideFrame>
</template>
