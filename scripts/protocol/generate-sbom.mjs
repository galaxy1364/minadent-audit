import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const root = process.cwd()
const pkgPath = path.join(root, 'package.json')
const lockPath = path.join(root, 'package-lock.json')
const outDir = path.join(root, 'docs/engineering/evidence-protocol')
const outPath = path.join(outDir, 'sbom.json')

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const lockRaw = fs.readFileSync(lockPath, 'utf8')
const lock = JSON.parse(lockRaw)
const packages = lock.packages || {}

const components = []
for (const [pkgKey, meta] of Object.entries(packages)) {
  if (!pkgKey) continue // skip root package
  const cleanName = pkgKey.replace(/^node_modules\//, '').split('node_modules/').pop()
  if (!cleanName || !meta.version) continue
  const isDev = Boolean(meta.dev)
  components.push({
    type: 'library',
    name: cleanName,
    version: meta.version,
    scope: isDev ? 'optional' : 'required',
    purl: cleanName.startsWith('@')
      ? `pkg:npm/${encodeURIComponent(cleanName.split('/')[0])}/${cleanName.split('/')[1]}@${meta.version}`
      : `pkg:npm/${cleanName}@${meta.version}`,
    ...(meta.integrity ? { hashes: [{ alg: 'SHA-512', content: String(meta.integrity).replace(/^sha512-/, '') }] } : {}),
  })
}

const sbom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  serialNumber: `urn:uuid:${crypto.randomUUID()}`,
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    tools: [{ vendor: 'minadent-aistudio', name: 'generate-sbom.mjs', version: '1.0.0' }],
    component: {
      type: 'application',
      name: pkg.name || 'minadent-aistudio',
      version: pkg.version || '0.0.0',
    },
    properties: [
      { name: 'lockfile.sha256', value: crypto.createHash('sha256').update(lockRaw).digest('hex') },
      { name: 'components.total', value: String(components.length) },
      { name: 'components.production', value: String(components.filter((c) => c.scope === 'required').length) },
    ],
  },
  components,
}

fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(outPath, `${JSON.stringify(sbom, null, 2)}\n`, 'utf8')

console.log(
  `[T-STA-006] CycloneDX 1.5 SBOM generated: ${components.length} components (${components.filter((c) => c.scope === 'required').length} production) -> docs/engineering/evidence-protocol/sbom.json`
)
