<script setup lang="ts">
// Caret-anchored field-hint popover for the Slidev side editor. Mounted once by
// the patched ShikiEditor.vue with the live textarea and its content. Watches
// the caret; when it sits in a block's frontmatter it shows, at the caret:
//   - field mode: the focused field's type / required / char-limit, and — for an
//     enum — a clickable list of allowed values with the current one marked.
//   - list mode (on the `layout:` line or a blank line): every field the block
//     accepts, click to insert a `name: ` scaffold.
// All edits go through the textarea's own `input` event, so ShikiEditor's
// v-model and SideEditor's autosave run unchanged. Dev-server only.

import { ref, computed, watch, onBeforeUnmount, nextTick } from 'vue'
import { blockSchema, type FieldSpec } from './schema'
import { getCaretPosition } from './caret'

const props = defineProps<{
  textarea: HTMLTextAreaElement | null
  content: string
}>()

type Mode = 'field' | 'list'

const visible = ref(false)
const mode = ref<Mode>('field')
const coords = ref({ top: 0, left: 0 })
const block = ref('')
const activeField = ref<FieldSpec | null>(null)
const fields = ref<FieldSpec[]>([])
const currentKey = ref('') // key on the caret's line (enum-replace target)
const currentValue = ref('') // current enum value, for marking
const highlight = ref(0)
const navigated = ref(false) // arrow-key engaged? gates Enter-to-commit
const popEl = ref<HTMLElement | null>(null)

let bound: HTMLTextAreaElement | null = null
let blurTimer: ReturnType<typeof setTimeout> | undefined

// Rows the keyboard/click can act on: enum options, or the field list.
const rows = computed<Array<string | FieldSpec>>(() => {
  if (mode.value === 'field' && activeField.value?.enum) return activeField.value.enum
  if (mode.value === 'list') return fields.value
  return []
})
const interactive = computed(() => rows.value.length > 0)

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
  const km = line.text.match(/^(\s*)([A-Za-z0-9_]+):(.*)$/)

  let next: Mode | null = null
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
      // Unknown top-level key: not enough to help, stay hidden.
    }
  }
  else if (line.text.trim() === '') {
    next = 'list' // blank line: discover fields
  }
  // Indented / array-item / non-key lines: hidden in v1 (top-level only).

  if (!next) return hide()

  block.value = name
  mode.value = next
  if (next === 'list') {
    fields.value = specs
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

function clampHighlight() {
  const n = rows.value.length
  if (n === 0) { highlight.value = 0; return }
  highlight.value = Math.max(0, Math.min(highlight.value, n - 1))
}

function hide() {
  visible.value = false
  activeField.value = null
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
  setValue(text.slice(0, line.start) + newLine + text.slice(line.end), line.start + newLine.length)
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
    // On the `layout:` (or other) line: open a fresh line below it.
    const at = line.end
    setValue(`${text.slice(0, at)}\n${scaffold}${text.slice(at)}`, at + 1 + scaffold.length)
  }
}

function choose(index: number) {
  const row = rows.value[index]
  if (row == null) return
  if (mode.value === 'field' && typeof row === 'string') replaceEnumValue(row)
  else if (mode.value === 'list' && typeof row !== 'string') insertFieldScaffold(row.name)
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
  ta.addEventListener('focus', onFocus)
  ta.addEventListener('blur', onBlur)
  ta.addEventListener('keyup', onCaretMove)
  ta.addEventListener('click', onCaretMove)
  ta.addEventListener('select', onCaretMove)
  ta.addEventListener('scroll', onCaretMove)
  ta.addEventListener('keydown', onKeydown)
}
function unbind(ta: HTMLTextAreaElement | null) {
  if (!ta) return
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

// External content changes (undo, autosave rewrites) reposition/refresh.
watch(() => props.content, () => { if (visible.value) nextTick(recompute) })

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
        <div class="hdr">
          <span class="name">{{ activeField.name }}</span>
          <span class="type">{{ activeField.type }}</span>
          <span class="req" :class="{ on: activeField.required }">
            {{ activeField.required ? 'required' : 'optional' }}
          </span>
          <span v-if="activeField.max != null" class="lim">≤{{ activeField.max }} chars</span>
        </div>
        <ul v-if="activeField.enum" class="opts">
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
        <div v-if="activeField.note" class="note">{{ activeField.note }}</div>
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
            :class="{ hi: i === highlight }"
            @click="choose(i)"
          >
            <span class="fname">{{ f.name }}</span>
            <span class="ftype">{{ f.type }}</span>
            <span v-if="f.required" class="freq">req</span>
          </li>
        </ul>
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
.opts .ftype { color: #8ab4f8; margin-left: auto; }
.opts .freq { color: #f0a35e; }
.note {
  margin-top: 0.3rem;
  padding-top: 0.3rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  color: #a6a6ad;
}
</style>
