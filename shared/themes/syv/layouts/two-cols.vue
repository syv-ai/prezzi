<template>
  <div class="slidev-layout two-cols w-full h-full bg-[var(--syv-bg)] text-[var(--syv-fg)]">
    <div class="h-full grid grid-cols-2 gap-8 px-12 py-10">
      <div class="h-full">
        <slot />
      </div>
      <div class="h-full border-l border-[var(--syv-rule)] pl-12">
        <slot name="right" />
      </div>
    </div>
  </div>
</template>
