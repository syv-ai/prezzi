import { createHash } from 'node:crypto'

// Directives and built-in components that claim clicks when they mount. Code, KaTeX and
// magic-move blocks are wrapped in components that count their highlight steps as clicks.
// Any other component that registers clicks is caught on the page instead (SlideWrapper.vue).
const clickUse = /_directive_(?:click|after|clicks|click_hide|switch|motion|mark)\b|_component_v_?(?:click|clicks|after|switch|click_?gap)\b|_component_(?:code_?block_?wrapper|ka_?tex_?block_?wrapper|shiki_?magic_?move)\b/i
const hoisted = /^const _hoisted_\d+ = .*$/gm

/**
 * What a slide module must keep for a hot update to be applied by re-rendering it
 * instead of remounting it: its script (setup, imports, layout), and on a slide with
 * clicks, its whole markup.
 *
 * A slide's clicks are numbered once, while it mounts, and a re-render can undo them in
 * many ways: a changed value or modifier, an element Vue replaces (another tag or key),
 * a class change that drops the classes v-click set. So a slide that uses clicks remounts
 * on any change to its markup, and one without clicks re-renders on any of them.
 */
export function rerenderSignature(code: string) {
  const start = code.indexOf('function _sfc_render(')
  const end = start < 0 ? -1 : code.indexOf('\n}\n', start)
  if (end < 0)
    return hash(code)
  const rest = code.slice(0, start) + code.slice(end)
  const markup = (rest.match(hoisted) ?? []).join('\n') + code.slice(start, end)
  const script = rest.replace(hoisted, '').replace(/^import \{[^}]*\} from "vue"$/m, '')
  return `${hash(script)}:${clickUse.test(markup) ? hash(markup) : 'no-clicks'}`
}

/**
 * Slidev used to remount a slide on every hot update, so every edit replayed its
 * animations and remounted its components. Re-render it instead when rerenderSignature
 * allows it, and say so first with a cancelable `slidev:before-rerender` on window
 * (detail: the slide's `no`). The page cancels it when a copy of the slide on screen has
 * clicks registered, which a component can do without the markup showing it, and the
 * slide then remounts. A page that changed the slide's DOM itself puts it back as Vue
 * rendered it, so Vue's patch applies cleanly.
 */
export function patchSlideHmr(code: string, no: number) {
  if (!code.includes('if (_rerender_only)'))
    return
  const signature = `export const __slidev_hmr_signature = ${JSON.stringify(rerenderSignature(code))}\n`
  const rerender = /if \(_rerender_only\) \{(\s*)__VUE_HMR_RUNTIME__\.rerender\(/
  if (!rerender.test(code))
    return code.replace('if (_rerender_only)', 'if (false)')
  return code.replace(rerender, `if (mod.__slidev_hmr_signature === __slidev_hmr_signature && window.dispatchEvent(new CustomEvent('slidev:before-rerender', { cancelable: true, detail: { no: ${no} } }))) {$1__VUE_HMR_RUNTIME__.rerender(`) + `\n${signature}`
}

function hash(text: string) {
  return createHash('sha256').update(text).digest('hex').slice(0, 16)
}
