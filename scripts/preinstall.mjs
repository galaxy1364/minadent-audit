/**
 * Preinstall guard — replaces the previous `sh -c '...'` form, which could not
 * run on Windows at all and made `pnpm install` fail there with
 * ERR_PNPM_EXECUTOR_LIFECYCLE_SCRIPT_FAILED.
 *
 * Two jobs, both of which the old shell one-liner was doing:
 *   1. Remove a competing lockfile so nobody silently switches package
 *      managers and produces a different tree than CI installs.
 *   2. Refuse any package manager other than pnpm.
 *
 * Written in Node so it is byte-identical on Windows, macOS and Linux.
 */
import { unlinkSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

for (const name of ['package-lock.json', 'yarn.lock']) {
  const path = resolve(root, name)
  if (existsSync(path)) {
    unlinkSync(path)
    console.log(`[preinstall] removed ${name} — this workspace is pnpm-only`)
  }
}

const userAgent = process.env.npm_config_user_agent ?? ''

// An empty user agent means a lifecycle script invoked directly rather than
// through a package manager (e.g. `node scripts/preinstall.mjs`). There is
// nothing to guard against in that case.
if (userAgent && !userAgent.startsWith('pnpm/')) {
  console.error(
    `[preinstall] This workspace is pnpm-only, but the install was started by:\n` +
      `           ${userAgent}\n` +
      `          Run: pnpm install`,
  )
  process.exit(1)
}
