import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyInlineFormat, deleteInlineRange, inlineFormatsAt, inlineLength, inlinePlainText, inlineSourceHtml, inlineWordAt, insertInlineText, isListMarkup, listToMarkup, markupSourceHtml, markupToList, normalizeColor, normalizeFontSize, parseInlineMarkup, parseListMarkup, serializeInline } from './visual-inline.ts'
import { applyVisualChanges } from './visual-sync.ts'
import { inspectStructureSource } from './visual-structure.ts'
import { createVisualHistory } from './visual-history.ts'

const deck = body => `---\nlayout: default\n---\n<div class="frame-shell">\n  ${body}\n</div>\n`
const edit = (source, before, after, path = [0, 0], tag = 'p') =>
  applyVisualChanges(source, [{ slideNumber: 1, target: { kind: 'html', path, tag }, textBefore: before, textAfter: after, delta: { x: 0, y: 0 }, rich: true }])
const markupOf = (source, path = [0, 0]) => inspectStructureSource(source, 1, path).markup

test('a saved edit can be applied again after a source receipt roundtrip', () => {
  for (const [textAfter, rich] of [
    ['a  quick edit', false], ['a quick edit  ', false],
    ['<strong>a  quick edit</strong>  ', true],
  ]) {
    let source = deck('<p>before</p>')
    const first = applyVisualChanges(source, [{ slideNumber: 1,
      target: { kind: 'html', path: [0, 0], tag: 'p' }, textBefore: 'before',
      textAfter, rich, delta: { x: 0, y: 0 } }])
    const receipt = inspectStructureSource(first, 1, [0, 0])
    assert.equal(receipt.markup, textAfter)
    source = applyVisualChanges(first, [{ slideNumber: 1,
      target: { kind: 'html', path: receipt.path, tag: receipt.tag },
      textBefore: receipt.markup, textAfter: rich ? '<strong>a  quick edit!</strong>  ' : `${textAfter}!`,
      rich, delta: { x: 0, y: 0 } }])
    assert.equal(inspectStructureSource(source, 1, [0, 0]).markup,
      rich ? '<strong>a  quick edit!</strong>  ' : `${textAfter}!`)
  }
})

test('rich source encoding round-trips boundary spaces without changing authored NBSP', () => {
  for (const markup of ['', ' ', '  ', '<strong>x</strong> ', ' <strong>x</strong>', 'x\n ', '10\u00a0kg',
    '<strong>x</strong> ', 'before <strong>after</strong>',
    '<strong>\u00a0</strong>', '<span style="color: teal">\u00a0</span>',
    '\u00a0<strong>x</strong>', '<strong>x</strong>\u00a0',
    '<strong> </strong>', '<strong>  </strong>',
    ' <strong>x</strong> ', '  <strong>x</strong>  ']) {
    const source = edit(deck('<p>before</p>'), 'before', markup)
    assert.equal(markupOf(source), markup)
    const receipt = inspectStructureSource(source, 1, [0, 0])
    const edited = edit(source, receipt.markup, `${markup}!`)
    assert.equal(markupOf(edited), `${markup}!`)
  }
  assert.throws(() => edit(deck('<p><a href="/unsafe">before</a></p>'), 'before', '<strong>after</strong>'))
  assert.throws(() => edit(deck('<p>changed externally</p>'), 'before', 'after'))
})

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

test('list markup is one bare <ul> of <li> items holding formatted text without line breaks', () => {
  for (const markup of ['<ul><li>a</li></ul>', '<ul><li>a <strong>b</strong></li><li></li><li>&amp;</li></ul>'])
    assert.equal(markupSourceHtml(markup), markup)
  for (const markup of ['<ul></ul>', '<ul><li>a\nb</li></ul>', '<ul class="x"><li>a</li></ul>', '<ul><li class="x">a</li></ul>', '<ol><li>a</li></ol>', 'x<ul><li>a</li></ul>', '<ul><li>a</li></ul>x', '<ul> <li>a</li></ul>', '<ul><li><ul><li>a</li></ul></li></ul>', '<ul><li><b>a</b></li></ul>', '<ul><li>a</ul>'])
    assert.equal(parseListMarkup(markup), null, markup)
  assert.equal(isListMarkup('a'), false)
  // Items count one boundary character between them, as a line break counts.
  assert.equal(inlineLength('<ul><li>ab</li><li>c</li></ul>'), 4)
  // Items run together in the plain text, as the rendered list's textContent does.
  assert.equal(inlinePlainText('<ul><li>a</li><li>b</li></ul>'), 'ab')
})

