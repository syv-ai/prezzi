import { test } from 'node:test'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseSync } from '@slidev/parser'
import { applyVisualChanges, revision, syncVisualChanges } from './visual-sync.ts'
import { rebaseVisualPosition } from './visual-position.ts'
import { createVisualHistory } from './visual-history.ts'
import { acknowledgeDraftText, createDraftTextState, draftTextForRender, draftTextIsDirty, nextDraftSave, recordDraftText } from './visual-draft-text.ts'
import { readFile as readEditorFile } from 'node:fs/promises'

const source = await readFile(new URL('../test/fixtures/visual-slides.md', import.meta.url), 'utf8')
const editorSource = await readEditorFile(new URL('./visual-editor.ts', import.meta.url), 'utf8')
const controlsSource = await readEditorFile(new URL('../custom-nav-controls.vue', import.meta.url), 'utf8')
const cover = (after = 'Shared presentatio', delta = { x: 0, y: 0 }, before = 'Shared presentation') => ({
  slideNumber: 1, target: { kind: 'frontmatter', field: 'title' }, textBefore: before, textAfter: after, delta,
})
const heading = (after = 'New agenda', delta = { x: 0, y: 0 }, before = 'Agenda for today') => ({
  slideNumber: 2, target: { kind: 'html', path: [0, 1], tag: 'h1' }, textBefore: before, textAfter: after, delta,
})

test('new source elements use editable HTML and undo to the original source', () => {
  const deck = `---\nlayout: default\n---\n<div class="slide-shell"><p>Body</p></div>\n`
  const identity = '12345678-1234-4234-8234-123456789abc'
  // The editor saw the slide's only element as a positioned wrapper covering the slide.
  const text = { action: 'author', slideNumber: 1, identity, shell: 'wrapper', frame: { left: 0, top: 0, width: 100, height: 100 }, element: 'text', text: '<b>Text</b> & more', x: 50, y: 50, width: 30, height: 12 }
  const inserted = applyStructureChange(deck, text)
  assert.match(inserted, /<div class="slide-shell"><p>Body<\/p>\n<p class="body-prose" data-visual-inserted="text" data-visual-id="12345678-1234-4234-8234-123456789abc"[^>]*>&lt;b&gt;Text&lt;\/b&gt; &amp; more<\/p><\/div>/)
  assert.match(inserted, /height:12%;transform:translate\(-50%,-50%\);margin:0/)
  const receipt = inspectStructureSource(inserted, 1, [0, 1])
  assert.equal(receipt.tag, 'p')
  const changed = applyVisualChanges(inserted, [{ slideNumber: 1, target: { kind: 'html', path: [0, 1], tag: 'p' }, textBefore: '<b>Text</b> & more', textAfter: 'Edited', delta: { x: 12, y: -5 } }])
  assert.match(changed, /Edited<\/p>/)
  const current = inspectStructureSource(inserted, 1, [0, 1])
  assert.equal(applyStructureChange(inserted, { action: 'remove', slideNumber: 1, identity, path: current.path, tag: current.tag, hash: current.hash }), deck)
  const target = { action: 'delete', slideNumber: 1, path: current.path, tag: current.tag, hash: current.hash }
  const token = 'text-deletion'
  const deletion = { ...inspectDeletionSource(inserted, target), token }
  assert.equal(applyStructureChange(inserted, target), deck)
  assert.equal(applyStructureChange(deck, { action: 'restore', slideNumber: 1, token }, undefined, deletion), inserted)
  assert.equal(applyStructureChange(deck, text), inserted)
  assert.throws(() => applyStructureChange(inserted, text), { status: 409 })
  assert.throws(() => applyStructureChange(deck, { ...text, identity: 'invalid' }), /Invalid element identity/)
  assert.throws(() => applyStructureChange(deck, { action: 'author', slideNumber: 1, element: 'image', url: 'javascript:alert(1)', x: 50, y: 50, width: 20, height: 20 }), /Invalid uploaded image URL/)
  assert.throws(() => applyStructureChange(deck.replace('layout: default', 'layout: cover'), text), /default-layout/)
})

test('first authored element works on a blank default slide', () => {
  const deck = '---\nlayout: default\n---\n'
  const identity = '12345678-1234-4234-8234-123456789abe'
  const inserted = applyStructureChange(deck, { action: 'author', slideNumber: 1, identity, element: 'text', text: 'First', x: 50, y: 68, width: 30, height: 12 })
  assert.match(inserted, /<p class="body-prose"[^>]*>First<\/p>/)
  const receipt = inspectStructureSource(inserted, 1, [0])
  assert.equal(applyStructureChange(inserted, { action: 'remove', slideNumber: 1, identity, path: receipt.path, tag: receipt.tag, hash: receipt.hash }), deck)
  const inherited = '---\ndefaults:\n  layout: cover\n---\nCover\n\n---\ntitle: Inherited cover\n---\n'
  assert.throws(() => applyStructureChange(inherited, { action: 'author', slideNumber: 2, element: 'text', text: 'No', x: 50, y: 68, width: 30, height: 12 }), /default-layout/)
})

test('insertion into a positioned wrapper maps slide percentages into its box', () => {
  const deck = '---\nlayout: default\n---\n<div class="frame-shell">\n  <p>Body</p>\n</div>  \n'
  const identity = '12345678-1234-4234-8234-123456789abf'
  const change = { action: 'author', slideNumber: 1, identity, shell: 'wrapper', frame: { left: 10, top: 20, width: 80, height: 60 }, element: 'text', text: 'Placed', x: 50, y: 50, width: 20, height: 12 }
  const inserted = applyStructureChange(deck, change)
  assert.match(inserted, /<p>Body<\/p>\n<p class="body-prose"[^>]*left:50%;top:50%;width:25%;height:20%[^>]*>Placed<\/p>\n<\/div>/)
  const receipt = inspectStructureSource(inserted, 1, [0, 1])
  const edited = applyVisualChanges(inserted, [{ slideNumber: 1, target: { kind: 'html', path: receipt.path, tag: receipt.tag }, textBefore: 'Placed', textAfter: 'Edited', delta: { x: 1, y: 1 } }])
  assert.match(edited, /Edited<\/p>/)
  const deletion = { action: 'delete', slideNumber: 1, path: receipt.path, tag: receipt.tag, hash: receipt.hash }
  const trusted = { ...inspectDeletionSource(inserted, deletion), token: 'frame-delete' }
  assert.equal(applyStructureChange(inserted, deletion), deck)
  assert.equal(applyStructureChange(deck, { action: 'restore', slideNumber: 1, token: 'frame-delete' }, undefined, trusted), inserted)
  // The slide no longer has exactly one top-level element: retry rather than guess.
  assert.throws(() => applyStructureChange('---\nlayout: default\n---\n<div>A</div>\n<div>B</div>\n', change), { status: 409 })
  const repeated = applyStructureChange(inserted, { ...change, identity: '12345678-1234-4234-8234-123456789ac0', x: 40 })
  assert.equal((repeated.match(/data-visual-id=/g) ?? []).length, 2)
  assert.match(repeated, /<\/p>\n<p class="body-prose"/)
  const first = inspectStructureSource(repeated, 1, [0, 1])
  const second = inspectStructureSource(repeated, 1, [0, 2])
  const remove = (text, receipt, identity) => applyStructureChange(text, { action: 'remove', slideNumber: 1, identity, path: receipt.path, tag: receipt.tag, hash: receipt.hash })
  assert.equal(remove(remove(repeated, first, identity), inspectStructureSource(remove(repeated, first, identity), 1, [0, 1]), '12345678-1234-4234-8234-123456789ac0'), deck)
  assert.equal(remove(remove(repeated, second, '12345678-1234-4234-8234-123456789ac0'), inspectStructureSource(remove(repeated, second, '12345678-1234-4234-8234-123456789ac0'), 1, [0, 1]), identity), deck)
})

test('ambiguous shells fall back to root insertion and preserve blank-slide behavior', () => {
  const deck = '---\nlayout: default\n---\n<div class="slide-shell">A</div>\n<div class="frame-shell">B</div>  '
  const inserted = applyStructureChange(deck, { action: 'author', slideNumber: 1, identity: '12345678-1234-4234-8234-123456789ac1', element: 'text', text: 'Root', x: 50, y: 50, width: 20, height: 10 })
  assert.ok(inserted.indexOf('<p class="body-prose"') > inserted.indexOf('</div>'))
  assert.match(inserted, /<div class="slide-shell">A<\/div>\n<div class="frame-shell">B<\/div>/)
})

test('uploaded images are source-backed HTML blocks that can be removed', () => {
  const deck = '---\nlayout: default\n---\n<div class="slide-shell">Existing</div>\n'
  const identity = '12345678-1234-4234-8234-123456789abd'
  const image = { action: 'author', slideNumber: 1, identity, shell: 'wrapper', frame: { left: 0, top: 0, width: 100, height: 100 }, element: 'image', url: `/uploads/${'a'.repeat(32)}.png`, alt: 'A <photo> & "you"', x: 50, y: 50, width: 28, height: 28 }
  const inserted = applyStructureChange(deck, image)
  assert.match(inserted, /<div class="slide-element-image" data-visual-inserted="image" data-visual-id="12345678-1234-4234-8234-123456789abd"/)
  assert.match(inserted, /<img src="\/uploads\/[a-f0-9]{32}\.png" alt="A &lt;photo&gt; &amp; &quot;you&quot;"/)
  const receipt = inspectStructureSource(inserted, 1, [0, 0])
  assert.equal(receipt.tag, 'div')
  const transform = { slideNumber: 1, target: { kind: 'html', path: [0, 0], tag: 'div' }, textBefore: '', textAfter: '',
    delta: { x: 12, y: -4 }, dimensions: { before: { x: 1, y: 1 }, after: { x: 1.25, y: 0.9 } }, rotation: { before: 0, after: 15 } }
  const transformed = applyVisualChanges(inserted, [transform])
  assert.match(transformed, /data-visual-offset=""/)
  assert.match(transformed, /data-visual-scale=""/)
  assert.match(transformed, /rotate: 15deg/)
  assert.match(transformed, /data-visual-rotate=""/)
  assert.equal(applyVisualChanges(transformed, [{ ...transform, delta: { x: -12, y: 4 },
    dimensions: { before: transform.dimensions.after, after: transform.dimensions.before },
    rotation: { before: 15, after: 0 } }]), inserted)
  assert.equal(applyStructureChange(inserted, { action: 'remove', slideNumber: 1, identity, path: receipt.path, tag: receipt.tag, hash: receipt.hash }), deck)
  const target = { action: 'delete', slideNumber: 1, path: receipt.path, tag: receipt.tag, hash: receipt.hash }
  const token = 'image-deletion'
  const deletion = { ...inspectDeletionSource(inserted, target), token }
  const deleted = applyStructureChange(inserted, target)
  assert.equal(applyStructureChange(deleted, { action: 'restore', slideNumber: 1, token }, undefined, deletion), inserted)
  assert.throws(() => inspectDeletionSource(inserted, { ...target, hash: '0'.repeat(64) }), { status: 409 })
  assert.throws(() => applyStructureChange(deck, { ...image, x: Infinity }), /Invalid element placement/)
})

test('authored elements reject stale deck revisions and return their identity', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'visual-author-test-'))
  const entry = join(directory, 'slides.md')
  const source = '---\nlayout: default\n---\n<div>Existing</div>\n'
  const author = { action: 'author', slideNumber: 1, element: 'text', text: 'New', x: 50, y: 68, width: 30, height: 12 }
  try {
    await writeFile(entry, source)
    await assert.rejects(syncDeckStructureChange(entry, '0'.repeat(64), author), { status: 409 })
    assert.equal(await readFile(entry, 'utf8'), source)
    const result = await syncDeckStructureChange(entry, (await loadDeck(entry)).revision, author)
    assert.match(result.identity, /^[a-f0-9-]{36}$/)
    assert.match(await readFile(entry, 'utf8'), new RegExp(`data-visual-id="${result.identity}"`))
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('plain and mixed text reads retain genuine nonbreaking spaces', () => {
  assert.match(editorSource, /return node\.textContent \?\? ''/)
  assert.match(editorSource, /child\.textContent \?\? ''\)\.replaceAll\(caretPlaceholder, ''\)/)
  assert.doesNotMatch(editorSource, /replaceAll\('\\u00a0', ' '\)/)
})

