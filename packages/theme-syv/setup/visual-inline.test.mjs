import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyInlineFormat, deleteInlineRange, inlineFormatsAt, inlineLength, inlinePlainText, inlineSourceHtml, inlineWordAt, normalizeColor, normalizeFontSize, parseInlineMarkup, serializeInline } from './visual-inline.ts'
import { applyVisualChanges } from './visual-sync.ts'
import { inspectStructureSource } from './visual-structure.ts'
import { createVisualHistory } from './visual-history.ts'

const deck = body => `---\nlayout: default\n---\n<div class="frame-shell">\n  ${body}\n</div>\n`
const edit = (source, before, after, path = [0, 0], tag = 'p') =>
  applyVisualChanges(source, [{ slideNumber: 1, target: { kind: 'html', path, tag }, textBefore: before, textAfter: after, delta: { x: 0, y: 0 }, rich: true }])
const markupOf = (source, path = [0, 0]) => inspectStructureSource(source, 1, path).markup

test('markup parses only text, saved breaks and the listed inline tags', () => {
  for (const markup of ['plain', 'a &amp; b &lt;c&gt;', '<strong>a</strong> <em>b</em> <u>c</u> <s>d</s>', 'one\ntwo', '<span style="font-size: 1.5em; color: #ff0000">x</span>', '<strong><em>both</em></strong>'])
    assert.equal(serializeInline(parseInlineMarkup(markup)), markup)
  for (const markup of ['<b>x</b>', '<strong class="x">x</strong>', '<span>x</span>', '<span style="position: fixed">x</span>', '<span style="color: red; background: url(x)">x</span>', '<strong>x', 'x</em>', 'a & b', '<script>x</script>', '<img src=x>', 'a > b', '<span style="color: expression(x)">x</span>'])
    assert.equal(parseInlineMarkup(markup), null, markup)
  assert.equal(inlinePlainText('<strong>a</strong> &amp; b\nc'), 'a & b\nc')
  assert.equal(inlineLength('<strong>ab</strong>\nc'), 4)
})

test('colours and sizes have one spelling on both sides', () => {
  assert.equal(normalizeColor('#F00'), '#ff0000')
  assert.equal(normalizeColor('rgb(255, 0, 0)'), '#ff0000')
  assert.equal(normalizeColor('RED'), 'red')
  assert.equal(normalizeColor('var(--accent)'), 'var(--accent)')
  assert.equal(normalizeColor('red;position:fixed'), null)
  assert.equal(normalizeFontSize('1.50em'), '1.5em')
  assert.equal(normalizeFontSize('32PX'), '32px')
  assert.equal(normalizeFontSize('-1em'), null)
  assert.equal(normalizeFontSize('calc(1em + 1px)'), null)
})

test('a mark toggles on a sub-range, nests with another, and comes off again', () => {
  const bold = applyInlineFormat('Hello big world', 6, 9, { mark: 'strong' })
  assert.equal(bold, 'Hello <strong>big</strong> world')
  const both = applyInlineFormat(bold, 6, 9, { mark: 'em' })
  assert.equal(both, 'Hello <strong><em>big</em></strong> world')
  assert.deepEqual(inlineFormatsAt(both, 6, 9), { strong: true, em: true })
  // A range partly bold becomes bold throughout; a range fully bold loses it.
  assert.equal(applyInlineFormat(bold, 4, 9, { mark: 'strong' }), 'Hell<strong>o big</strong> world')
  assert.equal(applyInlineFormat(bold, 7, 8, { mark: 'strong' }), 'Hello <strong>b</strong>i<strong>g</strong> world')
  assert.equal(applyInlineFormat(applyInlineFormat(both, 6, 9, { mark: 'em' }), 6, 9, { mark: 'strong' }), 'Hello big world')
  assert.equal(applyInlineFormat('a b', 0, 3, { mark: 's' }), '<s>a b</s>')
  assert.equal(applyInlineFormat('a b', 2, 2, { mark: 'u' }), 'a b')
})

