<script setup lang="ts">
import type { VNode } from 'vue'
import { getCurrentInstance, nextTick, onBeforeUnmount, onErrorCaptured, onMounted, onUpdated, watch } from 'vue'
import { useSlideContext } from '@slidev/client/context.ts'
import type { EntryRenderStamp } from './render-source'
import { commitRenderSource, failRenderSource, holdRenderSource, onRenderSourcePending, renderSourceTicket } from './render-source'

const props = defineProps<{ stamp: EntryRenderStamp }>()
const instance = getCurrentInstance()!
const { $page, $renderContext, $slidev } = useSlideContext()
let disposed = false
let sequence = 0
let frame = 0
let broken = false

function active() {
  return ['slide', 'presenter'].includes($renderContext.value)
    && $slidev.nav.currentSlideNo === $page.value
}

function unsettled(node: VNode | null): boolean {
  if (!node) return false
  if (node.suspense?.pendingBranch) return true
  const type = node.type as { __asyncLoader?: unknown, __asyncResolved?: unknown }
  if (type?.__asyncLoader && !type.__asyncResolved) return true
  if (node.component && unsettled(node.component.subTree)) return true
  if (node.suspense && unsettled(node.suspense.activeBranch)) return true
  return Array.isArray(node.children) && node.children.some(child =>
    typeof child === 'object' && child !== null && unsettled(child as VNode))
}

async function settle() {
  const attempt = ++sequence
  cancelAnimationFrame(frame)
  if (active() && unsettled(instance.subTree)) holdRenderSource(props.stamp)
  const ticket = renderSourceTicket(props.stamp)
  if (ticket === null || !active() || broken) return
  await nextTick()
  const check = () => {
    if (disposed || attempt !== sequence || broken || !active()
      || renderSourceTicket(props.stamp) !== ticket) return
    if (unsettled(instance.subTree)) {
      frame = requestAnimationFrame(check)
      return
    }
    frame = requestAnimationFrame(() => {
      if (!disposed && attempt === sequence && !broken && active()
        && !unsettled(instance.subTree)) commitRenderSource(ticket, props.stamp)
    })
  }
  frame = requestAnimationFrame(check)
}

onErrorCaptured(() => {
  broken = true
  failRenderSource()
})
onMounted(settle)
onUpdated(settle)
onRenderSourcePending(settle)
watch(() => $slidev.nav.currentSlideNo, settle, { flush: 'post' })
onBeforeUnmount(() => {
  disposed = true
  sequence++
  cancelAnimationFrame(frame)
})
</script>

<template>
  <Suspense @pending="active() && holdRenderSource(stamp)" @resolve="settle">
    <slot />
  </Suspense>
</template>
