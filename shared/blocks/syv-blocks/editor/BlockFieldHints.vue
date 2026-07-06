<script setup lang="ts">
// Caret-anchored field-hint popover for the Slidev side editor. Mounted once by
// the patched ShikiEditor.vue with the live textarea and its content. Watches
// the caret; when it sits in a block's frontmatter it shows, at the caret:
//   - field mode: the focused field's type / required / char-limit, and — for an
//     enum — a clickable list of allowed values with the current one marked. The
//     layout: line is an enum too; switching scaffolds the new layout's fields
//     and flags any leftover key that is not a field on it in red.
//   - list mode (blank line): the block's full field roster — present fields
//     active, absent/empty ones dimmed, required-but-missing flagged, and any
//     frontmatter key that does not belong on the layout listed in red. Click a
//     missing field to scaffold it; click any existing key to jump to it.
// All edits go through the textarea's own `input` event, so ShikiEditor's
// v-model and SideEditor's autosave run unchanged. Dev-server only.

import { ref, computed, watch, onBeforeUnmount, nextTick, getCurrentInstance } from 'vue'
import { blockSchema, type FieldSpec } from './schema'
import { getCaretPosition } from './caret'

const props = defineProps<{
  textarea: HTMLTextAreaElement | null
  content: string
}>()

type Mode = 'field' | 'list'
type RowStatus = 'present' | 'missing' | 'disallowed'
interface RosterRow {
  name: string
  type: string
  required?: boolean
  status: RowStatus
  line?: number // buffer offset of the existing key line (present/empty/disallowed)
}

// Slidev's own frontmatter keys — both per-slide directives and deck headmatter
// (which merges into slide 1's frontmatter) — are never flagged as "not a
// field", so built-in config (theme, fonts, aspectRatio, …) and per-slide
// directives don't read as errors. `image` is deliberately omitted: it is a
// real block field we do want flagged when it is a leftover after switching.
const SLIDEV_META = new Set([
  // per-slide directives
  'layout', 'class', 'clicks', 'clicksStart', 'overviewClicks', 'transition',
  'name', 'level', 'hide', 'hideInToc', 'routeAlias', 'disabled', 'preload',
  'zoom', 'background', 'dragPos', 'src', 'title', 'glowSeed',
  // deck headmatter / config
  'theme', 'themeConfig', 'addons', 'titleTemplate', 'info', 'author',
  'keywords', 'favicon', 'colorSchema', 'aspectRatio', 'canvasWidth',
  'lineNumbers', 'drawings', 'defaults', 'download', 'exportFilename', 'export',
  'highlighter', 'twoslash', 'monaco', 'monacoTypesSource',
  'monacoTypesAdditionalPackages', 'monacoRunAdditionalDeps', 'fonts',
  'selectable', 'record', 'css', 'wakeLock', 'routerMode', 'remoteAssets',
  'contextMenu', 'overviewSnapshots', 'presenter', 'mdc', 'editor', 'seoMeta',
  'htmlAttrs',
])

const visible = ref(false)
const mode = ref<Mode>('field')
const coords = ref({ top: 0, left: 0 })
const block = ref('')
const activeField = ref<FieldSpec | null>(null)
const fieldDisallowed = ref(false) // caret on a key that is not a field here
const fields = ref<RosterRow[]>([])
const currentKey = ref('') // key on the caret's line (enum-replace target)
const currentValue = ref('') // current enum value, for marking
const highlight = ref(0)
const navigated = ref(false) // arrow-key engaged? gates Enter-to-commit
const popEl = ref<HTMLElement | null>(null)

let bound: HTMLTextAreaElement | null = null
let blurTimer: ReturnType<typeof setTimeout> | undefined

// Editor-text decorations: a stylesheet, scoped to this editor via a class on
// the textarea's container, recolours disallowed frontmatter lines red. The
// scope class is unique per component instance (Vue's instance uid).
const scopeId = `syv-hints-${getCurrentInstance()?.uid ?? 0}`
let styleEl: HTMLStyleElement | null = null

// Rows the keyboard/click can act on: enum options, or the field roster.
const rows = computed<Array<string | RosterRow>>(() => {
  if (mode.value === 'field' && activeField.value?.enum) return activeField.value.enum
  if (mode.value === 'list') return fields.value
  return []
})
const interactive = computed(() => rows.value.length > 0)
const disallowedCount = computed(() => fields.value.filter(f => f.status === 'disallowed').length)

