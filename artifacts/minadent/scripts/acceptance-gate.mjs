import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

export function hashAcceptanceFiles(files) {
  const hash = crypto.createHash('sha256')
  for (const file of [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    hash.update(file.name).update('\0').update(crypto.createHash('sha256').update(file.content).digest()).update('\0')
  }
  return hash.digest('hex')
}

export function collectAcceptanceSourceFiles(root) {
  const files = []
  const walk = (relative) => {
    for (const entry of fs.readdirSync(path.join(root, relative), { withFileTypes: true })) {
      const name = relative + '/' + entry.name
      if (entry.isSymbolicLink()) throw new Error('Source symlink requires explicit review')
      if (entry.isDirectory()) walk(name)
      else if (!/\.test\.[^.]+$/.test(name)) files.push({ name, content: fs.readFileSync(path.join(root, name)) })
    }
  }
  for (const directory of [
    'artifacts/minadent/src',
    'artifacts/minadent/public',
    'artifacts/minadent/scripts',
    'scripts',
    '.github/workflows',
    'artifacts/minadent/supabase/functions',
    'artifacts/minadent/supabase/migrations',
    'android/app/src',
    'android/gradle',
  ])
    if (fs.existsSync(path.join(root, directory))) walk(directory)
    else if (!directory.startsWith('android/')) throw new Error(`Missing source directory: ${directory}`)
  for (const name of [
    'package.json',
    'tsconfig.base.json',
    'artifacts/minadent/package.json',
    'artifacts/minadent/vite.config.ts',
    'artifacts/minadent/vercel.json',
    'artifacts/minadent/index.html',
    'artifacts/minadent/tailwind.config.js',
    'artifacts/minadent/postcss.config.js',
    'artifacts/minadent/tsconfig.json',
    'pnpm-workspace.yaml',
    'pnpm-lock.yaml',
    'vercel.json',
    'docs/acceptance/release-policy.json',
    'android/build.gradle',
    'android/settings.gradle',
    'android/gradle.properties',
    'android/app/build.gradle',
  ])
    if (fs.existsSync(path.join(root, name))) files.push({ name, content: fs.readFileSync(path.join(root, name)) })
    else if (!name.startsWith('android/')) throw new Error(`Missing source file: ${name}`)
  return files
}

export function hashPublicBuildInputs(environment) {
  return hashAcceptanceFiles(
    Object.entries(environment)
      .filter(([key]) => key.startsWith('VITE_'))
      .map(([name, content]) => ({ name, content: String(content) }))
  )
}

export async function fingerprintAcceptanceSource(root) {
  const { loadEnv } = await import('vite')
  const files = collectAcceptanceSourceFiles(root)
  const publicEnvironment = loadEnv('production', path.join(root, 'artifacts/minadent'), 'VITE_')
  files.push({ name: 'build/public-environment-sha256', content: hashPublicBuildInputs(publicEnvironment) })
  files.push({ name: 'build/mode', content: 'production' })
  files.push({ name: 'build/base-path', content: process.env.BASE_PATH || '/' })
  files.push({ name: 'build/node-env', content: process.env.NODE_ENV || 'production' })
  return hashAcceptanceFiles(files)
}

/** A repository decision gate; this does not configure Vercel or certify a standard. */
export function evaluateAcceptance(policy, report, fingerprint, verifyArtifact) {
  const problems = []
  const required = policy?.required
  if (!Array.isArray(required) || !required.length)
    return { allowed: false, problems: ['Missing mandatory acceptance policy'] }
  if (!/^[a-f0-9]{64}$/.test(fingerprint || '') || report?.fingerprint !== fingerprint)
    problems.push('Evidence does not identify the current code fingerprint')
  const ids = new Set()
  const cases = Array.isArray(report?.cases) ? report.cases : []
  for (const requirement of required) {
    if (!requirement.id || ids.has(requirement.id)) {
      problems.push('Invalid or duplicate mandatory ID')
      continue
    }
    ids.add(requirement.id)
    const matches = cases.filter((entry) => entry.id === requirement.id)
    if (matches.length !== 1) {
      problems.push(`${requirement.id}: missing or duplicate result`)
      continue
    }
    const entry = matches[0]
    if (entry.status !== 'passed') {
      problems.push(`${entry.id}: ${entry.status || 'not_run'}`)
      continue
    }
    if (entry.fingerprint !== fingerprint) problems.push(`${entry.id}: stale source`)
    if (!Array.isArray(requirement.environments) || !requirement.environments.includes(entry.environment))
      problems.push(`${entry.id}: wrong environment`)
    if (
      typeof requirement.expected !== 'string' ||
      !requirement.expected.trim() ||
      entry.expected !== requirement.expected ||
      !entry.observed?.trim()
    )
      problems.push(`${entry.id}: expected outcome differs from the canonical requirement or observation is missing`)
    if (
      !entry.evidence?.length ||
      entry.evidence.some(
        (artifact) => !artifact.path || !/^[a-f0-9]{64}$/.test(artifact.sha256 || '') || !verifyArtifact(artifact)
      )
    )
      problems.push(`${entry.id}: missing or changed evidence`)
  }
  return { allowed: problems.length === 0, problems }
}

export function verifyLocalArtifact(root, artifact) {
  try {
    const actual = fs.realpathSync(path.resolve(root, artifact.path))
    const relative = path.relative(fs.realpathSync(root), actual)
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return false
    return crypto.createHash('sha256').update(fs.readFileSync(actual)).digest('hex') === artifact.sha256
  } catch {
    return false
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [reportFile] = process.argv.slice(2)
  if (!reportFile || reportFile === '--help') {
    process.stderr.write('Usage: node acceptance-gate.mjs RESULTS_JSON (canonical repository policy)\n')
    process.exitCode = 2
  } else {
    try {
      const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
      const policyFile = path.join(root, 'docs/acceptance/release-policy.json')
      const fingerprint = await fingerprintAcceptanceSource(root)
      const result = evaluateAcceptance(
        JSON.parse(fs.readFileSync(policyFile)),
        JSON.parse(fs.readFileSync(reportFile)),
        fingerprint,
        (artifact) => verifyLocalArtifact(root, artifact)
      )
      process.stdout.write(JSON.stringify(result, null, 2) + '\n')
      process.exitCode = result.allowed ? 0 : 1
    } catch (error) {
      process.stderr.write(`Acceptance evidence unavailable: ${error.message}\n`)
      process.exitCode = 1
    }
  }
}
