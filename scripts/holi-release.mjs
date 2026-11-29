#!/usr/bin/env node
/**
 * Releases of the Holi plugin are tags: Holi installs `v<version>`, the
 * version holi-plugin.json names (holi-plugin.json, AGENTS.md). Bumping that
 * version is the decision to release; this does the rest.
 *
 *   node scripts/holi-release.mjs tag            on main: tag HEAD v<version> unless that tag exists
 *   node scripts/holi-release.mjs check <base>   on a PR: warn when shipped files change without a bump
 *
 * Run by .github/workflows/holi-release.yml and holi-version-check.yml.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

// Holi's own grammar for a manifest version (packages/shared/src/community-plugin.ts in syv-ai/holi).
const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/

// What a Holi install runs or copies into a vault. Decks and docs are not part of it.
const SHIPPED = [
  /^holi-plugin\.json$/,
  /^holi\//,
  /^bin\//,
  /^scripts\/holi-setup\.sh$/,
  /^packages\//,
  /^examples\//,
  /^\.agents\/skills\//,
  /^(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml)$/,
]

export function parseVersion(version) {
  const match = SEMVER.exec(version ?? '')
  if (!match)
    throw new Error(`holi-plugin.json version "${version}" is not semver (x.y.z or x.y.z-pre)`)
  return { core: match.slice(1, 4).map(Number), pre: match[4] ?? null }
}

/** Negative when a is older than b. A pre-release sorts before its release. */
export function compareVersions(a, b) {
  const [x, y] = [parseVersion(a), parseVersion(b)]
  for (let i = 0; i < 3; i++) {
    if (x.core[i] !== y.core[i])
      return x.core[i] - y.core[i]
  }
  if (x.pre === y.pre)
    return 0
  if (x.pre === null)
    return 1
  if (y.pre === null)
    return -1
  return x.pre < y.pre ? -1 : 1
}

/**
 * What to do on main, given the manifest's version and the existing tags:
 * nothing when its tag exists, a new tag when it is the newest version, and a
 * failure when it would release something older than what is out.
 */
export function releaseAction(version, tags) {
  parseVersion(version)
  const tag = `v${version}`
  if (tags.includes(tag))
    return { action: 'none', tag }
  const released = tags.map(t => t.slice(1)).filter(v => SEMVER.test(v))
  const newest = released.sort(compareVersions).at(-1)
  if (newest && compareVersions(version, newest) < 0)
    throw new Error(`holi-plugin.json says ${version}, older than the released v${newest}`)
  return { action: 'tag', tag }
}

/** Warnings for a PR: shipped files changed but the version did not, or the version went backwards. */
export function versionCheck(baseVersion, headVersion, changedFiles) {
  parseVersion(headVersion)
  if (baseVersion !== headVersion) {
    if (compareVersions(headVersion, baseVersion) < 0)
      throw new Error(`holi-plugin.json goes from ${baseVersion} back to ${headVersion}`)
    return []
  }
  const shipped = changedFiles.filter(file => SHIPPED.some(pattern => pattern.test(file)))
  if (!shipped.length)
    return []
  return [`This changes what the Holi plugin ships, but holi-plugin.json stays at ${headVersion}, so merging it releases nothing. Bump the version if this should reach Holi (it can also go with a later PR). Changed: ${shipped.slice(0, 8).join(', ')}${shipped.length > 8 ? `, and ${shipped.length - 8} more` : ''}`]
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const manifestVersion = source => JSON.parse(source).version

function main([command, base]) {
  if (command === 'tag') {
    const version = manifestVersion(readFileSync('holi-plugin.json', 'utf8'))
    const { action, tag } = releaseAction(version, git('tag', '--list', 'v*').split('\n').filter(Boolean))
    if (action === 'none') {
      console.log(`${tag} already exists; nothing to release.`)
      return
    }
    git('tag', '--annotate', tag, '--message', `Prezzi ${version}`)
    git('push', 'origin', tag)
    console.log(`Released ${tag} at ${git('rev-parse', '--short', 'HEAD')}.`)
    return
  }
  if (command === 'check' && base) {
    const baseVersion = manifestVersion(git('show', `${base}:holi-plugin.json`))
    const headVersion = manifestVersion(readFileSync('holi-plugin.json', 'utf8'))
    const changed = git('diff', '--name-only', `${base}...HEAD`).split('\n').filter(Boolean)
    const warnings = versionCheck(baseVersion, headVersion, changed)
    // GitHub Actions shows these as annotations on the PR's checks.
    warnings.forEach(warning => console.log(`::warning title=Holi plugin version::${warning}`))
    if (!warnings.length)
      console.log(baseVersion === headVersion ? 'No shipped files changed.' : `Releases ${headVersion} on merge.`)
    return
  }
  throw new Error('usage: holi-release.mjs tag | check <base-ref>')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2))
  }
  catch (error) {
    console.error(process.env.GITHUB_ACTIONS ? `::error title=Holi release::${error.message}` : error.message)
    process.exit(1)
  }
}
