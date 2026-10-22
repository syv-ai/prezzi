import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkExit, runAttached } from './processes.mjs'
import { slidevBinFor } from './repo.mjs'

// A deck as one .html file that opens from disk with its animations intact.
//
// A normal Slidev build does not open from file://: browsers refuse module
// scripts and stylesheets from a file origin, and it routes by path. So we
// build with hash routing and no code splitting, then inline the script, the
// styles and every file the build references (images re-encoded to slide size).

// Slides are 1280×720; 2× covers retina and fullscreen on large displays.
const MAX_IMAGE_SIDE = 2560
const BUILD_ONLY = new Set(['index.html', '404.html', '_redirects', 'CREDITS.md'])
const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.pdf': 'application/pdf',
  '.json': 'application/json',
}
const RESIZABLE = new Set(['.png', '.jpg', '.jpeg', '.webp'])

// Slidev picks this up from the deck root and merges it into its build config.
// Plain object: the staged deck cannot resolve `vite` itself.
const VITE_CONFIG = `export default {
  plugins: [{
    name: 'prezzi:single-file',
    enforce: 'post',
    configResolved(config) {
      config.build.cssCodeSplit = false
      config.build.assetsInlineLimit = Number.MAX_SAFE_INTEGER
      for (const key of ['rollupOptions', 'rolldownOptions']) {
        for (const output of [config.build[key]?.output].flat().filter(Boolean)) {
          delete output.manualChunks
          delete output.advancedChunks
          output.codeSplitting = false
        }
      }
    },
  }],
}
`

export async function exportHtml(ctx, deck, { target, withoutNotes = false, log }) {
  const existing = readdirSync(deck.dir).find(name => /^vite\.config\.[cm]?[jt]s$/.test(name))
  if (existing)
    throw new Error(`${deck.name} has its own ${existing}; HTML export adds one of its own and does not merge them yet`)

  // Checked before the minute-long build, not after it.
  if (existsSync(target) && statSync(target).isDirectory())
    throw new Error(`--output for html is a file, not a folder (got: ${target})`)
  mkdirSync(path.dirname(target), { recursive: true })

  // Built from a copy, so a dev server or the visual editor on the deck never sees the extra config.
  const stage = mkdtempSync(path.join(os.tmpdir(), 'prezzi-html-'))
  // Ctrl+C between steps exits without running finally; the copy goes then too.
  const removeStage = () => rmSync(stage, { recursive: true, force: true })
  process.once('exit', removeStage)
  try {
    cpSync(deck.dir, stage, {
      recursive: true,
      filter: source => !/^(node_modules|dist|\.slidev|slides-export.*)$/.test(path.relative(deck.dir, source)),
    })
    // A workspace deck resolves the theme through its own node_modules; any other runs on the global engine.
    if (existsSync(path.join(deck.dir, 'node_modules')))
      symlinkSync(path.join(deck.dir, 'node_modules'), path.join(stage, 'node_modules'), 'dir')
    writeFileSync(path.join(stage, 'vite.config.mjs'), VITE_CONFIG)

    const out = path.join(stage, '.prezzi-dist')
    const args = [slidevBinFor(ctx.paths, deck), 'build', 'slides.md', '--base', './', '--router-mode', 'hash', '--out', out]
    if (withoutNotes)
      args.push('--without-notes')
    checkExit(await runAttached(process.execPath, args, { cwd: stage }), 'Build')

    log.step('Inlining scripts, styles and images')
    const { chromium } = await import('playwright-chromium')
    const browser = await chromium.launch()
    try {
      const canvasPage = await browser.newPage()
      const { html, missing } = await bundleBuild(out, file => encodeFile(canvasPage, file))
      writeFileSync(target, html)
      if (missing.length)
        log.warn(`Still points at files that are not inlined, which will not load:\n${missing.map(name => `  ${name}`).join('\n')}`)
      const problems = await smokeTest(browser, target)
      if (problems.length)
        log.warn(`Opening the file reported:\n${problems.map(line => `  ${line}`).join('\n')}`)
    }
    finally {
      await browser.close()
    }
  }
  finally {
    process.off('exit', removeStage)
    removeStage()
  }
}

