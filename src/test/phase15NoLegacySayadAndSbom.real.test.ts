import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

function walkSourceFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkSourceFiles(full))
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name) && !full.includes(`${path.sep}test${path.sep}`)) {
      results.push(full)
    }
  }
  return results
}

describe('Phase 15 — Legacy Mock Removal & SBOM Integrity', () => {
  it('removes unused legacy src/lib/sayadApi.ts and ensures zero MOCK_SAYAD_DB references remain in src/', () => {
    const legacyFile = path.resolve(process.cwd(), 'src/lib/sayadApi.ts')
    expect(fs.existsSync(legacyFile)).toBe(false)

    const srcFiles = walkSourceFiles(path.resolve(process.cwd(), 'src'))
    const hits = srcFiles.filter((file) => {
      const content = fs.readFileSync(file, 'utf8')
      return /MOCK_SAYAD_DB|from\s+['"].*sayadApi['"]/.test(content)
    })
    expect(hits).toEqual([])
  })

  it('keeps a valid CycloneDX 1.5 SBOM artifact generated from package-lock.json (T-STA-006)', () => {
    const sbomPath = path.resolve(process.cwd(), 'docs/engineering/evidence-protocol/sbom.json')
    expect(fs.existsSync(sbomPath)).toBe(true)

    const sbom = JSON.parse(fs.readFileSync(sbomPath, 'utf8'))
    expect(sbom.bomFormat).toBe('CycloneDX')
    expect(sbom.specVersion).toBe('1.5')
    expect(Array.isArray(sbom.components)).toBe(true)
    expect(sbom.components.length).toBeGreaterThan(100)
    expect(sbom.metadata?.component?.name).toBeTruthy()
  })
})
