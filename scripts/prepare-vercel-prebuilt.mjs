import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DIST_DIR = path.join(ROOT, 'dist')
const VERCEL_DIR = path.join(ROOT, '.vercel')
const OUTPUT_DIR = path.join(VERCEL_DIR, 'output')
const STAGE_ROOT = path.join(VERCEL_DIR, 'stage')
const STAGE_ROOT_VERCEL = path.join(STAGE_ROOT, '.vercel')
const STAGE_ARTIFACT_VERCEL = path.join(STAGE_ROOT, 'artifacts', 'minadent', '.vercel')
const ALT_STAGE_ROOT = path.join(ROOT, 'test-results', 'vercel-stage')

function toRouteRegex(source) {
  if (source === '/(.*)') return '^/.*$'
  if (source === '/assets/(.*)') return '^/assets/.*$'
  if (source === '/((?!assets/|.*\\..*).*)') return '^/((?!assets/|.*\\..*).*)$'
  return `^${source.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\\\(/g, '(').replace(/\\\)/g, ')').replace(/\\\.\*/g, '.*')}$`
}

if (!fs.existsSync(DIST_DIR)) {
  console.error('dist/ directory not found. Run npm run build first.')
  process.exit(1)
}

const vercelJsonPath = path.join(ROOT, 'vercel.json')
const vercelConfig = fs.existsSync(vercelJsonPath)
  ? JSON.parse(fs.readFileSync(vercelJsonPath, 'utf8'))
  : { headers: [], rewrites: [] }

const routes = []
for (const h of vercelConfig.headers || []) {
  const headersObj = {}
  for (const item of h.headers || []) {
    headersObj[item.key] = item.value
  }
  routes.push({
    src: toRouteRegex(h.source),
    headers: headersObj,
    continue: true,
  })
}

routes.push({ handle: 'filesystem' })

for (const r of vercelConfig.rewrites || []) {
  routes.push({
    src: toRouteRegex(r.source),
    dest: r.destination,
  })
}

if (routes.length === 1) {
  routes.push({
    src: '^/((?!assets/|.*\\..*).*)$',
    dest: '/index.html',
  })
}

fs.rmSync(OUTPUT_DIR, { recursive: true, force: true })
fs.mkdirSync(path.join(OUTPUT_DIR, 'static'), { recursive: true })
fs.cpSync(DIST_DIR, path.join(OUTPUT_DIR, 'static'), { recursive: true })
fs.writeFileSync(
  path.join(OUTPUT_DIR, 'config.json'),
  JSON.stringify({ version: 3, routes }, null, 2) + '\n',
  'utf8',
)

// Also prepare .vercel/stage and test-results/vercel-stage mirroring rootDirectory=artifacts/minadent
const projectJsonPath = path.join(VERCEL_DIR, 'project.json')
for (const base of [STAGE_ROOT, ALT_STAGE_ROOT]) {
  fs.rmSync(base, { recursive: true, force: true })
  const baseVercel = path.join(base, '.vercel')
  const artifactVercel = path.join(base, 'artifacts', 'minadent', '.vercel')
  fs.mkdirSync(baseVercel, { recursive: true })
  fs.mkdirSync(artifactVercel, { recursive: true })
  if (fs.existsSync(projectJsonPath)) {
    fs.copyFileSync(projectJsonPath, path.join(baseVercel, 'project.json'))
    fs.copyFileSync(projectJsonPath, path.join(artifactVercel, 'project.json'))
  }
  fs.cpSync(OUTPUT_DIR, path.join(baseVercel, 'output'), { recursive: true })
  fs.cpSync(OUTPUT_DIR, path.join(artifactVercel, 'output'), { recursive: true })
}
void STAGE_ROOT_VERCEL

console.log('Prepared Vercel Build Output API v3 in .vercel/output and .vercel/stage')
