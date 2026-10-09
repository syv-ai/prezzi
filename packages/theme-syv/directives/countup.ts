import type { ObjectDirective } from 'vue'

/**
 * `v-countup` counts the number in an element's own text up from 0 each time its
 * slide is shown: `<div class="stat" v-countup>6.214</div>`.
 *
 * The element's text is never touched. It is what slides.md says and what the visual
 * editor reads and saves; while counting it is hidden and the running value is drawn
 * over it from `data-countup-now` (see primitives.css), so the layout never shifts.
 * Slidev keeps visited slides mounted behind `v-show`, so "shown" is observed as the
 * element becoming visible, which also restarts the count on every return to the slide.
 */
export interface CountUpOptions { duration?: number; delay?: number }

/** Danish number format: `.` groups thousands, `,` marks decimals. Prefix and suffix are kept. */
export function parseCount(text: string) {
  const match = text.match(/^(\D*?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(\D*)$/s)
  if (!match) return null
  const [, prefix, whole, decimals = '', suffix] = match
  const value = Number(whole.replace(/\./g, '') + (decimals ? `.${decimals}` : ''))
  const grouped = whole.includes('.')
  return {
    value,
    format: (n: number) => prefix + n.toLocaleString('da-DK', { minimumFractionDigits: decimals.length, maximumFractionDigits: decimals.length, useGrouping: grouped }) + suffix,
  }
}

/** Ease in and out, so the count builds steadily instead of jumping. */
export const easeInOut = (k: number) => 0.5 - 0.5 * Math.cos(Math.PI * k)

type State = { observer: IntersectionObserver; frame: number; visible: boolean; options: CountUpOptions }
const states = new WeakMap<HTMLElement, State>()

// Print and export render every slide at once and must show the final value.
const isStatic = () => document.documentElement.classList.contains('print')
  || new URLSearchParams(location.search).has('print') || /\/export\b/.test(location.pathname)
  || matchMedia('(prefers-reduced-motion: reduce)').matches

function stop(el: HTMLElement, state: State) {
  cancelAnimationFrame(state.frame)
  el.removeAttribute('data-countup-running')
  el.removeAttribute('data-countup-now')
}

function start(el: HTMLElement, state: State) {
  stop(el, state)
  // An element open in the visual editor shows its real text only.
  if (el.hasAttribute('data-visual-selected')) return
  const count = parseCount(el.textContent?.trim() ?? '')
  if (!count) return
  const { duration = 1400, delay = 0 } = state.options
  const t0 = performance.now() + delay
  el.dataset.countupNow = count.format(0)
  el.setAttribute('data-countup-running', '')
  const tick = (t: number) => {
    const k = Math.min(1, Math.max(0, (t - t0) / duration))
    el.dataset.countupNow = count.format(count.value * easeInOut(k))
    if (k < 1) state.frame = requestAnimationFrame(tick)
    else stop(el, state)
  }
  state.frame = requestAnimationFrame(tick)
}

export const countUp: ObjectDirective<HTMLElement, CountUpOptions | undefined> = {
  mounted(el, binding) {
    if (isStatic()) return
    const state: State = { frame: 0, visible: false, options: binding.value ?? {}, observer: undefined! }
    state.observer = new IntersectionObserver((entries) => {
      const visible = entries.some(entry => entry.isIntersecting)
      if (visible && !state.visible) start(el, state)
      if (!visible) stop(el, state)
      state.visible = visible
    })
    state.observer.observe(el)
    states.set(el, state)
  },
  updated(el, binding) {
    const state = states.get(el)
    if (state) state.options = binding.value ?? {}
  },
  unmounted(el) {
    const state = states.get(el)
    if (!state) return
    state.observer.disconnect()
    stop(el, state)
    states.delete(el)
  },
}
