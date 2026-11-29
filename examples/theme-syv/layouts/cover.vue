<script setup lang="ts">
import { useSlots } from 'vue'
import SyvLogo from '../components/SyvLogo.vue'
import { fieldHtml, fieldStyle, hasSlotContent } from '@prezzi/core/layout'

const slots = useSlots()
// Read on each render, not cached: the slot is not reactive and changes with the slide's body.
const hasBody = () => hasSlotContent(slots.default?.())


</script>

<template>
  <div class="slidev-layout cover w-full h-full bg-[var(--bg)] text-[var(--fg)]">
    <div class="h-full grid grid-cols-[1fr_auto] items-center gap-16 px-20">
      <div>
        <!-- Slide content replaces the title, as Slidev's cover does; a body of only comments does not. -->
        <h1
          v-if="hasBody()"
          class="syv-cover-title text-9xl font-light leading-[0.95] tracking-tight"
          style="color: var(--fg); font-family: var(--font-display); font-variation-settings: var(--display-variation);"
          :style="fieldStyle($frontmatter, 'title')"
        >
          <slot />
        </h1>
        <!-- fieldHtml lets only escaped text and the inline formatting tags reach v-html. -->
        <!-- eslint-disable-next-line vue/no-v-html -->
        <h1
          v-else
          data-frontmatter="title"
          class="syv-cover-title text-9xl font-light leading-[0.95] tracking-tight"
          style="color: var(--fg); font-family: var(--font-display); font-variation-settings: var(--display-variation);"
          :style="fieldStyle($frontmatter, 'title')"
          v-html="fieldHtml($frontmatter.title)"
        />
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div
          v-if="$frontmatter.subtitle"
          data-frontmatter="subtitle"
          class="syv-cover-subtitle mt-6 text-3xl font-light"
          style="color: var(--subtitle); font-family: var(--font-display);"
          :style="fieldStyle($frontmatter, 'subtitle')"
          v-html="fieldHtml($frontmatter.subtitle)"
        />
      </div>
      <div class="flex justify-end items-center">
        <SyvLogo class="h-40 max-w-[18rem] mr-30 w-auto" />
      </div>
    </div>
  </div>
</template>