// Turns a Slidev build (built with --base ./, one script, one stylesheet) into
// a single HTML string. `encode(file)` returns the data: URI for a build file.
export async function bundleBuild(dir, encode) {
  let html = readFileSync(path.join(dir, 'index.html'), 'utf8')
  const bundled = new Set()

  // Preloads only fetch what the slides load again; inlined, they would double the size.
  html = html.replace(/<link rel="(?:modulepreload|preload)"[^>]*>\s*/g, '')
  html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+\.css)"[^>]*>/g, (_, file) => {
    bundled.add(file)
    return `<style>${readFileSync(path.join(dir, file), 'utf8')}</style>`
  })
  let script = ''
  html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+\.js)"[^>]*><\/script>\s*/g, (_, file) => {
    bundled.add(file)
    script += readFileSync(path.join(dir, file), 'utf8')
    return ''
  })
  if (!script)
    throw new Error('The build has no module script to inline')
  // An inline module runs once parsed, so place it where a deferred module would run.
  script = script.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
  html = html.replace('</body>', () => `<script type="module">${script}</script>\n</body>`)

  const missing = []
  for (const file of listFiles(dir)) {
    if (BUILD_ONLY.has(file) || bundled.has(file) || file.endsWith('.map'))
      continue
    const pattern = referencePattern(file)
    if (html.search(pattern) === -1)
      continue
    const uri = await encode(path.join(dir, file))
    html = html.replace(pattern, () => uri)
    if (html.search(pattern) !== -1)
      missing.push(file)
  }
  return { html, missing }
}

function listFiles(dir, prefix = '') {
  return readdirSync(path.join(dir, prefix), { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory()
      ? listFiles(dir, path.posix.join(prefix, entry.name))
      : [path.posix.join(prefix, entry.name)])
}

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// A quoted or url()'d reference to a build file: `/a.png`, `./a.png`,
// `../a.png`, URL-encoded or not. Built assets are referenced relative to the
// script inside assets/, so their bare name counts too.
export function referencePattern(file) {
  const names = new Set([file, encodeURI(file)])
  if (file.startsWith('assets/'))
    names.add(file.slice('assets/'.length))
  const alternatives = [...names].map(escapeRegExp).join('|')
  return new RegExp(`(?<=[\`"'(])(?:\\.{0,2}/)*(?:${alternatives})(?=[\`"')?#])`, 'g')
}

// An animated PNG (acTL before the image data) or WebP (VP8X animation flag).
// A canvas would keep only its first frame.
export function isAnimated(data, ext) {
  if (ext === '.png') {
    const actl = data.indexOf('acTL', 8, 'latin1')
    return actl > 0 && actl < data.indexOf('IDAT', 8, 'latin1')
  }
  if (ext === '.webp')
    return data.toString('latin1', 12, 16) === 'VP8X' && (data[20] & 0x02) !== 0
  return false
}

async function encodeFile(page, file) {
  const ext = path.extname(file).toLowerCase()
  const original = readFileSync(file)
  const uri = `data:${MIME[ext] ?? 'application/octet-stream'};base64,${original.toString('base64')}`
  if (!RESIZABLE.has(ext) || isAnimated(original, ext))
    return uri
  const smaller = await reencodeImage(page, uri)
  return smaller && smaller.length < uri.length ? smaller : uri
}

// Scales an image to fit MAX_IMAGE_SIDE and re-encodes it in the browser:
// JPEG when fully opaque, WebP when it has transparency.
function reencodeImage(page, uri) {
  return page.evaluate(async ({ uri, max }) => {
    const image = new Image()
    image.src = uri
    try {
      await image.decode()
    }
    catch {
      return null
    }
    const scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.naturalWidth * scale)
    canvas.height = Math.round(image.naturalHeight * scale)
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
    let opaque = true
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 250) {
        opaque = false
        break
      }
    }
    return opaque ? canvas.toDataURL('image/jpeg', 0.8) : canvas.toDataURL('image/webp', 0.85)
  }, { uri, max: MAX_IMAGE_SIDE })
}

// Opens the result from disk and reports what failed to load on the first slide.
async function smokeTest(browser, file) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const problems = []
  page.on('pageerror', (error) => {
    // Headless Chromium denies the screen wake lock that presenting asks for.
    if (!/wake lock/i.test(error.message))
      problems.push(error.message)
  })
  page.on('requestfailed', request => request.url().startsWith('file:') && problems.push(`could not load ${request.url()}`))
  await page.goto(pathToFileURL(file).href)
  await page.waitForSelector('.slidev-page', { timeout: 15_000 }).catch(() => problems.push('no slide rendered within 15s'))
  await page.close()
  return problems
}

export function fileSize(file) {
  const bytes = existsSync(file) ? statSync(file).size : 0
  return bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.ceil(bytes / 1e3)} kB`
}