// ---- parsing -------------------------------------------------------------

// The first `---\n … \n---` block; returns [bodyStart, bodyEnd) char offsets of
// the frontmatter body (between the fences), or null when there is none.
function frontmatterRange(text: string): [number, number] | null {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!m) return null
  const bodyStart = text.indexOf('\n') + 1
  return [bodyStart, bodyStart + m[1].length]
}

function layoutName(fmBody: string): string | null {
  const m = fmBody.match(/^layout:\s*["']?([A-Za-z0-9_-]+)["']?\s*$/m)
  return m ? m[1] : null
}

function lineAt(text: string, pos: number): { start: number, end: number, text: string } {
  const start = text.lastIndexOf('\n', pos - 1) + 1
  let end = text.indexOf('\n', pos)
  if (end === -1) end = text.length
  return { start, end, text: text.slice(start, end) }
}

// 1-based source line number containing `pos` — matches the Shiki editor's
// `.line:nth-child(N)`, where the opening `---` is line 1.
function lineNumberAt(text: string, pos: number): number {
  let n = 1
  for (let i = 0; i < pos && i < text.length; i++) if (text[i] === '\n') n++
  return n
}

// Walking up from an indented line, the nearest top-level (indent-0) key that
// is an array field — the array whose items the indented line belongs to.
function enclosingArrayField(text: string, lineStart: number, specs: FieldSpec[]): FieldSpec | undefined {
  let pos = lineStart - 1
  while (pos >= 0) {
    const l = lineAt(text, pos)
    const m = l.text.match(/^([A-Za-z0-9_]+):/) // indent-0 key
    if (m) return specs.find(f => f.name === m[1] && f.type === 'array')
    if (l.start === 0) break
    pos = l.start - 1
  }
  return undefined
}

// Top-level frontmatter keys with their buffer offset and whether they carry a
// value — an inline scalar, or indented children (an array/map). An empty or
// blank/quoted-empty inline value counts as "no value" (not activated).
function frontmatterEntries(text: string, fmStart: number, fmEnd: number) {
  const lines = text.slice(fmStart, fmEnd).split('\n')
  const out: Array<{ key: string, hasValue: boolean, offset: number }> = []
  let off = fmStart
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const m = line.match(/^([A-Za-z0-9_]+):(.*)$/)
    if (m) {
      const inline = m[2].trim()
      let hasValue = inline !== '' && !/^[|>]/.test(inline) && inline !== "''" && inline !== '""'
      if (!hasValue) {
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j].trim() === '') continue
          if (/^\s+\S/.test(lines[j])) hasValue = true
          break
        }
      }
      out.push({ key: m[1], hasValue, offset: off })
    }
    off += line.length + 1 // + the '\n'
  }
  return out
}

