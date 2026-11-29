<script setup lang="ts">
import AipStage from './components/AipStage.vue'
</script>

<template>
  <!-- The platform walkthrough is one scene that lives above the slides, so it
       survives slide changes: each of its slides sets `stage` in its frontmatter and
       the camera flies there. Slides without a stage leave it hidden. -->
  <AipStage :stage="$nav.currentSlideRoute?.meta?.slide?.frontmatter?.stage ?? 0" :clicks="$nav.clicks" />
</template>
