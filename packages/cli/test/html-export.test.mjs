import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { bundleBuild, referencePattern } from '../lib/html-export.mjs'

const matches = (file, text) => text.search(referencePattern(file)) !== -1

test('a public file matches with any relative prefix, encoded or not', () => {
  assert.ok(matches('a b.png', 'src:`/a b.png`'))
  assert.ok(matches('a b.png', 'new URL(`../a b.png`,import.meta.url)'))
  assert.ok(matches('a b.png', '"./a%20b.png"'))
  assert.ok(matches('a b.png', 'url(a b.png)'))
  assert.ok(!matches('a b.png', '"/xa b.png"'))
  assert.ok(!matches('a b.png', '"/a b.png.bak"'))
})

test('a built asset also matches by its bare name, as the script refers to it', () => {
  assert.ok(matches('assets/logo-x1.png', 'new URL(`logo-x1.png`,import.meta.url)'))
  assert.ok(matches('assets/logo-x1.png', '"./assets/logo-x1.png"'))
})

test('a build becomes one file with script, styles and referenced files inlined', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'prezzi-html-test-'))
  try {
    await mkdir(path.join(dir, 'assets'))
    await writeFile(path.join(dir, 'index.html'), `<html><head>
<link rel="modulepreload" href="./assets/x.js">
<link rel="preload" as="image" href="./photo.jpg">
<script type="module" crossorigin src="./assets/index-1.js"></script>
<link rel="stylesheet" crossorigin href="./assets/index-1.css">
</head><body><div id="app"></div></body></html>`)
    await writeFile(path.join(dir, 'assets', 'index-1.js'), 'h(`img`,{src:`/photo.jpg`});const s="</script>"')
    await writeFile(path.join(dir, 'assets', 'index-1.css'), '.a{background:url(./assets/logo.png)}')
    await writeFile(path.join(dir, 'assets', 'logo.png'), 'L')
    await writeFile(path.join(dir, 'photo.jpg'), 'P')
    await writeFile(path.join(dir, 'unused.png'), 'U')

    const encoded = []
    const { html, missing } = await bundleBuild(dir, async (file) => {
      encoded.push(path.relative(dir, file))
      return `data:${path.basename(file)}`
    })

    assert.deepEqual(missing, [])
    assert.deepEqual(encoded.sort(), ['assets/logo.png', 'photo.jpg'])
    assert.doesNotMatch(html, /preload|src="\.\/|href="\.\//)
    assert.match(html, /<style>\.a\{background:url\(data:logo\.png\)\}<\/style>/)
    assert.match(html, /src:`data:photo\.jpg`/)
    // The inline script cannot close its own tag, and runs after the app root exists.
    assert.match(html, /<div id="app"><\/div><script type="module">.*"<\\\/script>"<\/script>/s)
  }
  finally {
    await rm(dir, { recursive: true, force: true })
  }
})
