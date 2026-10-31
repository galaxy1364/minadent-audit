import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

export function computeE2EBuildFingerprint(root, workspaceRoot = root) {
  const hash = createHash('sha256')
  hash.update(`BASE_PATH=${process.env.BASE_PATH || '/'}`)
  function add(path, label) {
    if (existsSync(path)) hash.update(label).update('\0').update(readFileSync(path)).update('\0')
  }
  function walk(directory) {
    if (!existsSync(directory)) return
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isSymbolicLink() || entry.name === 'node_modules' || /\.(?:test|spec)\.[^.]+$/.test(entry.name))
        continue
      const path = join(directory, entry.name)
      if (entry.isDirectory()) walk(path)
      else add(path, relative(root, path).replaceAll('\\', '/'))
    }
  }
  walk(join(root, 'src'))
  walk(join(root, 'public'))
  for (const file of ['package.json', 'index.html', 'vite.config.ts']) add(join(root, file), file)
  add(join(workspaceRoot, 'pnpm-lock.yaml'), 'workspace/pnpm-lock.yaml')
  // VITE_* values are public build inputs; private deployment credentials are not.
  for (const file of ['.env', '.env.local', '.env.production', '.env.production.local']) {
    const path = join(root, file)
    if (existsSync(path))
      hash.update(file).update(
        readFileSync(path, 'utf8')
          .split(/\r?\n/)
          .filter((line) => /^\s*VITE_[A-Z0-9_]+=/.test(line))
          .join('\n')
      )
  }
  for (const [key, value] of Object.entries(process.env)
    .filter(([key]) => key.startsWith('VITE_'))
    .sort(([a], [b]) => a.localeCompare(b)))
    hash.update(key).update(value || '')
  return hash.digest('hex')
}
