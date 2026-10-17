import { lockShortcuts, showEditor } from '@slidev/client/state/index.ts'
import { createApp, defineComponent, h, onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import type { Position } from './visual-position'
import { rebaseOverlayPosition, rebaseVisualPosition } from './visual-position'
import { acknowledgeDraftText, createDraftTextState, draftTextForRender, draftTextIsDirty, recordDraftText } from './visual-draft-text'
import { createVisualHistory } from './visual-history'
import type { StructureChange } from './visual-structure'
import { revisionForVisualChanges } from './visual-sync-revision'
import type { VisualChange } from './visual-sync'
import { classifyOwner, lockedMessage, renderOwnerFile } from './visual-source'
import { editorUi } from './visual-editor-ui'
import { anchoredResizeDimensions, centeredResizeCompensation, resizedWidth, resizedDimensions, rotatedHandlePoint, rotationDegrees, slidePoint, visualTranslate } from './visual-gestures'

declare const __DEV__: boolean
type Target = { kind: 'cover'; field: 'title' | 'chip' | 'subtitle' } | { kind: 'html'; path: number[]; tag: string; textNode?: number } | { kind: 'overlay'; id: string }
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
  sourceOffsetBefore?: Position
}

const rotationCursor = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M25 11a10 10 0 1 0 1 9' fill='none' stroke='%2318243a' stroke-width='3' stroke-linecap='round'/%3E%3Cpath d='M21 5l6 6-8 1' fill='none' stroke='%2318243a' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") 16 16, crosshair`

const enableTextEditing = (node: HTMLElement, onEditableKeyDown: (event: KeyboardEvent) => void) => {
  node.contentEditable = 'true'
  node.spellcheck = false
  node.removeEventListener('keydown', onEditableKeyDown)
  node.addEventListener('keydown', onEditableKeyDown)
}

/** The part of Slidev's router the editor needs: a hook after each navigation. */
type SlideRouter = { afterEach: (hook: (to: { path: string }, from: { path: string }) => void) => () => void }

