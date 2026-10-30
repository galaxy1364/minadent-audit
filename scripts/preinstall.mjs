import { existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

for (const name of ['package-lock.json', 'yarn.lock']) {
  const path = resolve(root, name)
  if (existsSync(path)) {
    console.warn(`[preinstall] ${name} is present; pnpm-lock.yaml is the workspace lockfile. Existing files are preserved.`)
  }
}
