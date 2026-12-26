import { fullscreen, lockShortcuts, showEditor } from '@slidev/client/state/index.ts'
import { getSlide } from '@slidev/client/logic/slides.ts'
import { drawingState } from '@slidev/client/state/drawings.ts'
import { createApp, defineComponent, h, onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import type { Position } from './visual-position'
import { rebaseVisualPosition } from './visual-position'
import { acknowledgeDraftText, createDraftTextState, draftTextForRender, draftTextIsDirty, nextDraftSave, recordDraftText } from './visual-draft-text'
import { createVisualHistory } from './visual-history'
import type { AuthorChange } from './visual-structure'
import { editorOwnsWidth, elementKinds, freePlacement, insertedKind, insertedTextBoxShape, type ElementInput, type ElementKindName, type Placed } from './visual-elements'
import type { VisualChange } from './visual-sync'
import { classifyOwner, lockedMessage, propBinding, renderOwnerFile, sourceElement, sourceText } from './visual-source'
import { formatMarker } from './visual-prop-marker'
import { audienceKinds } from './audience-markup'
import { editorUi, setEditorLock } from './visual-editor-ui'
import { anchoredResizeDimensions, centeredResizeCompensation, pressGesture, resizeCursor, resizedWidth, resizedDimensions, rotatedHandlePoint, rotationDegrees, rotationPinPoint, shownHandles, slideEdge, slidePoint, visualTranslate } from './visual-gestures'
import { holdsKey, snapMove, snapResize, snapScale, snaps, type Box, type Guide } from './visual-snap'
import { authoredTransforms, failureMessage, ForAuthor, gestureOwnership, lockedGesture, lockedTransformMessage, SaveRefused, saveFailureMessage, type Authored } from './visual-refusals'
import { renderedVNode, restoreRendered } from './visual-rendered'
import { drawingsAfterMove, isFrontmatterField, slideAfterMove } from './visual-slides'
import { t } from '../i18n/index.ts'
import { caretPlaceholder, domMarkup, formattingLockedMessage, logicalLength, logicalOffset, positionAt, renderMarkup, selectOffsets } from './visual-format'
import { applyInlineFormat, deleteInlineRange, type FormatChange, type Mark, inlineFormatsAt, inlineLength, inlinePlainText, inlineWordAt, insertInlineText, isListHost, isListMarkup, listToMarkup, markupSourceHtml, markupToList } from './visual-inline'

declare const __DEV__: boolean
type Target = { kind: 'frontmatter'; field: string } | { kind: 'html'; path: number[]; tag: string; textNode?: number }
  /** Text a component draws from a prop; `path` leads to the component's root element. */
  | { kind: 'prop'; path: number[]; tag: string; prop: string; index?: number }
interface Draft {
  node: HTMLElement
  slideNumber: number
  target: Target
  textBefore: string
  /** True only once the text is confirmed to be a plain-text element in slides.md, so typing is never lost. */
  textEditable: boolean
  /** The element looks like plain text; editing waits for the source check. */
  textCandidate: boolean
  textBox?: boolean
  widthBefore: number
  width: number
  widthInitial: number
  widthOriginal: string
  textState: ReturnType<typeof createDraftTextState>
  htmlBefore: string
  styleBefore: string | null
  editableBefore: string | null
  delta: Position
  scaleBefore: number
  scale: number
  dimensionsBefore: { x: number; y: number }
  dimensions: { x: number; y: number }
  rotationBefore: number
  rotation: number
  sourceKind?: string
  sourcePath?: number[]
  /** What slides.md holds by hand, read once when the element is first picked up. */
  authored?: Authored
  /** Found again by its text after slides.md changed elsewhere; its rendered path may be stale too. */
  relocated?: boolean
}

const rotationCursor = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M25 11a10 10 0 1 0 1 9' fill='none' stroke='%2318243a' stroke-width='3' stroke-linecap='round'/%3E%3Cpath d='M21 5l6 6-8 1' fill='none' stroke='%2318243a' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") 16 16, crosshair`

/** Elements whose text the editor changed in the page since their slide last rendered. */
const typedInto = new Set<HTMLElement>()

const enableTextEditing = (node: HTMLElement, onEditableKeyDown: (event: KeyboardEvent) => void) => {
  node.contentEditable = 'true'
  node.spellcheck = false
  typedInto.add(node)
  node.removeEventListener('keydown', onEditableKeyDown)
  node.addEventListener('keydown', onEditableKeyDown)
}

/** The part of Slidev's router the editor needs: a hook after each navigation, and going to a slide. */
type SlideRouter = {
  afterEach: (hook: (to: { path: string }, from: { path: string }) => void) => () => void
  push: (to: { path: string; query?: Record<string, unknown> }) => Promise<unknown>
  currentRoute: { value: { name?: unknown; params: Record<string, unknown>; query: Record<string, unknown> } }
}

const VisualEditor = defineComponent({
  props: { router: { type: Object as () => SlideRouter | undefined, default: undefined } },
  setup(props) {
    const status = ref(t.editor.start)
    const locked = ref(document.documentElement.dataset.visualEditorLocked === 'true')
    const dirty = ref(0)
    const syncing = ref(false)
    const failed = ref(false)
    const selected = ref<HTMLElement | null>(null)
    // Why the selected text cannot be edited; shown instead of pretending it can.
    const notice = ref('')
    let lastPointer: Position | undefined
    let hovered: HTMLElement | null = null
    const clearHover = () => {
      hovered?.removeAttribute('data-visual-hovered')
      hovered = null
    }
    const drafts = new Map<string, Draft>()
    const failedDrafts = new Set<Draft>()
    const history = createVisualHistory()
    const historyVersion = ref(0)
    const clipboardVersion = ref(0)
    const geometryVersion = ref(0)
    // The editor's one key: Cmd on a Mac, Ctrl elsewhere (visual-snap.ts holdsKey).
    const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test((navigator as any).userAgentData?.platform ?? navigator.platform ?? '')
    const keyName = mac ? 'Cmd' : 'Ctrl'
    const modifiers = ref({ key: false, shift: false })
    // Alignment guides shown while an element is dragged, in slide coordinates.
    const guides = ref<Guide[]>([])
    const inFlightMoves = new Map<Draft, Position>()
    let sourceRevision = ''
    let composing = false
    let debounce: number | undefined
    let syncPromise: Promise<void> | undefined
    let caretOffset = 0
    let rebinding = false
    let unlockShortcuts: (() => void) | undefined
    let dragging: { draft: Draft; startX: number; startY: number; x: number; y: number; pointerId: number; moved: boolean; delta: Position; mode: 'move' | 'resize' | 'resize-width' | 'rotate'; startScale: number; dimensions: { x: number; y: number }; startWidth?: number; startInlineWidth?: string; startRotation: number; center: { x: number; y: number }; handle: string; width: number; height: number; angle: number; caretOnRelease?: boolean; snap?: { box: Box; targets: Box[] } } | undefined
    let suppressDragClick = false
    let justSelectedOnPointerDown: HTMLElement | null = null
    let priorUserSelect: string | undefined
    const restoreUserSelect = () => {
      if (priorUserSelect === undefined) return
      document.documentElement.style.userSelect = priorUserSelect
      priorUserSelect = undefined
    }
    let clipboardReceipt: { revision: string; receipt: any } | undefined
    let pendingCopy: Promise<void> | undefined
    let clipboardToken: string | undefined
    let copyingComponent = false
    let structuring = false
    const onLockChange = (event: Event) => {
      locked.value = (event as CustomEvent<boolean>).detail
      if (locked.value) {
        if (dragging) {
          const active = dragging
          active.draft.node.style.translate = `${active.x}px ${active.y}px`
          active.draft.delta = active.delta
          active.draft.scale = active.startScale
          active.draft.dimensions = { ...active.dimensions }
          active.draft.node.style.scale = `${active.dimensions.x} ${active.dimensions.y}`
          if (active.mode === 'resize-width') {
            active.draft.width = active.startWidth!
            active.draft.node.style.width = active.startInlineWidth!
          }
          active.draft.rotation = active.startRotation
          active.draft.node.style.rotate = active.startRotation ? `${active.startRotation}deg` : ''
          active.draft.node.dataset.visualRotate = String(active.startRotation)
          dragging = undefined; guides.value = []
          restoreUserSelect()
          updateDirty()
        }
        clearHover()
        deselectPreservingDrafts()
        refreshFormatState()
      } else if (selected.value) {
        const draft = [...drafts.values()].find(item => item.node === selected.value)
        if (draft?.textEditable) {
          enableTextEditing(selected.value, onEditableKeyDown)
          unlockShortcuts = lockShortcuts()
        }
      }
    }
    document.addEventListener('prezzi-visual-editor-lock-change', onLockChange)
    watch(fullscreen.isFullscreen, (active, _, onCleanup) => {
      if (!active || locked.value) return
      setEditorLock(true)
      onCleanup(() => setEditorLock(false))
    }, { immediate: true })

    const slideNumber = () => getSlide(String(props.router?.currentRoute.value.params.no ?? '1'))?.no ?? 1
    const slide = () => [...document.querySelectorAll<HTMLElement>('.slidev-page')].find(page => {
      const r = page.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(page).display !== 'none'
    })
    const currentTranslate = (node: HTMLElement): Position => visualTranslate(node.style.translate)
    const elementPath = (node: HTMLElement, layout: HTMLElement): number[] | null => {
      const path: number[] = []
      for (let current: HTMLElement | null = node; current && current !== layout; current = current.parentElement) {
        if (!current.parentElement) return null
        path.unshift([...current.parentElement.children].indexOf(current))
      }
      return layout.contains(node) ? path : null
    }
    const identify = (node: HTMLElement): Target | null => {
      const layout = node.closest<HTMLElement>('.slidev-layout')
      if (!layout) return null
      // A layout shows frontmatter text in an element marked data-frontmatter="<field>".
      const field = node.getAttribute('data-frontmatter')
      if (field !== null) return isFrontmatterField(field) ? { kind: 'frontmatter', field } : null
      if (!layout.classList.contains('default') || node.closest('[data-visual-ignore]') || node instanceof SVGElement) return null
      const binding = propBinding(node)
      if (binding && typeof binding !== 'string') {
        const path = elementPath(binding.root as HTMLElement, layout)
        return path?.length ? { kind: 'prop', path, tag: binding.tag, prop: binding.prop, ...(binding.index !== undefined && { index: binding.index }) } : null
      }
      const path = elementPath(node, layout)
      if (!path?.length) return null
      // A mixed heading has a direct text run followed by styled children.
      // Edit that run without flattening the child markup or changing slides.md on selection.
      const leading = node.firstChild
      const hasStyledChild = [...node.children].some(child => !child.hasAttribute('data-visual-line-break'))
      const textNode = node.matches('h1.deck-title') && hasStyledChild
        && (leading?.nodeType === Node.ELEMENT_NODE || (leading?.nodeType === Node.TEXT_NODE && leading.textContent?.trim())) ? 0 : undefined
      return { kind: 'html', path, tag: sourceElement(node).tag, ...(textNode !== undefined && { textNode }) }
    }
    // An HTML element's whole text and a frontmatter field are formatted text: plain text, saved line
    // breaks and the inline tags of visual-inline.ts, read and saved as markup. (A mixed
    // heading's text run stays plain.)
    const formattedText = (target: Target) => target.kind === 'frontmatter' || (target.kind === 'html' && target.textNode === undefined)
    const readText = (node: HTMLElement, target: Target) => {
      const markup = formattedText(target) ? domMarkup(node) : null
      if (markup !== null) return markup
      if (!node.hasAttribute('data-visual-multiline') && (target.kind !== 'html' || target.textNode === undefined))
        return node.textContent ?? ''
      let text = ''
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) text += (child.textContent ?? '').replaceAll(caretPlaceholder, '')
        else if (child instanceof HTMLElement && child.hasAttribute('data-visual-line-break')) text += '\n'
        else break
      }
      return text
    }
    const textFragment = (text: string) => {
      const fragment = document.createDocumentFragment()
      const lines = text.split('\n')
      lines.forEach((line, index) => {
        if (line) fragment.append(document.createTextNode(line))
        if (index < lines.length - 1) {
          const br = document.createElement('br')
          br.setAttribute('data-visual-line-break', '')
          fragment.append(br)
        }
      })
      if (text.endsWith('\n')) fragment.append(document.createTextNode(caretPlaceholder))
      return fragment
    }
    const writeText = (node: HTMLElement, target: Target, text: string) => {
      typedInto.add(node)
      if (text.includes('\n')) node.setAttribute('data-visual-multiline', '')
      else node.removeAttribute('data-visual-multiline')
      if (formattedText(target) && renderMarkup(node, text)) return
      if (target.kind === 'html' && target.textNode !== undefined) {
        while (node.firstChild && (node.firstChild.nodeType === Node.TEXT_NODE
          || (node.firstChild instanceof HTMLElement && node.firstChild.hasAttribute('data-visual-line-break'))))
          node.firstChild.remove()
        node.insertBefore(textFragment(text), node.firstChild)
      // A prop's text node belongs to the component, which updates it when the prop changes.
      } else if (target.kind === 'prop' && node.childNodes.length === 1 && node.firstChild?.nodeType === Node.TEXT_NODE)
        node.firstChild.textContent = text
      else node.replaceChildren(textFragment(text))
    }
    const draftKey = (no: number, target: Target) => `${no}:${target.kind === 'frontmatter' ? target.field : target.path.join('.')}${
      target.kind === 'prop' ? `:${formatMarker(target)}` : ''}`
    /** The target as slides.md has it, once the source check found its path there. */
    const sentTarget = (draft: Draft): Target => draft.target.kind !== 'frontmatter' && draft.sourcePath
      ? { ...draft.target, path: draft.sourcePath } : draft.target
    const hasChange = (draft: Draft) => (draft.textEditable && draftTextIsDirty(draft.textState)) || draft.delta.x !== 0 || draft.delta.y !== 0 || draft.scale !== draft.scaleBefore || draft.dimensions.x !== draft.dimensionsBefore.x || draft.dimensions.y !== draft.dimensionsBefore.y || draft.width !== draft.widthBefore || draft.rotation !== draft.rotationBefore
    const renderedDimensions = (node: HTMLElement): Position => {
      const values = node.style.scale.trim().split(/\s+/).map(Number)
      return { x: values[0] || 1, y: values[1] || values[0] || 1 }
    }
    const renderedScale = (node: HTMLElement) => renderedDimensions(node).x
    // Computed widths are quantized to CSS subpixels (e.g. 602.67 -> 602.656).
    // Once saved, use the authored editor value for optimistic source checks.
    const savedTextWidth = (node: HTMLElement, target: Target) => (target.kind === 'frontmatter' || node.hasAttribute('data-visual-width'))
      && /^\d+(?:\.\d+)?px$/.test(node.style.width)
      ? Number.parseFloat(node.style.width) : layoutBoxSize(node).x
    // A textbox from the + menu has a percentage width the editor may replace.
    // The server changes an inserted text box's width only while it keeps the + menu's shape.
    const insertedTextBox = (node: HTMLElement) => elementKinds[insertedKind(node.dataset.visualInserted) ?? 'image'].textBox
      && insertedTextBoxShape(node.getAttribute('style') ?? '')
    // Width dots show only where visual-sync.ts would save the width.
    const canResizeText = (draft: Draft) => !draft.textBox || draft.target.kind === 'frontmatter'
      || editorOwnsWidth(draft.widthOriginal || undefined, draft.node.hasAttribute('data-visual-width'), insertedTextBox(draft.node), draft.node.getAttribute('data-visual-width-source') ?? undefined)
    // offsetWidth/Height round CSS's fractional box sizes to integers. A resize
    // anchored against those rounded values drifts on percentage-sized elements.
    const layoutBoxSize = (node: HTMLElement): Position => {
      const style = getComputedStyle(node)
      const dimension = (size: string, fallback: number, sides: string[]) => {
        const parsed = Number.parseFloat(size)
        return Number.isFinite(parsed)
          ? parsed + (style.boxSizing === 'border-box' ? 0 : sides.reduce((sum, side) => sum + (Number.parseFloat(side) || 0), 0))
          : fallback
      }
      return {
        x: dimension(style.width, node.offsetWidth, [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth]),
        y: dimension(style.height, node.offsetHeight, [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth]),
      }
    }
    const resizePoint = (point: Position, canvas: DOMRect, node: HTMLElement): Position => {
      const slidePosition = slidePoint(point, canvas)
      const page = node.closest<HTMLElement>('.slidev-page')
      return page ? { x: slidePosition.x * page.offsetWidth / 1280, y: slidePosition.y * page.offsetHeight / 720 } : slidePosition
    }
    const renderedBoxSize = (node: HTMLElement, canvas: DOMRect): Position => {
      const box = layoutBoxSize(node)
      const page = node.closest<HTMLElement>('.slidev-page')
      // Boxes are measured in the page's CSS pixels.
      const baseWidth = page?.offsetWidth || 1280
      const baseHeight = page?.offsetHeight || 720
      const dimensions = renderedDimensions(node)
      return { x: box.x * dimensions.x * canvas.width / baseWidth, y: box.y * dimensions.y * canvas.height / baseHeight }
    }
    const renderedRotation = (node: HTMLElement) => { const value = node.dataset.visualRotate || node.style.rotate || '0'; return Number.parseFloat(value) || 0 }
    const captureCaret = () => {
      const node = selected.value
      const selection = window.getSelection()
      if (!node || !selection?.anchorNode || !node.contains(selection.anchorNode)) return
      const range = document.createRange()
      range.selectNodeContents(node)
      range.setEnd(selection.anchorNode, selection.anchorOffset)
      caretOffset = logicalLength(range.cloneContents())
    }
    const restoreCaret = (node: HTMLElement) => {
      const position = positionAt(node, caretOffset)
      if (!position) return
      const range = document.createRange()
      range.setStart(position.node, position.offset)
      range.collapse(true)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
    }
    const placeCaretAtPoint = (node: HTMLElement, x: number, y: number) => {
      const documentWithCaret = document as Document & {
        caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
        caretRangeFromPoint?: (x: number, y: number) => Range | null
      }
      let position: ReturnType<NonNullable<typeof documentWithCaret.caretPositionFromPoint>> | null = null
      let range: Range | null = null
      position = documentWithCaret.caretPositionFromPoint?.(x, y) ?? null
      if (position && node.contains(position.offsetNode)) {
        range = document.createRange()
        range.setStart(position.offsetNode, position.offset)
        range.collapse(true)
      } else {
        const legacyRange = documentWithCaret.caretRangeFromPoint?.(x, y)
        if (legacyRange && node.contains(legacyRange.startContainer)) {
          range = legacyRange
          range.collapse(true)
        }
      }
      if (!range) { restoreCaret(node); return }
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
    }
    const findRenderedNode = (slideNo: number, target: Target): HTMLElement | null => {
      const page = document.querySelector<HTMLElement>(`.slidev-page-${slideNo}`)
      if (!page) return null
      if (target.kind === 'frontmatter')
        return page.querySelector<HTMLElement>(`.slidev-layout [data-frontmatter="${target.field}"]`)
      let node: Element | null = page.querySelector('.slidev-layout.default')
      for (const index of target.path) node = node?.children[index] ?? null
      if (target.kind === 'prop') {
        const marker = formatMarker(target)
        return node ? [node, ...node.querySelectorAll('[data-visual-prop]')].find((candidate): candidate is HTMLElement => {
          const binding = propBinding(candidate)
          return typeof binding === 'object' && binding.root === node && formatMarker(binding) === marker
        }) ?? null : null
      }
      return node?.tagName.toLowerCase() === target.tag ? node as HTMLElement : null
    }
    // A draft found again by its text after slides.md changed elsewhere may render
    // at another position now: bind it to the one element showing that text.
    const relocatedNode = (draft: Draft, atPath: HTMLElement | null) => {
      const text = (node: HTMLElement) => readText(node, draft.target).replace(/\s+/g, ' ').trim()
      const expected = draft.textBefore.replace(/\s+/g, ' ').trim()
      if (atPath && text(atPath) === expected) return atPath
      const layout = document.querySelector<HTMLElement>(`.slidev-page-${draft.slideNumber} .slidev-layout.default`)
      if (!layout || draft.target.kind !== 'html') return null
      const className = draft.node.getAttribute('class') ?? ''
      const found = [...layout.querySelectorAll<HTMLElement>(draft.target.tag)].filter(node => (node.getAttribute('class') ?? '') === className && text(node) === expected)
      const path = found.length === 1 ? elementPath(found[0], layout) : null
      if (!path) return null
      drafts.delete(draftKey(draft.slideNumber, draft.target))
      draft.target = { ...draft.target, path }
      drafts.set(draftKey(draft.slideNumber, draft.target), draft)
      return found[0]
    }
    const rebindDrafts = () => {
      if (rebinding || ![...drafts.values()].some(draft => !draft.node.isConnected)) return
      rebinding = true
      try {
        for (const draft of [...drafts.values()]) {
          if (draft.node.isConnected) continue
          let node = findRenderedNode(draft.slideNumber, draft.target)
          if (draft.relocated) {
            node = relocatedNode(draft, node)
            // Nothing left to save and nowhere to show it: read it afresh when selected.
            if (!node && !hasChange(draft)) { drafts.delete(draftKey(draft.slideNumber, draft.target)); continue }
            if (node) draft.relocated = false
          }
          if (!node) continue
          const wasSelected = selected.value === draft.node
          // Selected but not typed into (formatted with Cmd+B as a whole) stays that way.
          const wasEditing = wasSelected && draft.node.isContentEditable
          const pendingText = draft.textEditable ? draftTextForRender(draft.textState) : draft.textBefore
          const rendered = currentTranslate(node)
          const renderedScaleBefore = renderedScale(node)
          const renderedDimensionsBefore = renderedDimensions(node)
          const pendingDimensions = { ...draft.dimensions }
          const baseline = { x: currentSourceTranslate(draft), y: currentSourceTranslate(draft, 'y') }
          const saving = inFlightMoves.get(draft)
          const position = rebaseVisualPosition(rendered, baseline, draft.delta, saving)
          draft.node = node
          if (draft.width !== draft.widthBefore) node.style.width = `${draft.width}px`
          if (wasSelected) clearHover()
          draft.styleBefore = node.getAttribute('style')
          draft.scaleBefore = renderedScaleBefore
          draft.dimensionsBefore = renderedDimensionsBefore
          draft.dimensions = pendingDimensions
          if (draft.dimensions.x !== renderedDimensionsBefore.x || draft.dimensions.y !== renderedDimensionsBefore.y)
            node.style.scale = `${draft.dimensions.x} ${draft.dimensions.y}`
          draft.htmlBefore = node.innerHTML
          if (draft.textEditable && (pendingText !== draft.textBefore || pendingText.endsWith('\n')))
            writeText(node, draft.target, pendingText)
          if (draft.delta.x || draft.delta.y) {
            node.style.translate = `${position.x}px ${position.y}px`
          }
          if (wasSelected) {
            selected.value = node
            node.setAttribute('data-visual-selected', 'true')
            if (draft.textEditable) {
              if (locked.value || !wasEditing) node.removeAttribute('contenteditable')
              else {
                enableTextEditing(node, onEditableKeyDown)
                if (slideNumber() === draft.slideNumber) { node.focus(); restoreCaret(node) }
              }
            }
          }
        }
        updateDirty()
      } finally { rebinding = false }
    }
    // Rebind in the mutation microtask, before another key can target the unfocused body.
    const observer = new MutationObserver(() => {
      if (hovered && !hovered.isConnected) clearHover()
      if (!rebinding) rebindDrafts()
      geometryVersion.value++
    })
    observer.observe(document.body, { childList: true, subtree: true })
    const updateDirty = () => {
      const count = [...drafts.values()].filter(hasChange).length
      dirty.value = count
    }
    const resolveEditableTarget = (raw: Element): HTMLElement | null => {
      const page = slide()
      const inserted = raw.closest<HTMLElement>('.slidev-layout.default [data-visual-inserted]')
      // An inserted image or textbox is one element. An inserted audience component is a group whose
      // own text is reached once it is selected, as below.
      const insertedGroup = inserted && Object.hasOwn(audienceKinds, inserted.dataset.visualInserted ?? '') && !!selected.value && inserted.contains(selected.value) && inserted !== raw
      if (inserted && page?.contains(inserted) && !insertedGroup) return inserted
      if (raw.closest('[data-visual-editor]')) return null
      const target = raw.closest<HTMLElement>('.slidev-page *')
      if (!target || !page?.contains(target)) return null
      if (target.closest('a,button,input,select,textarea,[role="button"]')) return null
      const layout = target.closest<HTMLElement>('.slidev-layout.default')
      // Formatted text is one text: a click on its bold word edits the whole element.
      const selectedText = selected.value?.contains(target) ? [...drafts.values()].find(draft => draft.node === selected.value) : undefined
      if (selectedText?.textCandidate && formattedText(selectedText.target)) return selected.value
      // A list is one text: a click on an item edits the element that holds the list.
      const listHost = target.closest('li')?.parentElement?.parentElement
      if (listHost instanceof HTMLElement && layout?.contains(listHost) && isListMarkup(domMarkup(listHost) ?? '') && identify(listHost)) return listHost
      // Once a parent is selected, its source-backed descendants are individually
      // hoverable and selectable rather than being masked by the heading/parent.
      if (selected.value?.contains(target) && target !== selected.value && identify(target)) return target
      // A component's prop text wins over the paragraph or heading the component wraps it in.
      const prop = target.closest<HTMLElement>('.slidev-layout.default [data-visual-prop]')
      if (prop && identify(prop)) return prop
      const node = target.closest<HTMLElement>('.slidev-layout [data-frontmatter]')
        ?? target.closest<HTMLElement>('.slidev-layout.default p,.slidev-layout.default h1,.slidev-layout.default h2,.slidev-layout.default h3,.slidev-layout.default h4,.slidev-layout.default h5,.slidev-layout.default h6')
        ?? (target === layout?.firstElementChild ? null : target)
      return node && identify(node) ? node : null
    }
    const setHover = (node: HTMLElement | null) => {
      if (node === selected.value) node = null
      if (hovered === node) return
      clearHover()
      hovered = node
      // Component text is marked as locked before it is clicked, so it never looks editable.
      const componentText = node && identify(node)?.kind === 'html' && classifyOwner(renderOwnerFile(node)).kind === 'component'
      hovered?.setAttribute('data-visual-hovered', componentText ? 'locked' : 'true')
    }
    watch(selected, (_, before) => {
      editPending = undefined
      before?.removeAttribute('data-visual-readonly')
      if (!selected.value) notice.value = ''
      refreshFormatState()
    })
    const scheduleSync = (delay = 650) => {
      if (debounce !== undefined) clearTimeout(debounce)
      debounce = window.setTimeout(() => { debounce = undefined; void sync() }, delay)
    }
    // A prop's text sits inside a component: it is typed into where the component puts
    // it, never moved, deleted, copied or duplicated as an element of its own.
    const standsAlone = (target: Target | null | undefined): target is Exclude<Target, { kind: 'prop' }> => !!target && target.kind !== 'prop'
    const refused = (draft: Draft) => draft.target.kind === 'html' && ['markdown', 'unsupported', 'component'].includes(draft.sourceKind ?? '')
    // Text the editor cannot save is never made editable: it is outlined as locked
    // and the notice says where the text lives instead.
    const lockAsReadOnly = (draft: Draft, message: string) => {
      draft.textEditable = false
      draft.textCandidate = false
      draft.textBox = false
      draft.node.removeAttribute('contenteditable')
      draft.node.removeAttribute('data-visual-rotate-mode')
      draft.node.setAttribute('data-visual-readonly', '')
      if (selected.value === draft.node) {
        unlockShortcuts?.(); unlockShortcuts = undefined
        notice.value = message
      }
    }
    const startTextEditing = (draft: Draft, caretAt?: Position) => {
      const node = draft.node
      enableTextEditing(node, onEditableKeyDown)
      if (draft.target.kind === 'html' && draft.target.textNode !== undefined)
        for (const child of node.children) (child as HTMLElement).contentEditable = 'false'
      node.focus()
      if (caretAt) placeCaretAtPoint(node, caretAt.x, caretAt.y)
      captureCaret()
    }
    // A second click while the text's source is still being checked: typing starts when it is.
    let editPending: HTMLElement | undefined
    const enterText = (draft: Draft) => {
      editPending = undefined
      // The first click already holds a lock; replace it, or the old one leaks.
      unlockShortcuts?.()
      unlockShortcuts = lockShortcuts()
      startTextEditing(draft, lastPointer)
    }
    const choose = (node: HTMLElement) => {
      if (locked.value) return
      const target = identify(node)
      if (!target) return
      if (selected.value === node) {
        const draft = drafts.get(draftKey(slideNumber(), target))
        if (draft?.textEditable && !draft.node.isContentEditable && !refused(draft)) enterText(draft)
        else if (draft?.textCandidate && !draft.textEditable && !refused(draft)) editPending = node
        return
      }
      clearHover()
      if (selected.value) {
        selected.value.removeAttribute('data-visual-selected')
        selected.value.removeAttribute('contenteditable')
      }
      notice.value = ''
      const no = slideNumber()
      const key = draftKey(no, target)
      let draft = drafts.get(key)
      if (!draft) {
        const textCandidate = target.kind === 'prop' || (target.kind === 'html' && target.textNode !== undefined) || (![...node.children].some(child => !child.hasAttribute('data-visual-line-break')) && !['IMG', 'INPUT', 'VIDEO', 'IFRAME', 'BR'].includes(node.tagName))
        // Frontmatter fields are always saved; HTML text waits for its source check below.
        draft = { node, slideNumber: no, target, textBefore: readText(node, target), textEditable: target.kind === 'frontmatter' && textCandidate, textCandidate, widthBefore: savedTextWidth(node, target), width: savedTextWidth(node, target), widthInitial: Number(node.getAttribute('data-visual-width')) || savedTextWidth(node, target), widthOriginal: node.style.width, textState: createDraftTextState(readText(node, target)), htmlBefore: node.innerHTML, styleBefore: node.getAttribute('style'), editableBefore: node.getAttribute('contenteditable'), delta: { x: 0, y: 0 }, scaleBefore: renderedScale(node), scale: renderedScale(node), dimensionsBefore: renderedDimensions(node), dimensions: renderedDimensions(node), rotationBefore: renderedRotation(node), rotation: renderedRotation(node), ...(target.kind === 'html' && { authored: authoredTransforms(node.getAttribute('style'), { offset: node.hasAttribute('data-visual-offset'), scale: node.hasAttribute('data-visual-scale'), rotate: node.hasAttribute('data-visual-rotate') }) }) }
        draft.textBox = target.kind === 'frontmatter' || (target.kind === 'html' && textCandidate && !!readText(node, target).trim())
        drafts.set(key, draft)
        // Text with inline formatting tags is text too, when every tag is one the editor can save.
        if (!textCandidate && formattedText(target) && !['IMG', 'INPUT', 'VIDEO', 'IFRAME', 'BR'].includes(node.tagName) && domMarkup(node) !== null) {
          draft.textCandidate = true
          draft.textBox = target.kind === 'frontmatter' || !!inlinePlainText(draft.textBefore).trim()
          // A frontmatter field is saved to frontmatter, which takes any markup the slide shows.
          if (target.kind === 'frontmatter') draft.textEditable = true
        }
        const owner = target.kind === 'html' ? classifyOwner(renderOwnerFile(node)) : undefined
        if (owner?.kind === 'component') draft.sourceKind = 'component'
        else if (target.kind === 'prop') {
          const binding = propBinding(node)
          const marker = node.dataset.visualProp
          if (typeof binding !== 'object' || binding.value !== node.textContent) {
            draft.sourceKind = 'unsupported'
            lockAsReadOnly(draft, t.editor.prop.renderedDiffers(marker ?? ''))
          }
          // Typing starts only once slides.md is known to hold this text as a literal prop.
          else void propReceiptFor(no, target, binding.value)
            .then((receipt) => {
              draft!.sourceKind = 'prop'
              draft!.sourcePath = receipt.path
              draft!.textEditable = true
            })
            .catch((error) => {
              draft!.sourceKind = 'unsupported'
              // A failed check, or a prop that changed, is not a lasting answer: the next selection asks again.
              if (!(error instanceof PropRefused) || error.reason === 'changed') drafts.delete(key)
              lockAsReadOnly(draft!, error instanceof PropRefused
                ? propRefusals[error.reason](marker ?? '')
                : t.editor.prop.checkFailed(marker ?? ''))
            })
        }
        else if (target.kind === 'html') {
          void receiptFor(no, target.path, node).then(({ receipt }) => {
            draft!.sourceKind = receipt.kind
            draft!.textBox = receipt.kind === 'html' && !!draft!.textBox
            if (receipt.kind === 'html') draft!.sourcePath = receipt.path
            geometryVersion.value++
            if (receipt.kind === 'html') {
              // Formatted text is typed into only when slides.md holds the same markup,
              // so a save can never drop or rewrite a tag it did not show.
              if (draft!.textCandidate && formattedText(draft!.target) && receipt.markup !== draft!.textBefore)
                lockAsReadOnly(draft!, formattingLockedMessage())
              else draft!.textEditable = draft!.textCandidate
              // A double-click that landed before this check finished enters the text now.
              if (editPending === draft!.node && selected.value === draft!.node && draft!.textEditable && !draft!.node.isContentEditable && !dragging) enterText(draft!)
              // The nav's formatting shows once the text is known to take it.
              refreshFormatState()
              if (hasChange(draft!) && !dragging) scheduleSync(0)
            } else {
              if (dragging?.draft === draft) { dragging = undefined; guides.value = []; restoreUserSelect() }
              draft!.node.style.translate = currentSourceTranslate(draft!) === 0 && currentSourceTranslate(draft!, 'y') === 0
                ? '' : `${currentSourceTranslate(draft!)}px ${currentSourceTranslate(draft!, 'y')}px`
              draft!.delta = { x: 0, y: 0 }
              draft!.node.style.scale = draft!.dimensionsBefore.x === 1 && draft!.dimensionsBefore.y === 1 ? '' : `${draft!.dimensionsBefore.x} ${draft!.dimensionsBefore.y}`
              draft!.scale = draft!.scaleBefore
              draft!.dimensions = { ...draft!.dimensionsBefore }
              draft!.node.style.rotate = draft!.rotationBefore === 0 ? '' : `${draft!.rotationBefore}deg`
              draft!.rotation = draft!.rotationBefore
              updateDirty()
              lockAsReadOnly(draft!, lockedMessage('markdown'))
            }
          }).catch(() => {
            draft!.sourceKind = 'unsupported'
            geometryVersion.value++
            if (dragging?.draft === draft) { dragging = undefined; guides.value = []; restoreUserSelect() }
            if (hasChange(draft!)) {
              failedDrafts.add(draft!)
              failed.value = true
              status.value = t.editor.sourceUnconfirmed
            }
            lockAsReadOnly(draft!, lockedMessage('unknown-source'))
          })
        }
      }
      selected.value = node
      node.setAttribute('data-visual-selected', 'true')
      unlockShortcuts?.()
      unlockShortcuts = undefined
      if (refused(draft)) {
        const binding = propBinding(node)
        lockAsReadOnly(draft, typeof binding === 'string' ? t.editor.locked.reason(binding)
          : draft.sourceKind === 'component' ? lockedMessage(classifyOwner(renderOwnerFile(node))) : lockedMessage(draft.sourceKind === 'markdown' ? 'markdown' : 'unknown-source'))
      } else if (draft.textEditable || draft.textCandidate) {
        // Selection is the first click; text editing begins only on a subsequent click.
        // Keep navigation shortcuts suppressed while an asynchronous source check runs.
        unlockShortcuts = lockShortcuts()
      }
      status.value = standsAlone(draft.target)
        ? t.editor.clickToType
        : t.editor.clickToTypeText
    }
    const onClick = (event: MouseEvent) => {
      if (locked.value) return
      if (suppressDragClick) {
        suppressDragClick = false
        justSelectedOnPointerDown = null
        event.preventDefault(); event.stopPropagation()
        return
      }
      const target = event.target as Element
      const firstClick = justSelectedOnPointerDown && selected.value === justSelectedOnPointerDown
        && justSelectedOnPointerDown.contains(target)
      justSelectedOnPointerDown = null
      if (firstClick) { event.preventDefault(); event.stopPropagation(); return }
      if (target.closest('[data-visual-editor]')) return
      const item = resolveEditableTarget(target)
      if (!item) return
      if (event.detail >= 3 && !event.shiftKey && selected.value === item && item.isContentEditable) {
        const selection = window.getSelection()
        const range = document.createRange()
        range.selectNodeContents(item)
        selection?.removeAllRanges()
        selection?.addRange(range)
        captureCaret()
        event.preventDefault(); event.stopPropagation()
        return
      }
      event.preventDefault(); event.stopPropagation(); choose(item)
    }
    const onInput = (event: Event) => {
      if (locked.value) return
      const node = event.target
      if (!(node instanceof HTMLElement)) return
      typedInto.add(node)
      let draft = [...drafts.values()].find(item => item.node === node)
      // HMR may replace the editable before the scheduled rebind; accept input on
      // that replacement immediately so the live DOM is never the sole copy.
      if (!draft) {
        const target = identify(node)
        if (!target) return
        draft = drafts.get(draftKey(slideNumber(), target))
      }
      if (!draft || !draft.textEditable) return
      // The browser wrote markup formatted text cannot hold: show the last text that can be saved.
      if (formattedText(draft.target) && domMarkup(node) === null) {
        writeText(node, draft.target, draftTextForRender(draft.textState))
        restoreCaret(node)
        return
      }
      recordDraftText(draft.textState, readText(node, draft.target), event instanceof InputEvent && event.inputType.startsWith('format'))
      failedDrafts.delete(draft)
      if (selected.value !== node && selected.value === draft.node) {
        selected.value = node
        draft.node = node
        node.setAttribute('data-visual-selected', 'true')
        enableTextEditing(node, onEditableKeyDown)
      }
      captureCaret()
      updateDirty()
      failed.value = failedDrafts.size > 0
      if (!failed.value) status.value = t.editor.autosaving
      scheduleSync()
    }
    const onHoverPointerMove = (event: PointerEvent) => {
      if (locked.value || dragging) return
      const raw = event.target as Element
      if (raw) setHover(resolveEditableTarget(raw))
    }
    const onSlidePointerOut = (event: PointerEvent) => {
      const page = slide()
      if (page?.contains(event.target as Node) && (!event.relatedTarget || !page.contains(event.relatedTarget as Node))) clearHover()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (locked.value) return
      lastPointer = { x: event.clientX, y: event.clientY }
      const raw = event.target as Element
      const handle = raw.closest<HTMLElement>('[data-visual-handle]')
      const moveBorder = raw.closest<HTMLElement>('[data-visual-move-border]')
      const pin = raw.closest<HTMLElement>('[data-visual-rotate-pin]')
      if (event.button !== 0 || event.isPrimary === false) return
      // The pin shows while the key is held; dragging it is the only way to rotate.
      if (pin && selected.value) {
        const node = selected.value
        const draft = [...drafts.values()].find(item => item.node === node)
        if (!draft || refused(draft)) return
        const rect = node.getBoundingClientRect()
        const canvas = slide()?.getBoundingClientRect()
        if (!canvas) return
        const center = slidePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, canvas)
        const initial = currentTranslate(node)
        dragging = { draft, startX: event.clientX, startY: event.clientY, x: initial.x, y: initial.y, pointerId: event.pointerId, moved: false, delta: { ...draft.delta }, mode: 'rotate', startScale: draft.scale, dimensions: { ...draft.dimensions }, startRotation: draft.rotation, center, handle: '', width: rect.width * 1280 / canvas.width, height: rect.height * 720 / canvas.height, angle: draft.rotation }
        event.preventDefault(); event.stopPropagation()
        return
      }
      if (handle && selected.value) {
        const node = selected.value
        const draft = [...drafts.values()].find(item => item.node === node)
        if (!draft || draft.target.kind === 'html' && draft.sourceKind !== 'html' || !canResizeText(draft)) return
        const rect = node.getBoundingClientRect()
        const canvas = slide()?.getBoundingClientRect()
        if (!canvas) return
        const mode = draft.textBox ? 'resize-width' : 'resize'
        const handleName = handle.dataset.visualHandle ?? 'se'
        // Keep both the fixed anchor and pointer coordinates in the box's CSS pixels.
        const centerPoint = resizePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, canvas, node)
        const box = layoutBoxSize(node)
        const width = box.x * draft.dimensions.x
        const height = box.y * draft.dimensions.y
        const center = mode === 'resize' || mode === 'resize-width'
          ? rotatedHandlePoint(centerPoint, width, height, draft.rotation, ({ nw:'se', n:'s', ne:'sw', e:'w', se:'nw', s:'n', sw:'ne', w:'e' } as Record<string, string>)[handleName] ?? 'nw')
          : centerPoint
        dragging = { draft, startX: event.clientX, startY: event.clientY, x: currentTranslate(node).x, y: currentTranslate(node).y, pointerId: event.pointerId, moved: false, delta: { ...draft.delta }, mode, startScale: draft.scale, dimensions: { ...draft.dimensions }, ...(mode === 'resize-width' && { startWidth: draft.width, startInlineWidth: node.style.width }), startRotation: draft.rotation, center, handle: handleName, width, height, angle: draft.rotation }
        event.preventDefault(); event.stopPropagation()
        return
      }
      if (moveBorder && selected.value) {
        const node = selected.value
        const draft = [...drafts.values()].find(item => item.node === node)
        if (!draft || refused(draft)) return
        const rect = node.getBoundingClientRect()
        const canvas = slide()?.getBoundingClientRect()
        if (!canvas) return
        const center = slidePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, canvas)
        const initial = currentTranslate(node)
        dragging = { draft, startX: event.clientX, startY: event.clientY, x: initial.x, y: initial.y, pointerId: event.pointerId, moved: false, delta: { ...draft.delta }, mode: 'move', startScale: draft.scale, dimensions: { ...draft.dimensions }, startRotation: draft.rotation, center, handle: '', width: rect.width * 1280 / canvas.width, height: rect.height * 720 / canvas.height, angle: draft.rotation, caretOnRelease: false }
        event.preventDefault(); event.stopPropagation()
        return
      }
      const node = resolveEditableTarget(raw)
      if (!node) {
        const page = slide()
        if (selected.value && page?.contains(raw) && !raw.closest('[data-visual-editor]')) {
          event.preventDefault(); event.stopPropagation(); deselectPreservingDrafts()
        // The editor's own controls (the nav bar's formatting) leave the text being edited.
        } else if (!raw.closest('[data-visual-editor]') || !selected.value?.isContentEditable) { unlockShortcuts?.(); unlockShortcuts = undefined }
        return
      }
      const insideSelected = selected.value?.contains(node)
      const wasSelected = selected.value === node
      const inEditedText = wasSelected && node.isContentEditable && raw instanceof HTMLElement && raw.isContentEditable
      // A press on the selection never starts typing; the click that follows does.
      if (!wasSelected) { choose(node); justSelectedOnPointerDown = node }
      const target = identify(node)
      if (!target) return
      const draft = drafts.get(draftKey(slideNumber(), target))
      if (!draft || refused(draft)) return
      if (!standsAlone(draft.target)) { if (!wasSelected) event.stopPropagation(); return }
      // Shift-drag on an already selected editable text component remains a native
      // text-selection gesture.
      if (wasSelected && draft.textEditable && event.shiftKey) return
      // In text being edited, a press places the caret and a drag selects, natively;
      // the element moves by its border instead.
      const gesture = pressGesture({ wasSelected, inEditedText })
      if (gesture === 'text') return
      const initial = currentTranslate(node)
      const rect = node.getBoundingClientRect()
      const canvas = slide()?.getBoundingClientRect()
      if (!canvas) return
      const center = slidePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, canvas)
      const mode = gesture
      const caretOnRelease = wasSelected && draft.textEditable && mode === 'move' && !event.shiftKey
      dragging = { draft, startX: event.clientX, startY: event.clientY, x: initial.x, y: initial.y, pointerId: event.pointerId, moved: false, delta: { ...draft.delta }, mode, startScale: draft.scale, dimensions: { ...draft.dimensions }, startRotation: draft.rotation, center, handle: '', width: rect.width * 1280 / canvas.width, height: rect.height * 720 / canvas.height, angle: draft.rotation, caretOnRelease }
      if (node instanceof HTMLImageElement) event.preventDefault()
      if (!wasSelected) event.stopPropagation()
    }
    const onMouseDown = (event: MouseEvent) => {
      if (!dragging?.caretOnRelease || event.button !== 0 || !selected.value?.contains(event.target as Node)) return
      // PointerEvent.detail is always zero. Defer double-click selection until
      // release so a quick second press can still start a clean box drag.
      if (event.detail > 1) dragging.caretOnRelease = false
      event.preventDefault()
    }
    const onDoubleClick = (event: MouseEvent) => {
      const node = selected.value
      if (event.shiftKey || event.detail > 2 || !node?.contains(event.target as Node) || !node?.isContentEditable) return
      placeCaretAtPoint(node, event.clientX, event.clientY)
      const selection = window.getSelection()
      selection?.modify('move', 'backward', 'word')
      selection?.modify('extend', 'forward', 'word')
      captureCaret()
    }
    const onPointerMove = (event: PointerEvent) => {
      if (locked.value || !dragging || event.pointerId !== dragging.pointerId) return
      const dx = event.clientX - dragging.startX, dy = event.clientY - dragging.startY
      if (!dragging.moved && Math.hypot(dx, dy) < 3) return
      const blocked = lockedGesture(dragging.draft.authored, dragging.mode)
      if (blocked) { event.preventDefault(); notice.value = lockedTransformMessage(blocked); return }
      dragging.moved = true
      if (dragging.draft.textEditable && priorUserSelect === undefined) {
        priorUserSelect = document.documentElement.style.userSelect
        document.documentElement.style.userSelect = 'none'
        window.getSelection()?.removeAllRanges()
        restoreCaret(dragging.draft.node)
      }
      event.preventDefault()
      const canvas = slide()?.getBoundingClientRect()
      if (!canvas?.width || !canvas.height) return
      const draft = dragging.draft
      if (dragging.mode === 'move') {
        // Measured before the first step moves the element; Cmd/Ctrl drags freely.
        dragging.snap ??= snapContext(draft.node, canvas)
        const raw = { x: dx * 1280 / canvas.width, y: dy * 720 / canvas.height }
        const snapped = !snaps(event, mac) ? { offset: raw, guides: [] } : snapMove(dragging.snap.box, raw, dragging.snap.targets, 6 * 1280 / canvas.width)
        guides.value = snapped.guides
        const { x, y } = snapped.offset
        draft.node.style.translate = `${Math.round((dragging.x + x) * 100) / 100}px ${Math.round((dragging.y + y) * 100) / 100}px`
        draft.delta = { x: Math.round((dragging.delta.x + x) * 100) / 100, y: Math.round((dragging.delta.y + y) * 100) / 100 }
      } else if (dragging.mode === 'rotate') {
        const point = slidePoint({ x: event.clientX, y: event.clientY }, canvas)
        // Measure each candidate angle from the same pre-gesture position.
        draft.node.style.translate = `${dragging.x}px ${dragging.y}px`
        draft.rotation = rotationDegrees(dragging.center, slidePoint({ x: dragging.startX, y: dragging.startY }, canvas), point, dragging.startRotation)
        draft.node.style.rotate = `${draft.rotation}deg`; draft.node.dataset.visualRotate = String(draft.rotation)
        // `rotate` transforms the element's own transform (including authored
        // translate(-50%, -50%)). Keep the pre-gesture rendered bounds center
        // fixed by measuring the rotated bounds and translating back to it.
        const rect = draft.node.getBoundingClientRect()
        const renderedCenter = slidePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, canvas)
        const correction = { x: dragging.center.x - renderedCenter.x, y: dragging.center.y - renderedCenter.y }
        const page = draft.node.closest<HTMLElement>('.slidev-page')
        const logicalCorrection = { x: correction.x * (page?.offsetWidth ?? 1280) / 1280, y: correction.y * (page?.offsetHeight ?? 720) / 720 }
        draft.node.style.translate = `${Math.round((dragging.x + logicalCorrection.x) * 100) / 100}px ${Math.round((dragging.y + logicalCorrection.y) * 100) / 100}px`
        draft.delta = { x: Math.round((dragging.delta.x + logicalCorrection.x) * 100) / 100, y: Math.round((dragging.delta.y + logicalCorrection.y) * 100) / 100 }
      } else if (dragging.mode === 'resize-width') {
        // Measured before the first step resizes the element.
        dragging.snap ??= snapContext(draft.node, canvas)
        const active = dragging
        const point = resizePoint({ x: event.clientX, y: event.clientY }, canvas, draft.node)
        const start = resizePoint({ x: dragging.startX, y: dragging.startY }, canvas, draft.node)
        const place = (width: number) => {
          draft.width = width
          // Reflow can also move a box through its parent's alignment. Measure
          // the actual opposite handle after layout, not just the width delta.
          draft.node.style.translate = `${active.x}px ${active.y}px`
          draft.node.style.width = `${width}px`
          const rect = draft.node.getBoundingClientRect()
          const box = layoutBoxSize(draft.node)
          const center = resizePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, canvas, draft.node)
          const opposite = ({ nw: 'se', ne: 'sw', e: 'w', se: 'nw', sw: 'ne', w: 'e' } as Record<string, string>)[active.handle]
          const fixed = rotatedHandlePoint(center, box.x * active.dimensions.x, box.y * active.dimensions.y, active.angle, opposite)
          const logicalOffset = { x: Math.round((active.center.x - fixed.x) * 100) / 100, y: Math.round((active.center.y - fixed.y) * 100) / 100 }
          draft.node.style.translate = `${Math.round((active.x + logicalOffset.x) * 100) / 100}px ${Math.round((active.y + logicalOffset.y) * 100) / 100}px`
          draft.delta = { x: Math.round((active.delta.x + logicalOffset.x) * 100) / 100, y: Math.round((active.delta.y + logicalOffset.y) * 100) / 100 }
        }
        const width = Math.min(1280, resizedWidth(start, point, dragging.width, dragging.handle, dragging.angle) / dragging.dimensions.x)
        place(width)
        // The dragged side snaps like a moved box's edge, upright or turned by a right
        // angle; at any other angle the side runs along no slide line.
        guides.value = []
        const edge = slideEdge(dragging.handle.includes('e') ? 'e' : 'w', dragging.angle)
        if (edge && snaps(event, mac)) {
          const snapped = snapResize(slideBox(draft.node, canvas), edge, dragging.snap.targets, 6 * 1280 / canvas.width)
          if (snapped.diff) place(Math.min(1280, Math.max(24, Math.round((width + (edge === 'right' || edge === 'bottom' ? snapped.diff : -snapped.diff) / dragging.dimensions.x) * 100) / 100)))
          // A clamp, min/max-width or reflow can stop the edge short of the line; guide only where it landed.
          const landed = slideBox(draft.node, canvas)[edge]
          guides.value = snapped.guides.filter(guide => Math.abs(guide.at - landed) < 0.5)
        }
      } else {
        dragging.snap ??= snapContext(draft.node, canvas)
        const active = dragging
        const place = (nextDimensions: { x: number; y: number }) => {
          draft.dimensions = nextDimensions
          draft.scale = nextDimensions.x
          draft.node.style.scale = `${nextDimensions.x} ${nextDimensions.y}`
          const nextWidth = active.width * nextDimensions.x / active.dimensions.x
          const nextHeight = active.height * nextDimensions.y / active.dimensions.y
          const logicalOffset = anchoredResizeDimensions(active.width, active.height, nextWidth, nextHeight, active.handle, active.angle)
          // translate(-50%, -50%) is applied to the scaled box. Its changing
          // half-size shifts the box regardless of which handle was dragged.
          if (/translate\s*\(\s*-50%\s*,\s*-50%\s*\)/i.test(draft.node.style.transform)) {
            const centerShift = centeredResizeCompensation(active.width, active.height, nextWidth, nextHeight, active.angle)
            logicalOffset.x += centerShift.x
            logicalOffset.y += centerShift.y
          }
          draft.node.style.translate = `${Math.round((active.x + logicalOffset.x) * 100) / 100}px ${Math.round((active.y + logicalOffset.y) * 100) / 100}px`
          draft.delta = { x: Math.round((active.delta.x + logicalOffset.x) * 100) / 100, y: Math.round((active.delta.y + logicalOffset.y) * 100) / 100 }
        }
        const point = resizePoint({ x: event.clientX, y: event.clientY }, canvas, draft.node)
        const nextDimensions = resizedDimensions(
          resizePoint({ x: dragging.startX, y: dragging.startY }, canvas, draft.node), point,
          dragging.width, dragging.height, dragging.dimensions, dragging.handle, dragging.angle,
        )
        place(nextDimensions)
        // Each dragged side snaps like a moved box's edge, upright or turned by a right
        // angle; at any other angle the sides run along no slide line.
        guides.value = []
        const edges = (['e', 'w', 's', 'n'] as const).filter(side => active.handle.includes(side))
          .map(side => ({ axis: side === 'e' || side === 'w' ? 'x' as const : 'y' as const, edge: slideEdge(side, active.angle) }))
          .filter((side): side is { axis: 'x' | 'y'; edge: 'left' | 'right' | 'top' | 'bottom' } => !!side.edge)
        if (edges.length && snaps(event, mac)) {
          const result = snapScale(slideBox(draft.node, canvas), edges, nextDimensions, dragging.snap.targets, 6 * 1280 / canvas.width)
          if (result.snapped) {
            place(result.dimensions)
            // A clamp can stop the edge short of the line; guide only where it landed.
            const landed = slideBox(draft.node, canvas)
            guides.value = result.guides.filter(guide => edges.some(({ edge }) => (guide.axis === 'x') === (edge === 'left' || edge === 'right') && Math.abs(guide.at - landed[edge]) < 0.5))
          }
        }
      }
      updateDirty()
      geometryVersion.value++
    }
    // What a moved element can line up with: the boxes of everything else on the slide,
    // except its own ancestors and descendants, inline text runs, hidden click steps and
    // the slide-wide frame.
    // An element's rendered bounds in slide coordinates.
    const slideBox = (node: HTMLElement, canvas: DOMRect): Box => {
      const rect = node.getBoundingClientRect()
      const start = slidePoint({ x: rect.left, y: rect.top }, canvas), end = slidePoint({ x: rect.right, y: rect.bottom }, canvas)
      return { left: start.x, top: start.y, right: end.x, bottom: end.y }
    }
    const snapContext = (node: HTMLElement, canvas: DOMRect): { box: Box; targets: Box[] } => {
      const toBox = (rect: DOMRect): Box => {
        const start = slidePoint({ x: rect.left, y: rect.top }, canvas), end = slidePoint({ x: rect.right, y: rect.bottom }, canvas)
        return { left: start.x, top: start.y, right: end.x, bottom: end.y }
      }
      const targets: Box[] = []
      for (const other of node.closest('.slidev-page')?.querySelectorAll<HTMLElement>('*') ?? []) {
        if (other.contains(node) || node.contains(other) || other.parentElement?.closest('svg')) continue
        const rect = other.getBoundingClientRect()
        if (rect.width < 1 || rect.height < 1) continue
        const style = getComputedStyle(other)
        if (style.visibility === 'hidden' || style.opacity === '0' || other.closest('.slidev-vclick-hidden') || (style.display === 'inline' && !['IMG', 'svg', 'VIDEO'].includes(other.tagName))) continue
        const box = toBox(rect)
        if (box.right - box.left > 1200 && box.bottom - box.top > 660) continue
        targets.push(box)
      }
      return { box: toBox(node.getBoundingClientRect()), targets }
    }
    const currentSourceTranslate = (draft: Draft, axis: 'x' | 'y' = 'x') => visualTranslate(draft.styleBefore ?? '')[axis]
    const onPointerUp = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== dragging.pointerId) return
      const didMove = dragging.moved
      const movedDraft = dragging.draft
      const caretOnRelease = dragging.caretOnRelease
      if (didMove) {
        failedDrafts.delete(dragging.draft)
        suppressDragClick = true
        window.setTimeout(() => { suppressDragClick = false }, 0)
      }
      dragging = undefined; guides.value = []
      restoreUserSelect()
      // The source check may have confirmed the text while it was being dragged.
      if (didMove && movedDraft.textEditable && movedDraft.node.isContentEditable) {
        window.getSelection()?.removeAllRanges()
        restoreCaret(movedDraft.node)
      } else if (caretOnRelease && movedDraft.textEditable && movedDraft.node.isContentEditable) {
        placeCaretAtPoint(movedDraft.node, event.clientX, event.clientY)
        captureCaret()
      }
      updateDirty()
      if (didMove && dirty.value) { status.value = t.editor.savingMove; scheduleSync(0) }
    }
    const onPointerCancel = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== dragging.pointerId) return
      dragging.draft.node.style.translate = `${dragging.x}px ${dragging.y}px`
      restoreUserSelect()
      dragging.draft.delta = dragging.delta
      dragging.draft.scale = dragging.startScale; dragging.draft.dimensions = { ...dragging.dimensions }; dragging.draft.node.style.scale = `${dragging.dimensions.x} ${dragging.dimensions.y}`
      if (dragging.mode === 'resize-width') {
        dragging.draft.width = dragging.startWidth!
        dragging.draft.node.style.width = dragging.startInlineWidth!
      }
      dragging.draft.rotation = dragging.startRotation; dragging.draft.node.style.rotate = dragging.startRotation ? `${dragging.startRotation}deg` : ''; dragging.draft.node.dataset.visualRotate = String(dragging.startRotation)
      dragging = undefined; guides.value = []
      updateDirty()
      if (dirty.value) scheduleSync(0)
    }
    const onDragStart = (event: DragEvent) => {
      if (dragging || event.altKey || event.ctrlKey || event.metaKey) event.preventDefault()
    }
    const diskRevision = async () => {
      const response = await fetch('/__pi_visual_edit/state')
      if (!response.ok) throw new ForAuthor(t.editor.revisionFailed)
      return (await response.json()).revision as string
    }
    const loadRevision = async () => { sourceRevision = await diskRevision() }

    // slides.md changed and this editor did not write it: an agent, the side editor,
    // a git pull. Editing goes on from the file as it now is. Undo steps describe the
    // old file, so they go. A draft with nothing to save is read from the slide again
    // when next selected; one still to be saved, or being typed in, is found again in
    // the new file by its text, and keeps its changes and fails if it can't be.
    class OutsideChange extends Error {}
    // Why the server cannot save a prop (visual-props.ts, visual-sync.ts), as the author is told.
    // A changed prop may match again once the slide has reloaded; the others stay as they are.
    const propRefusals: Record<string, (marker: string) => string> = {
      'not-text': marker => t.editor.prop.notText(marker),
      'ambiguous': marker => t.editor.prop.ambiguous(marker),
      'layout': () => t.editor.prop.layout,
      'changed': marker => t.editor.prop.changed(marker),
    }
    class PropRefused extends Error {
      constructor(readonly reason: string) { super(reason) }
    }
    const refreshOwnership = (draft: Draft) => {
      const ownership = gestureOwnership(draft.node.getAttribute('style'), draft.node.style.width, {
        offset: draft.node.hasAttribute('data-visual-offset'),
        scale: draft.node.hasAttribute('data-visual-scale'),
        rotate: draft.node.hasAttribute('data-visual-rotate'),
      })
      draft.widthOriginal = ownership.widthOriginal
      draft.authored = draft.target.kind === 'html' ? ownership.authored : undefined
    }
    const relocate = async (draft: Draft) => {
      if (draft.target.kind !== 'html' || draft.sourceKind !== 'html') return
      const params = new URLSearchParams({
        slideNumber: String(draft.slideNumber), path: (draft.sourcePath ?? draft.target.path).join(','),
        tag: draft.target.tag, className: sourceElement(draft.node).className,
        text: (formattedText(draft.target) ? inlinePlainText(draft.textBefore) : draft.textBefore).replace(/\s+/g, ' ').trim(),
      })
      const identity = draft.node.getAttribute('data-visual-id')
      if (identity) params.set('identity', identity)
      const response = await fetch(`/__pi_visual_edit/receipt?${params}`)
      const result = await response.json().catch(() => ({}))
      if (!response.ok || result.receipt?.kind !== 'html') throw result.error ? new SaveRefused(result.error, result.reason) : new ForAuthor(t.editor.elementGone)
      draft.sourcePath = result.receipt.path
      // HMR may have rebound this node to a changed source element. Rebase gesture
      // ownership along with its source path, or the editor offers stale operations.
      refreshOwnership(draft)
      draft.relocated = true
    }
    const followOutsideChange = async (revision: string) => {
      sourceRevision = revision
      history.clear()
      historyVersion.value++
      const editing = selected.value?.isContentEditable ? selected.value : null
      if (!dirty.value && !failedDrafts.size && !editing) {
        clearSelection()
        status.value = t.editor.outsideChange
        return
      }
      for (const [key, draft] of [...drafts]) {
        if (failedDrafts.has(draft)) continue
        if (!hasChange(draft) && draft.node !== editing) { drafts.delete(key); continue }
        try { await relocate(draft) }
        catch {
          failedDrafts.add(draft)
          failed.value = true
          status.value = t.editor.outsideChangeLost
        }
      }
    }
    /** After a 409: follows slides.md if someone else changed it, and says whether that was the cause. */
    const changedOutside = async (code: number) => {
      if (code !== 409) return false
      const revision = await diskRevision().catch(() => sourceRevision)
      if (revision === sourceRevision) return false
      await followOutsideChange(revision)
      return true
    }
    // A slide update this editor did not cause: check whether slides.md moved on,
    // once nothing of ours is being written.
    let outsideCheck: number | undefined
    const checkOutsideChange = () => {
      window.clearTimeout(outsideCheck)
      outsideCheck = window.setTimeout(async () => {
        if (syncing.value || syncPromise || structuring || dragging || composing) return checkOutsideChange()
        if (!sourceRevision || failed.value) return
        const revision = await diskRevision().catch(() => sourceRevision)
        if (revision !== sourceRevision && !syncing.value && !syncPromise && !structuring) await followOutsideChange(revision)
      }, 300)
    }
    import.meta.hot?.on('vite:afterUpdate', checkOutsideChange)
    const sync = (): Promise<void> => {
      if (syncPromise) return syncPromise
      // Never snapshot a partial movement: a pending typing debounce may fire
      // while the pointer is still down. Release/cancel schedules any dirty text.
      if (dragging || composing || !dirty.value) return Promise.resolve()
      // Isolate each target: a stale text draft must not reject an unrelated drag.
      const candidates = [...drafts.values()].filter(draft => hasChange(draft) && !failedDrafts.has(draft))
      const current = candidates.find(draft => draft.node === selected.value) ?? candidates[0]
      const save = current?.textEditable ? nextDraftSave(current.textState) : undefined
      const snapshots = current ? [current].map(draft => ({
        draft, textAfter: save ? save.text : draft.textBefore,
        delta: { ...draft.delta }, textBefore: draft.textBefore,
        styleAtSend: draft.node.getAttribute('style'), scale: draft.scale, dimensions: { ...draft.dimensions }, width: draft.width, rotation: draft.rotation,
      })) : []
      if (!snapshots.length || snapshots[0].draft.target.kind === 'html' && snapshots[0].draft.sourceKind !== 'html'
        || snapshots[0].draft.target.kind === 'prop' && snapshots[0].draft.sourceKind !== 'prop') return Promise.resolve()
      for (const snapshot of snapshots) inFlightMoves.set(snapshot.draft, snapshot.delta)
      const changes = snapshots.map(({ draft, textBefore, textAfter, delta }) => ({
        slideNumber: draft.slideNumber,
        target: sentTarget(draft),
        textBefore, textAfter, delta,
        ...((draft.dimensions.x !== draft.dimensionsBefore.x || draft.dimensions.y !== draft.dimensionsBefore.y)
          && { dimensions: { before: { ...draft.dimensionsBefore }, after: { ...draft.dimensions } } }),
        ...(draft.width !== draft.widthBefore && { width: { before: draft.widthBefore, after: draft.width } }),
        ...(draft.rotation !== draft.rotationBefore && { rotation: { before: draft.rotationBefore, after: draft.rotation } }),
        ...(draft.textEditable && formattedText(draft.target) && { rich: true }),
      }))
      syncing.value = true
      failed.value = failedDrafts.size > 0
      if (!failed.value) status.value = t.editor.saving
      syncPromise = (async () => {
        try {
          if (!sourceRevision) await loadRevision()
          const response = await fetch('/__pi_visual_edit/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ revision: sourceRevision, changes }) })
          const result = await response.json()
          // Refused because slides.md changed elsewhere: the drafts are found again
          // in the new file and saved from there by the next sync (finally below).
          if (!response.ok && await changedOutside(response.status)) return
          if (!response.ok) throw new SaveRefused(result.error ?? 'Sync failed', result.reason)
          sourceRevision = result.revision
          history.record(changes, save?.format)
          historyVersion.value++
          for (const snapshot of snapshots) {
            const { draft, textAfter, delta, styleAtSend, scale, dimensions, width, rotation } = snapshot
            if (drafts.get(draftKey(draft.slideNumber, draft.target)) !== draft) continue
            draft.textBefore = textAfter
            acknowledgeDraftText(draft.textState, textAfter)
            if (draft.textEditable && formattedText(draft.target)) {
              const html = markupSourceHtml(textAfter)
              if (html !== null) draft.htmlBefore = html
            } else if (draft.textEditable) {
              const escaped = document.createElement('span')
              escaped.textContent = textAfter
              draft.htmlBefore = escaped.innerHTML
            }
            draft.styleBefore = styleAtSend
            draft.scaleBefore = scale
            draft.dimensionsBefore = dimensions
            draft.widthBefore = width
            draft.rotationBefore = rotation
            draft.delta = { x: draft.delta.x - delta.x, y: draft.delta.y - delta.y }
          }
          rebindDrafts()
          updateDirty()
          if (!failedDrafts.size) status.value = dirty.value ? t.editor.savingNewer : t.editor.synced
        } catch (error) {
          for (const snapshot of snapshots) failedDrafts.add(snapshot.draft)
          failed.value = true
          const message = error instanceof Error ? error.message : String(error)
          console.warn('[visual editor] save refused:', message)
          status.value = saveFailureMessage(message, error instanceof SaveRefused ? error.reason : undefined)
        } finally {
          inFlightMoves.clear()
          syncing.value = false
          syncPromise = undefined
          if ([...drafts.values()].some(draft => hasChange(draft) && !failedDrafts.has(draft)) && !composing) scheduleSync(0)
        }
      })()
      return syncPromise
    }
    const deselectPreservingDrafts = () => {
      const node = selected.value
      if (!node) return
      node.removeAttribute('data-visual-selected')
      node.removeAttribute('data-visual-rotate-mode')
      if ([...drafts.values()].find(draft => draft.node === node)?.editableBefore === null)
        node.removeAttribute('contenteditable')
      selected.value = null
      unlockShortcuts?.(); unlockShortcuts = undefined
      if (dirty.value) scheduleSync(0)
    }
    // A selection belongs to its slide. Leaving the slide ends it, as clicking away
    // does, so nothing stays marked as being edited on a slide that is not shown.
    const slideOf = (path: string) => path.match(/\/(\d+)\/?$/)?.[1] ?? '1'
    const stopRouteWatch = props.router?.afterEach((to, from) => {
      if (slideOf(to.path) === slideOf(from.path)) return
      clearHover()
      deselectPreservingDrafts()
    })
    const clearSelection = () => {
      for (const draft of drafts.values()) {
        draft.node.removeAttribute('data-visual-selected')
        draft.node.removeAttribute('data-visual-rotate-mode')
        if (draft.editableBefore === null) draft.node.removeAttribute('contenteditable')
      }
      selected.value = null
      unlockShortcuts?.(); unlockShortcuts = undefined
      drafts.clear(); failedDrafts.clear(); updateDirty()
    }
    const runHistory = async (direction: 'undo' | 'redo') => {
      if (locked.value || dragging || composing || failedDrafts.size) return
      if (debounce !== undefined) { clearTimeout(debounce); debounce = undefined }
      // A quick undo may arrive while the resize save is still in flight.
      // Wait for it to enter history instead of silently dropping the shortcut.
      if (syncPromise) await syncPromise
      // A format saves after the typing before it, as a step of its own: save each in turn.
      // Stop when a save enters nothing in history (refused, or nothing it can send), or
      // the loop would spin on a draft that never saves.
      while (dirty.value && !failed.value) {
        const version = historyVersion.value
        await sync()
        if (historyVersion.value === version) break
      }
      if (locked.value || syncing.value || dirty.value || failed.value) return
      const entry = (direction === 'undo' ? history.undo : history.redo).at(-1)
      if (!entry) return
      if (entry.slideInsert !== undefined || entry.slideMove) {
        syncing.value = true
        try {
          let destination: number
          if (entry.slideInsert !== undefined) {
            const after = entry.slideInsert
            const undo = direction === 'undo'
            await postEdit('slide', { after, undo }, { retry: false })
            shiftSlideReferences(after, undo ? -1 : 1)
            destination = undo ? after : after + 1
          } else {
            const { from, to } = entry.slideMove!
            destination = direction === 'undo' ? from : to
            await postSlideMove(direction === 'undo' ? to : from, destination)
          }
          clearSelection()
          history.step(direction); historyVersion.value++
          status.value = direction === 'undo' ? t.editor.undone : t.editor.redone
          goToSlide(destination)
        } catch (error) { if (error instanceof OutsideChange) status.value = t.editor.outsideUndo; else { failed.value = true; status.value = failureMessage(direction === 'undo' ? t.editor.action.undo : t.editor.action.redo, error) } }
        finally { syncing.value = false }
        return
      }
      if (entry.deletion) {
        syncing.value = true
        try {
          const op = entry.deletion
          if (op.deleted) {
            await postStructure({ action: 'restore', slideNumber: op.slideNumber, token: op.token }, { retry: false })
            op.deleted = false
          } else {
            const result = await postStructure({ action: 'delete', slideNumber: op.slideNumber, ...op.target }, { retry: false })
            if (!result.deletionToken) throw new Error('Deletion receipt is unavailable')
            op.token = result.deletionToken
            op.deleted = true
          }
          clearSelection()
          history.step(direction); historyVersion.value++
          status.value = direction === 'undo' ? t.editor.restored : t.editor.deletedAgain
        } catch (error) { if (error instanceof OutsideChange) status.value = t.editor.outsideUndo; else { failed.value = true; status.value = failureMessage(direction === 'undo' ? t.editor.action.undo : t.editor.action.redo, error) } }
        finally { syncing.value = false }
        return
      }
      if (entry.structure) {
        syncing.value = true
        try {
          const op = entry.structure
          if (op.action === 'insert' || op.action === 'author') {
            const node = document.querySelector<HTMLElement>(`.slidev-page-${op.slideNumber} [data-visual-id="${op.identity}"]`)
            if (!node) throw new Error('Inserted component is no longer available')
            const layout = node.closest<HTMLElement>('.slidev-layout.default')!
            const path = elementPath(node, layout)!
            const current = await receiptFor(op.slideNumber, path, node)
            await postStructure({ action: 'remove', slideNumber: op.slideNumber, identity: op.identity, path: current.receipt.path, tag: current.receipt.tag, hash: current.receipt.hash }, { retry: false })
            op.action = 'remove'  // Preserve the original source receipt for redo.
          } else {
            if (op.author) {
              await postStructure({ ...op.author, identity: op.identity }, { retry: false })
              op.action = 'author'
            } else {
              if (!op.receipt) throw new Error('Component receipt is unavailable')
              await postStructure({ action: 'insert', slideNumber: op.slideNumber, source: op.receipt, parentPath: op.parentPath ?? [], index: op.index ?? 0, identity: op.identity }, { retry: false })
              op.action = 'insert'
            }
          }
          clearSelection()
          history.step(direction); historyVersion.value++
          status.value = direction === 'undo' ? t.editor.undone : t.editor.redone
          if (op.action === 'insert' || op.action === 'author') await waitForIdentity(op.identity, op.slideNumber)
        } catch (error) { if (error instanceof OutsideChange) status.value = t.editor.outsideUndo; else { failed.value = true; status.value = failureMessage(direction === 'undo' ? t.editor.action.undo : t.editor.action.redo, error) } }
        finally { syncing.value = false }
        return
      }
      const changes: VisualChange[] = direction === 'undo' ? entry.backward : entry.forward
      const renderedBefore = changes.map(change => {
        const draft = [...drafts.values()].find(item => item.slideNumber === change.slideNumber
          && JSON.stringify(sentTarget(item)) === JSON.stringify(change.target))
        const node = draft?.node ?? findRenderedNode(change.slideNumber, change.target)
        return { draft, node, position: node ? currentTranslate(node) : null }
      })
      syncing.value = true
      try {
        const response = await fetch('/__pi_visual_edit/sync', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ revision: sourceRevision, changes }),
        })
        const result = await response.json()
        if (!response.ok && await changedOutside(response.status)) throw new OutsideChange()
        if (!response.ok) throw new SaveRefused(result.error ?? 'Undo refused', result.reason)
        sourceRevision = result.revision
        // HMR may replace the slide later than this response. Apply the
        // confirmed inverse to the old node now, so undo visibly takes effect.
        for (const [index, change] of changes.entries()) {
          const before = renderedBefore[index]
          const node = before.draft?.node.isConnected ? before.draft.node
            : findRenderedNode(change.slideNumber, before.draft?.target ?? change.target)
          if (!node) continue
          if (change.textAfter !== change.textBefore && readText(node, change.target) === change.textBefore)
            writeText(node, change.target, change.textAfter)
          // A replacement node already contains the saved source transforms.
          if (node !== before.node) continue
          if (before.position && (change.delta.x || change.delta.y)) {
            const current = currentTranslate(node)
            if (Math.abs(current.x - before.position.x) < 0.01 && Math.abs(current.y - before.position.y) < 0.01) {
              const x = Math.round((before.position.x + change.delta.x) * 100) / 100
              const y = Math.round((before.position.y + change.delta.y) * 100) / 100
              node.style.translate = x || y ? `${x}px ${y}px` : ''
              if (change.target.kind === 'html') {
                if (x || y) node.dataset.visualOffset = ''
                else node.removeAttribute('data-visual-offset')
              }
            }
          }
          if (change.width) {
            const restoresNaturalWidth = before.draft && !before.draft.widthOriginal
              && Math.abs(change.width.after - before.draft.widthInitial) < 0.01
            const marker = node.getAttribute('data-visual-width')
            const removesMarker = change.target.kind === 'html' && marker !== null
              && Math.abs(Number(marker) - change.width.after) < 0.01
            node.style.width = restoresNaturalWidth ? '' : removesMarker
              ? (node.getAttribute('data-visual-width-source') ?? '') : `${change.width.after}px`
            if (change.target.kind === 'html') {
              if (removesMarker || restoresNaturalWidth) node.removeAttribute('data-visual-width')
              else if (!node.hasAttribute('data-visual-width')) node.dataset.visualWidth = String(before.draft?.widthInitial ?? change.width.before)
            }
          }
          if (change.dimensions || change.scale) {
            const dimensions = change.dimensions?.after ?? { x: change.scale!.after, y: change.scale!.after }
            node.style.scale = dimensions.x === 1 && dimensions.y === 1 ? '' : `${dimensions.x} ${dimensions.y}`
            if (change.target.kind === 'html') {
              if (dimensions.x === 1 && dimensions.y === 1) node.removeAttribute('data-visual-scale')
              else node.dataset.visualScale = ''
            }
          }
          if (change.rotation) {
            node.style.rotate = change.rotation.after ? `${change.rotation.after}deg` : ''
            if (change.target.kind === 'html') {
              if (change.rotation.after) node.dataset.visualRotate = String(change.rotation.after)
              else node.removeAttribute('data-visual-rotate')
            }
          }
        }
        history.step(direction)
        historyVersion.value++
        clearSelection()
        failed.value = false
        status.value = direction === 'undo' ? t.editor.undone : t.editor.redone
      } catch (error) {
        if (error instanceof OutsideChange) { status.value = t.editor.outsideUndo; return }
        failed.value = true
        status.value = t.editor.historyFailed(failureMessage(direction === 'undo' ? t.editor.action.undo : t.editor.action.redo, error))
      } finally { syncing.value = false }
    }
    const selectedHtmlPath = () => {
      const node = selected.value
      if (!node || !slide()?.contains(node) || !node.closest(`.slidev-page-${slideNumber()}`)) return null
      const layout = node.closest<HTMLElement>('.slidev-layout.default')
      const path = layout ? elementPath(node, layout) : null
      return path?.length ? path : null
    }
    const receiptFor = async (slideNo: number, path: number[], expected?: HTMLElement) => {
      const written = expected && sourceElement(expected)
      const writtenText = expected ? sourceText(expected).replace(/\s+/g, ' ').trim() : ''
      const signature = (node: HTMLElement) => {
        const other = sourceElement(node)
        return other.tag === written?.tag && other.className === written.className
          && sourceText(node).replace(/\s+/g, ' ').trim() === writtenText
      }
      const rendered = expected ? [...document.querySelectorAll<HTMLElement>(`.slidev-page-${slideNo} .slidev-layout.default *`)].filter(signature) : []
      const occurrence = expected ? rendered.indexOf(expected) : -1
      const identity = expected?.getAttribute('data-visual-id')
      const hints = expected && written ? `&tag=${encodeURIComponent(written.tag)}&className=${encodeURIComponent(written.className)}&text=${encodeURIComponent(writtenText)}${identity ? `&identity=${encodeURIComponent(identity)}` : `&occurrence=${occurrence}&candidateCount=${rendered.length}`}` : ''
      const response = await fetch(`/__pi_visual_edit/receipt?slideNumber=${slideNo}&path=${path.join(',')}${hints}`)
      const result = await response.json()
      if (!response.ok) throw new SaveRefused(result.error ?? 'Component receipt refused', result.reason)
      const source = result.receipt
      if (expected && written && source.kind === 'html' && (source.tag !== written.tag
        || source.className !== written.className
        || source.text !== writtenText))
        throw new Error('This component is no longer source-backed')
      return { revision: result.revision, receipt: source }
    }
    const propReceiptFor = async (slideNo: number, target: Extract<Target, { kind: 'prop' }>, text: string) => {
      const query = new URLSearchParams({ slideNumber: String(slideNo), path: target.path.join(','), tag: target.tag, prop: target.prop, text,
        ...(target.index !== undefined && { index: String(target.index) }) })
      const response = await fetch(`/__pi_visual_edit/prop-receipt?${query}`)
      const result = await response.json().catch(() => ({}))
      // The server read slides.md and said why it cannot save this prop.
      if (!response.ok && result.reason in propRefusals) throw new PropRefused(result.reason)
      if (!response.ok) throw new SaveRefused(result.error ?? `Prop receipt failed (${response.status})`, result.reason)
      return result.receipt as { kind: 'prop'; path: number[] }
    }
    // An insert, delete, paste or slide move checks its own target, so after slides.md
    // changed elsewhere it is sent again against the new file; an undo step is not.
    const postEdit = async (route: 'structure' | 'move' | 'slide', payload: Record<string, unknown>, { retry = true } = {}): Promise<any> => {
      if (!sourceRevision) await loadRevision()
      const response = await fetch(`/__pi_visual_edit/${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ revision: sourceRevision, ...payload }) })
      const result = await response.json()
      if (!response.ok && await changedOutside(response.status)) {
        if (!retry) throw new OutsideChange()
        return postEdit(route, payload, { retry: false })
      }
      if (!response.ok) throw new SaveRefused(result.error ?? 'Structural change failed', result.reason)
      sourceRevision = result.revision
      return result
    }
    const postStructure = (change: Record<string, unknown>, options?: { retry?: boolean }) => postEdit('structure', { change }, options)
    // Why the server refused a slide move (visual-slide-order.ts), as the author is told.
    const slideMoveRefusals: Record<string, () => string> = {
      'move-first': () => t.editor.slideMove.first,
      'move-imported': () => t.editor.slideMove.imported,
    }
    // A move names slides by number, which a change elsewhere may give to other slides:
    // it is never sent again against a changed file (OutsideChange), only refused.
    // A copied element and Slidev's drawings name their slide by number too, so they follow
    // the move. Drawings are shared state: this tab moves them, and Slidev syncs the other
    // views (presenter) and, with `drawings.persist`, the files.
    const postSlideMove = async (from: number, to: number) => {
      try { await postEdit('move', { from, to }, { retry: false }) }
      catch (error) {
        throw error instanceof SaveRefused && error.reason && error.reason in slideMoveRefusals ? new ForAuthor(slideMoveRefusals[error.reason]()) : error
      }
      // A new receipt: history's paste steps hold the one they pasted from.
      if (clipboardReceipt) {
        const { receipt } = clipboardReceipt
        clipboardReceipt = { ...clipboardReceipt, receipt: { ...receipt, slideNumber: slideAfterMove(receipt.slideNumber, from, to) } }
      }
      Object.assign(drawingState, drawingsAfterMove(drawingState, from, to))
    }
    // The slide's new number shows the moved slide once the deck reloads.
    const goToSlide = (no: number) => {
      const route = props.router?.currentRoute.value
      if (!route) return
      void props.router!.push({ path: route.name === 'presenter' ? `/presenter/${no}` : `/${no}`, query: { ...route.query, clicks: undefined } })
    }
    const shiftSlideReferences = (after: number, amount: 1 | -1) => {
      if (amount === -1 && clipboardReceipt?.receipt.slideNumber === after + 1) clipboardReceipt = undefined
      if (clipboardReceipt && clipboardReceipt.receipt.slideNumber > after) {
        clipboardReceipt = { ...clipboardReceipt, receipt: { ...clipboardReceipt.receipt, slideNumber: clipboardReceipt.receipt.slideNumber + amount } }
      }
      const shifted: Record<number, string> = {}
      for (const [key, value] of Object.entries(drawingState)) {
        const no = Number(key)
        if (no <= after || !value) continue
        shifted[no] ??= ''
        if (no + amount > after) shifted[no + amount] = value
      }
      Object.assign(drawingState, shifted)
    }
    const insertSlide = async (target?: 'end') => {
      if (locked.value || structuring || failed.value || composing || dragging) return false
      const anchor = target ?? slideNumber()
      structuring = true
      try {
        if (pendingCopy) await pendingCopy
        if (!(await flushDrafts()) || locked.value || (anchor !== 'end' && anchor !== slideNumber())) return false
        syncing.value = true
        const { after } = await postEdit('slide', { after: anchor }, { retry: false })
        shiftSlideReferences(after, 1)
        clearSelection()
        history.recordSlideInsert(after)
        historyVersion.value++
        status.value = t.editor.slideInserted
        goToSlide(after + 1)
        return true
      } catch (error) {
        if (error instanceof OutsideChange) status.value = t.editor.outsideChange
        else { failed.value = true; status.value = failureMessage(t.editor.action.insertSlide, error) }
        return false
      } finally { syncing.value = false; structuring = false }
    }
    /** Resolves true once slide `from` is slide `to`. */
    const moveSlide = async (from: number, to: number): Promise<boolean> => {
      if (locked.value || structuring || failed.value || composing || dragging) return false
      structuring = true
      try {
        if (pendingCopy) await pendingCopy
        if (!(await flushDrafts()) || locked.value) return false
        syncing.value = true
        await postSlideMove(from, to)
        clearSelection()
        history.recordSlideMove({ from, to })
        historyVersion.value++
        status.value = t.editor.slideMoved
        goToSlide(to)
        return true
      } catch (error) {
        if (error instanceof OutsideChange) status.value = t.editor.slideMoveOutside
        else { failed.value = true; status.value = failureMessage(t.editor.action.moveSlide, error) }
        return false
      }
      finally { syncing.value = false; structuring = false }
    }
    const deleteSelected = async () => {
      if (locked.value || structuring || failed.value || composing || dragging) return
      const slideNo = slideNumber()
      const node = selected.value
      const target = node && identify(node)
      if (!standsAlone(target) || target.kind === 'frontmatter' || !node?.isConnected || node?.isContentEditable) return
      const draft = node && [...drafts.values()].find(item => item.node === node)
      if (target.kind === 'html' && draft?.sourceKind && draft.sourceKind !== 'html') return
      structuring = true
      try {
        if (!(await flushDrafts()) || locked.value || slideNo !== slideNumber()) return
        const path = selectedHtmlPath()
        if (!path || !node) return
        // The receipt names the element on disk; the delete still goes out against
        // the editor's own revision, so a slides.md changed elsewhere is refused.
        const checked = await receiptFor(slideNo, path, node)
        if (checked.receipt.kind !== 'html') { status.value = t.editor.notHtml; return }
        const deletion = { path: checked.receipt.path, tag: checked.receipt.tag, hash: checked.receipt.hash }
        syncing.value = true
        const result = await postStructure({ action: 'delete', slideNumber: slideNo, ...deletion })
        if (!result.deletionToken) throw new Error('Deletion receipt is unavailable')
        history.recordDeletion({ slideNumber: slideNo, target: deletion, token: result.deletionToken, deleted: true })
        historyVersion.value++
        clearSelection()
        status.value = t.editor.deleted
      } catch (error) { failed.value = true; status.value = failureMessage(t.editor.action.delete, error) }
      finally { syncing.value = false; structuring = false }
    }
    const waitForIdentity = async (identity: string, slideNo = slideNumber()) => {
      for (let i = 0; i < 40; i++) {
        const node = document.querySelector<HTMLElement>(`.slidev-page-${slideNo} [data-visual-id="${identity}"]`)
        if (node) { if (slideNo === slideNumber()) choose(node); return }
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }
    // Where a new element goes on the shown slide, in percent of the slide: clear of
    // the elements already added, and inside the slide's frame when it has one.
    const placementFor = (kind: ElementKindName) => {
      const page = slide()
      const layout = page?.querySelector<HTMLElement>('.slidev-layout.default')
      if (!page || !layout) throw new ForAuthor(t.editor.htmlOnly)
      const bounds = page.getBoundingClientRect()
      const percent = (rect: DOMRect): Placed => ({
        x: (rect.left + rect.width / 2 - bounds.left) / bounds.width * 100, y: (rect.top + rect.height / 2 - bounds.top) / bounds.height * 100,
        width: rect.width / bounds.width * 100, height: rect.height / bounds.height * 100,
      })
      // A slide whose only top-level element is a positioned container (a theme's slide
      // skeleton) takes new elements inside it, placed relative to its box. Theme chrome
      // marked data-visual-ignore (a footer) is not slide content.
      const top = [...layout.children].filter((node): node is HTMLElement => node instanceof HTMLElement && !node.hasAttribute('data-visual-ignore'))
      const shell = top.length === 1 && getComputedStyle(top[0]).position !== 'static' ? top[0] : undefined
      const { width, height } = elementKinds[kind].size
      const point = freePlacement([...layout.querySelectorAll<HTMLElement>('[data-visual-inserted]')].map(node => percent(node.getBoundingClientRect())), width, height)
      const frame = shell ? percent(shell.getBoundingClientRect()) : undefined
      return { ...point, width, height, shell: shell ? 'wrapper' as const : null,
        ...(frame ? { frame: { left: frame.x - frame.width / 2, top: frame.y - frame.height / 2, width: frame.width, height: frame.height } } : {}) }
    }
    const upload = async (file: File) => {
      const form = new FormData()
      form.append('image', file)
      const response = await fetch('/__prezzi_upload', { method: 'POST', body: form })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || typeof result.url !== 'string')
        throw new ForAuthor(response.status === 413 ? t.editor.imageTooLarge : response.status === 415 ? t.editor.imageType : t.editor.uploadFailed)
      return result.url as string
    }
    /**
     * Adds a `kind` element to the shown slide; a kind that takes a file gets `file`
     * uploaded first. A prompt kind is given its generated image as `input.url` and is
     * written as the kind it stands for; that image stays the caller's to remove.
     */
    const insertElement = async (kind: ElementKindName, source?: File | ElementInput) => {
      const file = source instanceof File ? source : undefined
      const given = source instanceof File ? undefined : source
      const prompted = (elementKinds[kind] as { prompt?: { as: ElementKindName } }).prompt
      if (locked.value || structuring || failed.value || composing || dragging || (syncing.value && !syncPromise))
        throw new ForAuthor(t.editor.busy)
      const slideNo = slideNumber()
      structuring = true
      let url: string | undefined
      try {
        if (!(await flushDrafts()) || locked.value || slideNo !== slideNumber())
          throw new ForAuthor(t.editor.busy)
        // Placed before anything is uploaded, so a slide that can't take it leaves no file behind.
        const placement = placementFor(kind)
        if ('accept' in elementKinds[kind] && !file) throw new ForAuthor(t.editor.pickFile)
        if (prompted && typeof given?.url !== 'string') throw new ForAuthor(t.editor.noImage)
        syncing.value = true
        if (file) url = await upload(file)
        const identity = crypto.randomUUID()
        const author: AuthorChange = { action: 'author', slideNumber: slideNo, element: prompted?.as ?? kind, ...placement, identity,
          ...elementKinds[kind].initial, ...(file ? { url, alt: file.name } : {}), ...(prompted ? { url: given!.url, alt: given!.alt } : {}) }
        await postStructure(author)
        if (prompted) void fetch(`${import.meta.env.BASE_URL}__prezzi_image/ack`, { method: 'POST', headers: { 'x-prezzi-image': `/${String(given!.url).slice('/uploads/'.length)}` } }).catch(() => {})
        url = undefined
        history.recordStructure({ action: 'author', slideNumber: slideNo, identity, author })
        historyVersion.value++
        clearSelection()
        await waitForIdentity(identity, slideNo)
        status.value = t.editor.inserted
      } finally {
        // An upload whose element never reached the slide is removed again.
        if (url) void fetch(`/__prezzi_upload${url.slice('/uploads'.length)}`, { method: 'DELETE' }).catch(() => {})
        syncing.value = false; structuring = false
      }
    }
    const flushDrafts = async () => {
      if (dragging || composing || failed.value || (syncing.value && !syncPromise)) return false
      for (let i = 0; i < 3 && (syncPromise || dirty.value); i++) await sync()
      return !syncPromise && !dirty.value && !failed.value
    }
    const copyComponent = () => {
      if (locked.value) return
      const path = selectedHtmlPath() ?? []
      if (!selected.value || !standsAlone(identify(selected.value)) || structuring || failed.value || composing || dragging) return
      const sourceSlide = slideNumber()
      const sourceNode = selected.value ?? undefined
      clipboardReceipt = undefined
      clipboardToken = `prezzi-component:${crypto.randomUUID()}`
      const request = (async () => {
        try {
          if (!(await flushDrafts())) return
          clipboardReceipt = await receiptFor(sourceSlide, path, sourceNode)
          clipboardVersion.value++
          status.value = t.editor.copied
        } catch (error) { failed.value = true; status.value = failureMessage(t.editor.action.copy, error) }
      })()
      pendingCopy = request
      void request.finally(() => { if (pendingCopy === request) pendingCopy = undefined })
      return request
    }
    const insertComponent = async (duplicate: boolean) => {
      if (locked.value) return
      const path = selectedHtmlPath() ?? []
      if (structuring || failed.value || composing || dragging || (!duplicate && !clipboardReceipt && !pendingCopy)) return
      structuring = true
      try {
        if (pendingCopy && !duplicate) await pendingCopy
        if (!(await flushDrafts()) || locked.value) return
        syncing.value = true
        if (duplicate && selected.value) clipboardReceipt = await receiptFor(slideNumber(), path, selected.value)
        const clipboard = clipboardReceipt
        if (!clipboard) return
        const destination = slideNumber()
        const receipt = clipboard.receipt
        const anchor = duplicate && receipt.kind === 'html' ? receipt.path as number[] : selectedHtmlPath()
        const markdownIndex = receipt.kind === 'markdown' && selected.value ? [...(selected.value.closest('.slidev-layout.default')?.children ?? [])].indexOf(selected.value) : -1
        const parentPath = anchor?.slice(0, -1) ?? []
        const index = receipt.kind === 'markdown' && markdownIndex >= 0 ? markdownIndex + 1 : anchor ? anchor[anchor.length - 1] + 1 : Number(receipt.index ?? 0)
        const identity = crypto.randomUUID()
        const result = await postStructure({ action: 'insert', slideNumber: destination, source: clipboard.receipt, parentPath, index, identity })
        const id = result.identity ?? identity
        history.recordStructure({ action: 'insert', slideNumber: destination, identity: id, receipt: clipboard.receipt, parentPath, index })
        historyVersion.value++
        clearSelection()
        status.value = t.editor.pasted
        await waitForIdentity(id)
      } catch (error) { failed.value = true; status.value = failureMessage(t.editor.action.paste, error) }
      finally { syncing.value = false; structuring = false }
    }
    const discard = () => {
      if (locked.value || syncing.value) return
      for (const draft of drafts.values()) {
        draft.node.innerHTML = draft.htmlBefore
        if (draft.styleBefore === null) draft.node.removeAttribute('style'); else draft.node.setAttribute('style', draft.styleBefore)
        if (draft.editableBefore === null) draft.node.removeAttribute('contenteditable'); else draft.node.setAttribute('contenteditable', draft.editableBefore)
        draft.node.removeAttribute('data-visual-selected')
        draft.node.removeAttribute('data-visual-rotate-mode')
        draft.node.removeAttribute('data-visual-readonly')
      }
      selected.value = null
      unlockShortcuts?.()
      unlockShortcuts = undefined
      drafts.clear(); failedDrafts.clear(); updateDirty()
      failed.value = false
      status.value = t.editor.discarded
    }
    document.addEventListener('click', onClick, true)
    document.addEventListener('input', onInput, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('mousedown', onMouseDown, true)
    document.addEventListener('dblclick', onDoubleClick, true)
    document.addEventListener('pointermove', onHoverPointerMove, true)
    document.addEventListener('pointerout', onSlidePointerOut, true)
    document.addEventListener('pointermove', onPointerMove, true)
    document.addEventListener('pointerup', onPointerUp, true)
    document.addEventListener('pointercancel', onPointerCancel, true)
    document.addEventListener('dragstart', onDragStart, true)
    // A right click (Ctrl-click on a Mac too) opens Slidev's menu as usual, except mid-rotation.
    const onContextMenu = (event: MouseEvent) => {
      if (dragging?.mode === 'rotate') { event.preventDefault(); event.stopPropagation() }
    }
    const onModifierChange = (event: KeyboardEvent) => {
      modifiers.value = { key: holdsKey(event, mac), shift: event.shiftKey }
    }
    const clearModifier = () => {
      modifiers.value = { key: false, shift: false }
    }
    document.addEventListener('contextmenu', onContextMenu, true)
    document.addEventListener('keydown', onModifierChange, true)
    document.addEventListener('keyup', onModifierChange, true)
    window.addEventListener('blur', clearModifier)
    const onCompositionStart = () => { composing = true }
    const onCompositionEnd = () => { composing = false; if (dirty.value) scheduleSync() }
    // Each autosave rewrites slides.md, and applying its hot update re-renders the
    // slide under the caret. While text on the slide has focus, its updates are
    // held, and once focus leaves the dev server sends them again (vite-plugins.ts).
    type HotUpdate = { type: string; path: string }
    const heldUpdates = new Map<string, HotUpdate>()
    /**
     * The custom colour picker is open for these characters. It takes focus from the text, so
     * the text counts as still being edited: its hot updates stay held and the range is kept.
     * `markup` is the text without the colour being previewed; `preview` the colour shown.
     */
    let picking: { node: HTMLElement; start: number; end: number; markup: string; preview?: string } | undefined
    const typing = () => {
      if (picking && picking.node === selected.value && picking.node.isConnected) return true
      const active = document.activeElement
      return active instanceof HTMLElement && active.isContentEditable && !!slide()?.contains(active)
    }
    const holdUpdates = (payload: { updates: HotUpdate[] }) => {
      if (!typing()) return
      for (let i = payload.updates.length - 1; i >= 0; i--) {
        if (payload.updates[i].type !== 'js-update') continue
        const [update] = payload.updates.splice(i, 1)
        heldUpdates.set(update.path, update)
      }
    }
    const releaseUpdates = () => {
      if (!heldUpdates.size || typing()) return
      import.meta.hot?.send('prezzi:release-updates', { updates: [...heldUpdates.values()] })
      heldUpdates.clear()
    }
    import.meta.hot?.on('vite:beforeUpdate', holdUpdates)
    // A hot update re-renders the slide instead of remounting it when it can (the engine's
    // hmrRerender.ts), and Vue patches against what it last rendered: put text the editor
    // changed in the page back as Vue rendered it first, so the patch does not add it twice.
    // An element stays listed while it is on the page: putting back what Vue already shows changes nothing.
    const restoreTypedText = () => {
      for (const node of typedInto) {
        const vnode = node.isConnected ? renderedVNode(node) : undefined
        if (vnode) restoreRendered(vnode)
        else typedInto.delete(node)
      }
    }
    window.addEventListener('slidev:before-rerender', restoreTypedText)
    const onBlur = (event: FocusEvent) => {
      // Focus settles after focusout; another text on the slide may take it.
      setTimeout(releaseUpdates)
      if (event.target !== selected.value) return
      if (dirty.value) scheduleSync()
      // HMR detaches the focused node with no new focus target; do not unlock then.
      if (event.relatedTarget && event.relatedTarget !== document.body) {
        unlockShortcuts?.()
        unlockShortcuts = undefined
      }
    }
    // Back in the text after a nav control had focus (the colour picker): Slidev's keys stay off.
    const onFocusIn = (event: FocusEvent) => {
      if (event.target === selected.value && selected.value.isContentEditable && !locked.value && !unlockShortcuts) unlockShortcuts = lockShortcuts()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (locked.value) {
        const target = event.target
        if (target instanceof Node && selected.value?.contains(target)
          && (event.ctrlKey || event.metaKey) && ['c', 'd', 'v', 'x', 'z', 'y'].includes(event.key.toLowerCase())) {
          event.preventDefault(); event.stopPropagation()
        }
        return
      }
      // Typing in a field of the editor's own chrome (the + menu's prompt) is that field's.
      if (event.target instanceof Element && event.target.closest('[data-visual-editor] :is(input, textarea)')) return
      if (event.key === 'Tab' && event.target === selected.value) {
        unlockShortcuts?.()
        unlockShortcuts = undefined
      }
      if (['Backspace', 'Delete'].includes(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && !composing && selected.value && !selected.value.isContentEditable) {
        const target = event.target
        if (!(target instanceof Node) || (target !== document.body && !selected.value.contains(target))) return
        if (target instanceof Element && target.closest('input,textarea,[contenteditable]')) return
        if (identify(selected.value)?.kind === 'frontmatter') return
        event.preventDefault(); event.stopPropagation()
        void deleteSelected()
        return
      }
      // Cmd+B and the like on a selected element that is not typed into format all of its
      // text, and never reach the browser (Firefox opens its bookmarks on Cmd+B).
      if (selected.value && !selected.value.isContentEditable && !composing && formatShortcut(event)) {
        const target = event.target
        if (target instanceof Element && target !== document.body && !selected.value.contains(target) && target.closest('input,textarea,[contenteditable]')) return
        event.preventDefault(); event.stopPropagation()
        if (formattingDraft()) formatSelection(formatShortcut(event)!)
        return
      }
      if (!(event.ctrlKey || event.metaKey) || event.altKey || composing) return
      const key = event.key.toLowerCase()
      const selection = window.getSelection()
      const textRange = !!selection && !selection.isCollapsed && !!selection.toString()
      if (key === 'c' && textRange) { clipboardReceipt = undefined; clipboardToken = undefined; clipboardVersion.value++; return }
      if (key === 'c' && selected.value && identify(selected.value) && !textRange) {
        event.stopPropagation()
        if (copyComponent()) {
          copyingComponent = true
          setTimeout(() => { copyingComponent = false }, 100)
        }
        return
      }
      if (key === 'd' && selected.value && standsAlone(identify(selected.value))) { event.preventDefault(); event.stopPropagation(); void insertComponent(true); return }
      const direction = key === 'z' ? (event.shiftKey ? 'redo' : 'undo') : key === 'y' ? 'redo' : null
      if (!direction || (direction === 'undo' ? !dirty.value && !history.undo.length : dirty.value || !history.redo.length)) return
      const target = event.target
      if (target instanceof Element && target.closest('input,textarea,[contenteditable]') && target !== selected.value) return
      event.preventDefault(); event.stopPropagation()
      void runHistory(direction)
    }
    const onSelectionChange = () => {
      if (!dragging && selected.value?.isConnected) captureCaret()
      refreshFormatState()
    }
    const updateHandleGeometry = () => { geometryVersion.value++ }
    const insertPlainTextAtSelection = (text: string) => {
      const selection = window.getSelection()
      if (!selected.value || !selection?.rangeCount || !selected.value.contains(selection.anchorNode)) return false
      // A prop holds one line.
      if (identify(selected.value)?.kind === 'prop') text = /^\s*\n\s*$/.test(text) ? '' : text.replace(/\s*\n\s*/g, ' ')
      if (!text) return true
      if (typeFormatted(text)) return true
      const range = selection.getRangeAt(0)
      range.deleteContents()
      const fragment = textFragment(text)
      const terminal = fragment.lastChild
      range.insertNode(fragment)
      if (terminal?.nodeType === Node.TEXT_NODE && terminal.parentNode) {
        range.setStart(terminal, terminal.textContent?.length ?? 0)
      } else {
        const br = range.endContainer
        range.setStart(br, range.endOffset)
      }
      range.collapse(true)
      selection.removeAllRanges(); selection.addRange(range)
      if (text.includes('\n')) selected.value.setAttribute('data-visual-multiline', '')
      selected.value.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }))
      return true
    }
    // ---- Formatting the selected range of formatted text (visual-inline.ts) ----
    /**
     * The selected element when its text takes formatting: while it is being edited, or
     * selected but not typed into, when a format applies to all of its text.
     */
    const formattingDraft = () => {
      const node = selected.value
      if (locked.value || !node) return undefined
      const draft = [...drafts.values()].find(item => item.node === node)
      return draft?.textEditable && formattedText(draft.target) && !refused(draft) ? draft : undefined
    }
    /** The last selection in the edited text, kept while a nav control (the colour picker) has focus. */
    let formatRange: { node: HTMLElement; start: number; end: number } | undefined
    const selectionOffsets = (node: HTMLElement) => {
      const selection = window.getSelection()
      if (!selection?.rangeCount) return undefined
      const range = selection.getRangeAt(0)
      if (!node.contains(range.startContainer) || !node.contains(range.endContainer)) return undefined
      return { node, start: logicalOffset(node, range.startContainer, range.startOffset), end: logicalOffset(node, range.endContainer, range.endOffset) }
    }
    const refreshFormatState = () => {
      const draft = formattingDraft()
      const format = editorUi.format
      if (!draft) { format.available = false; formatRange = undefined; return }
      const range = picking?.node === draft.node ? picking
        : !draft.node.isContentEditable
          ? { node: draft.node, start: 0, end: inlineLength(readText(draft.node, draft.target)) }
          : selectionOffsets(draft.node) ?? (formatRange?.node === draft.node ? formatRange : undefined)
      formatRange = range && { node: range.node, start: range.start, end: range.end }
      const markup = picking?.node === draft.node ? picking.markup : readText(draft.node, draft.target)
      const active = range ? inlineFormatsAt(markup, range.start, range.end) : {}
      Object.assign(format, { available: true, strong: !!active.strong, em: !!active.em, u: !!active.u, s: !!active.s, fontSize: active.fontSize ?? '', color: active.color ?? '' })
    }
    /** Applies a format to the selected characters, or to the word at the caret. Keeps the selection. */
    const formatSelection = (change: FormatChange) => {
      const draft = formattingDraft()
      if (!draft || composing) return
      const node = draft.node
      // While the colour picker is open its characters are formatted, from the text as it was
      // before the preview, and the change is saved even when the preview already shows it.
      const pick = picking?.node === node ? picking : undefined
      const markup = pick?.markup ?? readText(node, draft.target)
      // Selected but not typed into: the format applies to all of its text.
      if (!node.isContentEditable) {
        let next: string
        try { next = applyInlineFormat(markup, 0, inlineLength(markup), change) } catch { return }
        if (pick) Object.assign(pick, { markup: next, preview: undefined })
        if (next !== readText(node, draft.target)) writeText(node, draft.target, next)
        if (next !== markup) node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'formatBold' }))
        refreshFormatState()
        return
      }
      const range = pick ?? selectionOffsets(node) ?? (formatRange?.node === node ? formatRange : undefined)
      if (!range) return
      const caret = range.start === range.end
      const [start, end] = caret ? inlineWordAt(markup, range.start) ?? [range.start, range.end] : [Math.min(range.start, range.end), Math.max(range.start, range.end)]
      let next: string
      try { next = applyInlineFormat(markup, start, end, change) } catch { return }
      if (pick) Object.assign(pick, { markup: next, preview: undefined })
      if (next !== readText(node, draft.target)) writeText(node, draft.target, next)
      if (next !== markup) node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'formatBold' }))
      // The picker keeps focus while it is open (more colours may follow); closing it selects the range again.
      if (pick) return refreshFormatState()
      // Focus may be on a nav control; typing goes on in the text.
      if (document.activeElement !== node) node.focus()
      if (!unlockShortcuts) unlockShortcuts = lockShortcuts()
      if (caret) selectOffsets(node, range.start, range.start)
      else selectOffsets(node, start, end)
      captureCaret()
      refreshFormatState()
    }
    /** The custom colour picker took focus: keep the characters it colours. */
    const openColorPicker = () => {
      const draft = formattingDraft()
      if (!draft || composing || picking?.node === draft.node) return
      const node = draft.node
      const markup = readText(node, draft.target)
      const range = !node.isContentEditable
        ? { start: 0, end: inlineLength(markup) }
        : selectionOffsets(node) ?? (formatRange?.node === node ? formatRange : undefined)
      if (!range) return
      const caret = range.start === range.end
      const [start, end] = caret ? inlineWordAt(markup, range.start) ?? [range.start, range.end] : [Math.min(range.start, range.end), Math.max(range.start, range.end)]
      picking = { node, start, end, markup }
    }
    /** Shows a colour on the picker's characters as it changes; nothing is saved or undoable yet. */
    const previewColor = (color: string) => {
      if (!picking?.node.isConnected) openColorPicker()
      const draft = formattingDraft()
      if (!picking || !draft || draft.node !== picking.node) return
      let next: string
      try { next = applyInlineFormat(picking.markup, picking.start, picking.end, { color }) } catch { return }
      picking.preview = color
      writeText(picking.node, draft.target, next)
    }
    /**
     * The picker closed or lost focus: a colour still only previewed is saved, as it is what the
     * slide shows. Unless focus went elsewhere, the text takes it back with its range selected.
     */
    const closeColorPicker = (focusTo?: EventTarget | null) => {
      const pick = picking
      if (!pick) return
      picking = undefined
      const draft = formattingDraft()
      if (draft?.node === pick.node) {
        const node = pick.node
        if (pick.preview) {
          let next: string | undefined
          try { next = applyInlineFormat(pick.markup, pick.start, pick.end, { color: pick.preview }) } catch {}
          if (next !== undefined && next !== pick.markup) {
            writeText(node, draft.target, next)
            node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'formatBold' }))
          }
        }
        if (node.isContentEditable && !locked.value && (!focusTo || focusTo === document.body)) {
          node.focus()
          if (!unlockShortcuts) unlockShortcuts = lockShortcuts()
          selectOffsets(node, pick.start, pick.end)
          captureCaret()
        }
      }
      refreshFormatState()
      // Focus settles after focusout; the text may take it back.
      setTimeout(releaseUpdates)
    }
    /** Deletes what the browser would, in the formatted-text model: its own deletion can write markup the editor cannot save. */
    const deleteFormatted = (draft: Draft, event: InputEvent) => {
      const node = draft.node
      const markup = readText(node, draft.target)
      const target = event.getTargetRanges()[0]
      const range = target
        ? { start: logicalOffset(node, target.startContainer, target.startOffset), end: logicalOffset(node, target.endContainer, target.endOffset) }
        : selectionOffsets(node)
      if (!range) return
      let start = Math.min(range.start, range.end), end = Math.max(range.start, range.end)
      // An empty range is the caret placeholder after a final line break: delete the break.
      if (start === end) {
        if (event.inputType.includes('Backward') && start > 0) start--
        else if (event.inputType.includes('Forward') && end < inlineLength(markup)) end++
        else return
      }
      writeText(node, draft.target, deleteInlineRange(markup, start, end))
      selectOffsets(node, start, start)
      node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: event.inputType }))
    }
    // ---- Lists: "- " at the start of the text makes it a bullet list (visual-inline.ts) ----
    /** The list made by typing "- ", while it is still as made: Backspace then gives the "- " back. */
    let autoList: { node: HTMLElement; markup: string } | undefined
    const writeFormatted = (draft: Draft, markup: string, caret: number, inputType: string) => {
      writeText(draft.node, draft.target, markup)
      selectOffsets(draft.node, caret, caret)
      draft.node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }))
    }
    /**
     * Typing in formatted text that is, or becomes, a list. A list's items are edited in the
     * markup model: the browser's own Enter would split them into markup of its choosing.
     * Returns false for other text, which the browser types into as before.
     */
    const typeFormatted = (text: string) => {
      const draft = formattingDraft()
      if (!draft || !draft.node.isContentEditable) return false
      const node = draft.node
      const markup = readText(node, draft.target)
      const range = selectionOffsets(node)
      if (!range) return false
      const start = Math.min(range.start, range.end), end = Math.max(range.start, range.end)
      if (!isListMarkup(markup)) {
        // "- " (or "* ") typed at the very start of the text: every line becomes an item.
        // Only an HTML element on the slide can hold a list; a frontmatter field is one line of text.
        if (text !== ' ' || start !== 1 || end !== 1 || !/^[-*]$/.test(inlinePlainText(markup)[0] ?? '')
          || draft.target.kind !== 'html' || !isListHost(node.tagName)) return false
        const list = markupToList(deleteInlineRange(markup, 0, 1))
        autoList = { node, markup: list }
        // The "- " is typed first, so undoing the list gives back the text as typed.
        writeFormatted(draft, insertInlineText(markup, 1, 1, ' '), 2, 'insertText')
        // A format of its own: an undo step apart from the typing around it. (A standard
        // inputType: Chromium empties one it does not know.)
        writeFormatted(draft, list, 0, 'formatIndent')
        return true
      }
      const plain = inlinePlainText(listToMarkup(markup))
      // Enter in an empty item adds no further empty item.
      if (text === '\n' && start === end && (start === 0 || plain[start - 1] === '\n') && (start === plain.length || plain[start] === '\n')) return true
      writeFormatted(draft, insertInlineText(markup, start, end, text), start + text.length, 'insertText')
      return true
    }
    /** Backspace at the start of a list's first item makes it text again, each item a line. */
    const unlistFormatted = (draft: Draft, event: InputEvent) => {
      if (event.inputType !== 'deleteContentBackward') return false
      const markup = readText(draft.node, draft.target)
      const range = selectionOffsets(draft.node)
      if (!isListMarkup(markup) || !range || range.start !== 0 || range.end !== 0) return false
      const text = listToMarkup(markup)
      // Straight after "- " made the list, Backspace undoes that and keeps the "- " typed.
      const undo = autoList?.node === draft.node && autoList.markup === markup
      autoList = undefined
      writeFormatted(draft, undo ? insertInlineText(text, 0, 0, '- ') : text, undo ? 2 : 0, 'formatOutdent')
      return true
    }
    const formatShortcut = (event: KeyboardEvent): FormatChange | null => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return null
      const key = event.key.toLowerCase()
      if (event.shiftKey) return key === 'x' || key === 's' ? { mark: 's' } : null
      return key === 'b' ? { mark: 'strong' } : key === 'i' ? { mark: 'em' } : key === 'u' ? { mark: 'u' } : null
    }
    const onEditableKeyDown = (event: KeyboardEvent) => {
      if (event.currentTarget !== selected.value) return
      const format = formatShortcut(event)
      if (format && formattingDraft()) {
        event.preventDefault()
        event.stopPropagation()
        formatSelection(format)
        return
      }
      if (event.key !== 'Enter') return
      event.preventDefault()
      event.stopPropagation()
      insertPlainTextAtSelection('\n')
    }
    const onBeforeInput = (event: InputEvent) => {
      if (event.target !== selected.value || event.isComposing) return
      const formatting = formattingDraft()
      if (formatting) {
        const mark = ({ formatBold: 'strong', formatItalic: 'em', formatUnderline: 'u', formatStrikeThrough: 's' } as Record<string, Mark>)[event.inputType]
        if (event.inputType.startsWith('delete')) { event.preventDefault(); if (!unlistFormatted(formatting, event)) deleteFormatted(formatting, event); return }
        // Typing, line breaks and paste go through insertPlainTextAtSelection below. Anything
        // else the browser would do itself (other formatting, a drop, its own undo) could
        // write markup the editor cannot save, so it does not happen.
        if (!['insertText', 'insertParagraph', 'insertLineBreak', 'insertCompositionText'].includes(event.inputType)) {
          event.preventDefault()
          if (mark) formatSelection({ mark })
          return
        }
      }
      if (event.inputType === 'deleteContentBackward') {
        const selection = window.getSelection()
        const marker = selection?.anchorNode
        if (!selection?.isCollapsed || marker?.nodeType !== Node.TEXT_NODE
          || marker.textContent !== caretPlaceholder
          || !(marker.previousSibling instanceof HTMLElement)
          || !marker.previousSibling.hasAttribute('data-visual-line-break')) return
        const draft = [...drafts.values()].find(item => item.node === selected.value)
        if (!draft?.textEditable) return
        const before = readText(selected.value, draft.target)
        if (!before.endsWith('\n')) return
        event.preventDefault()
        const after = before.slice(0, -1)
        writeText(selected.value, draft.target, after)
        caretOffset = after.length
        if (after) restoreCaret(selected.value)
        else {
          const range = document.createRange()
          range.setStart(selected.value, 0)
          range.collapse(true)
          selection.removeAllRanges(); selection.addRange(range)
        }
        selected.value.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }))
        return
      }
      const text = ['insertParagraph', 'insertLineBreak'].includes(event.inputType) ? '\n'
        : event.inputType === 'insertText' ? event.data : null
      if (text === null) return
      event.preventDefault()
      insertPlainTextAtSelection(text)
    }
    const onCopy = (event: ClipboardEvent) => {
      if (!copyingComponent || !clipboardToken || !selected.value || !event.clipboardData) return
      copyingComponent = false
      event.clipboardData.setData('text/plain', clipboardToken)
      event.preventDefault()
    }
    const onPaste = (event: ClipboardEvent) => {
      if (locked.value) return
      const value = event.clipboardData?.getData('text/plain') ?? ''
      const selection = window.getSelection()
      const textRange = !!selection && !selection.isCollapsed && !!selection.toString()
      if (value.startsWith('prezzi-component:')) {
        event.preventDefault()
        if (value === clipboardToken && (clipboardReceipt || pendingCopy) && !textRange
          && slide()?.querySelector('.slidev-layout.default')) void insertComponent(false)
        return
      }
      if (!selected.value?.isConnected || !(event.target instanceof Node)
        || !selected.value.contains(event.target)
        || !selection?.rangeCount || !selected.value.contains(selection.anchorNode)) return
      event.preventDefault()
      const text = value.replace(/\r\n?/g, '\n')
      insertPlainTextAtSelection(text)
    }
    document.addEventListener('beforeinput', onBeforeInput, true)
    document.addEventListener('copy', onCopy, true)
    document.addEventListener('paste', onPaste, true)
    document.addEventListener('compositionstart', onCompositionStart, true)
    document.addEventListener('compositionend', onCompositionEnd, true)
    document.addEventListener('focusout', onBlur, true)
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('selectionchange', onSelectionChange)
    window.addEventListener('resize', updateHandleGeometry)
    window.addEventListener('scroll', updateHandleGeometry, true)
    void loadRevision().catch(() => { status.value = t.editor.revisionRetry })
    onBeforeUnmount(() => {
      if (debounce !== undefined) clearTimeout(debounce)
      unlockShortcuts?.()
      restoreUserSelect()
      stopRouteWatch?.()
      document.removeEventListener('prezzi-visual-editor-lock-change', onLockChange)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('input', onInput, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('mousedown', onMouseDown, true)
      document.removeEventListener('dblclick', onDoubleClick, true)
      clearHover()
      document.removeEventListener('pointermove', onHoverPointerMove, true)
      document.removeEventListener('pointerout', onSlidePointerOut, true)
      document.removeEventListener('pointermove', onPointerMove, true)
      document.removeEventListener('pointerup', onPointerUp, true)
      document.removeEventListener('pointercancel', onPointerCancel, true)
      document.removeEventListener('dragstart', onDragStart, true)
      document.removeEventListener('contextmenu', onContextMenu, true)
      document.removeEventListener('keydown', onModifierChange, true)
      document.removeEventListener('keyup', onModifierChange, true)
      window.removeEventListener('blur', clearModifier)
      document.removeEventListener('beforeinput', onBeforeInput, true)
      document.removeEventListener('copy', onCopy, true)
      document.removeEventListener('paste', onPaste, true)
      document.removeEventListener('compositionstart', onCompositionStart, true)
      document.removeEventListener('compositionend', onCompositionEnd, true)
      document.removeEventListener('focusout', onBlur, true)
      document.removeEventListener('focusin', onFocusIn, true)
      import.meta.hot?.off('vite:beforeUpdate', holdUpdates)
      window.removeEventListener('slidev:before-rerender', restoreTypedText)
      if (heldUpdates.size) import.meta.hot?.send('prezzi:release-updates', { updates: [...heldUpdates.values()] })
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('selectionchange', onSelectionChange)
      window.removeEventListener('resize', updateHandleGeometry)
      window.removeEventListener('scroll', updateHandleGeometry, true)
      observer.disconnect()
    })
    // The editor's controls and messages render in Slidev's nav bar
    // (custom-nav-controls.vue); this publishes what they show.
    editorUi.active = true
    editorUi.undo = () => void runHistory('undo')
    editorUi.redo = () => void runHistory('redo')
    editorUi.discard = discard
    editorUi.insert = insertElement
    editorUi.moveSlide = moveSlide
    editorUi.insertSlide = insertSlide
    editorUi.applyFormat = formatSelection
    editorUi.colorPicker = { open: openColorPicker, preview: previewColor, close: closeColorPicker }
    watchEffect(() => {
      // Unsaved typing is undoable after its serialized save completes. A new edit
      // invalidates redo, so never offer redo while a draft is waiting to save.
      void historyVersion.value
      editorUi.canUndo = !locked.value && !failed.value && (dirty.value > 0 || history.undo.length > 0)
      editorUi.canRedo = !locked.value && !syncing.value && !failed.value && !dirty.value && history.redo.length > 0
      editorUi.canInsert = !locked.value && !failed.value
      editorUi.save = failed.value ? 'failed' : syncing.value ? 'saving' : dirty.value ? 'unsaved' : 'saved'
      editorUi.failure = failed.value ? status.value : ''
      editorUi.notice = !failed.value && selected.value ? notice.value : ''
    })
    onBeforeUnmount(() => { editorUi.active = false })
    return () => {
      void historyVersion.value
      void clipboardVersion.value
      void geometryVersion.value
      const selectionDraft = [...drafts.values()].find(draft => draft.node === selected.value)
      const canTransform = selectionDraft?.target.kind === 'frontmatter' || selectionDraft?.sourceKind === 'html'
      const movable = !selectionDraft || standsAlone(selectionDraft.target)
      // Rotating also shifts the element's place, so a hand-written place or turn hides the pin;
      // so does typing, where the key starts shortcuts (Cmd+B).
      const pinShown = !locked.value && !!selected.value && movable && canTransform && modifiers.value.key && !selected.value.isContentEditable && !selectionDraft?.authored?.rotate && !selectionDraft?.authored?.move
      const moveCursor = selectionDraft?.authored?.move ? '' : ';cursor:move'
      const handleNames = (draft?: Draft) => {
        const canvas = slide()?.getBoundingClientRect()
        if (!selected.value || !canvas || draft?.authored?.move || !draft?.textBox && draft?.authored?.scale) return []
        const size = renderedBoxSize(selected.value, canvas)
        return shownHandles(!!draft?.textBox, size.x, size.y)
      }
      const canvasRect = guides.value.length ? slide()?.getBoundingClientRect() : undefined
      return [
        canvasRect ? h('div', { 'data-visual-editor': '', 'aria-hidden': 'true' }, guides.value.map(({ axis, at, from, to }) => {
          const sx = canvasRect.width / 1280, sy = canvasRect.height / 720
          const style = axis === 'x'
            ? `left:${canvasRect.left + at * sx}px;top:${canvasRect.top + from * sy}px;width:1px;height:${(to - from) * sy}px`
            : `left:${canvasRect.left + from * sx}px;top:${canvasRect.top + at * sy}px;width:${(to - from) * sx}px;height:1px`
          return h('div', { class: 'visual-guide', style })
        })) : null,
        !locked.value && selected.value && movable ? h('div', { 'data-visual-editor': '', 'aria-label': t.editor.handles.move }, (() => {
          const node = selected.value!
          const rect = node.getBoundingClientRect()
          const canvas = slide()?.getBoundingClientRect()
          if (!canvas) return []
          const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          const { x: width, y: height } = renderedBoxSize(node, canvas)
          const angle = renderedRotation(node)
          const active = !modifiers.value.shift
          const targets = [
            { name: 'n', handle: 'n', w: width, h: 12 }, { name: 'e', handle: 'e', w: 12, h: height },
            { name: 's', handle: 's', w: width, h: 12 }, { name: 'w', handle: 'w', w: 12, h: height },
            ...(['nw','ne','se','sw'].map(name => ({ name, handle: name, w: 16, h: 16 }))),
          ]
          return targets.map(({ name, handle, w, h: targetHeight }) => {
            const point = rotatedHandlePoint(center, width, height, angle, handle)
            return h('div', { 'data-visual-move-border': name, style: `position:fixed;left:${point.x - w / 2}px;top:${point.y - targetHeight / 2}px;width:${w}px;height:${targetHeight}px;z-index:2147483645;pointer-events:${active ? 'auto' : 'none'};touch-action:none;transform:rotate(${angle}deg);transform-origin:center${moveCursor}` })
          })
        })()) : null,
        pinShown ? h('div', { 'data-visual-editor': '', 'aria-label': t.editor.handles.rotate }, (() => {
          const node = selected.value!
          const rect = node.getBoundingClientRect()
          const canvas = slide()?.getBoundingClientRect()
          if (!canvas) return []
          const { x: width, y: height } = renderedBoxSize(node, canvas)
          const point = rotationPinPoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, width, height, renderedRotation(node), { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight })
          const size = 18
          return [h('div', { 'data-visual-rotate-pin': '', class: 'visual-rotate-pin', title: t.editor.handles.rotateTitle, style: `position:fixed;left:${point.x - size / 2}px;top:${point.y - size / 2}px;width:${size}px;height:${size}px;z-index:2147483647;touch-action:none` })]
        })()) : null,
        // Text boxes resize width only; vertical and corner handles imply scaling.
        !locked.value && selected.value && canTransform && (!selectionDraft || canResizeText(selectionDraft)) ? h('div', { 'data-visual-editor': '', 'aria-label': t.editor.handles.resize }, handleNames(selectionDraft).map((handle) => {
          const node = selected.value!
          const rect = node.getBoundingClientRect()
          const canvas = slide()?.getBoundingClientRect()
          if (!canvas) return null
          const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          const { x: width, y: height } = renderedBoxSize(node, canvas)
          const angle = renderedRotation(node)
          const point = rotatedHandlePoint(center, width, height, angle, handle)
          // Small targets on the corners and edge midpoints leave the border between them for moving.
          const size = 16
          return h('button', { 'data-visual-handle': handle, class: 'visual-handle',
            'aria-label': t.editor.handles.resizeHandle(handle), title: t.editor.handles.resizeTitle(!!selectionDraft?.textBox, keyName),
            style: `position:fixed;left:${point.x - size / 2}px;top:${point.y - size / 2}px;width:${size}px;height:${size}px;padding:0;z-index:2147483647;cursor:${resizeCursor(handle, angle)};touch-action:none;transform:rotate(${angle}deg);transform-origin:center` })
        })) : null,
      ]
    }
  },
})

export function setupVisualEditor(router?: SlideRouter) {
  if (!__DEV__ || typeof document === 'undefined' || document.getElementById('pi-visual-editor')) return
  // The side editor persists its last state; start this deck with only the slides visible.
  showEditor.value = false
  const root = document.createElement('div'); root.id = 'pi-visual-editor'; document.body.append(root); createApp(VisualEditor, { router }).mount(root)
}