const VisualEditor = defineComponent({
  props: { router: { type: Object as () => SlideRouter | undefined, default: undefined } },
  setup(props) {
    const status = ref('Vælg et element på sliden for at redigere eller flytte det.')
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
    const modifiers = ref({ alt: false, rotate: false, shift: false })
    const inFlightMoves = new Map<Draft, Position>()
    let sourceRevision = ''
    let composing = false
    let debounce: number | undefined
    let syncPromise: Promise<void> | undefined
    let caretOffset = 0
    let rebinding = false
    let unlockShortcuts: (() => void) | undefined
    let dragging: { draft: Draft; startX: number; startY: number; x: number; y: number; pointerId: number; moved: boolean; delta: Position; mode: 'move' | 'resize' | 'resize-width' | 'rotate'; startScale: number; dimensions: { x: number; y: number }; startWidth?: number; startInlineWidth?: string; startRotation: number; center: { x: number; y: number }; handle: string; width: number; height: number; angle: number; caretOnRelease?: boolean } | undefined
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
          dragging = undefined
          restoreUserSelect()
          updateDirty()
        }
        clearHover()
        deselectPreservingDrafts()
      } else if (selected.value) {
        const draft = [...drafts.values()].find(item => item.node === selected.value)
        if (draft?.textEditable) {
          enableTextEditing(selected.value, onEditableKeyDown)
          unlockShortcuts = lockShortcuts()
        }
      }
    }
    document.addEventListener('syv-visual-editor-lock-change', onLockChange)

    const slideNumber = () => Number(location.pathname.match(/\/(\d+)\/?$/)?.[1] ?? 1)
    const slide = () => [...document.querySelectorAll<HTMLElement>('.slidev-page')].find(page => {
      const r = page.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(page).display !== 'none'
    })
    const currentTranslate = (node: HTMLElement): Position => visualTranslate(node.style.translate)
    const overlaySourceOffset = (node: HTMLElement): Position => ({
      x: Number(node.dataset.visualSourceOffsetX ?? 0), y: Number(node.dataset.visualSourceOffsetY ?? 0),
    })
    const elementPath = (node: HTMLElement, layout: HTMLElement): number[] | null => {
      const path: number[] = []
      for (let current: HTMLElement | null = node; current && current !== layout; current = current.parentElement) {
        if (!current.parentElement) return null
        path.unshift([...current.parentElement.children].indexOf(current))
      }
      return layout.contains(node) ? path : null
    }
    const identify = (node: HTMLElement): Target | null => {
      const overlayId = node.dataset.visualId
      if (overlayId && node.closest('.slide-element')) return { kind: 'overlay', id: overlayId }
      const layout = node.closest<HTMLElement>('.slidev-layout')
      if (!layout) return null
      if (layout.classList.contains('cover-classic') || layout.classList.contains('cover')) {
        if (node.classList.contains('cover-classic-title') || node.classList.contains('syv-cover-title')) return { kind: 'cover', field: 'title' }
        if (node.classList.contains('cover-classic-chip')) return { kind: 'cover', field: 'chip' }
        if (node.classList.contains('cover-classic-sub') || node.classList.contains('syv-cover-subtitle')) return { kind: 'cover', field: 'subtitle' }
        return null
      }
      if (!layout.classList.contains('default') || node.closest('.syv-footer') || node instanceof SVGElement) return null
      const path = elementPath(node, layout)
      if (!path?.length) return null
      // A mixed heading has a direct text run followed by styled children.
      // Edit that run without flattening the child markup or changing slides.md on selection.
      const leading = node.firstChild
      const hasStyledChild = [...node.children].some(child => !child.hasAttribute('data-visual-line-break'))
      const textNode = node.matches('h1.deck-title') && hasStyledChild
        && (leading?.nodeType === Node.ELEMENT_NODE || (leading?.nodeType === Node.TEXT_NODE && leading.textContent?.trim())) ? 0 : undefined
      return { kind: 'html', path, tag: node.tagName.toLowerCase(), ...(textNode !== undefined && { textNode }) }
    }
    // A zero-width character gives a trailing blank line a real caret box in Chromium.
    // It is editor-only and must never enter the saved source or draft text.
    const caretPlaceholder = '\u200b'
    const readText = (node: HTMLElement, target: Target) => {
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
      if (text.includes('\n')) node.setAttribute('data-visual-multiline', '')
      else node.removeAttribute('data-visual-multiline')
      if (target.kind === 'html' && target.textNode !== undefined) {
        while (node.firstChild && (node.firstChild.nodeType === Node.TEXT_NODE
          || (node.firstChild instanceof HTMLElement && node.firstChild.hasAttribute('data-visual-line-break'))))
          node.firstChild.remove()
        node.insertBefore(textFragment(text), node.firstChild)
      } else node.replaceChildren(textFragment(text))
    }
    const draftKey = (no: number, target: Target) => `${no}:${target.kind === 'cover' ? target.field : target.kind === 'overlay' ? `overlay:${target.id}` : target.path.join('.')}`
    const hasChange = (draft: Draft) => (draft.textEditable && draftTextIsDirty(draft.textState)) || draft.delta.x !== 0 || draft.delta.y !== 0 || draft.scale !== draft.scaleBefore || draft.dimensions.x !== draft.dimensionsBefore.x || draft.dimensions.y !== draft.dimensionsBefore.y || draft.width !== draft.widthBefore || draft.rotation !== draft.rotationBefore
    const renderedDimensions = (node: HTMLElement): Position => {
      const values = node.style.scale.trim().split(/\s+/).map(Number)
      return { x: values[0] || 1, y: values[1] || values[0] || 1 }
    }
    const renderedScale = (node: HTMLElement) => renderedDimensions(node).x
    // Computed widths are quantized to CSS subpixels (e.g. 602.67 -> 602.656).
    // Once saved, use the authored editor value for optimistic source checks.
    const savedTextWidth = (node: HTMLElement, target: Target) => target.kind !== 'overlay'
      && (target.kind === 'cover' || node.hasAttribute('data-visual-width'))
      && /^\d+(?:\.\d+)?px$/.test(node.style.width)
      ? Number.parseFloat(node.style.width) : layoutBoxSize(node).x
    // Overlay percentages are relative to Slidev's DOM canvas (often 980px),
    // while the shared editor and the source writer use a 1280×720 slide.
    const overlayPage = (node: HTMLElement) => node.matches('.slide-element[data-visual-id]')
      ? node.closest<HTMLElement>('.slidev-page') : null
    const cssTextWidth = (node: HTMLElement, width: number) => width * (overlayPage(node)?.offsetWidth ?? 1280) / 1280
    const overlayOffset = (node: HTMLElement, offset: Position): Position => {
      const page = overlayPage(node)
      return page ? { x: offset.x * page.offsetWidth / 1280, y: offset.y * page.offsetHeight / 720 } : offset
    }
    const hasAuthoredTextboxWidth = (node: HTMLElement) => node.tagName === 'P'
      && /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(node.dataset.visualId ?? '')
      && node.hasAttribute('data-visual-gap-before') && node.hasAttribute('data-visual-gap-after')
      && node.classList.contains('body-prose') && node.style.position === 'absolute'
      && [node.style.left, node.style.top, node.style.height].every(value => /^\d+(?:\.\d+)?%$/.test(value))
      && /^\d+(?:\.\d+)?%$/.test(node.style.width)
      && /^translate\(-50%,\s*-50%\)$/.test(node.style.transform)
    const canResizeText = (draft: Draft) => !draft.textBox || draft.target.kind === 'cover'
      || !draft.widthOriginal || draft.node.hasAttribute('data-visual-width') || hasAuthoredTextboxWidth(draft.node)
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
      const page = overlayPage(node)
      return {
        x: dimension(style.width, node.offsetWidth, [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth]) * (page?.offsetWidth ? 1280 / page.offsetWidth : 1),
        y: dimension(style.height, node.offsetHeight, [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth]) * (page?.offsetHeight ? 720 / page.offsetHeight : 1),
      }
    }
    const resizePoint = (point: Position, canvas: DOMRect, node: HTMLElement): Position => {
      const slidePosition = slidePoint(point, canvas)
      if (overlayPage(node)) return slidePosition
      const page = node.closest<HTMLElement>('.slidev-page')
      return page ? { x: slidePosition.x * page.offsetWidth / 1280, y: slidePosition.y * page.offsetHeight / 720 } : slidePosition
    }
    const renderedBoxSize = (node: HTMLElement, canvas: DOMRect): Position => {
      const box = layoutBoxSize(node)
      const page = node.closest<HTMLElement>('.slidev-page')
      // Overlay boxes use slide units; HTML boxes use the page's CSS pixels.
      const baseWidth = overlayPage(node) ? 1280 : page?.offsetWidth || 1280
      const baseHeight = overlayPage(node) ? 720 : page?.offsetHeight || 720
      const dimensions = renderedDimensions(node)
      return { x: box.x * dimensions.x * canvas.width / baseWidth, y: box.y * dimensions.y * canvas.height / baseHeight }
    }
    const renderedRotation = (node: HTMLElement) => { const value = node.dataset.visualRotate || node.style.rotate || '0'; return Number.parseFloat(value) || 0 }
    const applyModifierToSelection = (draft?: Draft) => {
      if (!selected.value) return
      const canTransform = draft?.target.kind === 'cover' || draft?.target.kind === 'overlay' || draft?.sourceKind === 'html'
      selected.value.dataset.visualRotateMode = String(modifiers.value.rotate && !!canTransform)
      selected.value.dataset.visualScaleMode = String(modifiers.value.alt && !modifiers.value.rotate && !!canTransform)
    }
    const logicalTextLength = (node: Node): number => {
      if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replaceAll(caretPlaceholder, '').length
      if (node instanceof HTMLElement && node.hasAttribute('data-visual-line-break')) return 1
      return [...node.childNodes].reduce((length, child) => length + logicalTextLength(child), 0)
    }
    const captureCaret = () => {
      const node = selected.value
      const selection = window.getSelection()
      if (!node || !selection?.anchorNode || !node.contains(selection.anchorNode)) return
      const range = document.createRange()
      range.selectNodeContents(node)
      range.setEnd(selection.anchorNode, selection.anchorOffset)
      caretOffset = logicalTextLength(range.cloneContents())
    }
    const restoreCaret = (node: HTMLElement) => {
      let remaining = caretOffset
      const locate = (parent: Node): { node: Node; offset: number } | null => {
        for (const child of parent.childNodes) {
          if (child.nodeType === Node.TEXT_NODE) {
            const length = (child.textContent ?? '').replaceAll(caretPlaceholder, '').length
            if (remaining <= length) return { node: child, offset: remaining }
            remaining -= length
          } else if (child instanceof HTMLElement && child.hasAttribute('data-visual-line-break')) {
            if (remaining === 0) return { node: parent, offset: [...parent.childNodes].indexOf(child) }
            remaining--
          } else {
            const found = locate(child)
            if (found) return found
          }
        }
        return remaining === 0 ? { node: parent, offset: parent.childNodes.length } : null
      }
      const position = locate(node)
      if (!position) return
      const range = document.createRange()
      range.setStart(position.node, position.offset)
      range.collapse(true)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
    }
    const placeCaretAtPoint = (node: HTMLElement, x: number, y: number) => {
      // Caret APIs may report the transparent drag surface instead of the text beneath it.
      const surface = document.querySelector<HTMLElement>('[data-visual-text-drag]')
      const priorPointerEvents = surface?.style.pointerEvents
      if (surface) surface.style.pointerEvents = 'none'
      const documentWithCaret = document as Document & {
        caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
        caretRangeFromPoint?: (x: number, y: number) => Range | null
      }
      let position: ReturnType<NonNullable<typeof documentWithCaret.caretPositionFromPoint>> | null = null
      let range: Range | null = null
      try {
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
      } finally {
        if (surface) surface.style.pointerEvents = priorPointerEvents ?? ''
      }
      if (!range) { restoreCaret(node); return }
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
    }
    const findRenderedNode = (slideNo: number, target: Target): HTMLElement | null => {
      const page = document.querySelector<HTMLElement>(`.slidev-page-${slideNo}`)
      if (!page) return null
      if (target.kind === 'cover') {
        const classes = { title: '.cover-classic-title,.syv-cover-title', chip: '.cover-classic-chip', subtitle: '.cover-classic-sub,.syv-cover-subtitle' }
        return page.querySelector<HTMLElement>(classes[target.field])
      }
      if (target.kind === 'overlay') return [...page.querySelectorAll<HTMLElement>('[data-visual-id]')].find(node => node.dataset.visualId === target.id) ?? null
      let node: Element | null = page.querySelector('.slidev-layout.default')
      for (const index of target.path) node = node?.children[index] ?? null
      return node?.tagName.toLowerCase() === target.tag ? node as HTMLElement : null
    }
    const rebindDrafts = () => {
      if (rebinding || ![...drafts.values()].some(draft => !draft.node.isConnected)) return
      rebinding = true
      try {
        for (const draft of drafts.values()) {
          if (draft.node.isConnected) continue
          const node = findRenderedNode(draft.slideNumber, draft.target)
          if (!node) continue
          const wasSelected = selected.value === draft.node
          const pendingText = draft.textEditable ? draftTextForRender(draft.textState) : draft.textBefore
          const rendered = currentTranslate(node)
          const renderedScaleBefore = renderedScale(node)
          const renderedDimensionsBefore = renderedDimensions(node)
          const pendingDimensions = { ...draft.dimensions }
          const baseline = { x: currentSourceTranslate(draft), y: currentSourceTranslate(draft, 'y') }
          const saving = inFlightMoves.get(draft)
          const position = draft.target.kind === 'overlay'
            ? rebaseOverlayPosition(rendered, draft.sourceOffsetBefore ?? { x: 0, y: 0 }, overlaySourceOffset(node), draft.delta, {
                x: (overlayPage(node)?.offsetWidth ?? 1280) / 1280,
                y: (overlayPage(node)?.offsetHeight ?? 720) / 720,
              })
            : rebaseVisualPosition(rendered, baseline, draft.delta, saving)
          draft.node = node
          if (draft.width !== draft.widthBefore) node.style.width = `${cssTextWidth(node, draft.width)}px`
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
            applyModifierToSelection(draft)
            if (draft.textEditable) {
              if (locked.value) node.removeAttribute('contenteditable')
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
      const overlayText = raw.closest<HTMLElement>('[data-visual-id]')
      if (overlayText && overlayText.closest('.slide-element')) return overlayText
      const insertedImage = raw.closest<HTMLElement>('.slidev-layout.default [data-visual-inserted]')
      if (insertedImage && page?.contains(insertedImage)) return insertedImage
      if (raw.closest('[data-visual-editor]')) return null
      const target = raw.closest<HTMLElement>('.slidev-page *')
      if (!target || !page?.contains(target)) return null
      if (target.closest('a,button,input,select,textarea,[role="button"]')) return null
      const layout = target.closest<HTMLElement>('.slidev-layout.default')
      // Once a parent is selected, its source-backed descendants are individually
      // hoverable and selectable rather than being masked by the heading/parent.
      if (selected.value?.contains(target) && target !== selected.value && identify(target)) return target
      const node = target.closest<HTMLElement>('.cover-classic-title,.cover-classic-chip,.cover-classic-sub')
        ?? target.closest<HTMLElement>('.slidev-layout.default p,.slidev-layout.default h1,.slidev-layout.default h2,.slidev-layout.default h3,.slidev-layout.default h4,.slidev-layout.default h5,.slidev-layout.default h6')
        ?? (target === layout?.firstElementChild ? null : target)
      return node && identify(node) ? node : null
    }
    const targetAtPoint = (x: number, y: number): Element | null => {
      const surface = document.querySelector<HTMLElement>('[data-visual-text-drag]')
      if (!surface || getComputedStyle(surface).pointerEvents === 'none') return document.elementFromPoint(x, y)
      const prior = surface.style.pointerEvents
      surface.style.pointerEvents = 'none'
      try { return document.elementFromPoint(x, y) }
      finally { surface.style.pointerEvents = prior }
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
      before?.removeAttribute('data-visual-readonly')
      if (!selected.value) notice.value = ''
    })
    const scheduleSync = (delay = 650) => {
      if (debounce !== undefined) clearTimeout(debounce)
      debounce = window.setTimeout(() => { debounce = undefined; void sync() }, delay)
    }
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
    const choose = (node: HTMLElement) => {
      if (locked.value) return
      const target = identify(node)
      if (!target) return
      if (selected.value === node) {
        const draft = drafts.get(draftKey(slideNumber(), target))
        if (draft?.textEditable && !draft.node.isContentEditable && !refused(draft)) {
          unlockShortcuts = lockShortcuts()
          startTextEditing(draft, lastPointer)
        }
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
        const textCandidate = (target.kind === 'overlay' && node.dataset.visualElementType !== 'image') || (target.kind === 'html' && target.textNode !== undefined) || (![...node.children].some(child => !child.hasAttribute('data-visual-line-break')) && !['IMG', 'INPUT', 'VIDEO', 'IFRAME', 'BR'].includes(node.tagName))
        // Frontmatter-backed cover fields are always saved; HTML text waits for its source check below.
        draft = { node, slideNumber: no, target, textBefore: readText(node, target), textEditable: (target.kind === 'overlay' && node.dataset.visualElementType !== 'image') || (target.kind === 'cover' && textCandidate), textCandidate, widthBefore: savedTextWidth(node, target), width: savedTextWidth(node, target), widthInitial: Number(node.getAttribute('data-visual-width')) || savedTextWidth(node, target), widthOriginal: node.style.width, textState: createDraftTextState(readText(node, target)), htmlBefore: node.innerHTML, styleBefore: node.getAttribute('style'), editableBefore: node.getAttribute('contenteditable'), delta: { x: 0, y: 0 }, scaleBefore: renderedScale(node), scale: renderedScale(node), dimensionsBefore: renderedDimensions(node), dimensions: renderedDimensions(node), rotationBefore: renderedRotation(node), rotation: renderedRotation(node), ...(target.kind === 'overlay' && { sourceKind: 'overlay', sourceOffsetBefore: overlaySourceOffset(node) }) }
        draft.textBox = target.kind === 'cover' || (target.kind === 'overlay' && node.dataset.visualElementType !== 'image') || (textCandidate && !!readText(node, target).trim())
        drafts.set(key, draft)
        const owner = target.kind === 'html' ? classifyOwner(renderOwnerFile(node)) : undefined
        if (owner?.kind === 'component') draft.sourceKind = 'component'
        else if (target.kind === 'html') {
          void receiptFor(no, target.path, node).then(({ receipt }) => {
            draft!.sourceKind = receipt.kind
            draft!.textBox = receipt.kind === 'html' && !!draft!.textBox
            if (receipt.kind === 'html') draft!.sourcePath = receipt.path
            if (selected.value === draft!.node) applyModifierToSelection(draft!)
            geometryVersion.value++
            if (receipt.kind === 'html') {
              draft!.textEditable = draft!.textCandidate
              if (hasChange(draft!) && !dragging) scheduleSync(0)
            } else {
              if (dragging?.draft === draft) { dragging = undefined; restoreUserSelect() }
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
            if (dragging?.draft === draft) { dragging = undefined; restoreUserSelect() }
            if (hasChange(draft!)) {
              failedDrafts.add(draft!)
              failed.value = true
              status.value = 'Kunne ikke bekræfte elementets kilde. Ændringen er beholdt her; kopiér den før du kasserer den.'
            }
            lockAsReadOnly(draft!, lockedMessage('unknown-source'))
          })
        }
      }
      selected.value = node
      node.setAttribute('data-visual-selected', 'true')
      applyModifierToSelection(draft)
      unlockShortcuts?.()
      unlockShortcuts = undefined
      if (refused(draft)) {
        lockAsReadOnly(draft, draft.sourceKind === 'component' ? lockedMessage(classifyOwner(renderOwnerFile(node))) : lockedMessage(draft.sourceKind === 'markdown' ? 'markdown' : 'unknown-source'))
      } else if (draft.textEditable || draft.textCandidate) {
        // Selection is the first click; text editing begins only on a subsequent click.
        // Keep navigation shortcuts suppressed while an asynchronous source check runs.
        unlockShortcuts = lockShortcuts()
      }
      status.value = 'Klik igen for at skrive; Delete/Backspace sletter det valgte element. Shift-træk markerer tekst.'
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
        && (justSelectedOnPointerDown.contains(target) || !!target.closest('[data-visual-text-drag]'))
      justSelectedOnPointerDown = null
      if (firstClick) { event.preventDefault(); event.stopPropagation(); return }
      if (target.closest('[data-visual-text-drag]') && selected.value) {
        const underSurface = targetAtPoint(event.clientX, event.clientY)
        const nested = underSurface ? resolveEditableTarget(underSurface) : null
        if (nested && nested !== selected.value) {
          event.preventDefault(); event.stopPropagation(); choose(nested)
          return
        }
        event.preventDefault(); event.stopPropagation()
        const node = selected.value
        if (!node.isContentEditable) { choose(node); return }
        if (event.detail >= 3 && !event.shiftKey) {
          const selection = window.getSelection()
          const range = document.createRange()
          range.selectNodeContents(node)
          selection?.removeAllRanges(); selection?.addRange(range)
        } else {
          node.focus()
          placeCaretAtPoint(node, event.clientX, event.clientY)
        }
        captureCaret()
        return
      }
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
      let draft = [...drafts.values()].find(item => item.node === node)
      // HMR may replace the editable before the scheduled rebind; accept input on
      // that replacement immediately so the live DOM is never the sole copy.
      if (!draft) {
        const target = identify(node)
        if (!target) return
        draft = drafts.get(draftKey(slideNumber(), target))
      }
      if (!draft || !draft.textEditable) return
      recordDraftText(draft.textState, readText(node, draft.target))
      failedDrafts.delete(draft)
      if (selected.value !== node && selected.value === draft.node) {
        selected.value = node
        draft.node = node
        node.setAttribute('data-visual-selected', 'true')
        applyModifierToSelection(draft)
        enableTextEditing(node, onEditableKeyDown)
      }
      captureCaret()
      updateDirty()
      failed.value = failedDrafts.size > 0
      if (!failed.value) status.value = 'Gemmer automatisk…'
      scheduleSync()
    }
    const onHoverPointerMove = (event: PointerEvent) => {
      if (locked.value || dragging) return
      const raw = (event.target as Element).closest?.('[data-visual-text-drag]')
        ? targetAtPoint(event.clientX, event.clientY) : event.target as Element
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
      const textDragSurface = raw.closest<HTMLElement>('[data-visual-text-drag]')
      const handle = raw.closest<HTMLElement>('[data-visual-handle]')
      const moveBorder = raw.closest<HTMLElement>('[data-visual-move-border]')
      const rotateModifier = event.ctrlKey || event.metaKey
      const modifiedRightClick = event.button === 2 && rotateModifier && !!selected.value?.contains(raw)
      if ((event.button !== 0 && !modifiedRightClick) || event.isPrimary === false) return
      if (handle && selected.value && event.altKey && !rotateModifier) {
        const node = selected.value
        const draft = [...drafts.values()].find(item => item.node === node)
        if (!draft || draft.target.kind === 'html' && draft.sourceKind !== 'html' || !canResizeText(draft)) return
        const rect = node.getBoundingClientRect()
        const canvas = slide()?.getBoundingClientRect()
        if (!canvas) return
        const mode = draft.textBox ? 'resize-width' : 'resize'
        const handleName = handle.dataset.visualHandle ?? 'se'
        // Overlay boxes use slide units; HTML boxes use CSS pixels. Keep both
        // the fixed anchor and pointer coordinates in the box's own space.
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
      if (moveBorder && selected.value && !event.altKey && !rotateModifier) {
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
      if ((moveBorder || textDragSurface) && selected.value && (event.altKey || rotateModifier)) {
        const node = selected.value
        const draft = [...drafts.values()].find(item => item.node === node)
        if (!draft || refused(draft)) return
        const rect = node.getBoundingClientRect()
        const canvas = slide()?.getBoundingClientRect()
        if (!canvas) return
        const center = slidePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, canvas)
        const initial = currentTranslate(node)
        dragging = { draft, startX: event.clientX, startY: event.clientY, x: initial.x, y: initial.y, pointerId: event.pointerId, moved: false, delta: { ...draft.delta }, mode: 'rotate', startScale: draft.scale, dimensions: { ...draft.dimensions }, startRotation: draft.rotation, center, handle: '', width: rect.width * 1280 / canvas.width, height: rect.height * 720 / canvas.height, angle: draft.rotation }
        if (textDragSurface) try { textDragSurface.setPointerCapture(event.pointerId) } catch {}
        event.preventDefault(); event.stopPropagation()
        return
      }
      if (textDragSurface && selected.value && !event.shiftKey && !event.altKey && !rotateModifier) {
        const node = selected.value
        const draft = [...drafts.values()].find(item => item.node === node)
        if (!draft || !draft.textEditable || refused(draft)) return
        const rect = node.getBoundingClientRect()
        const canvas = slide()?.getBoundingClientRect()
        if (!canvas) return
        const center = slidePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, canvas)
        const initial = currentTranslate(node)
        dragging = { draft, startX: event.clientX, startY: event.clientY, x: initial.x, y: initial.y, pointerId: event.pointerId, moved: false, delta: { ...draft.delta }, mode: 'move', startScale: draft.scale, dimensions: { ...draft.dimensions }, startRotation: draft.rotation, center, handle: '', width: rect.width * 1280 / canvas.width, height: rect.height * 720 / canvas.height, angle: draft.rotation, caretOnRelease: true }
        try { textDragSurface.setPointerCapture(event.pointerId) } catch {}
        event.preventDefault(); event.stopPropagation()
        return
      }
      const node = resolveEditableTarget(raw)
      if (!node) {
        const page = slide()
        if (selected.value && page?.contains(raw) && !raw.closest('[data-visual-editor]')) {
          event.preventDefault(); event.stopPropagation(); deselectPreservingDrafts()
        } else { unlockShortcuts?.(); unlockShortcuts = undefined }
        return
      }
      const insideSelected = selected.value?.contains(node)
      const wasSelected = selected.value === node
      choose(node)
      if (!wasSelected) justSelectedOnPointerDown = node
      const target = identify(node)
      if (!target) return
      const draft = drafts.get(draftKey(slideNumber(), target))
      if (!draft || refused(draft)) return
      // Shift-drag on an already selected editable text component remains a native
      // text-selection gesture; ordinary drag is reserved for moving its box.
      if (wasSelected && draft.textEditable && event.shiftKey) return
      const initial = currentTranslate(node)
      const rect = node.getBoundingClientRect()
      const canvas = slide()?.getBoundingClientRect()
      if (!canvas) return
      const center = slidePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, canvas)
      const mode = wasSelected && (rotateModifier || event.altKey) ? 'rotate' : 'move'
      const caretOnRelease = wasSelected && draft.textEditable && mode === 'move' && !event.shiftKey
      dragging = { draft, startX: event.clientX, startY: event.clientY, x: initial.x, y: initial.y, pointerId: event.pointerId, moved: false, delta: { ...draft.delta }, mode, startScale: draft.scale, dimensions: { ...draft.dimensions }, startRotation: draft.rotation, center, handle: '', width: rect.width * 1280 / canvas.width, height: rect.height * 720 / canvas.height, angle: draft.rotation, caretOnRelease }
      if (mode === 'rotate' || event.altKey) { event.preventDefault(); event.stopPropagation() }
      else if (node instanceof HTMLImageElement) event.preventDefault()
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
      const onDragSurface = (event.target as Element).closest?.('[data-visual-text-drag]')
      if (event.shiftKey || event.detail > 2 || (!onDragSurface && !node?.contains(event.target as Node)) || !node?.isContentEditable) return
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
        const offset = overlayOffset(draft.node, { x: dx * 1280 / canvas.width, y: dy * 720 / canvas.height })
        const x = offset.x, y = offset.y
        draft.node.style.translate = `${Math.round((dragging.x + x) * 100) / 100}px ${Math.round((dragging.y + y) * 100) / 100}px`
        draft.delta = { x: Math.round((dragging.delta.x + dx * 1280 / canvas.width) * 100) / 100, y: Math.round((dragging.delta.y + dy * 720 / canvas.height) * 100) / 100 }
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
        const logicalCorrection = draft.target.kind === 'overlay'
          ? correction
          : { x: correction.x * (draft.node.closest<HTMLElement>('.slidev-page')?.offsetWidth ?? 1280) / 1280,
              y: correction.y * (draft.node.closest<HTMLElement>('.slidev-page')?.offsetHeight ?? 720) / 720 }
        const cssCorrection = overlayOffset(draft.node, logicalCorrection)
        draft.node.style.translate = `${Math.round((dragging.x + cssCorrection.x) * 100) / 100}px ${Math.round((dragging.y + cssCorrection.y) * 100) / 100}px`
        draft.delta = { x: Math.round((dragging.delta.x + logicalCorrection.x) * 100) / 100, y: Math.round((dragging.delta.y + logicalCorrection.y) * 100) / 100 }
      } else if (dragging.mode === 'resize-width') {
        const point = resizePoint({ x: event.clientX, y: event.clientY }, canvas, draft.node)
        const start = resizePoint({ x: dragging.startX, y: dragging.startY }, canvas, draft.node)
        const width = Math.min(1280, resizedWidth(start, point, dragging.width, dragging.handle, dragging.angle) / dragging.dimensions.x)
        draft.width = width
        // Reflow can also move a box through its parent's alignment. Measure
        // the actual opposite handle after layout, not just the width delta.
        draft.node.style.translate = `${dragging.x}px ${dragging.y}px`
        draft.node.style.width = `${cssTextWidth(draft.node, width)}px`
        const rect = draft.node.getBoundingClientRect()
        const box = layoutBoxSize(draft.node)
        const center = resizePoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, canvas, draft.node)
        const opposite = ({ nw: 'se', ne: 'sw', e: 'w', se: 'nw', sw: 'ne', w: 'e' } as Record<string, string>)[dragging.handle]
        const fixed = rotatedHandlePoint(center, box.x * dragging.dimensions.x, box.y * dragging.dimensions.y, dragging.angle, opposite)
        // The overlay's percentage-width parent re-centers after source sync;
        // compensate for that future half-width shift as well as the live box.
        const sourceReflow = draft.target.kind === 'overlay' ? (width - dragging.width / dragging.dimensions.x) / 2 : 0
        const logicalOffset = { x: Math.round((dragging.center.x - fixed.x + sourceReflow) * 100) / 100, y: Math.round((dragging.center.y - fixed.y) * 100) / 100 }
        const offset = overlayOffset(draft.node, logicalOffset)
        draft.node.style.translate = `${Math.round((dragging.x + offset.x) * 100) / 100}px ${Math.round((dragging.y + offset.y) * 100) / 100}px`
        draft.delta = { x: Math.round((dragging.delta.x + logicalOffset.x) * 100) / 100, y: Math.round((dragging.delta.y + logicalOffset.y) * 100) / 100 }
      } else {
        const point = resizePoint({ x: event.clientX, y: event.clientY }, canvas, draft.node)
        const nextDimensions = resizedDimensions(
          resizePoint({ x: dragging.startX, y: dragging.startY }, canvas, draft.node), point,
          dragging.width, dragging.height, dragging.dimensions, dragging.handle, dragging.angle,
        )
        draft.dimensions = nextDimensions
        draft.scale = nextDimensions.x
        draft.node.style.scale = `${nextDimensions.x} ${nextDimensions.y}`
        const nextWidth = dragging.width * nextDimensions.x / dragging.dimensions.x
        const nextHeight = dragging.height * nextDimensions.y / dragging.dimensions.y
        const logicalOffset = anchoredResizeDimensions(dragging.width, dragging.height, nextWidth, nextHeight, dragging.handle, dragging.angle)
        // translate(-50%, -50%) is applied to the scaled box. Its changing
        // half-size shifts the box regardless of which handle was dragged.
        if (/translate\s*\(\s*-50%\s*,\s*-50%\s*\)/i.test(draft.node.style.transform)) {
          const centerShift = centeredResizeCompensation(dragging.width, dragging.height, nextWidth, nextHeight, dragging.angle)
          logicalOffset.x += centerShift.x
          logicalOffset.y += centerShift.y
        }
        const offset = overlayOffset(draft.node, logicalOffset)
        draft.node.style.translate = `${Math.round((dragging.x + offset.x) * 100) / 100}px ${Math.round((dragging.y + offset.y) * 100) / 100}px`
        draft.delta = { x: Math.round((dragging.delta.x + logicalOffset.x) * 100) / 100, y: Math.round((dragging.delta.y + logicalOffset.y) * 100) / 100 }
      }
      updateDirty()
      geometryVersion.value++
    }
    const currentSourceTranslate = (draft: Draft, axis: 'x' | 'y' = 'x') => visualTranslate(draft.styleBefore ?? '')[axis]
    const onPointerUp = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== dragging.pointerId) return
      const capturedSurface = document.querySelector<HTMLElement>('[data-visual-text-drag]')
      if (capturedSurface?.hasPointerCapture(event.pointerId)) capturedSurface.releasePointerCapture(event.pointerId)
      const didMove = dragging.moved
      const movedDraft = dragging.draft
      const caretOnRelease = dragging.caretOnRelease
      if (didMove) {
        failedDrafts.delete(dragging.draft)
        suppressDragClick = true
        window.setTimeout(() => { suppressDragClick = false }, 0)
      }
      dragging = undefined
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
      if (didMove && dirty.value) { status.value = 'Gemmer flytning…'; scheduleSync(0) }
    }
    const onPointerCancel = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== dragging.pointerId) return
      const capturedSurface = document.querySelector<HTMLElement>('[data-visual-text-drag]')
      if (capturedSurface?.hasPointerCapture(event.pointerId)) capturedSurface.releasePointerCapture(event.pointerId)
      dragging.draft.node.style.translate = `${dragging.x}px ${dragging.y}px`
      restoreUserSelect()
      dragging.draft.delta = dragging.delta
      dragging.draft.scale = dragging.startScale; dragging.draft.dimensions = { ...dragging.dimensions }; dragging.draft.node.style.scale = `${dragging.dimensions.x} ${dragging.dimensions.y}`
      if (dragging.mode === 'resize-width') {
        dragging.draft.width = dragging.startWidth!
        dragging.draft.node.style.width = dragging.startInlineWidth!
      }
      dragging.draft.rotation = dragging.startRotation; dragging.draft.node.style.rotate = dragging.startRotation ? `${dragging.startRotation}deg` : ''; dragging.draft.node.dataset.visualRotate = String(dragging.startRotation)
      dragging = undefined
      updateDirty()
      if (dirty.value) scheduleSync(0)
    }
    const onDragStart = (event: DragEvent) => {
      if (dragging || event.altKey || event.ctrlKey || event.metaKey) event.preventDefault()
    }
    const loadRevision = async () => {
      const response = await fetch('/__pi_visual_edit/state')
      if (!response.ok) throw new Error('Kunne ikke hente deck-versionen')
      sourceRevision = (await response.json()).revision
    }
    const sync = (): Promise<void> => {
      if (syncPromise) return syncPromise
      // Never snapshot a partial movement: a pending typing debounce may fire
      // while the pointer is still down. Release/cancel schedules any dirty text.
      if (dragging || composing || !dirty.value) return Promise.resolve()
      // Isolate each target: a stale text draft must not reject an unrelated drag.
      const candidates = [...drafts.values()].filter(draft => hasChange(draft) && !failedDrafts.has(draft))
      const current = candidates.find(draft => draft.node === selected.value) ?? candidates[0]
      const snapshots = current ? [current].map(draft => ({
        draft, textAfter: draft.textEditable ? draft.textState.latest : draft.textBefore,
        delta: { ...draft.delta }, textBefore: draft.textBefore,
        styleAtSend: draft.node.getAttribute('style'), scale: draft.scale, dimensions: { ...draft.dimensions }, width: draft.width, rotation: draft.rotation,
      })) : []
      if (!snapshots.length || snapshots[0].draft.target.kind === 'html' && snapshots[0].draft.sourceKind !== 'html') return Promise.resolve()
      for (const snapshot of snapshots) inFlightMoves.set(snapshot.draft, snapshot.delta)
      const changes = snapshots.map(({ draft, textBefore, textAfter, delta }) => ({
        slideNumber: draft.slideNumber,
        target: draft.target.kind === 'html' && draft.sourcePath
          ? { ...draft.target, path: draft.sourcePath } : draft.target,
        textBefore, textAfter, delta,
        ...((draft.dimensions.x !== draft.dimensionsBefore.x || draft.dimensions.y !== draft.dimensionsBefore.y)
          && { dimensions: { before: { ...draft.dimensionsBefore }, after: { ...draft.dimensions } } }),
        ...(draft.width !== draft.widthBefore && { width: { before: draft.widthBefore, after: draft.width } }),
        ...(draft.rotation !== draft.rotationBefore && { rotation: { before: draft.rotationBefore, after: draft.rotation } }),
      }))
      syncing.value = true
      failed.value = failedDrafts.size > 0
      if (!failed.value) status.value = 'Gemmer…'
      syncPromise = (async () => {
        try {
          sourceRevision = await revisionForVisualChanges(changes, sourceRevision, async () => {
            await loadRevision()
            return sourceRevision
          })
          if (!sourceRevision) await loadRevision()
          const response = await fetch('/__pi_visual_edit/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ revision: sourceRevision, changes }) })
          const result = await response.json()
          if (!response.ok) throw new Error(result.error ?? 'Synkronisering fejlede')
          sourceRevision = result.revision
          history.record(changes)
          historyVersion.value++
          for (const snapshot of snapshots) {
            const { draft, textAfter, delta, styleAtSend, scale, dimensions, width, rotation } = snapshot
            if (drafts.get(draftKey(draft.slideNumber, draft.target)) !== draft) continue
            draft.textBefore = textAfter
            acknowledgeDraftText(draft.textState, textAfter)
            if (draft.textEditable) {
              const escaped = document.createElement('span')
              escaped.textContent = textAfter
              draft.htmlBefore = escaped.innerHTML
            }
            draft.styleBefore = styleAtSend
            draft.scaleBefore = scale
            draft.dimensionsBefore = dimensions
            draft.widthBefore = width
            draft.rotationBefore = rotation
            if (draft.target.kind === 'overlay') draft.sourceOffsetBefore = {
              x: (draft.sourceOffsetBefore?.x ?? 0) + delta.x,
              y: (draft.sourceOffsetBefore?.y ?? 0) + delta.y,
            }
            draft.delta = { x: draft.delta.x - delta.x, y: draft.delta.y - delta.y }
          }
          rebindDrafts()
          updateDirty()
          if (!failedDrafts.size) status.value = dirty.value ? 'Nyere ændringer gemmes…' : 'Synkroniseret.'
        } catch (error) {
          for (const snapshot of snapshots) failedDrafts.add(snapshot.draft)
          failed.value = true
          const message = error instanceof Error ? error.message : String(error)
          status.value = message === 'Cover text changed'
            ? 'Den viste tekst og Markdown stemmer ikke længere overens. Intet blev overskrevet. Ændringerne er beholdt her; kopiér dem før genindlæsning.'
            : `Kunne ikke gemme: ${message.replace(/\.$/, '')}. Ændringerne er beholdt her; kopiér dem før genindlæsning.`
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
      if (dirty.value && !failed.value) await sync()
      if (locked.value || syncing.value || dirty.value || failed.value) return
      const entry = (direction === 'undo' ? history.undo : history.redo).at(-1)
      if (!entry) return
      if (entry.deletion) {
        syncing.value = true
        try {
          await loadRevision()
          const op = entry.deletion
          if (op.deleted) {
            await postStructure({ action: 'restore', slideNumber: op.slideNumber, token: op.token })
            op.deleted = false
          } else {
            const result = await postStructure({ action: 'delete', slideNumber: op.slideNumber, ...op.target })
            if (!result.deletionToken) throw new Error('Deletion receipt is unavailable')
            op.token = result.deletionToken
            op.deleted = true
          }
          clearSelection()
          history.step(direction); historyVersion.value++
          status.value = direction === 'undo' ? 'Elementet er gendannet.' : 'Elementet er slettet igen.'
        } catch (error) { failed.value = true; status.value = `Kunne ikke ${direction === 'undo' ? 'fortryde' : 'gendanne'}: ${error instanceof Error ? error.message : String(error)}` }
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
            await postStructure({ action: 'remove', slideNumber: op.slideNumber, identity: op.identity, path: current.receipt.path, tag: current.receipt.tag, hash: current.receipt.hash })
            op.action = 'remove'  // Preserve the original source receipt for redo.
          } else {
            if (op.author) {
              await postStructure({ ...op.author, identity: op.identity })
              op.action = 'author'
            } else {
              if (!op.receipt) throw new Error('Component receipt is unavailable')
              await postStructure({ action: 'insert', slideNumber: op.slideNumber, source: op.receipt, parentPath: op.parentPath ?? [], index: op.index ?? 0, identity: op.identity })
              op.action = 'insert'
            }
          }
          clearSelection()
          history.step(direction); historyVersion.value++
          status.value = direction === 'undo' ? 'Ændringen er fortrudt.' : 'Ændringen er gendannet.'
          if (op.action === 'insert' || op.action === 'author') await waitForIdentity(op.identity, op.slideNumber)
        } catch (error) { failed.value = true; status.value = `Kunne ikke ${direction === 'undo' ? 'fortryde' : 'gendanne'}: ${error instanceof Error ? error.message : String(error)}` }
        finally { syncing.value = false }
        return
      }
      const changes: VisualChange[] = direction === 'undo' ? entry.backward : entry.forward
      const renderedBefore = changes.map(change => {
        const draft = [...drafts.values()].find(item => item.slideNumber === change.slideNumber
          && JSON.stringify(item.target.kind === 'html' && item.sourcePath
            ? { ...item.target, path: item.sourcePath } : item.target) === JSON.stringify(change.target))
        const node = draft?.node ?? findRenderedNode(change.slideNumber, change.target)
        return { draft, node, position: node ? currentTranslate(node) : null }
      })
      syncing.value = true
      try {
        sourceRevision = await revisionForVisualChanges(changes, sourceRevision, async () => {
          await loadRevision()
          return sourceRevision
        })
        const response = await fetch('/__pi_visual_edit/sync', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ revision: sourceRevision, changes }),
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error ?? 'Kunne ikke fortryde ændringen')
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
              ? (node.getAttribute('data-visual-width-source') ?? '') : `${cssTextWidth(node, change.width.after)}px`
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
        status.value = direction === 'undo' ? 'Ændringen er fortrudt.' : 'Ændringen er gendannet.'
      } catch (error) {
        failed.value = true
        status.value = `Kunne ikke ${direction === 'undo' ? 'fortryde' : 'gendanne'}: ${error instanceof Error ? error.message : String(error)}. Ingen ændringer blev overskrevet.`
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
      const signature = (node: HTMLElement) => node.tagName.toLowerCase() === expected?.tagName.toLowerCase()
        && (node.getAttribute('class') ?? '') === (expected?.getAttribute('class') ?? '')
        && (node.textContent ?? '').replace(/\s+/g, ' ').trim() === (expected?.textContent ?? '').replace(/\s+/g, ' ').trim()
      const rendered = expected ? [...document.querySelectorAll<HTMLElement>(`.slidev-page-${slideNo} .slidev-layout.default *`)].filter(signature) : []
      const occurrence = expected ? rendered.indexOf(expected) : -1
      const identity = expected?.getAttribute('data-visual-id')
      const hints = expected ? `&tag=${encodeURIComponent(expected.tagName.toLowerCase())}&className=${encodeURIComponent(expected.getAttribute('class') ?? '')}&text=${encodeURIComponent((expected.textContent ?? '').replace(/\s+/g, ' ').trim())}${identity ? `&identity=${encodeURIComponent(identity)}` : `&occurrence=${occurrence}&candidateCount=${rendered.length}`}` : ''
      const response = await fetch(`/__pi_visual_edit/receipt?slideNumber=${slideNo}&path=${path.join(',')}${hints}`)
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Kunne ikke hente komponenten')
      const source = result.receipt
      if (expected && source.kind === 'html' && (source.tag !== expected.tagName.toLowerCase()
        || source.className !== (expected.getAttribute('class') ?? '')
        || source.text !== (expected.textContent ?? '').replace(/\s+/g, ' ').trim()))
        throw new Error('This component is no longer source-backed')
      return { revision: result.revision, receipt: source }
    }
    const postStructure = async (change: Record<string, unknown>) => {
      if (!sourceRevision) await loadRevision()
      const response = await fetch('/__pi_visual_edit/structure', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ revision: sourceRevision, change }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Structural change failed')
      sourceRevision = result.revision
      return result
    }
    const deleteSelected = async (imageId?: string) => {
      if (locked.value || structuring || failed.value || composing || dragging) return
      const slideNo = slideNumber()
      const node = selected.value
      const target = imageId ? { kind: 'overlay' as const, id: imageId } : node && identify(node)
      if (!target || target.kind === 'cover' || !imageId && (!node?.isConnected || node?.isContentEditable)) return
      if (imageId && (!node?.isConnected || identify(node)?.kind !== 'overlay' || identify(node)?.id !== imageId)) return
      const draft = node && [...drafts.values()].find(item => item.node === node)
      if (target.kind === 'html' && draft?.sourceKind && draft.sourceKind !== 'html') return
      structuring = true
      try {
        if (!(await flushDrafts()) || locked.value || slideNo !== slideNumber()) return
        await loadRevision()
        let deletion: { id: string } | { path: number[]; tag: string; hash: string }
        if (target.kind === 'overlay') deletion = { id: target.id }
        else {
          const path = selectedHtmlPath()
          if (!path || !node) return
          const checked = await receiptFor(slideNo, path, node)
          if (checked.receipt.kind !== 'html') { status.value = 'Dette element er ikke skrevet som HTML på sliden.'; return }
          sourceRevision = checked.revision
          deletion = { path: checked.receipt.path, tag: checked.receipt.tag, hash: checked.receipt.hash }
        }
        syncing.value = true
        const result = await postStructure({ action: 'delete', slideNumber: slideNo, ...deletion })
        if (!result.deletionToken) throw new Error('Deletion receipt is unavailable')
        history.recordDeletion({ slideNumber: slideNo, target: deletion, token: result.deletionToken, deleted: true })
        historyVersion.value++
        clearSelection()
        status.value = 'Elementet er slettet. Fortryd for at gendanne det.'
      } catch (error) { failed.value = true; status.value = `Kunne ikke slette elementet: ${error instanceof Error ? error.message : String(error)}` }
      finally { syncing.value = false; structuring = false }
    }
    const waitForIdentity = async (identity: string, slideNo = slideNumber()) => {
      for (let i = 0; i < 40; i++) {
        const node = document.querySelector<HTMLElement>(`.slidev-page-${slideNo} [data-visual-id="${identity}"]`)
        if (node) { if (slideNo === slideNumber()) choose(node); return }
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }
    type InsertElementDetail = Omit<Extract<StructureChange, { action: 'author' }>, 'action' | 'identity'> & {
      resolve: () => void
      reject: (error: Error) => void
    }
    const onInsertElement = (event: Event) => {
      const request = event as CustomEvent<InsertElementDetail>
      if (!request.detail) return
      event.preventDefault()
      const { resolve, reject, ...placement } = request.detail
      void (async () => {
        if (locked.value || structuring || failed.value || composing || dragging || syncing.value && !syncPromise)
          throw new Error('The visual editor is busy or locked')
        if (placement.slideNumber !== slideNumber() || !slide()?.querySelector('.slidev-layout.default'))
          throw new Error('Elements can only be added to editable HTML slides')
        structuring = true
        try {
          if (!(await flushDrafts()) || locked.value || placement.slideNumber !== slideNumber())
            throw new Error('The visual editor is busy or locked')
          await loadRevision()
          syncing.value = true
          const identity = crypto.randomUUID()
          const author = { action: 'author' as const, ...placement, identity }
          await postStructure(author)
          history.recordStructure({ action: 'author', slideNumber: placement.slideNumber, identity, author })
          historyVersion.value++
          clearSelection()
          await waitForIdentity(identity, placement.slideNumber)
          status.value = 'Elementet er indsat. Fortryd for at fjerne det.'
        } finally { syncing.value = false; structuring = false }
      })().then(resolve, reject)
    }
    const flushDrafts = async () => {
      if (dragging || composing || failed.value || (syncing.value && !syncPromise)) return false
      for (let i = 0; i < 3 && (syncPromise || dirty.value); i++) await sync()
      return !syncPromise && !dirty.value && !failed.value
    }
    const copyComponent = () => {
      if (locked.value) return
      const path = selectedHtmlPath() ?? []
      if (!selected.value || !identify(selected.value) || structuring || failed.value || composing || dragging) return
      const sourceSlide = slideNumber()
      const sourceNode = selected.value ?? undefined
      clipboardReceipt = undefined
      clipboardToken = `syv-component:${crypto.randomUUID()}`
      const request = (async () => {
        try {
          if (!(await flushDrafts())) return
          clipboardReceipt = await receiptFor(sourceSlide, path, sourceNode)
          clipboardVersion.value++
          status.value = 'Komponent kopieret.'
        } catch (error) { failed.value = true; status.value = `Kunne ikke kopiere: ${error instanceof Error ? error.message : String(error)}` }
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
        status.value = 'Komponent indsat.'
        await waitForIdentity(id)
      } catch (error) { failed.value = true; status.value = `Kunne ikke indsætte: ${error instanceof Error ? error.message : String(error)}` }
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
      }
      selected.value = null
      unlockShortcuts?.()
      unlockShortcuts = undefined
      drafts.clear(); failedDrafts.clear(); updateDirty()
      failed.value = false
      status.value = 'Ikke-synkroniserede ændringer kasseret.'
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
    const onContextMenu = (event: MouseEvent) => {
      if (!selected.value || !(event.target instanceof Element)) return
      const onTransformSurface = !!event.target.closest('[data-visual-handle], [data-visual-move-border], [data-visual-text-drag]')
      if ((event.altKey || event.ctrlKey || event.metaKey || dragging?.mode === 'rotate')
        && (selected.value.contains(event.target) || onTransformSurface)) {
        event.preventDefault(); event.stopPropagation()
      }
    }
    const onModifierChange = (event: KeyboardEvent) => {
      modifiers.value = { alt: event.altKey, rotate: event.ctrlKey || event.metaKey, shift: event.shiftKey }
      applyModifierToSelection([...drafts.values()].find(item => item.node === selected.value))
    }
    const clearModifier = () => {
      modifiers.value = { alt: false, rotate: false, shift: false }
      if (selected.value) { delete selected.value.dataset.visualRotateMode; delete selected.value.dataset.visualScaleMode }
    }
    document.addEventListener('contextmenu', onContextMenu, true)
    document.addEventListener('keydown', onModifierChange, true)
    document.addEventListener('keyup', onModifierChange, true)
    window.addEventListener('blur', clearModifier)
    const onCompositionStart = () => { composing = true }
    const onCompositionEnd = () => { composing = false; if (dirty.value) scheduleSync() }
    const onBlur = (event: FocusEvent) => {
      if (event.target !== selected.value) return
      if (dirty.value) scheduleSync()
      // HMR detaches the focused node with no new focus target; do not unlock then.
      if (event.relatedTarget && event.relatedTarget !== document.body) {
        unlockShortcuts?.()
        unlockShortcuts = undefined
      }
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
      if (event.key === 'Tab' && event.target === selected.value) {
        unlockShortcuts?.()
        unlockShortcuts = undefined
      }
      if (['Backspace', 'Delete'].includes(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && !composing && selected.value && !selected.value.isContentEditable) {
        const target = event.target
        if (!(target instanceof Node) || (target !== document.body && !selected.value.contains(target))) return
        if (target instanceof Element && target.closest('input,textarea,[contenteditable],.slide-element:not([data-visual-id])')) return
        if (identify(selected.value)?.kind === 'cover') return
        event.preventDefault(); event.stopPropagation()
        void deleteSelected()
        return
      }
      if (!(event.ctrlKey || event.metaKey) || event.altKey || composing) return
      const key = event.key.toLowerCase()
      const selection = window.getSelection()
      const textRange = !!selection && !selection.isCollapsed && !!selection.toString()
      if (key === 'c' && textRange) { clipboardReceipt = undefined; clipboardToken = undefined; clipboardVersion.value++; return }
      if ((key === 'd' || key === 'c' && !textRange) && selected.value && identify(selected.value)?.kind === 'overlay') {
        event.preventDefault(); event.stopPropagation()
        status.value = 'Tekstfelter kan ikke kopieres eller duplikeres som komponenter.'
        return
      }
      if (key === 'c' && selected.value && identify(selected.value) && !textRange) {
        event.stopPropagation()
        if (copyComponent()) {
          copyingComponent = true
          setTimeout(() => { copyingComponent = false }, 100)
        }
        return
      }
      if (key === 'd' && selected.value && identify(selected.value)) { event.preventDefault(); event.stopPropagation(); void insertComponent(true); return }
      const direction = key === 'z' ? (event.shiftKey ? 'redo' : 'undo') : key === 'y' ? 'redo' : null
      if (!direction || (direction === 'undo' ? !dirty.value && !history.undo.length : dirty.value || !history.redo.length)) return
      const target = event.target
      if (target instanceof Element && target.closest('input,textarea,[contenteditable]') && target !== selected.value) return
      event.preventDefault(); event.stopPropagation()
      void runHistory(direction)
    }
    const onSelectionChange = () => { if (!dragging && selected.value?.isConnected) captureCaret() }
    const updateHandleGeometry = () => { geometryVersion.value++ }
    const insertPlainTextAtSelection = (text: string) => {
      const selection = window.getSelection()
      if (!selected.value || !selection?.rangeCount || !selected.value.contains(selection.anchorNode)) return false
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
    const onEditableKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.currentTarget !== selected.value) return
      event.preventDefault()
      event.stopPropagation()
      insertPlainTextAtSelection('\n')
    }
    const onBeforeInput = (event: InputEvent) => {
      if (event.target !== selected.value || event.isComposing) return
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
      if (value.startsWith('syv-component:')) {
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
    document.addEventListener('keydown', onKeyDown, true)
    const onOverlayDelete = (event: Event) => {
      const detail = (event as CustomEvent<{ id: string; slideNumber: number }>).detail
      if (detail?.slideNumber !== slideNumber() || typeof detail.id !== 'string' || !/^[\w-]{1,128}$/.test(detail.id)) return
      void deleteSelected(detail.id)
    }
    document.addEventListener('syv-visual-delete-overlay', onOverlayDelete)
    document.addEventListener('syv-visual-insert-element', onInsertElement)
    document.addEventListener('selectionchange', onSelectionChange)
    window.addEventListener('resize', updateHandleGeometry)
    window.addEventListener('scroll', updateHandleGeometry, true)
    void loadRevision().catch(() => { status.value = 'Kunne ikke hente deck-versionen. Gemning forsøges igen automatisk.' })
    onBeforeUnmount(() => {
      if (debounce !== undefined) clearTimeout(debounce)
      unlockShortcuts?.()
      restoreUserSelect()
      stopRouteWatch?.()
      document.removeEventListener('syv-visual-editor-lock-change', onLockChange)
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
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('syv-visual-delete-overlay', onOverlayDelete)
      document.removeEventListener('syv-visual-insert-element', onInsertElement)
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
    watchEffect(() => {
      // Unsaved typing is undoable after its serialized save completes. A new edit
      // invalidates redo, so never offer redo while a draft is waiting to save.
      void historyVersion.value
      editorUi.canUndo = !locked.value && !failed.value && (dirty.value > 0 || history.undo.length > 0)
      editorUi.canRedo = !locked.value && !syncing.value && !failed.value && !dirty.value && history.redo.length > 0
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
      const canTransform = selectionDraft?.target.kind === 'cover' || selectionDraft?.target.kind === 'overlay' || selectionDraft?.sourceKind === 'html'
      const scaleMode = canTransform && modifiers.value.alt && !modifiers.value.rotate
      const rotateMode = canTransform && modifiers.value.rotate
      return [
        !locked.value && selected.value ? h('div', { 'data-visual-editor': '', 'aria-label': 'Move selected component' }, (() => {
          const node = selected.value!
          const rect = node.getBoundingClientRect()
          const canvas = slide()?.getBoundingClientRect()
          if (!canvas) return []
          const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          const { x: width, y: height } = renderedBoxSize(node, canvas)
          const angle = renderedRotation(node)
          const active = !modifiers.value.shift
          const draft = selectionDraft
          const textSurface = draft?.textEditable ? h('div', { 'data-visual-text-drag': '', ...(rotateMode ? { 'data-visual-rotate-mode': 'true' } : {}), 'aria-label': 'Move selected text', style: `position:fixed;left:${center.x - width / 2}px;top:${center.y - height / 2}px;width:${width}px;height:${height}px;z-index:2147483644;pointer-events:${active ? 'auto' : 'none'};touch-action:none;transform:rotate(${angle}deg);transform-origin:center${rotateMode ? '' : ';cursor:move'}` }) : null
          const targets = [
            { name: 'n', handle: 'n', w: width, h: 8 }, { name: 'e', handle: 'e', w: 8, h: height },
            { name: 's', handle: 's', w: width, h: 8 }, { name: 'w', handle: 'w', w: 8, h: height },
            ...(['nw','ne','se','sw'].map(name => ({ name, handle: name, w: 12, h: 12 }))),
          ]
          return [textSurface, ...targets.map(({ name, handle, w, h: targetHeight }) => {
            const point = rotatedHandlePoint(center, width, height, angle, handle)
            return h('div', { 'data-visual-move-border': name, ...(rotateMode ? { 'data-visual-rotate-mode': 'true' } : {}), style: `position:fixed;left:${point.x - w / 2}px;top:${point.y - targetHeight / 2}px;width:${w}px;height:${targetHeight}px;z-index:2147483645;pointer-events:${active ? 'auto' : 'none'};touch-action:none;transform:rotate(${angle}deg);transform-origin:center${rotateMode ? '' : ';cursor:move'}` })
          })]
        })()) : null,
        // Text boxes resize width only; vertical and corner handles imply scaling.
        !locked.value && selected.value && canTransform && (!selectionDraft || canResizeText(selectionDraft)) ? h('div', { 'data-visual-editor': '', 'aria-label': 'Resize handles' }, (selectionDraft?.textBox ? ['e','w'] : ['nw','n','ne','e','se','s','sw','w']).map((handle) => {
          const node = selected.value!
          const rect = node.getBoundingClientRect()
          const canvas = slide()?.getBoundingClientRect()
          if (!canvas) return null
          const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          const { x: width, y: height } = renderedBoxSize(node, canvas)
          const point = rotatedHandlePoint(center, width, height, renderedRotation(node), handle)
          const edge = handle.length === 1
          const horizontal = handle === 'n' || handle === 's'
          const inset = 12
          const targetWidth = edge && horizontal ? Math.max(20, width - inset * 2) : 20
          const targetHeight = edge && !horizontal ? Math.max(20, height - inset * 2) : 20
          const left = point.x - targetWidth / 2
          const top = point.y - targetHeight / 2
          const rotation = edge ? `transform:rotate(${renderedRotation(node)}deg);transform-origin:center` : ''
          return h('button', { 'data-visual-handle': handle, class: edge ? 'visual-handle-edge' : 'visual-handle-corner',
            'aria-label': `Resize ${handle}`, title: selectionDraft?.textBox ? 'Alt/Option-træk i håndtaget ændrer bredden · Alt/Option-træk på teksten roterer' : 'Alt/Option-træk i håndtaget skalerer · Alt/Option-træk på elementet roterer',
            style: `position:fixed;left:${left}px;top:${top}px;width:${targetWidth}px;height:${targetHeight}px;padding:0;z-index:2147483647;cursor:${handle}-resize;pointer-events:${scaleMode ? 'auto' : 'none'};visibility:${scaleMode ? 'visible' : 'hidden'};touch-action:none;${rotation}` })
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
