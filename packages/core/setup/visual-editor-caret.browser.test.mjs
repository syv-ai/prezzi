import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-chromium'

const root = resolve(fileURLToPath(new URL('../../..', import.meta.url)))
const serve = join(root, 'bin/holi-serve.mjs')

async function freePort() {
  const server = createServer()
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject))
  const { port } = server.address()
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  return port
}

async function caretRect(page, textbox) {
  return textbox.evaluate(element => {
    const range = getSelection().getRangeAt(0).cloneRange()
    const { x, y, height } = range.getBoundingClientRect()
    return { x, y, height, text: element.textContent }
  })
}

const deck = await mkdtemp(join(tmpdir(), 'prezzi-caret-space-'))
const slides = join(deck, 'slides.md')
const port = await freePort()
await writeFile(slides, `---
theme: syv
themeConfig:
  preset: paper
title: Caret space regression
layout: default
---

<div class="frame-shell"><div class="frame-title"><h1 class="frame-title-text">Caret test</h1></div><div class="frame-content"><p class="body-prose" data-visual-inserted="text">Caret</p></div></div>
`)
const server = spawn(process.execPath, [serve, slides, '--port', String(port)], {
  cwd: root,
  stdio: 'ignore',
})
let browser
try {
  let ready = false
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(`Slidev server exited with ${server.exitCode}`)
    try {
      const response = await fetch(`http://localhost:${port}/`)
      if (response.ok) { ready = true; break }
    } catch {}
    await delay(250)
  }
  assert.ok(ready, 'Slidev server did not become ready')

  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await page.goto(`http://localhost:${port}/1`, { waitUntil: 'networkidle' })
  const textbox = page.locator('[data-visual-inserted="text"]')
  await textbox.dblclick()
  await page.waitForFunction(() => document.querySelector('[data-visual-inserted="text"]')?.isContentEditable)
  await textbox.press('End')

  const beforeTrailingSpace = await caretRect(page, textbox)
  await page.keyboard.insertText(' ')
  const afterTrailingSpace = await caretRect(page, textbox)
  assert.ok(afterTrailingSpace.height > 0, 'caret should remain visible after one trailing space')
  assert.ok(afterTrailingSpace.x > beforeTrailingSpace.x, 'caret should advance after one trailing space')
  await page.screenshot({ path: join(tmpdir(), 'prezzi-caret-space-after.png') })

  await page.keyboard.insertText('  ')
  const afterMultipleSpaces = await caretRect(page, textbox)
  assert.ok(afterMultipleSpaces.x > afterTrailingSpace.x, 'caret should advance across multiple spaces')

  await textbox.press('Home')
  const beforeLeadingSpaces = await caretRect(page, textbox)
  await page.keyboard.insertText('  ')
  const afterLeadingSpaces = await caretRect(page, textbox)
  assert.ok(afterLeadingSpaces.x > beforeLeadingSpaces.x, 'caret should advance across leading spaces')
  console.log('PASS: visual textbox caret advances after trailing, multiple, and leading spaces')
} finally {
  await browser?.close()
  const serverExit = server.exitCode === null
    ? new Promise(resolve => server.once('exit', resolve))
    : Promise.resolve()
  server.kill('SIGTERM')
  await Promise.race([serverExit, delay(5000)])
  await rm(deck, { recursive: true, force: true })
}
