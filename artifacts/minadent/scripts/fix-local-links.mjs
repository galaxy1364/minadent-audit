import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const minadentRoot = path.resolve(__dirname, '..')
const pnpmStore = path.resolve(minadentRoot, '../../node_modules/.pnpm')
const pnpmModules = path.resolve(pnpmStore, 'node_modules')
const localModules = path.resolve(minadentRoot, 'node_modules')

const pkgJson = JSON.parse(fs.readFileSync(path.join(minadentRoot, 'package.json'), 'utf8'))
const allDeps = {
  ...pkgJson.dependencies,
  ...pkgJson.devDependencies,
}

console.log('[fix-local-links] Checking local node_modules dependencies...')

for (const dep of Object.keys(allDeps)) {
  const localDepDir = path.join(localModules, dep)
  const localPkgJson = path.join(localDepDir, 'package.json')
  let pnpmDepDir = path.join(pnpmModules, dep)

  if (dep === 'tailwindcss') {
    const match = fs.readdirSync(pnpmStore).find((d) => d.startsWith('tailwindcss@3.'))
    if (match) {
      pnpmDepDir = path.join(pnpmStore, match, 'node_modules/tailwindcss')
    }
  }

  let isBroken = false
  try {
    const stat = fs.lstatSync(localDepDir)
    if (stat.isSymbolicLink()) {
      try {
        fs.statSync(localDepDir)
      } catch {
        isBroken = true
      }
    }
    if (!fs.existsSync(localPkgJson)) {
      isBroken = true
    } else if (dep === 'tailwindcss') {
      const curPkg = JSON.parse(fs.readFileSync(localPkgJson, 'utf8'))
      if (curPkg.version?.startsWith('4.')) {
        isBroken = true
      }
    }
  } catch {
    isBroken = true
  }

  if (isBroken && fs.existsSync(pnpmDepDir)) {
    console.log(`[fix-local-links] Fixing entry for ${dep}...`)
    try {
      fs.rmSync(localDepDir, { recursive: true, force: true })
      fs.cpSync(pnpmDepDir, localDepDir, { recursive: true })
      console.log(`[fix-local-links] Successfully copied ${dep}`)
    } catch (err) {
      console.warn(`[fix-local-links] Warning copying ${dep}:`, err.message)
    }
  }
}

const pnpmBin = path.join(pnpmModules, '.bin')
const localBin = path.join(localModules, '.bin')
if (fs.existsSync(pnpmBin) && (!fs.existsSync(localBin) || !fs.existsSync(path.join(localBin, 'vite.CMD')))) {
  console.log('[fix-local-links] Linking .bin executables (vite, vitest, etc)...')
  try {
    fs.cpSync(pnpmBin, localBin, { recursive: true })
  } catch (err) {
    console.warn('[fix-local-links] Warning copying .bin:', err.message)
  }
}

console.log('[fix-local-links] Done.')
