import { onBeforeUnmount, onMounted, type Ref, ref } from 'vue'

export interface Rect { top: number; left: number; width: number; height: number }

/**
 * Where each `li` in a slot sits, relative to `container`, in the slide's own
 * pixels (offsets, not screen rects, so the slide's scaling doesn't skew them).
 * Lets a component draw bars or counts behind slot text without touching it.
 */
export function useSlotRows(container: Ref<HTMLElement | undefined>, slot: Ref<HTMLElement | undefined>) {
  const rows = ref<Rect[]>([])
  const measure = () => {
    const box = container.value
    if (!box || !slot.value) return
    rows.value = [...slot.value.querySelectorAll('li')].map((li) => {
      let top = 0, left = 0
      for (let node: HTMLElement | null = li; node && node !== box; node = node.offsetParent as HTMLElement | null) {
        top += node.offsetTop
        left += node.offsetLeft
      }
      return { top, left, width: li.offsetWidth, height: li.offsetHeight }
    })
  }
  let resize: ResizeObserver | undefined, mutate: MutationObserver | undefined
  onMounted(() => {
    measure()
    resize = new ResizeObserver(measure)
    if (slot.value) {
      resize.observe(slot.value)
      mutate = new MutationObserver(measure)
      mutate.observe(slot.value, { subtree: true, childList: true, characterData: true })
    }
  })
  onBeforeUnmount(() => { resize?.disconnect(); mutate?.disconnect() })
  return rows
}
