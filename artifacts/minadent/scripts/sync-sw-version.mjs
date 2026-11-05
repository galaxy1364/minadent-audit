#!/usr/bin/env node
/**
 * Writes the current app version into the service worker's cache name.
 *
 * The cache name in `public/sw.js` is what makes a PWA serve a new bundle
 * instead of a stale one after a deploy. It is a hand-edited string in a file
 * that nothing enforces, and hand-editing it has demonstrably failed: the
 * comment in that file records it sitting at 'minadent-v3' across 61 released
 * versions, and when this audit started it was still at 'minadent-v1.236.0'
 * while the app was on 1.236.17.
 *
 * A stale cache name is not cosmetic. The `activate` handler deletes every
 * cache whose name is not the current one, so a name that never changes means
 * old assets are never evicted, and a name that lags means the *new* shell is
 * installed into a cache that already holds the *old* one.
 *
 * Runs after `scripts/sync-version.mjs` (see the `prebuild` script), so the
 * version written here is the one the bundle was actually built from.
 *
 * Exits non-zero if it cannot find the marker. A silent no-op here is exactly
 * the failure mode this script exists to prevent, so it must be loud instead.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')

const appVersionPath = join(root, 'src/lib/appVersion.ts')
const swPath = join(root, 'public/sw.js')

// 1. Single source of truth: the APP_VERSION constant baked into the bundle.
const appVersionSrc = readFileSync(appVersionPath, 'utf8')
const versionMatch = appVersionSrc.match(/APP_VERSION = '([^']+)'/)
if (!versionMatch) {
  console.error("[sync-sw-version] Could not find APP_VERSION in src/lib/appVersion.ts — aborting.")
  process.exit(1)
}
const appVersion = versionMatch[1]

// 2. Stamp it into the service worker's cache name.
const swSrc = readFileSync(swPath, 'utf8')
const CACHE_LINE = /const CACHE_NAME = '[^']*'/

if (!CACHE_LINE.test(swSrc)) {
  console.error(
    "[sync-sw-version] Could not find `const CACHE_NAME = '...'` in public/sw.js.\n" +
      '  If that line was renamed or reformatted, update the regex in this script.\n' +
      '  Refusing to continue: a service worker whose cache name is never updated\n' +
      '  serves an old bundle after every deploy.',
  )
  process.exit(1)
}

const previous = swSrc.match(CACHE_LINE)[0]
const next = `const CACHE_NAME = 'minadent-v${appVersion}'`

if (previous === next) {
  console.log(`[sync-sw-version] CACHE_NAME already at v${appVersion}`)
} else {
  const prevVersion = previous.match(/v([^']*)'/)?.[1]
  writeFileSync(swPath, swSrc.replace(CACHE_LINE, next))
  console.log(`[sync-sw-version] ${prevVersion} -> ${appVersion} (service worker cache name)`)
}

// 3. Keep index.html manifest.json?v=... in sync with APP_VERSION if index.html exists.
const indexHtmlPath = join(root, 'index.html')
try {
  const htmlSrc = readFileSync(indexHtmlPath, 'utf8')
  const MANIFEST_QUERY = /href="\/manifest\.json\?v=[^"]*"/
  if (MANIFEST_QUERY.test(htmlSrc)) {
    const nextHtml = htmlSrc.replace(MANIFEST_QUERY, `href="/manifest.json?v=${appVersion}"`)
    if (nextHtml !== htmlSrc) {
      writeFileSync(indexHtmlPath, nextHtml)
      console.log(`[sync-sw-version] Synced index.html manifest query to v${appVersion}`)
    }
  }
} catch {
  // index.html is optional in isolated unit test temp dirs
}
