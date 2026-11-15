#!/usr/bin/env node
/**
 * Auto-increments the Minadent app build number on every production build.
 *
 * Runs automatically as the `prebuild` step (see package.json), so every
 * `pnpm build` (used by deployments) bumps the patch/build number, updates
 * the build date, and keeps these three files in sync:
 *   - src/lib/appVersion.ts   (APP_VERSION constant baked into the bundle)
 *   - public/version.json     (fetched at runtime by updateCheck.ts to
 *                              detect "a newer version exists on the server")
 *   - package.json            ("version" field, cosmetic/metadata only)
 *
 * Does NOT run on `pnpm dev` — only on `build`, so local iteration doesn't
 * spam version bumps; only real releases increment the build number.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')

const appVersionPath = join(root, 'src/lib/appVersion.ts')
const versionJsonPath = join(root, 'public/version.json')
const packageJsonPath = join(root, 'package.json')

function bump(version) {
  const parts = version.split('.').map((n) => parseInt(n, 10) || 0)
  while (parts.length < 3) parts.push(0)
  parts[2] += 1 // patch/build number
  return parts.join('.')
}

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

// 1. Read current version from appVersion.ts
const appVersionSrc = readFileSync(appVersionPath, 'utf8')
const currentVersionMatch = appVersionSrc.match(/APP_VERSION = '([^']+)'/)
if (!currentVersionMatch) {
  console.error('[sync-version] Could not find APP_VERSION in src/lib/appVersion.ts — aborting.')
  process.exit(1)
}
const currentVersion = currentVersionMatch[1]
const shouldBump = process.env.MINADENT_BUMP === 'true' || process.env.VERCEL === '1'
const newVersion = shouldBump ? bump(currentVersion) : currentVersion
const buildDate = todayISO()
const buildTimestamp = Date.now()

// Keep the existing release notes (not auto-authored) unless overridden via env.
const releaseNotesMatch = appVersionSrc.match(/RELEASE_NOTES\s*=\s*'([^]*?)'\s*(?:\r?\n|;|$)/)
const releaseNotes = process.env.MINADENT_RELEASE_NOTES || releaseNotesMatch?.[1] || ''
const auditReleaseIdMatch = appVersionSrc.match(/AUDIT_RELEASE_ID\s*=\s*'([^']+)'/)
const auditReleaseId = auditReleaseIdMatch?.[1] || null

// 2. Write src/lib/appVersion.ts
const newAppVersionSrc = appVersionSrc
  .replace(/APP_VERSION = '[^']+'/, `APP_VERSION = '${newVersion}'`)
  .replace(/BUILD_DATE = '[^']+'/, `BUILD_DATE = '${buildDate}'`)
  .replace(/BUILD_TIMESTAMP = \d+/, `BUILD_TIMESTAMP = ${buildTimestamp}`)
writeFileSync(appVersionPath, newAppVersionSrc)

// 3. Write public/version.json
let versionJson = {}
try {
  versionJson = JSON.parse(readFileSync(versionJsonPath, 'utf8'))
} catch {
  // start fresh if missing/corrupt
}
versionJson.version = newVersion
versionJson.buildDate = buildDate
versionJson.buildTimestamp = buildTimestamp
if (auditReleaseId) {
  versionJson.auditReleaseId = auditReleaseId
}
versionJson.description = releaseNotes
versionJson.releaseNotes = releaseNotes
// Native package URLs are carried through from version.json verbatim and are
// never re-defaulted here. This script bumps the version, not the distribution
// decision: if version.json says /downloads/minadent.apk, a build must not
// rewrite that to something else, and if it deliberately withholds the package
// (apkUrl: null) a build must not silently re-advertise a download. Only a key
// that is missing entirely — including the corrupt-file case, where the parse
// failed and we start from {} — is initialised, and it initialises to null so a
// damaged file withholds the package rather than inventing a URL for it.
if (!('apkUrl' in versionJson)) versionJson.apkUrl = null
if (!('ipaUrl' in versionJson)) versionJson.ipaUrl = null
writeFileSync(versionJsonPath, JSON.stringify(versionJson, null, 2) + '\n')

// 4. Write package.json "version" (cosmetic, keeps npm tooling consistent)
const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8'))
packageJson.version = newVersion
writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n')

// 5. Keep android/app/build.gradle in sync with the PWA version
const androidGradlePath = join(root, '../../android/app/build.gradle')
if (existsSync(androidGradlePath)) {
  try {
    let gradleSrc = readFileSync(androidGradlePath, 'utf8')
    const vParts = newVersion.split('.').map((n) => parseInt(n, 10) || 0)
    // Stay above the legacy 3.8.0 code (308000), and preserve ordering across
    // minor releases. Repeating the same build must not consume a new code.
    const vCode = vParts[0] * 1000000 + vParts[1] * 1000 + vParts[2]
    gradleSrc = gradleSrc.replace(/versionCode \d+/, `versionCode ${vCode}`)
    gradleSrc = gradleSrc.replace(/versionName "[^"]+"/, `versionName "${newVersion}"`)
    writeFileSync(androidGradlePath, gradleSrc)
    console.log(`[sync-version] Synced android/app/build.gradle to ${newVersion} (${vCode})`)
  } catch (err) {
    console.warn('[sync-version] Could not sync android/app/build.gradle:', err.message)
  }
}

console.log(`[sync-version] ${currentVersion} -> ${newVersion} (build ${buildDate})`)