test('text selection requires a second click to enter editing and add-menu colors follow the prezzi chrome tokens', async () => {
  const editor = await readEditorFile(new URL('./visual-editor.ts', import.meta.url), 'utf8')
  const controls = await readEditorFile(new URL('../custom-nav-controls.vue', import.meta.url), 'utf8')
  // The second click replaces the first click's shortcut lock instead of stacking another.
  assert.match(editor, /const enterText = \(draft: Draft\) => \{[\s\S]*?unlockShortcuts\?\.\(\)\s*unlockShortcuts = lockShortcuts\(\)\s*startTextEditing\(draft, lastPointer\)/)
  assert.match(editor, /if \(selected\.value === node\) \{[\s\S]*?enterText\(draft\)[\s\S]*?editPending = node/)
  // A double-click that lands before the source check enters the text once it finishes.
  assert.match(editor, /if \(editPending === draft!\.node && selected\.value === draft!\.node && draft!\.textEditable[^\n]*enterText\(draft!\)/)
  assert.match(editor, /Selection is the first click; text editing begins only on a subsequent click/)
  assert.match(controls, /class="prezzi-element-menu /)
  assert.match(controls, /v-for="kind in kinds"/)
  assert.match(controls, /\.prezzi-element-menu \{[\s\S]*?background: var\(--prezzi-chrome-surface\);[\s\S]*?color: var\(--prezzi-chrome-fg\)/)
  assert.match(controls, /\.prezzi-element-menu-item:hover[\s\S]*?background: var\(--prezzi-surface-strong\)/)
})

test('selected text not yet being typed into drags its box without selecting text or deselecting', async () => {
  const editor = await readEditorFile(new URL('./visual-editor.ts', import.meta.url), 'utf8')
  assert.match(editor, /wasSelected && draft\.textEditable && event\.shiftKey\) return/)
  assert.match(editor, /document\.documentElement\.style\.userSelect = 'none'/)
  assert.match(editor, /if \(!dragging && selected\.value\?\.isConnected\) captureCaret\(\)/)
  assert.match(editor, /if \(suppressDragClick\) \{[\s\S]*?event\.preventDefault\(\); event\.stopPropagation\(\)/)
  assert.match(editor, /if \(didMove && movedDraft\.textEditable && movedDraft\.node\.isContentEditable\)[\s\S]*?restoreCaret\(movedDraft\.node\)/)
  assert.match(editor, /t\.editor\.clickToType\b/)
  assert.equal((editor.match(/if \(dragging\?\.draft === draft\) \{ dragging = undefined; guides\.value = \[\]; restoreUserSelect\(\) \}/g) ?? []).length, 2)
  assert.match(editor, /const onPointerCancel[\s\S]*?restoreUserSelect\(\)/)
})

test('the shared editor exposes selection and supports selecting-and-dragging from pointerdown', async () => {
  const styles = await readFile(new URL('../styles/index.css', import.meta.url), 'utf8')
  assert.match(styles, /\[data-visual-selected="true"\]\s*\{[^}]*outline:/s)
  assert.match(styles, /\[data-visual-hovered="true"\]:not\(\[data-visual-selected="true"\]\)\s*\{[^}]*outline:/s)
  assert.match(editorSource, /const resolveEditableTarget = \(raw: Element\): HTMLElement \| null =>/)
  assert.match(editorSource, /const onPointerDown = \(event: PointerEvent\) => \{[\s\S]*?choose\(node\)[\s\S]*?dragging = \{/)
  assert.match(editorSource, /data-visual-move-border/)
  assert.match(editorSource, /name: 'n'[\s\S]*name: 'w'[\s\S]*\['nw','ne','se','sw'\]/)
  assert.match(editorSource, /rotatedHandlePoint\(center, width, height, angle, handle\)/)
  assert.match(editorSource, /if \(moveBorder && selected\.value\) \{/)
  assert.match(editorSource, /refused\(draft\)/)
  assert.match(editorSource, /pointer-events:\$\{active \? 'auto' : 'none'\}/)
  assert.match(editorSource, /z-index:2147483645/)
  // Text being edited has no drag surface over it: a drag there selects text natively.
  assert.doesNotMatch(editorSource, /data-visual-text-drag/)
  // Whether the press is in edited text is read before the press can change the selection.
  assert.match(editorSource, /const inEditedText = wasSelected && node\.isContentEditable && raw instanceof HTMLElement && raw\.isContentEditable\s*\/\/[^\n]*\n\s*if \(!wasSelected\) \{ choose\(node\); justSelectedOnPointerDown = node \}/)
  assert.match(editorSource, /const gesture = pressGesture\(\{ wasSelected, inEditedText \}\)\s*if \(gesture === 'text'\) return/)
  assert.match(editorSource, /const active = !modifiers\.value\.shift/)
  assert.doesNotMatch(editorSource, /node\.isContentEditable && !event\.altKey/)
  assert.doesNotMatch(editorSource, /const insideSelected = selected\.value\?\.contains\(target\)/)
  assert.match(editorSource, /target === layout\?\.firstElementChild \? null : target/)
  assert.match(editorSource, /const deselectPreservingDrafts = \(\) => \{[\s\S]*?if \(dirty\.value\) scheduleSync\(0\)/)
  assert.match(editorSource, /document\.addEventListener\('pointermove', onHoverPointerMove, true\)/)
  assert.match(editorSource, /document\.addEventListener\('pointerout', onSlidePointerOut, true\)/)
  assert.match(editorSource, /if \(hovered && !hovered\.isConnected\) clearHover\(\)/)
  assert.match(editorSource, /const clearHover = \(\) => \{\s*hovered\?\.removeAttribute\('data-visual-hovered'\)/)
  assert.match(editorSource, /if \(target\.closest\('a,button,input,select,textarea,\[role="button"\]'\)\) return null/)
  assert.match(editorSource, /selected\.value\?\.contains\(target\) && target !== selected\.value && identify\(target\)/)
  assert.match(editorSource, /const caretOnRelease = wasSelected && draft\.textEditable && mode === 'move' && !event\.shiftKey/)
  assert.match(editorSource, /const onMouseDown = \(event: MouseEvent\) => \{[\s\S]*?if \(event\.detail > 1\) dragging\.caretOnRelease = false\s*event\.preventDefault\(\)/)
  assert.match(editorSource, /const onDoubleClick = \(event: MouseEvent\) => \{[\s\S]*?if \(event\.shiftKey \|\| event\.detail > 2/)
  assert.match(editorSource, /const onDoubleClick = \(event: MouseEvent\) => \{[\s\S]*?selection\?\.modify\('extend', 'forward', 'word'\)/)
  assert.match(editorSource, /if \(event\.detail >= 3 && !event\.shiftKey && selected\.value === item && item\.isContentEditable\) \{[\s\S]*?range\.selectNodeContents\(item\)/)
  assert.match(editorSource, /document\.addEventListener\('mousedown', onMouseDown, true\)/)
  assert.match(editorSource, /document\.addEventListener\('dblclick', onDoubleClick, true\)/)
  assert.match(editorSource, /document\.removeEventListener\('mousedown', onMouseDown, true\)/)
  assert.match(editorSource, /document\.removeEventListener\('dblclick', onDoubleClick, true\)/)
  assert.match(editorSource, /else if \(caretOnRelease && movedDraft\.textEditable && movedDraft\.node\.isContentEditable\) \{\s*placeCaretAtPoint\(movedDraft\.node, event\.clientX, event\.clientY\)/)
  assert.match(editorSource, /const placeCaretAtPoint = \(node: HTMLElement, x: number, y: number\)/)
  assert.match(editorSource, /if \(suppressDragClick\) \{/)
  assert.match(editorSource, /const onPointerCancel[\s\S]*?if \(dirty\.value\) scheduleSync\(0\)/)
  assert.match(editorSource, /if \(dragging \|\| composing \|\| !dirty\.value\) return Promise\.resolve\(\)/)
  assert.match(editorSource, /if \(didMove && dirty\.value\)/)
  assert.match(editorSource, /const onDragStart/)
  assert.match(editorSource, /if \(handle && selected\.value\) \{/)
  assert.match(editorSource, /const mode = gesture/)
  assert.match(editorSource, /if \(pin && selected\.value\) \{/)
  assert.match(editorSource, /const centerShift = centeredResizeCompensation\(active\.width, active\.height, nextWidth, nextHeight, active\.angle\)/)
  assert.match(editorSource, /resizePoint\(\{ x: dragging\.startX, y: dragging\.startY \}, canvas, draft\.node\)/)
  assert.match(editorSource, /const centerPoint = resizePoint\(\{ x: rect\.left \+ rect\.width \/ 2, y: rect\.top \+ rect\.height \/ 2 \}, canvas, node\)/)
  assert.match(editorSource, /const center = resizePoint\(\{ x: rect\.left \+ rect\.width \/ 2, y: rect\.top \+ rect\.height \/ 2 \}, canvas, draft\.node\)/)
  assert.match(editorSource, /const \{ x: width, y: height \} = renderedBoxSize\(node, canvas\)/)
  assert.match(editorSource, /dragging\?\.mode === 'rotate'[\s\S]*?event\.preventDefault\(\)/)
  assert.match(controlsSource, /<span class="sr-only">{{ t\.nav\.undo\.label }}<\/span>/)
  assert.match(controlsSource, /<span class="sr-only">{{ t\.nav\.redo\.label }}<\/span>/)
})

test('only the rotation pin rotates: it shows while the key is held, with the rotate cursor', async () => {
  const styles = await readFile(new URL('../styles/index.css', import.meta.url), 'utf8')
  assert.match(styles, /--visual-rotate-cursor:\s*url\("data:image\/svg\+xml,/)
  assert.match(styles, /\.visual-rotate-pin \{[\s\S]*?cursor:\s*var\(--visual-rotate-cursor\)/)
  assert.match(editorSource, /const pinShown = [^\n]*modifiers\.value\.key && !selected\.value\.isContentEditable && !selectionDraft\?\.authored\?\.rotate && !selectionDraft\?\.authored\?\.move/)
  assert.match(editorSource, /'data-visual-rotate-pin': ''/)
  // The border and the element always move; neither switches to rotating.
  assert.doesNotMatch(editorSource, /'data-visual-rotate-mode': 'true'/)
  assert.match(editorSource, /const moveCursor = selectionDraft\?\.authored\?\.move \? '' : ';cursor:move'/)
  assert.match(editorSource, /pointer-events:\$\{active \? 'auto' : 'none'\}/)
  assert.match(editorSource, /cursor:\$\{resizeCursor\(handle, angle\)\}/)
})

test('inline text is boxed only while selected or carrying a saved visual transform', async () => {
  const styles = await readFile(new URL('../styles/index.css', import.meta.url), 'utf8')
  const rule = styles.match(/:where\(\.slidev-layout :is\(([^)]*)\):is\(([^)]*)\)\)\s*\{([^}]*)\}/s)
  assert.ok(rule, 'inline transform rule must have zero specificity so author display wins')
  for (const tag of ['strong', 'span', 'em', 'b', 'i'])
    assert.ok(rule[1].split(/,\s*/).includes(tag), `${tag} needs a transformable box`)
  for (const marker of ['data-visual-selected="true"', 'data-visual-offset', 'data-visual-scale', 'data-visual-rotate'])
    assert.ok(rule[2].includes(`[${marker}]`), `${marker} needs a transformable box`)
  assert.match(rule[3], /display:\s*inline-block\s*;/)
  assert.doesNotMatch(styles, /(?:^|\})\s*(?:\.slidev-layout\s+)?strong\s*\{\s*display:/m)
})

test('nested inline transforms survive source save and reparse without flattening styled text', () => {
  const deck = '---\nlayout: default\n---\n<h1>Read <strong>bold <span class="dim" style="color: teal">detail</span></strong></h1>\n'
  const strong = { slideNumber: 1, target: { kind: 'html', path: [0, 0], tag: 'strong' }, textBefore: 'bold detail', textAfter: 'bold detail', delta: { x: 18, y: -6 }, scale: { before: 1, after: 1.25 }, rotation: { before: 0, after: 14 } }
  const span = { slideNumber: 1, target: { kind: 'html', path: [0, 0, 0], tag: 'span' }, textBefore: 'detail', textAfter: 'detail', delta: { x: 7, y: 3 }, scale: { before: 1, after: 1.5 } }
  const saved = applyVisualChanges(deck, [strong, span])
  const rendered = parseSync(saved, 'slides.md').slides[0].content
  assert.match(rendered, /<strong(?=[^>]*data-visual-offset="")(?=[^>]*data-visual-scale="")(?=[^>]*data-visual-rotate="")[^>]*style="scale: 1\.25; rotate: 14deg; translate: 18px -6px">bold /)
  assert.match(rendered, /<span class="dim"(?=[^>]*data-visual-offset="")(?=[^>]*data-visual-scale="")[^>]*style="color: teal; scale: 1\.5; translate: 7px 3px"[^>]*>detail<\/span><\/strong>/)
  const movedAgain = applyVisualChanges(saved, [{ ...span, delta: { x: -2, y: 4 }, scale: { before: 1.5, after: 1.5 } }])
  assert.match(parseSync(movedAgain, 'slides.md').slides[0].content, /<span class="dim"(?=[^>]*data-visual-offset="")(?=[^>]*data-visual-scale="")[^>]*style="color: teal; scale: 1\.5; translate: 5px 7px"[^>]*>detail<\/span>/)
})

test('the editor maps every slide of the generic starter: plain HTML on the default layout', async () => {
  const template = await readFile(new URL('../../../presentations/_template/slides.md', import.meta.url), 'utf8')
  const result = applyVisualChanges(template, [
    { slideNumber: 1, target: { kind: 'html', path: [0], tag: 'h1' }, textBefore: '__TEMPLATE_TITLE_TEXT__', textAfter: 'Future presentation', delta: { x: 12, y: 4 } },
    { slideNumber: 2, target: { kind: 'html', path: [0], tag: 'h2' }, textBefore: 'First slide', textAfter: 'First editable slide', delta: { x: 0, y: 0 } },
  ])
  const slides = parseSync(result, 'slides.md').slides
  assert.match(slides[0].content, /<h1[^>]*>Future presentation<\/h1>/)
  assert.match(slides[0].content, /translate: 12px 4px/)
  assert.match(slides[1].content, /<h2>First editable slide<\/h2>/)
})

test("the editor maps the example theme's starter: a frontmatter cover and frame-shell slides", async () => {
  const template = await readFile(new URL('../../../examples/theme-syv/template/slides.md', import.meta.url), 'utf8')
  const result = applyVisualChanges(template, [
    { slideNumber: 1, target: { kind: 'frontmatter', field: 'title' }, textBefore: '__TEMPLATE_TITLE__', textAfter: 'Future presentation', delta: { x: 12, y: 4 } },
    { slideNumber: 3, target: { kind: 'html', path: [0, 0, 0], tag: 'h1' }, textBefore: 'First content slide', textAfter: 'First editable slide', delta: { x: 0, y: 0 } },
  ])
  const slides = parseSync(result, 'slides.md').slides
  assert.equal(slides[0].frontmatter.title, 'Future presentation')
  assert.deepEqual(slides[0].frontmatter.visualPos.title, { x: 12, y: 4 })
  assert.match(slides[2].content, /<h1 class="frame-title-text">First editable slide<\/h1>/)
})

test('changes only addressed slides, preserving unrelated slides and notes', () => {
  const original = parseSync(source, 'slides.md').slides
  const next = applyVisualChanges(source, [heading(), cover()])
  const slides = parseSync(next, 'slides.md').slides
  assert.equal(slides.length, original.length)
  assert.equal(slides[0].frontmatter.title, 'Shared presentatio')
  assert.match(slides[1].content, /<h1 class="deck-title">New agenda<\/h1>/)
  assert.equal(slides[0].note, original[0].note)
  assert.ok(slides.slice(2).every((slide, index) => slide.raw === original[index + 2].raw))
})

test('cover chip uses canonical frontmatter text across repeated edits and saves', () => {
  const slides = parseSync(source, 'slides.md').slides
  const chip = slides[0].frontmatter.chip
  assert.equal(chip, 'Mixed Case · 16.9.2026')
  const change = (before, after, delta = { x: 0, y: 0 }) => ({
    slideNumber: 1, target: { kind: 'frontmatter', field: 'chip' }, textBefore: before, textAfter: after, delta,
  })
  const first = applyVisualChanges(source, [change(chip, 'Mixed Case · 17.9.2026', { x: 8, y: 2 })])
  const updated = parseSync(first, 'slides.md').slides[0].frontmatter.chip
  assert.equal(updated, 'Mixed Case · 17.9.2026')
  const second = applyVisualChanges(first, [change(updated, 'Mixed Case · 18.9.2026', { x: -3, y: 1 })])
  const final = parseSync(second, 'slides.md').slides[0]
  assert.equal(final.frontmatter.chip, 'Mixed Case · 18.9.2026')
  assert.deepEqual(final.frontmatter.visualPos.chip, { x: 5, y: 3 })
})

test('mixed heading direct text and styled child edit without changing markup', () => {
  const first = 'We help teams use '
  const second = 'AI in daily work'
  const result = applyVisualChanges(source, [
    { slideNumber: 5, target: { kind: 'html', path: [0, 1], tag: 'h1', textNode: 0 }, textBefore: first, textAfter: 'We help people use ', delta: { x: 0, y: 0 } },
    { slideNumber: 5, target: { kind: 'html', path: [0, 1, 0], tag: 'span' }, textBefore: second, textAfter: 'AI at work', delta: { x: 0, y: 0 } },
  ])
  assert.match(result, /<h1 class="deck-title">We help people use <span class="dim">AI at work<\/span><\/h1>/)
  assert.throws(() => applyVisualChanges(source, [{ slideNumber: 5, target: { kind: 'html', path: [0, 1], tag: 'h1', textNode: 0 }, textBefore: 'Stale text', textAfter: 'Nope', delta: { x: 0, y: 0 } }]), { status: 409 })
})

test('cover text can save and reload a newline', () => {
  const text = 'Shared\npresentation'
  const saved = applyVisualChanges(source, [cover(text)])
  assert.equal(parseSync(saved, 'slides.md').slides[0].frontmatter.title, text)
  const restored = applyVisualChanges(saved, [cover('Shared presentation', { x: 0, y: 0 }, text)])
  assert.equal(parseSync(restored, 'slides.md').slides[0].frontmatter.title, 'Shared presentation')
})

test('malformed saved-space markers are not treated as editable whitespace', () => {
  for (const marker of [
    '<span data-visual-space>&nbsp;<a href="/unsafe">link</a></span>',
    '<span data-visual-space>&nbsp;extra</span>',
    '<span data-visual-space v-if="visible">&nbsp;</span>',
  ]) {
    const deck = `---\nlayout: default\n---\n<h1>${marker}</h1>\n`
    assert.throws(() => applyVisualChanges(deck, [{
      slideNumber: 1, target: { kind: 'html', path: [0], tag: 'h1' },
      textBefore: ' ', textAfter: 'edited', delta: { x: 0, y: 0 },
    }]), { status: 409 })
  }
})

test('authored whitespace still matches rendered text when editing', () => {
  for (const literal of ['Agenda\n for today', 'Agenda   for today']) {
    const source = `---\nlayout: default\n---\n<h1>${literal}</h1>\n`
    const saved = applyVisualChanges(source, [{
      slideNumber: 1, target: { kind: 'html', path: [0], tag: 'h1' },
      textBefore: 'Agenda for today', textAfter: 'Agenda for tomorrow', delta: { x: 0, y: 0 },
    }])
    assert.match(saved, /<h1>Agenda for tomorrow<\/h1>/)
  }
})

test('multiline plain text survives source serialization and can return to single-line', () => {
  const multilineText = 'Agenda\nfor today'
  const change = { slideNumber: 2, target: { kind: 'html', path: [0, 1], tag: 'h1' }, textBefore: 'Agenda for today', textAfter: multilineText, delta: { x: 0, y: 0 } }
  const multiline = applyVisualChanges(source, [change])
  assert.ok(multiline.includes('<h1 class="deck-title" data-visual-multiline="">Agenda<br data-visual-line-break>for today</h1>'))
  const reloaded = parseSync(multiline, 'slides.md')
  assert.match(reloaded.slides[1].content, /Agenda<br data-visual-line-break>for today/)
  const singleLine = applyVisualChanges(multiline, [{ ...change, textBefore: multilineText, textAfter: 'Agenda for today' }])
  assert.equal(singleLine, source)
})

test('multiline text preserves styled descendants and consecutive breaks', () => {
  const target = { kind: 'html', path: [0, 1], tag: 'h1', textNode: 0 }
  const before = 'We help teams use '
  const after = 'We help\nteams\n\nuse '
  const change = { slideNumber: 5, target, textBefore: before, textAfter: after, delta: { x: 0, y: 0 } }
  const saved = applyVisualChanges(source, [change])
  assert.match(saved, /We help<br data-visual-line-break>teams<br data-visual-line-break><br data-visual-line-break>use <span class="dim">AI in daily work<\/span>/)
  assert.equal(applyVisualChanges(saved, [{ ...change, textBefore: after, textAfter: before }]), source)
})

test('clearing plain and mixed-heading text remains reversible', () => {
  const plain = { slideNumber: 2, target: { kind: 'html', path: [0, 1], tag: 'h1' }, textBefore: 'Agenda for today', textAfter: '', delta: { x: 0, y: 0 } }
  const clearedPlain = applyVisualChanges(source, [plain])
  assert.match(clearedPlain, /<h1 class="deck-title"><\/h1>/)
  assert.equal(applyVisualChanges(clearedPlain, [{ ...plain, textBefore: '', textAfter: 'Agenda for today' }]), source)

  const mixed = { slideNumber: 5, target: { kind: 'html', path: [0, 1], tag: 'h1', textNode: 0 }, textBefore: 'We help teams use ', textAfter: '', delta: { x: 0, y: 0 } }
  const clearedMixed = applyVisualChanges(source, [mixed])
  assert.match(clearedMixed, /<h1 class="deck-title"><span class="dim">AI in daily work<\/span><\/h1>/)
  assert.equal(applyVisualChanges(clearedMixed, [{ ...mixed, textBefore: '', textAfter: 'We help teams use ' }]), source)
  assert.throws(() => applyVisualChanges(source, [{ ...plain, textBefore: '', textAfter: 'Should not insert' }]), { status: 409 })
})

test('cover and HTML movement accumulates and survives parsing', () => {
  const first = applyVisualChanges(source, [cover('Shared presentation', { x: 25, y: -10 }), heading('Agenda for today', { x: 13, y: 7 })])
  const second = applyVisualChanges(first, [cover('Shared presentation', { x: 5, y: 3 }), heading('Agenda for today', { x: -3, y: 2 })])
  const slides = parseSync(second, 'slides.md').slides
  assert.deepEqual(slides[0].frontmatter.visualPos.title, { x: 30, y: -7 })
  assert.match(slides[1].content, /data-visual-offset="" style="translate: 10px 9px"/)
})

test('moving an HTML parent with child elements does not rewrite its text', () => {
  const change = { slideNumber: 2, target: { kind: 'html', path: [0, 2], tag: 'div' }, textBefore: 'arbitrary rendered child text', textAfter: 'arbitrary rendered child text', delta: { x: 20, y: 0 } }
  assert.match(applyVisualChanges(source, [change]), /<div class="program-grid" data-visual-offset="" style="translate: 20px 0px">/)
})

test('no-op does not rewrite formatting; stale paths and text fail closed', () => {
  assert.equal(applyVisualChanges(source, [cover('Shared presentation')]), source)
  assert.throws(() => applyVisualChanges(source, [heading('New', { x: 0, y: 0 }, 'Wrong baseline')]), { status: 409 })
  assert.throws(() => applyVisualChanges(source, [{ ...heading(), target: { kind: 'html', path: [0, 99], tag: 'h1' } }]), { status: 409 })
  assert.throws(() => applyVisualChanges(source, [heading(), { ...heading(), textAfter: 'Another' }]), /Duplicate element/)
})

test('identical text in sibling nodes is resolved by structural path, not search-and-replace', () => {
  const raw = '---\nlayout: default\n---\n<div><span>Same</span><span>Same</span></div>\n'
  const edited = applyVisualChanges(raw, [{ slideNumber: 1, target: { kind: 'html', path: [0, 1], tag: 'span' }, textBefore: 'Same', textAfter: 'Changed', delta: { x: 0, y: 0 } }])
  assert.match(edited, /<span>Same<\/span><span>Changed<\/span>/)
})

test('new HTML slides work without manually adding drag tags', () => {
  const added = `${source.trimEnd()}\n\n---\nlayout: default\n---\n<div><h1>New slide</h1></div>\n`
  const slideNumber = parseSync(added, 'slides.md').slides.length
  const change = { slideNumber, target: { kind: 'html', path: [0, 0], tag: 'h1' }, textBefore: 'New slide', textAfter: 'Edited slide', delta: { x: 9, y: 4 } }
  const result = applyVisualChanges(added, [change])
  assert.match(result, /<h1 data-visual-offset="" style="translate: 9px 4px">Edited slide<\/h1>/)
})

test('quoted angle brackets and self-closing tags survive movement', () => {
  const raw = '---\nlayout: default\n---\n<div title="a>b"><img src="a>b" /></div>\n'
  const moved = applyVisualChanges(raw, [{ slideNumber: 1, target: { kind: 'html', path: [0, 0], tag: 'img' }, textBefore: '', textAfter: '', delta: { x: 12, y: 5 } }])
  assert.match(moved, /<img src="a>b" data-visual-offset="" style="translate: 12px 5px"\s*\/>/)
  assert.doesNotThrow(() => parseSync(moved, 'slides.md'))
})

test('visual editor inserts multiline text as caret-safe line breaks and restores logical offsets', () => {
  assert.match(editorSource, /const onEditableKeyDown = \(event: KeyboardEvent\) => \{[\s\S]*?event\.key !== 'Enter'[\s\S]*?event\.preventDefault\(\)[\s\S]*?insertPlainTextAtSelection\('\\n'\)/)
  assert.match(editorSource, /br\.setAttribute\('data-visual-line-break', ''\)/)
  assert.match(editorSource, /if \(text\.endsWith\('\\n'\)\) fragment\.append\(document\.createTextNode\(caretPlaceholder\)\)/)
  assert.match(editorSource, /replaceAll\(caretPlaceholder, ''\)/)
  assert.match(editorSource, /pendingText\.endsWith\('\\n'\)/)
  assert.match(editorSource, /event\.inputType === 'deleteContentBackward'[\s\S]*?before\.endsWith\('\\n'\)[\s\S]*?writeText\(selected\.value, draft\.target, after\)/)
  assert.match(editorSource, /caretOffset = logicalLength\(range\.cloneContents\(\)\)/)
  assert.match(editorSource, /const position = positionAt\(node, caretOffset\)/)
  assert.match(editorSource, /node\.addEventListener\('keydown', onEditableKeyDown\)/)
  assert.match(editorSource, /if \(text\.includes\('\\n'\)\) selected\.value\.setAttribute\('data-visual-multiline', ''\)/)
})

test('typing holds the slide\'s hot updates until focus leaves the text', async () => {
  // Applying an autosave's hot update remounts the slide under the caret.
  assert.match(editorSource, /import\.meta\.hot\?\.on\('vite:beforeUpdate', holdUpdates\)/)
  assert.match(editorSource, /const holdUpdates = [\s\S]*?if \(!typing\(\)\) return[\s\S]*?payload\.updates\.splice\(i, 1\)/)
  assert.match(editorSource, /const onBlur = \(event: FocusEvent\) => \{\s*\/\/[^\n]*\n\s*setTimeout\(releaseUpdates\)/)
  const plugins = await readEditorFile(new URL('./vite-plugins.ts', import.meta.url), 'utf8')
  assert.match(plugins, /hot\.on\('prezzi:release-updates'[\s\S]*?client\.send\(\{ type: 'update', updates \}\)/)
})

test('a title that YAML reads as a mapping is not a title', () => {
  // `title: Øvelse: vend bordet` crashed the dev server's HMR (title.trim()) on every save.
  const [, slide] = parseSync('---\ntitle: Deck\n---\n\n# Cover\n\n---\ntitle: Øvelse: vend bordet\n---\n\n<h1>Vend bordet</h1>\n', 'slides.md').slides
  assert.deepEqual(slide.frontmatter.title, { Øvelse: 'vend bordet' })
  assert.equal(slide.title, undefined)
  const [, heading] = parseSync('---\ntitle: Deck\n---\n\n# Cover\n\n---\ntitle: Øvelse: x\n---\n\n# Vend bordet\n', 'slides.md').slides
  assert.equal(heading.title, 'Vend bordet')
})

test('routine autosave does not pin the navigation bar', () => {
  assert.match(controlsSource, /navPinned\.value = showEditor\.value && !editorLocked\.value && \(editorUi\.save === 'failed' \|\| !!message\.value \|\| menuOpen\.value \|\| formatting\.value\)/)
  assert.doesNotMatch(controlsSource, /editorUi\.save !== 'saved'/)
})

test('visual editor defaults on, autosaves debounced typing and drag release without a manual sync control', () => {
  assert.doesNotMatch(editorSource, /const open =|Visuel editor|panelStyle/)
  assert.match(editorSource, /scheduleSync\(\)\s*$/m)
  assert.match(editorSource, /scheduleSync\(0\)/)
  assert.match(editorSource, /setTimeout\(\(\) => \{ debounce = undefined; void sync\(\) \}, delay\)/)
  assert.doesNotMatch(editorSource, /Sync to Markdown|intervalMinutes|setInterval/)
})

test('side editor starts closed even if Slidev saved it open', () => {
  assert.match(editorSource, /import \{ lockShortcuts, showEditor \} from '@slidev\/client\/state\/index\.ts'/)
  assert.match(editorSource, /showEditor\.value = false/)
})

test('editable text snapshots and HMR use canonical, durable user text', () => {
  assert.match(editorSource, /textState: createDraftTextState\(readText\(node, target\)\)/)
  assert.match(editorSource, /recordDraftText\(draft\.textState, readText\(node, draft\.target\), event instanceof InputEvent && event\.inputType\.startsWith\('format'\)\)/)
  assert.match(editorSource, /draftTextIsDirty\(draft\.textState\)/)
  assert.match(editorSource, /draftTextForRender\(draft\.textState\)/)
  assert.match(editorSource, /new MutationObserver\(\(\) => \{[\s\S]*?if \(!rebinding\) rebindDrafts\(\)\s*geometryVersion\.value\+\+/)
  assert.doesNotMatch(editorSource, /requestAnimationFrame\(rebindDrafts\)/)
  assert.match(editorSource, /writeText\(node, draft\.target, pendingText\)/)
  assert.match(editorSource, /const save = current\?\.textEditable \? nextDraftSave\(current\.textState\) : undefined[\s\S]*?textAfter: save \? save\.text : draft\.textBefore/)
  assert.doesNotMatch(editorSource, /\.innerText/)
  assert.match(editorSource, /insertPlainTextAtSelection/)
  assert.doesNotMatch(editorSource, /event\.key === 'Enter'.*preventDefault/)
  assert.match(editorSource, /const text = value\.replace/)
})

test('editable slide text disables browser spelling marks, including after HMR', () => {
  assert.match(editorSource, /const enableTextEditing = \(node: HTMLElement, onEditableKeyDown: .*?\) => \{\s*node\.contentEditable = 'true'\s*node\.spellcheck = false/)
  assert.equal(editorSource.match(/enableTextEditing\(node, onEditableKeyDown\)/g)?.length, 3)
})

test('visual editor lock toggle disables edits without discarding selected drafts', () => {
  assert.match(controlsSource, /const editorLocked = ref\(typeof document !== 'undefined' && document\.documentElement\.dataset\.visualEditorLocked === 'true'\)/)
  assert.match(controlsSource, /syncEditorLock\(\)/)
  assert.match(controlsSource, /document\.addEventListener\('prezzi-visual-editor-lock-change', syncEditorLock\)/)
  assert.match(controlsSource, /\(event\.currentTarget as HTMLButtonElement\)\.blur\(\)/)
  assert.match(controlsSource, /prezzi-visual-editor-lock-change/)
  assert.match(editorSource, /locked\.value = \(event as CustomEvent<boolean>\)\.detail/)
  assert.match(editorSource, /if \(locked\.value\) \{[\s\S]*?clearHover\(\)\s*deselectPreservingDrafts\(\)/)
  assert.match(editorSource, /const deselectPreservingDrafts = \(\) => \{[\s\S]*?node\.removeAttribute\('data-visual-selected'\)/)
  assert.match(editorSource, /else if \(selected\.value\) \{[\s\S]*?enableTextEditing\(selected\.value, onEditableKeyDown\)/)
  assert.match(editorSource, /if \(locked\.value \|\| !wasEditing\) node\.removeAttribute\('contenteditable'\)\s*else \{\s*enableTextEditing\(node, onEditableKeyDown\)/)
  assert.match(editorSource, /target instanceof Node && selected\.value\?\.contains\(target\)/)
  assert.doesNotMatch(editorSource, /if \(locked\.value\) \{\s*if \(\(event\.ctrlKey \|\| event\.metaKey\).*?event\.preventDefault\(\)/s)
  for (const action of ['onClick', 'onInput', 'onPointerDown', 'onPaste'])
    assert.match(editorSource, new RegExp(`const ${action} = \\([^)]*\\) => \\{\\s*if \\(locked\\.value\\)`))
  assert.match(editorSource, /const onKeyDown = \(event: KeyboardEvent\) => \{\s*if \(locked\.value\) \{\s*const target = event\.target/)
  assert.match(editorSource, /const onPointerMove = \(event: PointerEvent\) => \{\s*if \(locked\.value \|\| !dragging/)
  assert.match(editorSource, /!locked\.value && selected\.value && movable \? h\('div'/)
  assert.match(editorSource, /editorUi\.canUndo = !locked\.value && /)
})

test('selected element deletion requires focus on the canvas or selected element', () => {
  assert.match(editorSource, /const onKeyDown = \(event: KeyboardEvent\) => \{[\s\S]*?\['Backspace', 'Delete'\][\s\S]*?if \(!\(target instanceof Node\) \|\| \(target !== document\.body && !selected\.value\.contains\(target\)\)\) return[\s\S]*?void deleteSelected\(\)/)
  assert.match(editorSource, /if \(target instanceof Element && target\.closest\('input,textarea,\[contenteditable\]'\)\) return/)
})

test('contenteditable typing locks Slidev shortcuts until pointer leaves the selection', () => {
  assert.match(editorSource, /unlockShortcuts = lockShortcuts\(\)/)
  assert.match(editorSource, /if \(!node\) \{[\s\S]*?deselectPreservingDrafts\(\)[\s\S]*?else if \(!raw\.closest\('\[data-visual-editor\]'\) \|\| !selected\.value\?\.isContentEditable\) \{ unlockShortcuts\?\.\(\)/)
  // A formatting control in the nav bar keeps the text's lock, and refocusing the text restores it.
  assert.match(editorSource, /const onFocusIn = [\s\S]*?unlockShortcuts = lockShortcuts\(\)/)
  assert.match(editorSource, /if \(event\.key === 'Tab' && event\.target === selected\.value\) \{\s*unlockShortcuts\?\.\(\)/)
  assert.match(editorSource, /if \(event\.relatedTarget && event\.relatedTarget !== document\.body\) \{\s*unlockShortcuts\?\.\(\)/)
})

test('in-flight snapshots leave newer typing editable and schedule another serialized save', () => {
  assert.doesNotMatch(editorSource, /disabled: syncing\.value \|\| !dirty\.value/)
  assert.match(editorSource, /if \(syncPromise\) return syncPromise/)
  assert.match(editorSource, /const snapshots = .*map\(draft => \(/s)
  assert.match(editorSource, /draft\.textBefore = textAfter/)
  assert.match(editorSource, /hasChange\(draft\) && !failedDrafts\.has\(draft\)/)
})

test('sync errors retain drafts and expose discard', () => {
  assert.match(editorSource, /failed\.value = true/)
  assert.match(editorSource, /status\.value = saveFailureMessage\(message/)
  assert.match(editorSource, /editorUi\.failure = failed\.value \? status\.value : ''/)
  assert.match(editorSource, /editorUi\.discard = discard/)
  assert.match(controlsSource, /:role="editorUi\.failure \? 'alert' : 'status'"/)
  assert.match(controlsSource, /@click="editorUi\.discard\(\)"/)
})

test('undo/redo controls disable and dim unavailable actions', () => {
  assert.match(editorSource, /editorUi\.canUndo = !locked\.value && !failed\.value && \(dirty\.value > 0 \|\| history\.undo\.length > 0\)/)
  assert.match(editorSource, /editorUi\.canRedo = !locked\.value && !syncing\.value && !failed\.value && !dirty\.value && history\.redo\.length > 0/)
  assert.match(controlsSource, /:class="\{ 'disabled': !editorUi\.canUndo, 'prezzi-editor-concealed': editorLocked \}" :disabled="!editorUi\.canUndo"/)
  assert.match(controlsSource, /:class="\{ 'disabled': !editorUi\.canRedo, 'prezzi-editor-concealed': editorLocked \}" :disabled="!editorUi\.canRedo"/)
  // Locking hides the save status and undo/redo without removing them, so the lock icon does not move.
  assert.doesNotMatch(controlsSource, /v-if="!editorLocked"\s*>\s*<div class="prezzi-editor-save"/)
  assert.match(controlsSource, /\.prezzi-editor-concealed \{\s*visibility: hidden;/)
  assert.match(editorSource, /if \(change\.textAfter !== change\.textBefore && readText\(node, change\.target\) === change\.textBefore\)\s*writeText\(node, change\.target, change\.textAfter\)/)
})

test('undo/redo groups typing, reverses drags, and invalidates redo after a new edit', () => {
  const history = createVisualHistory()
  const first = cover('Shared A')
  const second = cover('Shared AB', { x: 0, y: 0 }, 'Shared A')
  history.record([first]); history.record([second])
  assert.equal(history.undo.length, 1)
  assert.equal(history.undo[0].backward[0].textBefore, 'Shared AB')
  assert.equal(history.undo[0].backward[0].textAfter, 'Shared presentation')
  assert.match(editorSource, /__pi_visual_edit\/receipt/)
  assert.match(editorSource, /postEdit\('structure'/)
  assert.match(editorSource, /key === 'd'/)
  assert.match(editorSource, /data-visual-handle/)
  assert.match(editorSource, /handleNames\(selectionDraft\)\.map/)
  assert.doesNotMatch(editorSource, /changeScale\(-0\.1\)/)
  history.record([cover('Shared AB', { x: 25, y: 10 }, 'Shared AB')])
  assert.equal(history.undo.length, 2)
  assert.deepEqual(history.undo[1].backward[0].delta, { x: -25, y: -10 })
  history.step('undo')
  assert.equal(history.redo.length, 1)
  history.record([cover('Another title', { x: 0, y: 0 }, 'Shared AB')])
  assert.equal(history.redo.length, 0)
})

test('mixed-slide edits and structural undo use canonical source paths', () => {
  assert.match(editorSource, /if \(receipt\.kind === 'html'\) draft!\.sourcePath = receipt\.path/)
  assert.match(editorSource, /draft\.target\.kind !== 'frontmatter' && draft\.sourcePath/)
  assert.match(editorSource, /target: sentTarget\(draft\)/)
  assert.match(editorSource, /path: current\.receipt\.path, tag: current\.receipt\.tag/)
})

test('a scale change is not coalesced into a previous typing undo step', () => {
  const history = createVisualHistory()
  history.record([heading('Edited agenda')])
  history.record([{ ...heading('Edited again', { x: 0, y: 0 }, 'Edited agenda'), scale: { before: 1, after: 1.2 } }])
  assert.equal(history.undo.length, 2)
  assert.deepEqual(history.undo.at(-1).backward[0].scale, { before: 1.2, after: 1 })
})

test('inverse visual changes restore Markdown without overwriting stale source', () => {
  const change = cover('New cover', { x: 15, y: 2 })
  const history = createVisualHistory()
  history.record([change])
  const edited = applyVisualChanges(source, history.undo[0].forward)
  const scaled = { ...change, scale: { before: 1, after: 1.5 } }
  history.record([scaled])
  assert.deepEqual(history.undo.at(-1).backward[0].scale, { before: 1.5, after: 1 })
  history.recordStructure({ action: 'insert', slideNumber: 2, identity: 'clone', receipt: {} })
  assert.equal(history.undo.at(-1).structure.identity, 'clone')
  const restored = applyVisualChanges(edited, history.undo[0].backward)
  assert.equal(parseSync(restored, 'slides.md').slides[0].frontmatter.title, 'Shared presentation')
  assert.deepEqual(parseSync(restored, 'slides.md').slides[0].frontmatter.visualPos.title, { x: 0, y: 0 })
  assert.throws(() => applyVisualChanges(source, history.undo[0].backward), { status: 409 })
})

test('HMR rebind does not double an in-flight drag', () => {
  const baseline = { x: 0, y: 0 }
  const saving = { x: 48, y: 22 }
  assert.deepEqual(rebaseVisualPosition({ x: 48, y: 22 }, baseline, saving, saving), saving)
  assert.deepEqual(rebaseVisualPosition({ x: 48, y: 22 }, baseline, { x: 68, y: 22 }, saving), { x: 68, y: 22 })
  assert.deepEqual(rebaseVisualPosition(baseline, baseline, saving, saving), saving)
  assert.deepEqual(rebaseVisualPosition(saving, saving, { x: 0, y: 0 }), saving)
})

test('draft text survives HMR replacement before and after a save response', () => {
  const draft = createDraftTextState('Quick')
  recordDraftText(draft, 'QuickA')
  recordDraftText(draft, 'QuickAB')

  // HMR can replace the node before its animation-frame rebind; rebinding must
  // render the durable value rather than the replacement node's source text.
  const hmrNodeTextBeforeResponse = 'Quick'
  assert.equal(draftTextForRender(draft), 'QuickAB')
  assert.equal(draftTextIsDirty(draft), true)

  // An in-flight save acknowledges only its captured snapshot. Typing after that
  // snapshot, followed by another HMR replacement, remains dirty and recoverable.
  const sentSnapshot = draft.latest
  recordDraftText(draft, 'QuickABC')
  acknowledgeDraftText(draft, sentSnapshot)
  assert.equal(draft.baseline, 'QuickAB')
  assert.equal(draft.latest, 'QuickABC')
  assert.equal(draftTextIsDirty(draft), true)
  assert.equal(draftTextForRender(draft), 'QuickABC')

  // A replacement after response likewise cannot roll back the later keystroke.
  assert.equal(draftTextForRender(draft), 'QuickABC')
})

test('a format saves apart from the typing before and after it, and undoes as its own step', () => {
  const draft = createDraftTextState('Hi')
  const history = createVisualHistory()
  const change = (before, after) => ({ slideNumber: 1, target: { kind: 'html', path: [0, 0], tag: 'p' }, textBefore: before, textAfter: after, delta: { x: 0, y: 0 }, rich: true })
  const save = () => {
    const next = nextDraftSave(draft)
    history.record([change(draft.baseline, next.text)], next.format)
    acknowledgeDraftText(draft, next.text)
    return next
  }
  recordDraftText(draft, 'Hi a')
  recordDraftText(draft, 'Hi ab')
  recordDraftText(draft, 'Hi <strong>ab</strong>', true)
  recordDraftText(draft, 'Hi <strong>ab</strong>!')
  assert.deepEqual(save(), { text: 'Hi ab', format: false })
  assert.deepEqual(save(), { text: 'Hi <strong>ab</strong>', format: true })
  assert.deepEqual(save(), { text: 'Hi <strong>ab</strong>!', format: false })
  assert.equal(draftTextIsDirty(draft), false)
  recordDraftText(draft, 'Hi <strong>ab</strong>!?')
  save()
  assert.deepEqual(history.undo.map(entry => [entry.forward[0].textBefore, entry.forward[0].textAfter]), [
    ['Hi', 'Hi ab'],
    ['Hi ab', 'Hi <strong>ab</strong>'],
    ['Hi <strong>ab</strong>', 'Hi <strong>ab</strong>!?'],
  ])
  history.step('undo')
  history.step('undo')
  assert.equal(history.redo.at(-1).forward[0].textAfter, 'Hi <strong>ab</strong>')
  // A format on text with nothing unsaved is one save; a second format right after is another.
  const other = createDraftTextState('x')
  recordDraftText(other, '<em>x</em>', true)
  recordDraftText(other, '<strong><em>x</em></strong>', true)
  assert.deepEqual(nextDraftSave(other), { text: '<em>x</em>', format: true })
  acknowledgeDraftText(other, '<em>x</em>')
  assert.deepEqual(nextDraftSave(other), { text: '<strong><em>x</em></strong>', format: true })
})

test('a format undone back to the saved text leaves no steps to replay', () => {
  const draft = createDraftTextState('x')
  recordDraftText(draft, '<strong>x</strong>', true)
  recordDraftText(draft, 'x', true)
  assert.deepEqual(draft.steps, [])
  assert.equal(draftTextIsDirty(draft), false)
  recordDraftText(draft, 'xy')
  assert.deepEqual(nextDraftSave(draft), { text: 'xy', format: false })
})

test('rapid edits serialize through the save seam without losing the newest text', () => {
  const draft = createDraftTextState('Textbox')
  recordDraftText(draft, 'Textbox one')
  const firstSave = nextDraftSave(draft)
  recordDraftText(draft, 'Textbox one two')
  acknowledgeDraftText(draft, firstSave.text)

  assert.deepEqual(nextDraftSave(draft), { text: 'Textbox one two', format: false })
  acknowledgeDraftText(draft, nextDraftSave(draft).text)
  assert.equal(draft.baseline, 'Textbox one two')
  assert.equal(draft.latest, 'Textbox one two')
  assert.equal(draftTextIsDirty(draft), false)
})

test('discard clears readonly markup state before the same element is selected again', () => {
  const discard = editorSource.slice(editorSource.indexOf('const discard = () => {'), editorSource.indexOf("document.addEventListener('click', onClick"))
  assert.match(discard, /removeAttribute\('data-visual-readonly'\)/)
  assert.match(discard, /drafts\.clear\(\); failedDrafts\.clear\(\)/)
})

test('draft text acknowledges a save without losing newer in-flight edits', () => {
  const draft = createDraftTextState('Original')
  recordDraftText(draft, 'Snapshot')
  const sentSnapshot = draft.latest
  recordDraftText(draft, 'Snapshot plus newer input')
  acknowledgeDraftText(draft, sentSnapshot)
  assert.equal(draft.baseline, 'Snapshot')
  assert.equal(draft.latest, 'Snapshot plus newer input')
  assert.equal(draftTextIsDirty(draft), true)
  acknowledgeDraftText(draft, draft.latest)
  assert.equal(draftTextIsDirty(draft), false)
})

test('revision conflict preserves the disk file', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'visual-sync-test-'))
  const path = join(directory, 'slides.md')
  try {
    await writeFile(path, source)
    await assert.rejects(syncVisualChanges(path, '0'.repeat(64), [heading()]), { status: 409 })
    assert.equal(await readFile(path, 'utf8'), source)
    await assert.rejects(
      syncVisualChanges(path, revision(source), [heading()], async () => { await writeFile(path, 'External edit\n') }),
      { status: 409 },
    )
    assert.equal(await readFile(path, 'utf8'), 'External edit\n')
    await writeFile(path, source)
    const nextRevision = await syncVisualChanges(path, revision(source), [heading()])
    assert.equal(nextRevision, revision(await readFile(path, 'utf8')))
  } finally { await rm(directory, { recursive: true, force: true }) }
})

import { applyStructureChange, inspectDeletionSource, inspectStructureSource } from './visual-structure.ts'

test('visual scale round-trips, checks before values, bounds values and ignores no-ops', () => {
  const change = { slideNumber: 2, target: { kind: 'html', path: [0, 1], tag: 'h1' }, textBefore: 'Agenda for today', textAfter: 'Agenda for today', delta: { x: 0, y: 0 }, scale: { before: 1, after: 1.5 } }
  const scaled = applyVisualChanges(source, [change])
  assert.match(scaled, /data-visual-scale=""[^>]*style="[^"]*scale: 1\.5/)
  assert.equal(applyVisualChanges(scaled, [{ ...change, scale: { before: 1.5, after: 1 } }]), source)
  assert.equal(applyVisualChanges(source, [{ ...change, scale: { before: 1, after: 1 } }]), source)
  assert.throws(() => applyVisualChanges(scaled, [change]), { status: 409 })
  assert.throws(() => applyVisualChanges(source, [{ ...change, scale: { before: 1, after: 5 } }]), /Scale must be between/)
  const scaledAndMoved = applyVisualChanges(source, [{ ...change, delta: { x: 11, y: -3 } }])
  assert.match(scaledAndMoved, /data-visual-offset=""[^>]*data-visual-scale=""[^>]*style="[^"]*scale: 1\.5; translate: 11px -3px"/)
})

test('cover title scaling is stored in frontmatter and reverses', () => {
  const change = { ...cover('Shared presentation'), scale: { before: 1, after: 1.25 } }
  const scaled = applyVisualChanges(source, [change])
  assert.equal(parseSync(scaled, 'slides.md').slides[0].frontmatter.visualScale.title, 1.25)
  const restored = applyVisualChanges(scaled, [{ ...change, scale: { before: 1.25, after: 1 } }])
  assert.equal(parseSync(restored, 'slides.md').slides[0].frontmatter.visualScale, undefined)
})

test('structure copy clones source HTML cross-slide, rejects stale receipts and duplicate authored IDs', () => {
  const receipt = inspectStructureSource(source, 2, [0, 1])
  const cloned = applyStructureChange(source, { action: 'insert', slideNumber: 3, source: receipt, parentPath: [], index: 0 })
  assert.match(parseSync(cloned, 'slides.md').slides[2].content, /data-visual-id="[a-f0-9-]{36}"[^>]*class="deck-title"/)
  assert.throws(() => applyStructureChange(source, { action: 'insert', slideNumber: 3, source: { ...receipt, hash: '0'.repeat(64) }, parentPath: [], index: 0 }), { status: 409 })
  const withId = '---\nlayout: default\n---\n<div id="authored">safe</div>\n'
  const idReceipt = inspectStructureSource(withId, 1, [0])
  assert.throws(() => applyStructureChange(withId, { action: 'insert', slideNumber: 1, source: idReceipt, parentPath: [], index: 1 }), /authored IDs/)
})

test('clone preserves a quoted angle bracket in HTML attributes', () => {
  const deck = '---\nlayout: default\n---\n<img src="a>b" alt="arrow > text" />\n'
  const receipt = inspectStructureSource(deck, 1, [0])
  const cloned = applyStructureChange(deck, { action: 'insert', slideNumber: 1, source: receipt, parentPath: [], index: 1 })
  assert.match(cloned, /<div data-visual-id="[a-f0-9-]{36}"><img src="a>b" alt="arrow > text" \/><\/div>/)
})

test('a pasted element can be the first content on a blank slide', () => {
  const deck = '---\nlayout: default\n---\n<div>Copy me</div>\n\n---\nlayout: default\n---\n'
  const source = inspectStructureSource(deck, 1, [0])
  const pasted = applyStructureChange(deck, { action: 'insert', slideNumber: 2, source, parentPath: [], index: 0 })
  const slides = parseSync(pasted, 'slides.md').slides
  assert.equal(slides[0].content, '<div>Copy me</div>')
  assert.match(slides[1].content, />Copy me<\/div>/)
})

test('structure append separates a copied block from existing Markdown text', () => {
  const deck = '---\nlayout: default\n---\n<div>Copy me</div>\n\n---\nlayout: default\n---\nMore text'
  const receipt = inspectStructureSource(deck, 1, [0])
  const cloned = applyStructureChange(deck, { action: 'insert', slideNumber: 2, source: receipt, parentPath: [], index: 0 })
  assert.match(cloned, /<div data-visual-id="[a-f0-9-]{36}" data-visual-gap-before="0" data-visual-gap-after="2">Copy me<\/div>\n\nMore text/)
  const copied = inspectStructureSource(cloned, 2, [0])
  const identity = cloned.match(/data-visual-id="([a-f0-9-]{36})"/)?.[1]
  assert.equal(applyStructureChange(cloned, { action: 'remove', slideNumber: 2, path: [0], tag: 'div', identity, hash: copied.hash }), deck)
})

test('cross-slide paste precedes Markdown headings so DOM and source paths agree', () => {
  const deck = '---\nlayout: default\n---\n<div>Copy me</div>\n\n---\nlayout: default\n---\n# Markdown heading\n\n<div>Other</div>\n'
  const receipt = inspectStructureSource(deck, 1, [0])
  const cloned = applyStructureChange(deck, { action: 'insert', slideNumber: 2, source: receipt, parentPath: [], index: 0 })
  assert.match(parseSync(cloned, 'slides.md').slides[1].content, /^<div data-visual-id="[a-f0-9-]{36}"[^>]*>Copy me<\/div>\n\n# Markdown heading/)
})

test('duplicating the second raw HTML block stays outside a multiline first block', () => {
  const deck = '---\nlayout: default\n---\n# Intro\n\n<div class="first">\nText inside the first block\n</div>\n\n<div class="second">\n  <p>Target</p>\n</div>\n'
  const receipt = inspectStructureSource(deck, 1, [1])
  const cloned = applyStructureChange(deck, { action: 'insert', slideNumber: 1, source: receipt, parentPath: [], index: 2 })
  assert.match(cloned, /<div class="first">\nText inside the first block\n<\/div>\n\n<div class="second">\n  <p>Target<\/p>\n<\/div>/)
  assert.match(cloned, /<div class="second">\n  <p>Target<\/p>\n<\/div><div data-visual-id="[a-f0-9-]{36}" class="second">/)
  assert.equal(inspectStructureSource(cloned, 1, [2]).tag, 'div')
})

test('groups containing copied children fail closed instead of duplicating identities', () => {
  const deck = '---\nlayout: default\n---\n<div><span data-visual-id="12345678-1234-4234-8234-123456789abc">Child</span></div>\n'
  const receipt = inspectStructureSource(deck, 1, [0])
  assert.throws(() => applyStructureChange(deck, { action: 'insert', slideNumber: 1, source: receipt, parentPath: [], index: 1 }), /containing copied components/)
})

test('top-level pasted images get a source-backed block wrapper', () => {
  const deck = '---\nlayout: default\n---\n<img src="photo.svg" />\n\n---\nlayout: default\n---\n<div><h1>Destination</h1></div>\n'
  const receipt = inspectStructureSource(deck, 1, [0])
  const cloned = applyStructureChange(deck, { action: 'insert', slideNumber: 2, source: receipt, parentPath: [], index: 0 })
  const destination = parseSync(cloned, 'slides.md').slides[1].content
  assert.match(destination, /^<div data-visual-id="[a-f0-9-]{36}"><img src="photo.svg" \/><\/div><div>/)
  assert.equal(inspectStructureSource(cloned, 2, [0]).tag, 'div')
})

test('structure edits account for prior slides and insert nested children before the closing tag', () => {
  const raw = '---\nlayout: default\n---\n<div><span>one</span></div>\n'
  const deck = `${source.trimEnd()}\n\n${raw}`
  const slideNumber = parseSync(deck, 'slides.md').slides.length
  const receipt = inspectStructureSource(deck, slideNumber, [0, 0])
  const inserted = applyStructureChange(deck, { action: 'insert', slideNumber, source: receipt, parentPath: [0], index: 1 })
  assert.match(parseSync(inserted, 'slides.md').slides.at(-1).content, /<div><span>one<\/span><span data-visual-id="[^"]+">one<\/span><\/div>/)
  assert.equal(parseSync(deck, 'slides.md').slides.slice(0, -1).map(slide => slide.raw).join(''), parseSync(inserted, 'slides.md').slides.slice(0, -1).map(slide => slide.raw).join(''))
})

test('invalid structure paths fail before traversal and leave source unchanged', async () => {
  assert.throws(() => inspectStructureSource(source, 2, [101]), /Invalid source path/)
  const receipt = inspectStructureSource(source, 2, [0, 1])
  const change = { action: 'insert', slideNumber: 2, source: receipt, parentPath: [0, 99], index: 0 }
  assert.throws(() => applyStructureChange(source, change), /Element path no longer exists/)
  assert.equal(source, await readFile(new URL('../test/fixtures/visual-slides.md', import.meta.url), 'utf8'))
})

test('copying a clone assigns a fresh identity and duplicate identities fail closed', () => {
  const receipt = inspectStructureSource(source, 2, [0, 1])
  const identity = '12345678-1234-4234-8234-123456789abc'
  const change = { action: 'insert', slideNumber: 2, source: receipt, parentPath: [], index: 1, identity }
  const cloned = applyStructureChange(source, change)
  const cloneReceipt = inspectStructureSource(cloned, 2, [1])
  const newIdentity = '87654321-4321-4321-8321-abcdefabcdef'
  const repeated = applyStructureChange(cloned, { ...change, source: cloneReceipt, index: 2, identity: newIdentity })
  const content = parseSync(repeated, 'slides.md').slides[1].content
  assert.match(content, new RegExp(`data-visual-id="${identity}"`))
  assert.match(content, new RegExp(`data-visual-id="${newIdentity}"`))
  assert.throws(() => applyStructureChange(cloned, { ...change, index: 0 }), { status: 409 })
})

test('structure duplicate can be reversibly removed by its stable editor identity', () => {
  const receipt = inspectStructureSource(source, 2, [0, 1])
  const identity = '12345678-1234-4234-8234-123456789abc'
  const cloned = applyStructureChange(source, { action: 'insert', slideNumber: 2, source: receipt, parentPath: [], index: 1, identity })
  const slide = parseSync(cloned, 'slides.md').slides[1]
  const clone = slide.content.match(/<h1 data-visual-id="[^"]+"[^>]*>Agenda for today<\/h1>/)
  assert.ok(clone)
  const clonePath = [1]
  const removed = applyStructureChange(cloned, { action: 'remove', slideNumber: 2, identity, path: clonePath, tag: 'h1', hash: createHash('sha256').update(clone[0]).digest('hex') })
  assert.equal(parseSync(removed, 'slides.md').slides[1].content, parseSync(source, 'slides.md').slides[1].content)
  assert.throws(() => applyStructureChange(cloned, { action: 'remove', slideNumber: 2, identity, path: clonePath, tag: 'h1', hash: '0'.repeat(64) }), { status: 409 })
})

test('centered source rotation saves its position correction and reverses repeated turns', () => {
  const deck = '---\nlayout: default\n---\n<div style="position:absolute;left:70%;top:60%;width:25%;height:28%;transform:translate(-50%,-50%)"><img src="picture.png" /></div>\n'
  const target = { kind: 'html', path: [0], tag: 'div' }
  const first = { slideNumber: 1, target, textBefore: '', textAfter: '', delta: { x: -125.45, y: 116.02 }, rotation: { before: 0, after: 69.08 } }
  const saved = applyVisualChanges(deck, [first])
  assert.match(saved, /data-visual-offset=""/)
  assert.match(saved, /data-visual-rotate=""/)
  assert.match(saved, /rotate: 69\.08deg; translate: -125\.45px 116\.02px/)

  const second = { ...first, delta: { x: -43.28, y: -19.35 }, rotation: { before: 69.08, after: 110.43 } }
  const turnedAgain = applyVisualChanges(saved, [second])
  assert.match(turnedAgain, /rotate: 110\.43deg; translate: -168\.73px 96\.67px/)
  const history = createVisualHistory()
  history.record([first])
  history.record([second])
  assert.equal(applyVisualChanges(turnedAgain, history.undo.at(-1).backward), saved)
  history.step('undo')
  assert.equal(applyVisualChanges(saved, history.undo.at(-1).backward), deck)

  const rotationBranch = editorSource.split("} else if (dragging.mode === 'rotate') {")[1]?.split("} else if (dragging.mode === 'resize-width') {")[0]
  assert.ok(rotationBranch, 'rotation keeps one shared gesture path')
  assert.match(rotationBranch, /draft\.node\.style\.translate = `\$\{dragging\.x\}px \$\{dragging\.y\}px`[\s\S]*?draft\.node\.getBoundingClientRect\(\)/)
  assert.match(rotationBranch, /logicalCorrection = \{ x: correction\.x \* \(page\?\.offsetWidth \?\? 1280\) \/ 1280/)
  assert.match(rotationBranch, /draft\.delta = \{ x: Math\.round\(\(dragging\.delta\.x \+ logicalCorrection\.x\)/)
})

test('rotation round-trips independently on cover and raw HTML', () => {
  const change = { ...cover('Shared presentation'), rotation: { before: 0, after: -27.5 } }
  const rotatedCover = applyVisualChanges(source, [change])
  assert.deepEqual(parseSync(rotatedCover, 'slides.md').slides[0].frontmatter.visualRotate.title, -27.5)
  const undoneCover = applyVisualChanges(rotatedCover, [{ ...change, rotation: { before: -27.5, after: 0 } }])
  assert.equal(undoneCover, source)

  const htmlChange = { ...heading('Agenda for today', { x: 0, y: 0 }, 'Agenda for today'), delta: { x: 14, y: 4 }, scale: { before: 1, after: 1.3 }, rotation: { before: 0, after: 12 } }
  const rotatedHTML = applyVisualChanges(source, [htmlChange])
  assert.match(rotatedHTML, /data-visual-rotate=""[^>]*style="[^"]*scale: 1\.3; rotate: 12deg; translate: 14px 4px/)
  const restoredHTML = applyVisualChanges(rotatedHTML, [{ ...htmlChange, delta: { x: -14, y: -4 }, scale: { before: 1.3, after: 1 }, rotation: { before: 12, after: 0 } }])
  assert.equal(restoredHTML, source)
  assert.throws(() => applyVisualChanges(rotatedHTML, [{ ...htmlChange, rotation: { before: 11, after: 20 } }]), { status: 409 })
})

test('Markdown headings and paragraphs create source-backed copy receipts and reversible HTML clones', () => {
  const deck = '---\nlayout: default\n---\n# Markdown title\n\nA paragraph with &amp; and \'quotes\'.\n'
  const headingReceipt = inspectStructureSource(deck, 1, [], { tag: 'h1', text: 'Markdown title' })
  assert.equal(headingReceipt.kind, 'markdown')
  const cloned = applyStructureChange(deck, { action: 'insert', slideNumber: 1, source: headingReceipt, parentPath: [], index: 2, identity: '12345678-1234-4234-8234-123456789abc' })
  const clonePath = [0]
  const cloneReceipt = inspectStructureSource(cloned, 1, clonePath)
  const removed = applyStructureChange(cloned, { action: 'remove', slideNumber: 1, identity: '12345678-1234-4234-8234-123456789abc', path: clonePath, tag: cloneReceipt.tag, hash: cloneReceipt.hash })
  assert.equal(removed, deck)
  assert.match(cloned, /<h1 data-visual-id="12345678-1234-4234-8234-123456789abc"[^>]*>Markdown title<\/h1>/)
  const paragraph = inspectStructureSource(deck, 1, [], { tag: 'p', text: "A paragraph with & and 'quotes'." })
  assert.equal(paragraph.kind, 'markdown')
  assert.throws(() => applyStructureChange(deck, { action: 'insert', slideNumber: 1, source: { ...paragraph, span: { ...paragraph.span, start: paragraph.span.start + 1 } }, parentPath: [], index: 0 }), { status: 409 })
})

test('Markdown list, quote and table text is found as Markdown, and is not copied', () => {
  const deck = '---\nlayout: default\n---\n# Plan\n\n- Bullet item\n- Second\n\n1. Ordered item\n\n> Quoted\n> text\n\n| Name | Role |\n| --- | --- |\n| Ada | Lead |\n\nAfter the table.\n'
  const content = parseSync(deck, 'slides.md').slides[0].content
  const found = (tag, text, path = [1, 0]) => inspectStructureSource(deck, 1, path, { tag, className: '', text, occurrence: 0, candidateCount: 1 })
  for (const [tag, text, source = text] of [['li', 'Bullet item'], ['li', 'Ordered item'], ['p', 'Quoted text', 'Quoted\n> text'],
    ['th', 'Role'], ['td', 'Ada'], ['td', 'Lead'], ['p', 'After the table.']]) {
    const receipt = found(tag, text)
    assert.equal(receipt.kind, 'markdown', `${tag} ${text}`)
    assert.equal(receipt.tag, tag)
    assert.equal(receipt.text, text)
    assert.equal(content.slice(receipt.span.start, receipt.span.end), source)
  }
  assert.equal(inspectStructureSource(deck, 1, [], { tag: 'li', text: 'Second' }).kind, 'markdown')
  // Only headings and paragraphs are copied as HTML; text inside a list, quote or table is not.
  for (const [tag, text] of [['li', 'Bullet item'], ['p', 'Quoted text'], ['td', 'Ada']])
    assert.throws(() => applyStructureChange(deck, { action: 'insert', slideNumber: 1, source: found(tag, text), parentPath: [], index: 1 }), { status: 400 })
})

test('formatted Markdown text, loose list items and their formatting are found as Markdown, and are not copied', () => {
  const deck = '---\nlayout: default\n---\n- A **bold** word\n- Plain\n\nBetween.\n\n- Loose *first*\n\n- Loose second\n\nSome *em*, `code`, [a link](https://example.com) and &amp;.\n\n| Who | **Lead** |\n| --- | --- |\n\n- Also **bold**\n'
  const content = parseSync(deck, 'slides.md').slides[0].content
  // The editor sends the text the browser renders, which has no Markdown syntax.
  const found = (tag, text, occurrence = 0, candidateCount = 1) =>
    inspectStructureSource(deck, 1, [1, 0], { tag, className: '', text, occurrence, candidateCount })
  for (const [tag, text, source, occurrence, candidateCount] of [
    ['li', 'A bold word', 'A **bold** word'],
    // A loose list renders each item's text as a paragraph inside the item.
    ['p', 'Loose first', 'Loose *first*'],
    ['li', 'Loose first', 'Loose *first*'],
    ['p', 'Loose second', 'Loose second'],
    ['p', 'Some em, code, a link and &.', 'Some *em*, `code`, [a link](https://example.com) and &amp;.'],
    ['th', 'Lead', '**Lead**'],
    // A click on formatting inside Markdown text selects the formatting element.
    ['strong', 'bold', 'A **bold** word', 0, 2],
    ['em', 'first', 'Loose *first*'],
    ['code', 'code', 'Some *em*, `code`, [a link](https://example.com) and &amp;.'],
    ['strong', 'bold', 'Also **bold**', 1, 2],
  ]) {
    const receipt = found(tag, text, occurrence, candidateCount)
    assert.equal(receipt.kind, 'markdown', `${tag} ${text}`)
    assert.equal(content.slice(receipt.span.start, receipt.span.end), source, `${tag} ${text}`)
  }
  // A tight list's item is no paragraph.
  assert.throws(() => found('p', 'Plain'), { status: 409 })
  // Copying would drop the formatting, so formatted Markdown is not copied as HTML.
  assert.throws(() => applyStructureChange(deck, { action: 'insert', slideNumber: 1, source: found('p', 'Some em, code, a link and &.'), parentPath: [], index: 0 }), { status: 400 })
})

test('a new text box is written into the slide body, never its frontmatter', () => {
  const box = (slideNumber) => ({ action: 'author', slideNumber, identity: '12345678-1234-4234-8234-123456789abc', element: 'text', text: 'New', x: 50, y: 50, width: 30, height: 12 })
  const added = /^<p class="body-prose" data-visual-inserted="text" data-visual-id="12345678-1234-4234-8234-123456789abc"[^>]*>New<\/p>$/
  const slidesOf = (deck) => parseSync(deck, 'slides.md').slides

  const normal = slidesOf(applyStructureChange('---\nlayout: default\n---\n<p>Body</p>\n', box(1)))
  assert.deepEqual(normal[0].frontmatter, { layout: 'default' })
  assert.match(normal[0].content, /^<p>Body<\/p>\n\n<p class="body-prose"/)

  // The body's whole text also appears in the frontmatter.
  const titled = slidesOf(applyStructureChange('---\nlayout: default\ntitle: Agenda\n---\nAgenda\n', box(1)))
  assert.deepEqual(titled[0].frontmatter, { layout: 'default', title: 'Agenda' })
  assert.match(titled[0].content, /^Agenda\n\n<p class="body-prose"/)

  // An empty slide whose frontmatter ends the file, with no final newline.
  const last = slidesOf(applyStructureChange('---\nlayout: default\n---\n<p>One</p>\n---\nlayout: default\n---', box(2)))
  assert.equal(last.length, 2)
  assert.deepEqual(last[1].frontmatter, { layout: 'default' })
  assert.match(last[1].content, added)

  // An empty slide followed at once by the next slide's separator.
  const packed = slidesOf(applyStructureChange('---\nlayout: default\n---\n---\nlayout: default\n---\n<p>Two</p>\n', box(1)))
  assert.equal(packed.length, 2)
  assert.deepEqual(packed[0].frontmatter, { layout: 'default' })
  assert.match(packed[0].content, added)
  assert.deepEqual(packed[1].frontmatter, { layout: 'default' })
  assert.equal(packed[1].content, '<p>Two</p>')
})

test('text edits find the slide body even when the frontmatter holds the same markup', () => {
  const deck = '---\nlayout: default\ntitle: <p>Agenda</p>\n---\n<p>Agenda</p>\n'
  const edited = applyVisualChanges(deck, [{ slideNumber: 1, target: { kind: 'html', path: [0], tag: 'p' }, textBefore: 'Agenda', textAfter: 'Plan', delta: { x: 0, y: 0 } }])
  assert.equal(edited, '---\nlayout: default\ntitle: <p>Agenda</p>\n---\n<p>Plan</p>\n')
})

test('mixed Markdown and styled HTML sources preserve descendants and reject ambiguous hints', () => {
  const deck = '---\nlayout: default\n---\n# Shared\n\n<div><span class="emphasis">Styled child</span></div>\n'
  const markdown = inspectStructureSource(deck, 1, [0], { tag: 'h1', text: 'Shared' })
  assert.equal(markdown.kind, 'markdown')
  const html = inspectStructureSource(deck, 1, [0], { tag: 'div', text: 'Styled child' })
  assert.equal(html.kind, 'html')
  const cloned = applyStructureChange(deck, { action: 'insert', slideNumber: 1, source: html, parentPath: [], index: 2 })
  assert.match(cloned, /<div data-visual-id="[a-f0-9-]{36}"><span class="emphasis">Styled child<\/span><\/div>/)
  const repeated = `${deck}<div><span class="emphasis">Styled child</span></div>\n`
  assert.throws(() => inspectStructureSource(repeated, 1, [0, 99], { tag: 'span', className: 'emphasis', text: 'Styled child' }), { status: 409 })
})

test('mixed Markdown and raw HTML components resolve originals and repeated clones by identity or verified occurrence', () => {
  const deck = '---\nlayout: default\n---\n# Markdown heading\n\nMarkdown paragraph.\n\n<div><p>Editable raw HTML text.</p></div>\n'
  const raw = inspectStructureSource(deck, 1, [0, 0], { tag: 'p', className: '', text: 'Editable raw HTML text.', occurrence: 0, candidateCount: 1 })
  assert.equal(raw.kind, 'html')
  const identity = '12345678-1234-4234-8234-123456789abc'
  const cloned = applyStructureChange(deck, { action: 'insert', slideNumber: 1, source: raw, parentPath: [], index: 3, identity })
  const repeated = inspectStructureSource(cloned, 1, [0, 99], { tag: 'p', className: '', text: 'Editable raw HTML text.', occurrence: 0, candidateCount: 2 })
  assert.deepEqual(repeated.path, [0, 0])
  const clone = inspectStructureSource(cloned, 1, [0, 99], { tag: 'p', className: '', text: 'Editable raw HTML text.', identity, occurrence: 1, candidateCount: 2 })
  assert.deepEqual(clone.path, [1])
  assert.throws(() => inspectStructureSource(cloned, 1, [0, 99], { tag: 'p', className: '', text: 'Editable raw HTML text.', occurrence: 0, candidateCount: 3 }), /candidate count changed/)
  assert.throws(() => inspectStructureSource(`${cloned}<div><p>Editable raw HTML text.</p></div>`, 1, [0, 99], { tag: 'p', className: '', text: 'Editable raw HTML text.', occurrence: 0, candidateCount: 2 }), { status: 409 })
})

test('rendered-node hints resolve only unique raw HTML source nodes', () => {
  const deck = '---\nlayout: default\n---\n<div><span class="target">Unique &amp; exact</span></div>\n'
  const receipt = inspectStructureSource(deck, 1, [0, 7], { tag: 'span', className: 'target', text: 'Unique & exact' })
  assert.deepEqual(receipt.path, [0, 0])
  assert.throws(() => inspectStructureSource(`${deck}<div><span class="target">Unique &amp; exact</span></div>`, 1, [0, 7], { tag: 'span', className: 'target', text: 'Unique & exact' }), { status: 409 })
})

// Slidev drops `hide` and `disabled` slides, so the URL's slide number counts
// visible slides only. Edits after a hidden slide must land on the slide shown.
const hiddenDeck = `---
theme: syv
---

<h1>Cover</h1>

---
hide: true
---

<h1>Hidden</h1>

---
disabled: true
---

<h1>Disabled</h1>

---

<h1>Visible two</h1>
`

test('text edits after hidden or disabled slides land on the visible slide', () => {
  const out = applyVisualChanges(hiddenDeck, [{ slideNumber: 2, target: { kind: 'html', path: [0], tag: 'h1' }, textBefore: 'Visible two', textAfter: 'Edited', delta: { x: 0, y: 0 } }])
  assert.match(out, /<h1>Edited<\/h1>/)
  assert.match(out, /<h1>Hidden<\/h1>/)
  assert.match(out, /<h1>Disabled<\/h1>/)
})

test('structure receipts after hidden slides read the visible slide', () => {
  assert.equal(inspectStructureSource(hiddenDeck, 2, [0]).text, 'Visible two')
})

// Slides pulled in with `src:` live in another file. The editor addresses the
// visible deck, so edits and receipts must resolve through Slidev's loader.
import { inspectDeckStructure, loadDeck, syncDeckStructureChange, syncDeckVisualChanges } from './visual-deck.ts'

const withImportedDeck = async (entryMd, partMd, run) => {
  const dir = await mkdtemp(join(tmpdir(), 'visual-deck-'))
  try {
    const entry = join(dir, 'slides.md'), part = join(dir, 'part.md')
    await writeFile(entry, entryMd)
    await writeFile(part, partMd)
    await run({ entry, part })
  }
  finally { await rm(dir, { recursive: true, force: true }) }
}
const part = '<h1>Part one</h1>\n\n---\nhide: true\n---\n\n<h1>Part hidden</h1>\n\n---\n\n<h1>Part two</h1>\n'
const h1Edit = (slideNumber, before, after) => ({ slideNumber, target: { kind: 'html', path: [0], tag: 'h1' }, textBefore: before, textAfter: after, delta: { x: 0, y: 0 } })

test('edits on src-imported slides land in the imported file, in one atomic batch', () => withImportedDeck(
  '---\ntheme: syv\n---\n\n<h1>Cover</h1>\n\n---\nsrc: ./part.md\n---\n\n---\n\n<h1>After</h1>\n', part,
  async ({ entry, part: partPath }) => {
    // Visible deck: 1 Cover, 2 Part one, 3 Part two, 4 After.
    assert.equal((await inspectDeckStructure(entry, 3, [0])).receipt.text, 'Part two')
    assert.equal((await inspectDeckStructure(entry, 4, [0])).receipt.text, 'After')
    const before = (await loadDeck(entry)).revision
    const next = await syncDeckVisualChanges(entry, before, [h1Edit(3, 'Part two', 'Edited two'), h1Edit(4, 'After', 'Edited after')])
    const partSource = await readFile(partPath, 'utf8'), entrySource = await readFile(entry, 'utf8')
    assert.match(partSource, /<h1>Edited two<\/h1>/)
    assert.match(partSource, /<h1>Part hidden<\/h1>/)
    assert.match(entrySource, /<h1>Edited after<\/h1>/)
    assert.equal(next, (await loadDeck(entry)).revision)
    await assert.rejects(syncDeckVisualChanges(entry, before, [h1Edit(2, 'Part one', 'Stale')]), /changed/)
  }))

test('a save reports exactly the files it wrote, so the dev server never depends on its file watcher', () => withImportedDeck(
  '---\ntheme: x\n---\n\n<h1>Cover</h1>\n\n---\nsrc: ./part.md\n---\n\n---\n\n<h1>After</h1>\n', part,
  async ({ entry, part: partPath }) => {
    const reported = []
    const written = paths => reported.push(paths.map(path => path === entry ? 'entry' : path === partPath ? 'part' : path).sort())
    await syncDeckVisualChanges(entry, (await loadDeck(entry)).revision, [h1Edit(3, 'Part two', 'Edited two'), h1Edit(4, 'After', 'Edited after')], [], written)
    assert.deepEqual(reported, [['entry', 'part']])
    // A change that leaves the files as they are writes nothing and reports nothing.
    await syncDeckVisualChanges(entry, (await loadDeck(entry)).revision, [h1Edit(4, 'Edited after', 'Edited after')], [], written)
    assert.equal(reported.length, 1)
    // Structure changes report too.
    await syncDeckStructureChange(entry, (await loadDeck(entry)).revision, { action: 'author', slideNumber: 4, element: 'text', text: 'New', x: 50, y: 50, width: 30, height: 12 }, [], written)
    assert.deepEqual(reported.at(-1), ['entry'])
  }))

test('src page ranges resolve to the right imported slide', () => withImportedDeck(
  '<h1>Cover</h1>\n\n---\nsrc: ./part.md#3\n---\n', part,
  async ({ entry }) => {
    assert.equal((await inspectDeckStructure(entry, 2, [0])).receipt.text, 'Part two')
  }))

test('a single-file deck keeps the plain source revision', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'visual-deck-'))
  try {
    const entry = join(dir, 'slides.md')
    await writeFile(entry, hiddenDeck)
    assert.equal((await loadDeck(entry)).revision, revision(hiddenDeck))
  }
  finally { await rm(dir, { recursive: true, force: true }) }
})

test('resize uses fractional local box size without applying viewport zoom twice', () => {
  assert.match(editorSource, /const box = layoutBoxSize\(node\)\s*\n\s*const width = box\.x \* draft\.dimensions\.x\s*\n\s*const height = box\.y \* draft\.dimensions\.y/)
  assert.match(editorSource, /Number\.parseFloat\(size\)/)
  assert.doesNotMatch(editorSource, /node\.offsetWidth \* draft\.dimensions\.x \* factorX/)
})

test('undo waits for autosave and updates visible transforms before HMR', () => {
  assert.match(editorSource, /if \(syncPromise\) await syncPromise[\s\S]*?while \(dirty\.value && !failed\.value\) \{\s*const version = historyVersion\.value\s*await sync\(\)\s*if \(historyVersion\.value === version\) break/)
  assert.match(editorSource, /editorUi\.canUndo = !locked\.value && !failed\.value && \(dirty\.value > 0 \|\| history\.undo\.length > 0\)/)
  assert.match(editorSource, /node\.style\.scale = dimensions\.x === 1 && dimensions\.y === 1 \? ''/)
  assert.match(editorSource, /node\.style\.translate = x \|\| y \? `\$\{x\}px \$\{y\}px` : ''/)
  assert.match(editorSource, /if \(node !== before\.node\) continue/)
})

test('CSSOM and saved translation share the same parser across drags', () => {
  assert.match(editorSource, /currentTranslate = \(node: HTMLElement\): Position => visualTranslate\(node\.style\.translate\)/)
  assert.match(editorSource, /currentSourceTranslate = \(draft: Draft, axis: 'x' \| 'y' = 'x'\) => visualTranslate\(draft\.styleBefore \?\? ''\)\[axis\]/)
})

test('independent HTML resize survives parsing and reverses across repeated saves', () => {
  const base = heading('Agenda for today', { x: 20, y: -5 }, 'Agenda for today')
  const first = { ...base, dimensions: { before: { x: 1, y: 1 }, after: { x: 1.4, y: 1 } } }
  const saved = applyVisualChanges(source, [first])
  assert.match(parseSync(saved, 'slides.md').slides[1].content, /scale: 1\.4 1; translate: 20px -5px/)
  const second = { ...base, delta: { x: -4, y: 8 }, dimensions: { before: { x: 1.4, y: 1 }, after: { x: 1.4, y: 1.3 } } }
  const updated = applyVisualChanges(saved, [second])
  assert.match(parseSync(updated, 'slides.md').slides[1].content, /scale: 1\.4 1\.3; translate: 16px 3px/)
  const history = createVisualHistory()
  history.record([second])
  assert.deepEqual(history.undo[0].backward[0].dimensions, { before: second.dimensions.after, after: second.dimensions.before })
  const undone = applyVisualChanges(updated, history.undo[0].backward)
  assert.equal(undone, saved)
  assert.throws(() => applyVisualChanges(updated, [second]), { status: 409 })
  assert.throws(() => applyVisualChanges(source, [{ ...first, dimensions: { before: first.dimensions.before, after: { x: 5, y: 1 } } }]), /Dimensions must be between/)
})

test('cover resize persists independent axes and restores legacy scalar frontmatter', () => {
  const base = cover('Shared presentation')
  const changed = { ...base, delta: { x: 15, y: -10 }, dimensions: { before: { x: 1, y: 1 }, after: { x: 1.5, y: 1 } } }
  const saved = applyVisualChanges(source, [changed])
  assert.deepEqual(parseSync(saved, 'slides.md').slides[0].frontmatter.visualScale.title, { x: 1.5, y: 1 })
  const next = applyVisualChanges(saved, [{ ...base, dimensions: { before: { x: 1.5, y: 1 }, after: { x: 1.5, y: 1.2 } } }])
  assert.deepEqual(parseSync(next, 'slides.md').slides[0].frontmatter.visualScale.title, { x: 1.5, y: 1.2 })
  assert.throws(() => applyVisualChanges(next, [changed]), { status: 409 })
  const back = applyVisualChanges(saved, [{ ...changed, delta: { x: -15, y: 10 }, dimensions: { before: changed.dimensions.after, after: changed.dimensions.before } }])
  assert.equal(parseSync(back, 'slides.md').slides[0].frontmatter.visualScale, undefined)
  const legacy = applyVisualChanges(source, [{ ...base, scale: { before: 1, after: 1.5 } }])
  const stretched = applyVisualChanges(legacy, [{ ...base, dimensions: { before: { x: 1.5, y: 1.5 }, after: { x: 1.8, y: 1.5 } } }])
  assert.deepEqual(parseSync(stretched, 'slides.md').slides[0].frontmatter.visualScale.title, { x: 1.8, y: 1.5 })
})

test('a second text resize survives an in-flight save and cancellation restores gesture-start width', () => {
  assert.match(editorSource, /draft\.widthBefore = width\s*\n\s*draft\.rotationBefore = rotation/)
  assert.doesNotMatch(editorSource, /draft\.widthBefore = width\s*\n\s*draft\.width = width/)
  assert.match(editorSource, /startWidth: draft\.width, startInlineWidth: node\.style\.width/)
  assert.match(editorSource, /dragging\.draft\.width = dragging\.startWidth!/)
  assert.match(editorSource, /active\.draft\.width = active\.startWidth!/)
})

test('a copied textbox keeps its kind, lands beside the original and resizes like it', () => {
  const deck = `---\nlayout: default\n---\n<div class="slide-shell"></div>\n`
  const authored = applyStructureChange(deck, { action: 'author', slideNumber: 1, identity: '12345678-1234-4234-8234-123456789ac4', shell: 'wrapper', frame: { left: 0, top: 0, width: 100, height: 100 }, element: 'text', text: 'Textbox', x: 50, y: 50, width: 30, height: 12 })
  const receipt = inspectStructureSource(authored, 1, [0, 0])
  const copied = applyStructureChange(authored, { action: 'insert', slideNumber: 1, source: receipt, parentPath: [0], index: 1, identity: '12345678-1234-4234-8234-123456789ac5' })
  const copy = copied.match(/<p [^>]*data-visual-id="12345678-1234-4234-8234-123456789ac5"[^>]*>/)?.[0]
  assert.ok(copy, 'the copy has its own identity')
  assert.match(copy, /data-visual-inserted="text"/)
  assert.match(copy, /left:53%;top:53%/)
  const resize = { slideNumber: 1, target: { kind: 'html', path: [0, 1], tag: 'p' }, textBefore: 'Textbox', textAfter: 'Textbox', delta: { x: 0, y: 0 }, width: { before: 384, after: 420 } }
  assert.match(applyVisualChanges(copied, [resize]), /data-visual-id="12345678-1234-4234-8234-123456789ac5"[^>]*width:420px/)
})

test('slide 1 without a layout renders as a cover, so it takes no new elements', () => {
  const deck = `---\ntitle: Deck\n---\n<div class="slide-shell"></div>\n\n---\n\n<div class="slide-shell"></div>\n`
  const text = { action: 'author', slideNumber: 1, element: 'text', text: 'New', x: 50, y: 68, width: 30, height: 12 }
  assert.throws(() => applyStructureChange(deck, text), /default-layout/)
  assert.match(applyStructureChange(deck, { ...text, slideNumber: 2 }), /data-visual-inserted="text"/)
  assert.throws(() => applyStructureChange(deck, { ...text, slideNumber: 2, element: 'video' }), /Unknown element kind/)
})

test('when slides.md changes elsewhere the editor follows it, and undo starts over', () => {
  // An agent's or the side editor's write used to fail the next save until a reload.
  assert.match(editorSource, /const followOutsideChange = async \(revision: string\) => \{\s*sourceRevision = revision\s*history\.clear\(\)/)
  assert.match(editorSource, /if \(!response\.ok && await changedOutside\(response\.status\)\) return/)
  assert.match(editorSource, /if \(!retry\) throw new OutsideChange\(\)\s*return postEdit\(route, payload, \{ retry: false \}\)/)
  assert.match(editorSource, /import\.meta\.hot\?\.on\('vite:afterUpdate', checkOutsideChange\)/)
  const history = createVisualHistory()
  history.record([heading('Changed')])
  history.clear()
  assert.equal(history.undo.length + history.redo.length, 0)
})

test('the restart button restarts Slidev itself, not only Vite', async () => {
  const cli = await readEditorFile(new URL('../../slidev/node/cli.ts', import.meta.url), 'utf8')
  assert.match(cli, /server\.restart = async \(\) => restartServer\(\)/)
  const plugins = await readEditorFile(new URL('./vite-plugins.ts', import.meta.url), 'utf8')
  assert.match(plugins, /req\.url === '\/restart'[\s\S]*?server\.restart\(\)/)
  assert.match(controlsSource, /fetch\('\/__pi_visual_edit\/restart', \{ method: 'POST' \}\)/)
})

test('structural writes go out against the revision of the editor\'s own last write', () => {
  // Reloading the revision before an insert or delete would let older undo steps
  // skip the conflict check after slides.md changed elsewhere; the editor only
  // takes the file's revision when following such a change, which clears undo.
  assert.deepEqual(editorSource.match(/.*await loadRevision\(\).*/g).map(line => line.trim()), [
    'if (!sourceRevision) await loadRevision()',
    'if (!sourceRevision) await loadRevision()',
  ])
  assert.doesNotMatch(editorSource, /sourceRevision = checked\.revision/)
})

test('textbox authored percent widths resize to pixels and undo back to their responsive source', () => {
  const deck = `---\nlayout: default\n---\n<div class="slide-shell"></div>\n`
  const identity = '12345678-1234-4234-8234-123456789ac2'
  const authored = applyStructureChange(deck, { action: 'author', slideNumber: 1, identity, shell: 'wrapper', frame: { left: 0, top: 0, width: 100, height: 100 }, element: 'text', text: 'Textbox', x: 50, y: 50, width: 30, height: 12 })
  assert.match(authored, /data-visual-width-source="30%"[^>]*width:30%/)
  const target = { kind: 'html', path: [0, 0], tag: 'p' }
  const resize = { slideNumber: 1, target, textBefore: 'Textbox', textAfter: 'Textbox', delta: { x: 0, y: 0 }, width: { before: 384, after: 420 } }
  const saved = applyVisualChanges(authored, [resize])
  assert.match(saved, /data-visual-width="384"/)
  assert.match(saved, /data-visual-width-source="30%"/)
  assert.match(saved, /width:420px/)
  const second = applyVisualChanges(saved, [{ ...resize, width: { before: 420, after: 450 } }])
  assert.match(second, /width:\s*450px/)
  assert.throws(() => applyVisualChanges(saved, [{ ...resize, width: { before: 385, after: 420 } }]), { status: 409 })
  assert.throws(() => applyVisualChanges(authored.replace('data-visual-width-source="30%"', 'data-visual-width-source="29%"'), [resize]), /Existing width belongs/)
  assert.throws(() => applyVisualChanges(authored.replace('width:30%;', 'width:30%;width:50%;'), [resize]), /Multiple inline widths/)
  const undone = applyVisualChanges(saved, [{ ...resize, width: { before: 420, after: 384 } }])
  assert.equal(undone, authored)
  assert.equal(applyVisualChanges(undone, [resize]), saved)

  const frame = `---\nlayout: default\n---\n<div class="frame-shell"></div>\n`
  const framed = applyStructureChange(frame, { action: 'author', slideNumber: 1, identity: '12345678-1234-4234-8234-123456789ac3', shell: 'wrapper', frame: { left: 10, top: 20, width: 80, height: 60 }, element: 'text', text: 'Frame', x: 50, y: 50, width: 20, height: 12 })
  assert.match(framed, /data-visual-width-source="25%"[^>]*width:25%/)
  const frameTarget = { kind: 'html', path: [0, 0], tag: 'p' }
  const frameResize = { ...resize, target: frameTarget, textBefore: 'Frame', textAfter: 'Frame', width: { before: 320, after: 350 } }
  const frameSaved = applyVisualChanges(framed, [frameResize])
  assert.match(frameSaved, /data-visual-width-source="25%"[^>]*width:\s*350px/)
  assert.equal(applyVisualChanges(frameSaved, [{ ...frameResize, width: { before: 350, after: 320 } }]), framed)
  const legacyFrame = framed.replace(/ data-visual-width-source="25%"/, '')
  const legacyFrameSaved = applyVisualChanges(legacyFrame, [frameResize])
  assert.equal(applyVisualChanges(legacyFrameSaved, [{ ...frameResize, width: { before: 350, after: 320 } }]), legacyFrame)

  const legacy = authored.replace(/ data-visual-width-source="30%"/, '')
  const legacySaved = applyVisualChanges(legacy, [resize])
  assert.match(legacySaved, /data-visual-width-source="30%"/)
  assert.equal(applyVisualChanges(legacySaved, [{ ...resize, width: { before: 420, after: 384 } }]), legacy)
})

test('text width is a source-owned reversible CSS width for HTML and cover fields', () => {
  const source = `---\nlayout: default\n---\n<p>Natural wrap</p>\n`
  const target = { kind: 'html', path: [0], tag: 'p' }
  const change = { slideNumber: 1, target, textBefore: 'Natural wrap', textAfter: 'Natural wrap', delta: { x: 0, y: 0 }, width: { before: 120, after: 240 } }
  const resized = applyVisualChanges(source, [change])
  assert.match(resized, /data-visual-width="120"/)
  assert.match(resized, /width: 240px/)
  const wider = applyVisualChanges(resized, [{ ...change, width: { before: 240, after: 310 } }])
  assert.match(wider, /data-visual-width="120"[^>]*width: 310px/)
  assert.equal(applyVisualChanges(wider, [{ ...change, width: { before: 310, after: 240 } }]), resized)
  const restored = applyVisualChanges(resized, [{ ...change, width: { before: 240, after: 120 } }])
  assert.equal(restored, source)
  assert.throws(() => applyVisualChanges(source.replace('<p>', '<p style="width: 120px">'), [change]), /Existing width belongs/)
  const unrelated = `---\nlayout: default\n---\n<p class="body-prose" data-visual-id="12345678-1234-4234-8234-123456789ac4" style="position:absolute;left:50%;top:50%;width:30%;height:12%;transform:translate(-50%,-50%)">User</p>`
  const unrelatedResize = { ...change, target: { kind: 'html', path: [0], tag: 'p' }, textBefore: 'User', width: { before: 384, after: 420 } }
  assert.throws(() => applyVisualChanges(unrelated, [unrelatedResize]), /Existing width belongs/)
  assert.throws(() => applyVisualChanges(unrelated.replace('data-visual-id=', 'data-visual-width-source="30%" data-visual-id='), [unrelatedResize]), /Textbox width ownership no longer matches/)
  const fractional = { ...change, width: { before: 498.578, after: 253.24 } }
  const fractionalSaved = applyVisualChanges(source, [fractional])
  assert.equal(applyVisualChanges(fractionalSaved, [{ ...fractional, width: { before: 253.24, after: 498.578 } }]), source)

  const cover = `---\nlayout: cover-classic\ntitle: Heading\n---\n`
  const coverChange = { ...change, target: { kind: 'frontmatter', field: 'title' }, textBefore: 'Heading', textAfter: 'Heading', width: { before: 300, after: 420 } }
  const coverResized = applyVisualChanges(cover, [coverChange])
  assert.equal(parseSync(coverResized, 'slides.md').slides[0].frontmatter.visualWidth.title.value, 420)
  const coverRestored = applyVisualChanges(coverResized, [{ ...coverChange, textAfter: 'Heading', width: { before: 420, after: 300 } }])
  assert.equal(parseSync(coverRestored, 'slides.md').slides[0].frontmatter.visualWidth, undefined)
  assert.equal(coverRestored, cover)
})

test('source-backed text and image deletion round-trip through server receipts', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'visual-delete-html-'))
  const entry = join(directory, 'slides.md')
  const original = '---\nlayout: default\n---\n<div class="frame"><p>Keep</p><div class="body-prose">Remove me</div><img src="/photo.png" alt="Photo" /></div>\n'
  try {
    await writeFile(entry, original)
    for (const path of [[0, 1], [0, 2]]) {
      const { receipt } = await inspectDeckStructure(entry, 1, path)
      const deleted = await syncDeckStructureChange(entry, (await loadDeck(entry)).revision, {
        action: 'delete', slideNumber: 1, path: receipt.path, tag: receipt.tag, hash: receipt.hash,
      })
      assert.ok(deleted.deletionToken)
      await assert.rejects(syncDeckStructureChange(entry, revision(original), { action: 'restore', slideNumber: 1, token: deleted.deletionToken }), { status: 409 })
      const reduced = await readFile(entry, 'utf8')
      assert.notEqual(reduced, original)
      const restored = await syncDeckStructureChange(entry, deleted.revision, { action: 'restore', slideNumber: 1, token: deleted.deletionToken })
      assert.equal(await readFile(entry, 'utf8'), original)
      await assert.rejects(syncDeckStructureChange(entry, restored.revision, { action: 'restore', slideNumber: 1, token: deleted.deletionToken }), { status: 409 })
    }
    const parent = (await inspectDeckStructure(entry, 1, [0])).receipt
    await assert.rejects(syncDeckStructureChange(entry, (await loadDeck(entry)).revision, {
      action: 'delete', slideNumber: 1, path: [0, 1], tag: 'div', hash: '0'.repeat(64),
    }), { status: 409 })
    await assert.rejects(syncDeckStructureChange(entry, (await loadDeck(entry)).revision, {
      action: 'delete', slideNumber: 1, path: parent.path, tag: parent.tag, hash: parent.hash,
    }), /leaf text and image/)
    assert.equal(await readFile(entry, 'utf8'), original)
    const empty = '---\nlayout: default\n---\n<div class="frame-content">  </div>\n'
    await writeFile(entry, empty)
    const container = (await inspectDeckStructure(entry, 1, [0])).receipt
    await assert.rejects(syncDeckStructureChange(entry, (await loadDeck(entry)).revision, {
      action: 'delete', slideNumber: 1, path: container.path, tag: container.tag, hash: container.hash,
    }), /leaf text and image/)
    for (const single of ['---\nlayout: default\n---\n<p>Only</p>', '---\nlayout: default\n---\n<p>Only</p>\n']) {
      await writeFile(entry, single)
      const receipt = (await inspectDeckStructure(entry, 1, [0])).receipt
      const gone = await syncDeckStructureChange(entry, (await loadDeck(entry)).revision, {
        action: 'delete', slideNumber: 1, path: receipt.path, tag: receipt.tag, hash: receipt.hash,
      })
      await syncDeckStructureChange(entry, gone.revision, { action: 'restore', slideNumber: 1, token: gone.deletionToken })
      assert.equal(await readFile(entry, 'utf8'), single)
    }
    const indented = '---\nlayout: default\n---\n<div class="frame-content">\n    <p>Remove</p>\n    <img src="/photo.png" />\n</div>\n'
    await writeFile(entry, indented)
    const first = (await inspectDeckStructure(entry, 1, [0, 0])).receipt
    const gone = await syncDeckStructureChange(entry, (await loadDeck(entry)).revision, {
      action: 'delete', slideNumber: 1, path: first.path, tag: first.tag, hash: first.hash,
    })
    assert.match(await readFile(entry, 'utf8'), /<div class="frame-content">\n    <img src="\/photo.png" \/>/)
    await syncDeckStructureChange(entry, gone.revision, { action: 'restore', slideNumber: 1, token: gone.deletionToken })
    assert.equal(await readFile(entry, 'utf8'), indented)
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('slide 1 without a layout is a cover to text sync too, so its title saves to frontmatter', () => {
  const deck = `---\ntitle: Deck\n---\n\n---\n\n<p>Body</p>\n`
  const change = { slideNumber: 1, target: { kind: 'frontmatter', field: 'title' }, textBefore: 'Deck', textAfter: 'Nyt deck', delta: { x: 0, y: 0 } }
  assert.match(applyVisualChanges(deck, [change]), /^---\ntitle: Nyt deck\n---/)
})

test('"- " makes a list only in an HTML element, and the list is a format of its own', () => {
  // A cover field is formatted text too, but the server refuses a list there.
  assert.match(editorSource, /draft\.target\.kind !== 'html' \|\| !isListHost\(node\.tagName\)\) return false/)
  // A format inputType keeps making a list and making it text again apart from the typing around it.
  assert.match(editorSource, /writeFormatted\(draft, list, 0, 'formatIndent'\)/)
  // The space is typed before the list is made, so undoing the list gives "- " back, not "-".
  assert.match(editorSource, /writeFormatted\(draft, insertInlineText\(markup, 1, 1, ' '\), 2, 'insertText'\)[\s\S]{0,240}?writeFormatted\(draft, list, 0, 'formatIndent'\)/)
  assert.match(editorSource, /undo \? 2 : 0, 'formatOutdent'\)/)
})

test('a right click, Ctrl-click on a Mac included, opens the context menu; only a rotation in progress blocks it', () => {
  const handler = editorSource.match(/const onContextMenu = \(event: MouseEvent\) => \{[\s\S]*?\n    \}\n/)?.[0] ?? ''
  assert.match(handler, /dragging\?\.mode === 'rotate'/)
  assert.doesNotMatch(handler, /ctrlKey|metaKey|altKey/)
})
