import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSync, plainTitle, resolveConfig } from '@slidev/parser'
import { fieldHtml, fieldMarkup, fieldText, fieldValue } from './visual-inline.ts'
import { applyVisualChanges } from './visual-sync.ts'

// Frontmatter fields: text a layout shows from frontmatter (data-frontmatter), kept as formatted text.

const coverDeck = fields => `---\nlayout: cover\n${fields}\n---\n\n---\n\n<p>Next</p>\n`
const coverEdit = (source, field, before, after, rich = true) =>
  applyVisualChanges(source, [{ slideNumber: 1, target: { kind: 'frontmatter', field }, textBefore: before, textAfter: after, delta: { x: 0, y: 0 }, ...(rich && { rich }) }])
const frontmatterOf = source => parseSync(source, 'slides.md').slides[0].frontmatter

test('a frontmatter field reads as markup when it parses, else as its plain text', () => {
  assert.equal(fieldMarkup('Plain title'), 'Plain title')
  assert.equal(fieldMarkup('R&D: a < b > c'), 'R&amp;D: a &lt; b &gt; c')
  assert.equal(fieldMarkup('<strong>Bold</strong> &amp; more'), '<strong>Bold</strong> &amp; more')
  assert.equal(fieldMarkup('<b>not ours</b>'), '&lt;b&gt;not ours&lt;/b&gt;')
  assert.equal(fieldMarkup(2026), '2026')
  assert.equal(fieldMarkup(undefined), '')
  assert.equal(fieldMarkup('one\r\ntwo'), 'one\ntwo')
  // Plain text is stored as written; markup only when the text would read back differently.
  assert.equal(fieldValue('R&amp;D: a &lt; b'), 'R&D: a < b')
  assert.equal(fieldValue('&lt;em&gt;literal&lt;/em&gt;'), '&lt;em&gt;literal&lt;/em&gt;')
  assert.equal(fieldValue('a &amp;amp; b'), 'a &amp;amp; b')
  for (const markup of ['Plain', 'R&amp;D', '&lt;em&gt;x&lt;/em&gt;', '<em>x</em> &amp; y', 'a &amp;amp; b', 'one\ntwo'])
    assert.equal(fieldMarkup(fieldValue(markup)), markup, markup)
})