test('size and colour are one span, set and removed independently', () => {
  const sized = applyInlineFormat('Hello world', 0, 5, { fontSize: '1.5em' })
  assert.equal(sized, '<span style="font-size: 1.5em">Hello</span> world')
  const coloured = applyInlineFormat(sized, 0, 5, { color: '#FF0000' })
  assert.equal(coloured, '<span style="font-size: 1.5em; color: #ff0000">Hello</span> world')
  assert.deepEqual(inlineFormatsAt(coloured, 1, 3), { fontSize: '1.5em', color: '#ff0000' })
  assert.equal(applyInlineFormat(coloured, 0, 5, { fontSize: null }), '<span style="color: #ff0000">Hello</span> world')
  assert.equal(applyInlineFormat(applyInlineFormat(coloured, 0, 5, { fontSize: null }), 0, 5, { color: null }), 'Hello world')
  assert.throws(() => applyInlineFormat('x', 0, 1, { color: 'url(x)' }), /Invalid color/)
})

test('deleting across tags keeps the formats of the characters left', () => {
  assert.equal(deleteInlineRange('a<strong>bc</strong>d', 2, 4), 'a<strong>b</strong>')
  assert.equal(deleteInlineRange('<em>ab</em>\n<em>cd</em>', 2, 3), '<em>abcd</em>')
  assert.deepEqual(inlineWordAt('Hello big world', 7), [6, 9])
  assert.equal(inlineWordAt('a  b', 2), null)
})

test('bold applied to part of a plain element is written into slides.md and read back as the same markup', () => {
  const source = deck('<p class="lead">Hello big world</p>')
  assert.equal(markupOf(source), 'Hello big world')
  const after = applyInlineFormat('Hello big world', 6, 9, { mark: 'strong' })
  const saved = edit(source, 'Hello big world', after)
  assert.match(saved, /<p class="lead">Hello <strong>big<\/strong> world<\/p>/)
  assert.equal(markupOf(saved), after)
  // Nested italic on top, then a size and colour span.
  const nested = applyInlineFormat(after, 6, 9, { mark: 'em' })
  const twice = edit(saved, after, nested)
  assert.match(twice, /Hello <strong><em>big<\/em><\/strong> world/)
  const styled = applyInlineFormat(nested, 0, 5, { color: '#0d9488' })
  const thrice = edit(twice, nested, styled)
  assert.match(thrice, /<span style="color: #0d9488">Hello<\/span> <strong><em>big<\/em><\/strong> world/)
  // Removing every format returns the original source.
  const cleared = ['strong', 'em'].reduce((m, mark) => applyInlineFormat(m, 6, 9, { mark }), applyInlineFormat(styled, 0, 5, { color: null }))
  assert.equal(edit(thrice, styled, cleared), source)
})

test('typing inside and around a tag keeps the tag', () => {
  const source = deck('<p>Hello <strong>big</strong> world</p>')
  assert.equal(markupOf(source), 'Hello <strong>big</strong> world')
  const inside = edit(source, 'Hello <strong>big</strong> world', 'Hello <strong>bigger</strong> world')
  assert.match(inside, /<p>Hello <strong>bigger<\/strong> world<\/p>/)
  const around = edit(inside, 'Hello <strong>bigger</strong> world', 'Oh hello <strong>bigger</strong> world!\nNext')
  assert.match(around, /<p data-visual-multiline="">Oh hello <strong>bigger<\/strong> world!<br data-visual-line-break>Next<\/p>/)
  assert.equal(markupOf(around), 'Oh hello <strong>bigger</strong> world!\nNext')
  // Special characters stay escaped in the source.
  const escaped = edit(source, 'Hello <strong>big</strong> world', 'A &amp; B &lt;tag&gt; <strong>big</strong>')
  assert.match(escaped, /<p>A &amp; B &lt;tag&gt; <strong>big<\/strong><\/p>/)
})

test('authored spellings that mean the same thing read as one markup', () => {
  const source = deck('<p>Hi <span style="COLOR:#F00;font-size:2EM">there</span><strong></strong></p>')
  assert.equal(markupOf(source), 'Hi <span style="font-size: 2em; color: #ff0000">there</span>')
  assert.match(edit(source, 'Hi <span style="font-size: 2em; color: #ff0000">there</span>', 'Hi <span style="font-size: 2em; color: #ff0000">there!</span>'),
    /<p>Hi <span style="font-size: 2em; color: #ff0000">there!<\/span><\/p>/)
})