function recompute() {
  const ta = bound
  if (!ta || ta.ownerDocument.activeElement !== ta) return hide()
  const text = ta.value
  const pos = ta.selectionStart ?? 0

  const fm = frontmatterRange(text)
  if (!fm || pos < fm[0] || pos > fm[1]) return hide()

  const name = layoutName(text.slice(fm[0], fm[1]))
  if (!name || !blockSchema[name]) return hide()
  const specs = blockSchema[name]

  const line = lineAt(text, pos)
  // Optional `- ` handles the first line of a YAML array item (`- time: …`).
  const km = line.text.match(/^(\s*)(?:-\s*)?([A-Za-z0-9_]+):(.*)$/)

  let next: Mode | null = null
  fieldDisallowed.value = false
  if (km && km[1] === '') {
    const key = km[2]
    if (key === 'layout') {
      // The layout line is itself an enum: switch between block layouts.
      next = 'field'
      activeField.value = layoutField()
      currentKey.value = 'layout'
      currentValue.value = km[3].trim().replace(/^["']|["']$/g, '')
    }
    else {
      const spec = specs.find(f => f.name === key)
      if (spec) {
        next = 'field'
        activeField.value = spec
        currentKey.value = key
        currentValue.value = km[3].trim().replace(/^["']|["']$/g, '')
      }
      else if (!SLIDEV_META.has(key)) {
        // Present but not a field on this layout — flag it, don't hide.
        next = 'field'
        fieldDisallowed.value = true
        activeField.value = { name: key, type: 'string', note: 'Not a field on this layout.' }
        currentKey.value = key
        currentValue.value = ''
      }
      // Slidev meta keys (class, transition, …) → stay hidden.
    }
  }
  else if (km && km[1] !== '') {
    // Indented line: a sub-field of the nearest enclosing array field.
    const parent = enclosingArrayField(text, line.start, specs)
    const sub = parent?.items?.find(i => i.name === km[2])
    if (sub) {
      next = 'field'
      activeField.value = sub
      currentKey.value = km[2]
      currentValue.value = km[3].trim().replace(/^["']|["']$/g, '')
    }
    // Unknown sub-field / non-array parent → stay hidden.
  }
  else if (line.text.trim() === '') {
    next = 'list' // blank line: the field roster
  }

  if (!next) return hide()

  block.value = name
  mode.value = next
  if (next === 'list') {
    fields.value = buildRoster(specs, frontmatterEntries(text, fm[0], fm[1]))
    activeField.value = null
  }

  const c = getCaretPosition(ta, pos)
  coords.value = { top: c.top + c.lineHeight + 2, left: c.left }
  if (!visible.value) {
    highlight.value = defaultHighlight()
    navigated.value = false
  }
  visible.value = true
  clampHighlight()
}

// The block's full field roster: every schema field (present or dimmed-missing),
// then any frontmatter key that does not belong on this layout (disallowed).
function buildRoster(specs: FieldSpec[], entries: ReturnType<typeof frontmatterEntries>): RosterRow[] {
  const present = new Map(entries.map(e => [e.key, e]))
  const roster: RosterRow[] = specs.map((spec) => {
    const e = present.get(spec.name)
    return {
      name: spec.name,
      type: spec.type,
      required: spec.required,
      status: e && e.hasValue ? 'present' : 'missing',
      line: e?.offset,
    }
  })
  for (const e of entries) {
    if (e.key === 'layout' || SLIDEV_META.has(e.key)) continue
    if (specs.some(f => f.name === e.key)) continue
    roster.push({ name: e.key, type: '', status: 'disallowed', line: e.offset })
  }
  return roster
}

// ---- editor-text decorations ---------------------------------------------

function ensureStyleEl() {
  if (styleEl || typeof document === 'undefined') return
  styleEl = document.createElement('style')
  styleEl.setAttribute('data-syv-hints', scopeId)
  document.head.appendChild(styleEl)
}

// Recolour every disallowed frontmatter line (a leftover key and its indented
// children) red, in this editor only. Recomputed on content change; the rules
// are position-based so they survive Shiki re-rendering the highlighted DOM.
function updateDecorations() {
  const ta = bound
  if (!ta || !styleEl) return
  const text = ta.value
  const fm = frontmatterRange(text)
  const name = fm && layoutName(text.slice(fm[0], fm[1]))
  if (!fm || !name || !blockSchema[name]) { styleEl.textContent = ''; return }
  const specs = blockSchema[name]
  const disallowed = frontmatterEntries(text, fm[0], fm[1]).filter(
    e => e.key !== 'layout' && !SLIDEV_META.has(e.key) && !specs.some(f => f.name === e.key),
  )
  const lineNos = new Set<number>()
  for (const e of disallowed) {
    const r = keyRange(text, e.offset)
    const from = lineNumberAt(text, r.from)
    const to = lineNumberAt(text, Math.max(r.from, r.to - 1))
    for (let n = from; n <= to; n++) lineNos.add(n)
  }
  if (!lineNos.size) { styleEl.textContent = ''; return }
  const sel = [...lineNos].flatMap(n => [
    `.${scopeId} .line:nth-child(${n})`,
    `.${scopeId} .line:nth-child(${n}) span`,
  ]).join(',')
  styleEl.textContent = `${sel}{color:#f16d6d!important}`
}

function clampHighlight() {
  const n = rows.value.length
  if (n === 0) { highlight.value = 0; return }
  highlight.value = Math.max(0, Math.min(highlight.value, n - 1))
}

function hide() {
  visible.value = false
  activeField.value = null
  fieldDisallowed.value = false
  navigated.value = false
}

// Synthetic enum whose options are every block layout, so the layout: line
// switches the block the same way an enum field switches its value.
function layoutField(): FieldSpec {
  return {
    name: 'layout',
    type: 'enum',
    required: true,
    enum: Object.keys(blockSchema).sort(),
    note: 'Switch the block layout',
  }
}

// Open with the current enum value pre-highlighted (e.g. the active layout),
// so it is visible and Enter keeps it.
function defaultHighlight(): number {
  const af = activeField.value
  if (mode.value === 'field' && af?.enum) {
    const i = af.enum.indexOf(currentValue.value)
    if (i >= 0) return i
  }
  return 0
}

// ---- editing -------------------------------------------------------------

function setValue(newText: string, caret: number) {
  const ta = bound
  if (!ta) return
  ta.value = newText
  // Drives ShikiEditor's v-model → SideEditor dirty/autosave, unchanged.
  ta.dispatchEvent(new Event('input', { bubbles: true }))
  ta.selectionStart = ta.selectionEnd = caret
  ta.focus()
  nextTick(recompute)
}

function replaceEnumValue(value: string) {
  const ta = bound
  if (!ta) return
  const text = ta.value
  const line = lineAt(text, ta.selectionStart ?? 0)
  const newLine = `${currentKey.value}: ${value}`
  let out = text.slice(0, line.start) + newLine + text.slice(line.end)
  let caret = line.start + newLine.length
  if (currentKey.value === 'layout') {
    // Switching layout scaffolds every field the new layout defines that the
    // frontmatter doesn't already have, right below the layout line. Existing
    // keys are left as-is — leftovers stay flagged so you can remove them.
    const added = scaffoldMissingFields(out, value)
    if (added) out = `${out.slice(0, caret)}\n${added}${out.slice(caret)}`
    // …give each existing array item the new layout's missing sub-fields
    // (e.g. agenda-numbered → agenda-time adds `time:` to every item)…
    out = addMissingItemFields(out, value)
    // …and drop leftover fields that don't fit the new layout but are empty
    // (nothing to lose); non-empty leftovers stay flagged for you to review.
    out = removeEmptyDisallowed(out, value)
    // The above may shift lines; re-anchor the caret to the layout line.
    const m = out.match(/^layout:[^\n]*/m)
    if (m) caret = out.indexOf(m[0]) + m[0].length
  }
  setValue(out, caret)
}

// Remove top-level frontmatter keys that are not a field on `layout`, are not
// Slidev meta, and carry no value — so switching cleans up empty leftovers
// while keeping any that still hold content.
function removeEmptyDisallowed(text: string, layout: string): string {
  const specs = blockSchema[layout]
  const fm = specs && frontmatterRange(text)
  if (!specs || !fm) return text
  const drop = frontmatterEntries(text, fm[0], fm[1]).filter(
    e => e.key !== 'layout' && !SLIDEV_META.has(e.key)
      && !specs.some(f => f.name === e.key) && !e.hasValue,
  )
  if (!drop.length) return text
  let out = text
  for (const r of drop.map(e => keyRange(text, e.offset)).sort((a, b) => b.from - a.from)) {
    out = out.slice(0, r.from) + out.slice(r.to)
  }
  return out
}

// Empty `name: ` scaffolds for the layout's fields not already present, in
// schema order, joined as lines (no leading/trailing newline).
function scaffoldMissingFields(text: string, layout: string): string {
  const specs = blockSchema[layout]
  if (!specs) return ''
  const fm = frontmatterRange(text)
  if (!fm) return ''
  const present = new Set(frontmatterEntries(text, fm[0], fm[1]).map(e => e.key))
  return specs.filter(s => !present.has(s.name)).map(s => `${s.name}: `).join('\n')
}

// For each top-level array field the new layout defines, add its missing
// sub-fields to every existing item (e.g. `time:` when switching to
// agenda-time). Existing sub-fields and values are left untouched; missing
// ones are inserted (schema order) right after each item's `- ` line.
function addMissingItemFields(text: string, layout: string): string {
  const specs = blockSchema[layout]
  const fm = specs && frontmatterRange(text)
  if (!specs || !fm) return text
  const arrays = new Map(specs.filter(s => s.type === 'array' && s.items?.length).map(s => [s.name, s]))
  if (!arrays.size) return text

  const before = text.slice(0, fm[0])
  const after = text.slice(fm[1])
  const lines = text.slice(fm[0], fm[1]).split('\n')
  const isTopKey = (l: string) => /^[A-Za-z0-9_]+:/.test(l)
  const out: string[] = []

  let i = 0
  while (i < lines.length) {
    const top = lines[i].match(/^([A-Za-z0-9_]+):/)
    const arr = top && arrays.get(top[1])
    if (!arr) { out.push(lines[i]); i++; continue }

    out.push(lines[i]) // the `field:` line
    i++
    while (i < lines.length && !isTopKey(lines[i])) {
      const dash = lines[i].match(/^(\s*)-(\s*)[A-Za-z0-9_]*/)
      if (!dash) { out.push(lines[i]); i++; continue }
      const itemIndent = dash[1].length
      const contIndent = ' '.repeat(dash[1].length + 1 + dash[2].length)
      // gather this item's lines
      const item = [lines[i]]
      i++
      while (i < lines.length && !isTopKey(lines[i])
        && !(lines[i].match(/^(\s*)-\s/)?.[1].length === itemIndent)) {
        item.push(lines[i]); i++
      }
      const present = new Set<string>()
      for (const l of item) {
        const m = l.match(/^\s*(?:-\s*)?([A-Za-z0-9_]+):/)
        if (m) present.add(m[1])
      }
      out.push(item[0])
      for (const s of arr.items!) if (!present.has(s.name)) out.push(`${contIndent}${s.name}: `)
      for (let k = 1; k < item.length; k++) out.push(item[k])
    }
  }
  return before + out.join('\n') + after
}

function insertFieldScaffold(name: string) {
  const ta = bound
  if (!ta) return
  const text = ta.value
  const line = lineAt(text, ta.selectionStart ?? 0)
  const scaffold = `${name}: `
  if (line.text.trim() === '') {
    // Blank line: fill it in place.
    setValue(text.slice(0, line.start) + scaffold + text.slice(line.end), line.start + scaffold.length)
  }
  else {
    // Otherwise open a fresh line below the caret.
    const at = line.end
    setValue(`${text.slice(0, at)}\n${scaffold}${text.slice(at)}`, at + 1 + scaffold.length)
  }
}

// Jump the caret to an existing key line (to fill or delete it).
function moveCaretTo(offset: number) {
  const ta = bound
  if (!ta) return
  const line = lineAt(ta.value, offset)
  const colon = line.text.indexOf(':')
  const caret = colon >= 0 ? Math.min(line.start + colon + 2, line.end) : line.end
  ta.focus()
  ta.selectionStart = ta.selectionEnd = caret
  nextTick(recompute)
}

function choose(index: number) {
  const row = rows.value[index]
  if (row == null) return
  if (typeof row === 'string') { replaceEnumValue(row); return } // enum option / layout switch
  if (row.line != null) moveCaretTo(row.line) // existing key: jump to it
  else insertFieldScaffold(row.name) // truly absent field: scaffold it
}

// ---- removal --------------------------------------------------------------

// The full line range of a top-level key, including any indented children (an
// array/map value) and its trailing newline.
function keyRange(text: string, offset: number): { from: number, to: number } {
  const startLine = lineAt(text, offset)
  let end = startLine.end
  let i = end + 1
  while (i <= text.length) {
    const nl = text.indexOf('\n', i)
    const lineEnd = nl === -1 ? text.length : nl
    if (/^\s+\S/.test(text.slice(i, lineEnd))) { end = lineEnd; i = lineEnd + 1 }
    else break
  }
  return { from: startLine.start, to: Math.min(end + 1, text.length) }
}

function removeKeyAt(offset: number) {
  const ta = bound
  if (!ta) return
  const r = keyRange(ta.value, offset)
  const c = ta.selectionStart ?? 0
  // Keep the caret put: shift it left if it sat after the removed block, land
  // it at the block start if it sat inside it.
  const caret = c >= r.to ? c - (r.to - r.from) : c <= r.from ? c : r.from
  setValue(ta.value.slice(0, r.from) + ta.value.slice(r.to), caret)
}

// Remove the key on the caret's line (from the disallowed-field popover).
function removeCurrentKey() {
  const ta = bound
  if (!ta) return
  removeKeyAt(lineAt(ta.value, ta.selectionStart ?? 0).start)
}

// Remove every frontmatter key that does not belong on the current layout.
function removeAllDisallowed() {
  const ta = bound
  if (!ta) return
  const text = ta.value
  const fm = frontmatterRange(text)
  if (!fm) return
  const name = layoutName(text.slice(fm[0], fm[1]))
  if (!name) return
  const specs = blockSchema[name] ?? []
  const disallowed = frontmatterEntries(text, fm[0], fm[1]).filter(
    e => e.key !== 'layout' && !SLIDEV_META.has(e.key) && !specs.some(f => f.name === e.key),
  )
  if (!disallowed.length) return
  const c = ta.selectionStart ?? 0
  const ranges = disallowed.map(e => keyRange(text, e.offset)).sort((a, b) => b.from - a.from)
  let out = text
  let removedBeforeCaret = 0
  for (const r of ranges) {
    out = out.slice(0, r.from) + out.slice(r.to)
    if (r.to <= c) removedBeforeCaret += r.to - r.from
  }
  setValue(out, Math.max(0, c - removedBeforeCaret))
}

// ---- events --------------------------------------------------------------

function onKeydown(e: KeyboardEvent) {
  if (!visible.value) return
  if (e.key === 'Escape') { hide(); e.preventDefault(); return }
  if (!interactive.value) return // plain field info: don't hijack typing
  const n = rows.value.length
  if (e.key === 'ArrowDown') {
    highlight.value = (highlight.value + 1) % n
    navigated.value = true
    e.preventDefault()
  }
  else if (e.key === 'ArrowUp') {
    highlight.value = (highlight.value - 1 + n) % n
    navigated.value = true
    e.preventDefault()
  }
  else if (e.key === 'Enter' && navigated.value) {
    // Only commit once the list is engaged, so a plain Enter still newlines.
    choose(highlight.value)
    e.preventDefault()
  }
}

const onCaretMove = () => recompute()
function onBlur() { blurTimer = setTimeout(hide, 150) }
function onFocus() { clearTimeout(blurTimer); recompute() }

function bind(ta: HTMLTextAreaElement) {
  ta.parentElement?.classList.add(scopeId)
  ensureStyleEl()
  ta.addEventListener('focus', onFocus)
  ta.addEventListener('blur', onBlur)
  ta.addEventListener('keyup', onCaretMove)
  ta.addEventListener('click', onCaretMove)
  ta.addEventListener('select', onCaretMove)
  ta.addEventListener('scroll', onCaretMove)
  ta.addEventListener('keydown', onKeydown)
  updateDecorations()
}
function unbind(ta: HTMLTextAreaElement | null) {
  if (!ta) return
  ta.parentElement?.classList.remove(scopeId)
  ta.removeEventListener('focus', onFocus)
  ta.removeEventListener('blur', onBlur)
  ta.removeEventListener('keyup', onCaretMove)
  ta.removeEventListener('click', onCaretMove)
  ta.removeEventListener('select', onCaretMove)
  ta.removeEventListener('scroll', onCaretMove)
  ta.removeEventListener('keydown', onKeydown)
}

watch(
  () => props.textarea,
  (ta) => { unbind(bound); bound = ta; if (ta) bind(ta) },
  { immediate: true },
)

// External content changes (typing, undo, autosave rewrites, slide switches)
// refresh both the popover and the red-line decorations.
watch(() => props.content, () => nextTick(() => {
  updateDecorations()
  if (visible.value) recompute()
}))

// Keep the highlighted row in view when the list scrolls (e.g. 17 layouts).
watch([highlight, visible], () => {
  if (!visible.value) return
  nextTick(() => popEl.value?.querySelector('.opts li.hi')?.scrollIntoView({ block: 'nearest' }))
})

const onWindowChange = () => hide()
if (typeof window !== 'undefined') window.addEventListener('resize', onWindowChange)

onBeforeUnmount(() => {
  unbind(bound)
  clearTimeout(blurTimer)
  styleEl?.remove()
  styleEl = null
  if (typeof window !== 'undefined') window.removeEventListener('resize', onWindowChange)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="visible"
      ref="popEl"
      class="syv-field-hints"
      :style="{ top: `${coords.top}px`, left: `${coords.left}px` }"
      @mousedown.prevent
    >
      <template v-if="mode === 'field' && activeField">
        <div class="hdr" :class="{ bad: fieldDisallowed }">
          <span class="name">{{ activeField.name }}</span>
          <span v-if="fieldDisallowed" class="badtag">not on {{ block }}</span>
          <template v-else>
            <span class="type">{{ activeField.type }}</span>
            <span class="req" :class="{ on: activeField.required }">
              {{ activeField.required ? 'required' : 'optional' }}
            </span>
            <span v-if="activeField.max != null" class="lim">≤{{ activeField.max }} chars</span>
          </template>
        </div>
        <ul v-if="!fieldDisallowed && activeField.enum" class="opts">
          <li
            v-for="(opt, i) in activeField.enum"
            :key="opt"
            :class="{ hi: i === highlight, cur: opt === currentValue }"
            @click="choose(i)"
          >
            <span class="dot">{{ opt === currentValue ? '●' : '' }}</span>
            <span class="val">{{ opt }}</span>
          </li>
        </ul>
        <div v-if="fieldDisallowed" class="action" @click="removeCurrentKey">✕ remove field</div>
        <div v-if="activeField.note" class="note" :class="{ bad: fieldDisallowed }">{{ activeField.note }}</div>
      </template>

      <template v-else-if="mode === 'list'">
        <div class="hdr">
          <span class="name">{{ block }}</span>
          <span class="type">fields</span>
        </div>
        <ul class="opts">
          <li
            v-for="(f, i) in fields"
            :key="f.name"
            :class="{ hi: i === highlight, missing: f.status === 'missing', gone: f.status === 'disallowed' }"
            @click="choose(i)"
          >
            <span class="fname">{{ f.name }}</span>
            <span class="rmeta">
              <span v-if="f.type" class="ftype">{{ f.type }}</span>
              <template v-if="f.status === 'disallowed'">
                <span class="badtag">not here</span>
                <button class="rm" title="Remove field" @click.stop="removeKeyAt(f.line!)">✕</button>
              </template>
              <span v-else-if="f.status === 'missing' && f.required" class="misstag">missing</span>
              <span v-else-if="f.status === 'present' && f.required" class="freq">req</span>
            </span>
          </li>
        </ul>
        <div v-if="disallowedCount > 0" class="action" @click="removeAllDisallowed">
          ✕ remove {{ disallowedCount }} field{{ disallowedCount > 1 ? 's' : '' }} not on this layout
        </div>
      </template>
    </div>
  </Teleport>
</template>

<style scoped>
.syv-field-hints {
  position: fixed;
  z-index: 1000;
  max-width: 22rem;
  max-height: 16rem;
  overflow-y: auto;
  padding: 0.4rem 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 0.4rem;
  background: #16181d;
  color: #e7e7ea;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.72rem;
  line-height: 1.5;
}
.hdr {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.4rem;
  padding-bottom: 0.3rem;
}
.hdr .name { font-weight: 600; color: #fff; }
.hdr.bad .name { color: #f16d6d; }
.hdr .type { color: #8ab4f8; }
.hdr .req { color: #8a8a92; }
.hdr .req.on { color: #f0a35e; }
.hdr .lim { color: #7fbf7f; }
.opts {
  list-style: none;
  margin: 0.15rem 0 0;
  padding: 0;
}
.opts li {
  display: flex;
  align-items: baseline;
  gap: 0.4rem;
  padding: 0.12rem 0.3rem;
  border-radius: 0.25rem;
  cursor: pointer;
}
.opts li.hi { background: rgba(138, 180, 248, 0.22); }
.opts li:hover { background: rgba(255, 255, 255, 0.08); }
.opts .dot { width: 0.7rem; color: #7fbf7f; }
.opts .cur .val { color: #fff; }
.opts .fname { color: #e7e7ea; }
.opts .rmeta { margin-left: auto; display: flex; align-items: baseline; gap: 0.4rem; }
.opts .ftype { color: #8ab4f8; }
.opts .freq { color: #f0a35e; }
/* Absent/empty fields read as inactive; disallowed keys read as an error. */
.opts li.missing .fname,
.opts li.missing .ftype { opacity: 0.45; }
.opts li.gone .fname { color: #f16d6d; }
.badtag { color: #f16d6d; }
.misstag { color: #f0a35e; }
.note {
  margin-top: 0.3rem;
  padding-top: 0.3rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  color: #a6a6ad;
}
.note.bad { color: #f0a35e; }
.rm {
  border: none;
  background: transparent;
  color: #f16d6d;
  cursor: pointer;
  font: inherit;
  line-height: 1;
  padding: 0 0.15rem;
}
.rm:hover { color: #ff9a9a; }
.action {
  margin-top: 0.35rem;
  padding: 0.2rem 0.3rem;
  border-radius: 0.25rem;
  color: #f16d6d;
  cursor: pointer;
}
.action:hover { background: rgba(241, 109, 109, 0.14); }
</style>