test('a frontmatter field renders as escaped text and only the inline formatting tags', () => {
  assert.equal(fieldHtml('<strong>Big</strong> day'), '<strong>Big</strong> day')
  assert.equal(fieldHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;')
  assert.equal(fieldHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;')
  assert.equal(fieldHtml('<span style="color: red; background: url(x)">x</span>'), '&lt;span style="color: red; background: url(x)"&gt;x&lt;/span&gt;')
  assert.equal(fieldHtml('<strong onclick="x()">x</strong>'), '&lt;strong onclick="x()"&gt;x&lt;/strong&gt;')
  assert.equal(fieldHtml('<span style="color: #F00">x</span>'), '<span style="color: #ff0000">x</span>')
  assert.equal(fieldHtml('one\ntwo'), 'one<br data-visual-line-break>two')
  assert.equal(fieldHtml(undefined), '')
  assert.equal(fieldText('<strong>R</strong>&amp;D'), 'R&D')
})

test('formatted frontmatter text round-trips through frontmatter with quotes, colons and #', () => {
  const cases = [
    ['title', 'Shared presentation', '<strong>Shared</strong> presentation'],
    ['subtitle', 'Demo of PR #36: select and format', 'Demo of PR <em>#36</em>: <span style="color: #ff0000">select</span> and format'],
    ['subtitle', 'Say "hi"', '<u>Say</u> "hi" — it\'s <s>here</s>'],
    ['title', '# not a comment', '# <strong>not</strong> a comment: really'],
    ['title', '\'quoted\'', '<em>\'quoted\'</em> &amp; "double"'],
    ['subtitle', 'Line one', '<strong>Line</strong> one\ntwo: <em>#3</em>'],
    ['chip', '- dash: [x] {y}', '<span style="font-size: 1.25em; color: var(--accent)">- dash</span>: [x] {y}'],
  ]
  for (const [field, plain, markup] of cases) {
    const source = coverDeck(`layout: cover-classic\n${field}: ${JSON.stringify(plain)}`).replace('layout: cover\n', '')
    const before = fieldMarkup(frontmatterOf(source)[field])
    const saved = coverEdit(source, field, before, markup)
    const value = frontmatterOf(saved)[field]
    assert.equal(value, markup, `${field} stores the markup:\n${saved}`)
    assert.equal(fieldMarkup(value), markup)
    // The slide after the cover is untouched.
    assert.ok(saved.endsWith('\n---\n\n<p>Next</p>\n'))
    // A second edit reads the saved field back as the same markup.
    const again = coverEdit(saved, field, markup, `${markup} x`)
    assert.equal(fieldMarkup(frontmatterOf(again)[field]), `${markup} x`)
    // Back to plain text, stored as plain text again.
    const restored = coverEdit(saved, field, markup, before)
    assert.equal(frontmatterOf(restored)[field], plain)
  }
})

test('frontmatter edits keep plain text plain and refuse markup they cannot parse or stale text', () => {
  const source = coverDeck('title: R&D <rocks>\nsubtitle: x')
  assert.equal(fieldMarkup(frontmatterOf(source).title), 'R&amp;D &lt;rocks&gt;')
  const saved = coverEdit(source, 'title', 'R&amp;D &lt;rocks&gt;', 'R&amp;D &lt;rolls&gt;')
  assert.equal(frontmatterOf(saved).title, 'R&D <rolls>')
  assert.throws(() => coverEdit(source, 'title', 'R&amp;D &lt;rocks&gt;', '<b>x</b>'), /Invalid formatted text/)
  assert.throws(() => coverEdit(source, 'title', 'R&amp;D &lt;rocks&gt;', '<span style="position: fixed">x</span>'), /Invalid formatted text/)
  assert.throws(() => coverEdit(source, 'title', 'R&D <rocks>', 'x'), /Frontmatter text changed/)
  // A change without `rich` still compares and writes the raw value.
  const plain = coverEdit(source, 'subtitle', 'x', 'y: #1', false)
  assert.equal(frontmatterOf(plain).subtitle, 'y: #1')
})

test('a formatted title shows as text in slide titles and the deck title', () => {
  const title = '<strong>Big</strong> R&amp;D <span style="color: #ff0000">day</span>'
  const source = coverDeck(`title: ${JSON.stringify(title)}`)
  const parsed = parseSync(source, 'slides.md')
  assert.equal(parsed.slides[0].title, 'Big R&D day')
  assert.equal(resolveConfig(parsed.slides[0].frontmatter).title, 'Big R&D day')
  assert.equal(plainTitle('R&amp;D plain'), 'R&amp;D plain')
})

test('any layout can show frontmatter text, and only plain text fields can be edited', () => {
  // Not only covers: a theme's own layout that marks an element data-frontmatter="tagline".
  const source = '---\ntheme: x\n---\n\n---\nlayout: quote\ntagline: Old\nauthor:\n  name: A\n---\n'
  const edit = (field, before, after) => applyVisualChanges(source, [{ slideNumber: 2, target: { kind: 'frontmatter', field }, textBefore: before, textAfter: after, delta: { x: 0, y: 0 } }])
  assert.equal(parseSync(edit('tagline', 'Old', 'New'), 'slides.md').slides[1].frontmatter.tagline, 'New')
  // A field the slide does not have is never created: no element can be showing it.
  assert.throws(() => edit('caption', '', 'Hi'), /Only a text field can be edited/)
  // Slidev's own keys, the editor's bookkeeping and odd names are refused before anything is read.
  for (const field of ['layout', 'src', 'hide', 'visualPos', 'Title', 'a.b', '__proto__'])
    assert.throws(() => edit(field, '', 'x'), /Unsupported frontmatter field/, field)
  // A structured value is not text.
  assert.throws(() => edit('author', '', 'x'), /Only a text field can be edited/)
})

test("the headmatter's Slidev settings are not editable text, but its title is", () => {
  const source = '---\ntitle: Deck\ncanvasWidth: 1280\nauthor: Ada\n---\n\n<p>x</p>\n'
  const edit = (field, before, after) => applyVisualChanges(source, [{ slideNumber: 1, target: { kind: 'frontmatter', field }, textBefore: before, textAfter: after, delta: { x: 0, y: 0 } }])
  assert.equal(parseSync(edit('title', 'Deck', 'New deck'), 'slides.md').slides[0].frontmatter.title, 'New deck')
  assert.throws(() => edit('canvasWidth', '1280', 'oops'), /Unsupported frontmatter field/)
  assert.throws(() => edit('author', 'Ada', 'Eve'), /Unsupported frontmatter field/)
  assert.throws(() => edit('plantUmlServer', '', 'https://evil.example'), /Unsupported frontmatter field/)
})