test('a text becomes a list line by line and back, keeping every character and format', () => {
  const text = 'one <strong>two\nthree</strong>\nfour'
  const list = markupToList(text)
  assert.equal(list, '<ul><li>one <strong>two</strong></li><li><strong>three</strong></li><li>four</li></ul>')
  // Back as text, a line break sits between the tags; it renders the same.
  assert.equal(listToMarkup(list), 'one <strong>two</strong>\n<strong>three</strong>\nfour')
  assert.equal(inlinePlainText(listToMarkup(list)), inlinePlainText(text))
  assert.equal(markupToList(''), '<ul><li></li></ul>')
  assert.equal(listToMarkup('<ul><li></li></ul>'), '')
})

test('typing in a list: a new line is a new item, deleting a boundary joins items', () => {
  const list = '<ul><li>ab</li><li>cd</li></ul>'
  assert.equal(insertInlineText(list, 1, 1, '\n'), '<ul><li>a</li><li>b</li><li>cd</li></ul>')
  assert.equal(insertInlineText(list, 5, 5, '\n'), '<ul><li>ab</li><li>cd</li><li></li></ul>')
  assert.equal(deleteInlineRange(list, 2, 3), '<ul><li>abcd</li></ul>')
  assert.equal(deleteInlineRange(list, 0, 5), '<ul><li></li></ul>')
  // Typed text continues the format before it, and a pasted line break splits the item.
  assert.equal(insertInlineText('<ul><li><strong>a</strong></li></ul>', 1, 1, 'b\nc'), '<ul><li><strong>ab</strong></li><li><strong>c</strong></li></ul>')
  // At the start of an item it starts plain, whatever ended the item before.
  assert.equal(insertInlineText('<ul><li><em>a</em></li><li>b</li></ul>', 2, 2, 'x'), '<ul><li><em>a</em></li><li>xb</li></ul>')
  // Formatting across items formats each item's part.
  assert.equal(applyInlineFormat(list, 1, 4, { mark: 'strong' }), '<ul><li>a<strong>b</strong></li><li><strong>c</strong>d</li></ul>')
  assert.deepEqual(inlineFormatsAt('<ul><li><em>a</em></li><li>b</li></ul>', 0, 3), {})
  assert.deepEqual(inlineWordAt(list, 4), [3, 5])
  // Outside lists, inserting works on the same model.
  assert.equal(insertInlineText('a <strong>b</strong>', 3, 3, 'c\nd'), 'a <strong>bc\nd</strong>')
})

test('a list round-trips through slides.md in a list host, and back to a paragraph', () => {
  const source = deck('<div class="body">- one<br data-visual-line-break>two</div>')
  assert.equal(markupOf(source), '- one\ntwo')
  const list = markupToList(deleteInlineRange('- one\ntwo', 0, 2))
  const saved = edit(source, '- one\ntwo', list, [0, 0], 'div')
  assert.match(saved, /<div class="body"><ul><li>one<\/li><li>two<\/li><\/ul><\/div>/)
  assert.equal(markupOf(saved), list)
  const formatted = applyInlineFormat(list, 0, 3, { mark: 'em' })
  const twice = edit(saved, list, formatted, [0, 0], 'div')
  assert.match(twice, /<ul><li><em>one<\/em><\/li><li>two<\/li><\/ul>/)
  assert.equal(markupOf(twice), formatted)
  const text = listToMarkup(formatted)
  const back = edit(twice, formatted, text, [0, 0], 'div')
  assert.match(back, /<div class="body" data-visual-multiline="">/)
  assert.equal(markupOf(back), '<em>one</em>\ntwo')
})

test('an authored list reads as list markup; one with other markup stays locked', () => {
  const authored = deck('<div>\n    <ul>\n      <li>a <strong>b</strong></li>\n      <li>c</li>\n    </ul>\n  </div>')
  assert.equal(markupOf(authored), '<ul><li>a <strong>b</strong></li><li>c</li></ul>')
  const saved = edit(authored, '<ul><li>a <strong>b</strong></li><li>c</li></ul>', '<ul><li>a <strong>b</strong></li><li>c</li><li>d</li></ul>', [0, 0], 'div')
  // The list is rewritten in place; the authored indentation around it stays.
  assert.match(saved, /<div>\n    <ul><li>a <strong>b<\/strong><\/li><li>c<\/li><li>d<\/li><\/ul>\n  <\/div>/)
  for (const body of ['<div><ul class="x"><li>a</li></ul></div>', '<div><ul><li>a</li></ul><p>b</p></div>', '<div><ol><li>a</li></ol></div>', '<div><ul><li>a<br data-visual-line-break>b</li></ul></div>'])
    assert.equal(markupOf(deck(body)), null, body)
})

test('a list is refused in an element that may not hold one', () => {
  const source = deck('<p>- one</p>')
  assert.throws(() => edit(source, '- one', '<ul><li>one</li></ul>'), /cannot hold a list/)
  // A <ul> inside a <p> is not read as a list either.
  assert.equal(markupOf(deck('<p><ul><li>a</li></ul></p>')), null)
})
