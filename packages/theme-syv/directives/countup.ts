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
 * Behind `v-click` the element is only faded out (opacity), which still counts as
 * visible, so the count also waits until no `v-click` hides it.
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

type State = { observers: { disconnect: () => void }[]; frame: number; onScreen: boolean; shown: boolean; options: CountUpOptions }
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

const revealed = (el: HTMLElement) => !el.closest('.slidev-vclick-hidden')

function update(el: HTMLElement, state: State) {
  const shown = state.onScreen && revealed(el)
  if (shown && !state.shown) start(el, state)
  if (!shown) stop(el, state)
  state.shown = shown
}

export const countUp: ObjectDirective<HTMLElement, CountUpOptions | undefined> = {
  mounted(el, binding) {
    if (isStatic()) return
    const state: State = { frame: 0, onScreen: false, shown: false, options: binding.value ?? {}, observers: [] }
    const onScreen = new IntersectionObserver((entries) => {
      state.onScreen = entries.some(entry => entry.isIntersecting)
      update(el, state)
    })
    onScreen.observe(el)
    // `v-click` reveals by toggling a class on the element or one of its ancestors.
    const clicks = new MutationObserver(() => update(el, state))
    clicks.observe(el.closest('.slidev-page') ?? document.body, { attributes: true, attributeFilter: ['class'], subtree: true })
    state.observers = [onScreen, clicks]
    states.set(el, state)
  },
  updated(el, binding) {
    const state = states.get(el)
    if (state) state.options = binding.value ?? {}
  },
  unmounted(el) {
    const state = states.get(el)
    if (!state) return
    state.observers.forEach(observer => observer.disconnect())
    stop(el, state)
    states.delete(el)
  },
}