test('elements with other markup stay locked: no markup in the receipt and a formatted save is refused', () => {
  for (const body of ['<p>Go <a href="/x">here</a></p>', '<p>A <strong class="accent">b</strong></p>', '<p>A <b>b</b></p>', '<p>A <span class="tabular">b</span></p>', '<p>A <!-- note --></p>', '<p>A {{ x }}</p>', '<p>A <br> b</p>']) {
    const source = deck(body)
    assert.equal(markupOf(source), null, body)
    assert.throws(() => edit(source, 'A', 'A <strong>b</strong>'), { status: 409 }, body)
  }
  const source = deck('<p>Hello</p>')
  assert.throws(() => edit(source, 'Hello', '<b>Hello</b>'), /Invalid formatted text/)
  assert.throws(() => edit(source, 'Hello', '<span style="position: fixed">Hello</span>'), /Invalid formatted text/)
  assert.throws(() => edit(source, 'Hullo', '<strong>Hello</strong>'), { status: 409 })
  // Mixed headings keep their text-run edits; formatted text is the whole element only.
  assert.throws(() => applyVisualChanges(source, [{ slideNumber: 1, target: { kind: 'html', path: [0, 0], tag: 'p', textNode: 0 }, textBefore: 'Hello', textAfter: 'Hi', delta: { x: 0, y: 0 }, rich: true }]), /Invalid formatted text/)
})

test('plain-text changes without the rich flag behave as before', () => {
  const source = deck('<p>Hello</p>')
  assert.match(applyVisualChanges(source, [{ slideNumber: 1, target: { kind: 'html', path: [0, 0], tag: 'p' }, textBefore: 'Hello', textAfter: '<b>x</b>', delta: { x: 0, y: 0 } }]), /<p>&lt;b&gt;x&lt;\/b&gt;<\/p>/)
})

test('formatting undoes and redoes through history like typing', () => {
  const history = createVisualHistory()
  let source = deck('<p>Hello big world</p>')
  const original = source
  const step = (before, after) => {
    const change = { slideNumber: 1, target: { kind: 'html', path: [0, 0], tag: 'p' }, textBefore: before, textAfter: after, delta: { x: 0, y: 0 }, rich: true }
    source = applyVisualChanges(source, [change])
    history.record([change])
  }
  const bold = applyInlineFormat('Hello big world', 6, 9, { mark: 'strong' })
  step('Hello big world', bold)
  const typed = 'Hello <strong>big</strong> world!'
  step(bold, typed)
  // Consecutive text saves of one element merge into one step unless one is marked a format.
  assert.equal(history.undo.length, 1)
  const [entry] = history.undo
  assert.equal(entry.backward[0].rich, true)
  const undone = applyVisualChanges(source, entry.backward)
  assert.equal(undone, original)
  assert.equal(applyVisualChanges(undone, entry.forward), source)
  assert.equal(inlineSourceHtml(parseInlineMarkup('a\nb')), 'a<br data-visual-line-break>b')
})

test('a receipt reads a space at the edge of a nested tag as a space between words', () => {
  const source = deck('<p class="lead"><span style="color: #ff0000">Hello </span><strong>big</strong> world</p>')
  assert.equal(inspectStructureSource(source, 1, [0, 0]).text, 'Hello big world')
  // The browser sends the text it renders; the element is found by it.
  const hinted = inspectStructureSource(source, 1, [0, 0], { tag: 'p', className: 'lead', text: 'Hello big world', occurrence: 0, candidateCount: 1 })
  assert.equal(hinted.markup, '<span style="color: #ff0000">Hello </span><strong>big</strong> world')
})

test('spaces and punctuation in a selection do not decide its format', () => {
  // Firefox's double-click on the bold word selects "fed," with the comma after it.
  const markup = 'Her er <strong>fed</strong>, tekst'
  assert.deepEqual(inlineFormatsAt(markup, 7, 11), { strong: true })
  assert.equal(applyInlineFormat(markup, 7, 11, { mark: 'strong' }), 'Her er fed, tekst')
  assert.deepEqual(inlineFormatsAt(' <em>a</em> ', 0, 3), { em: true })
  assert.deepEqual(inlineFormatsAt('<span style="color: #ff0000">rød</span>.', 0, 4), { color: '#ff0000' })
  // A word that is only partly bold still reads as not bold, and Cmd+B makes it all bold.
  assert.deepEqual(inlineFormatsAt('<strong>fe</strong>d', 0, 3), {})
  assert.equal(applyInlineFormat('<strong>fe</strong>d, x', 0, 4, { mark: 'strong' }), '<strong>fed,</strong> x')
  // Only punctuation selected: it decides by itself.
  assert.deepEqual(inlineFormatsAt('a<strong>,</strong> b', 1, 2), { strong: true })
})
