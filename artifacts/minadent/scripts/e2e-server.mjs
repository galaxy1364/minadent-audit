/**
 * MOD-TEST-005 | The `webServer` command for Playwright, in Node.
 *
 * It replaces this shell line, which worked on CI and nowhere else:
 *
 *   PORT=${port} BASE_PATH=${basePath} pnpm run build && \
 *   PORT=${port} BASE_PATH=${basePath} pnpm run serve
 *
 * `VAR=value cmd` is a POSIX shell construct. On Windows it is not a command
 * at all, so `playwright test` could never bring its own server up there and
 * the whole e2e suite was unrunnable outside Linux/macOS. Setting
 * `process.env` in Node is the portable equivalent and keeps the same
 * behaviour: build first, so the tests hit the same bundle production gets,
 * then serve that build.
 */
import { spawn } from 'node:child_process'
import { resolve, dirname, relative, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { computeE2EBuildFingerprint } from './e2e-build-fingerprint.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const port = process.env.E2E_PORT || '4173'
const basePath = process.env.BASE_PATH || '/'
const outputDirectory = resolve(root, process.env.E2E_DIST_DIR || 'dist/public')
const withinDist = relative(resolve(root, 'dist'), outputDirectory)
if (!withinDist || withinDist.startsWith('..') || isAbsolute(withinDist)) {
  throw new Error('E2E_DIST_DIR must name a build directory inside this app’s dist directory')
}

process.env.PORT = port
process.env.BASE_PATH = basePath

// MOD-E2E-002 | Resolve pnpm instead of assuming a `pnpm` shim is on PATH.
//
// The previous line was `const pnpm = isWindows ? 'pnpm.cmd' : 'pnpm'`, which
// spawns whatever is on PATH. On a machine where pnpm is managed by Corepack —
// which is the documented setup for this repo, and the only one that works
// here — there is no `pnpm.cmd` on PATH at all. `playwright test` then died
// with:
//
//   [WebServer] 'pnpm.cmd' is not recognized as an internal or external command
//   Error: pnpm build exited 1
//
// ...before a single test ran, and the message pointed at the build rather than
// at the missing shim. That is a plausible reason nobody had run this suite:
// it fails in a way that looks like a broken build.
//
// MOD-E2E-002 | Build by invoking the tool's JS entry point with `node`.
//
// This used to shell out to `pnpm run build`. That is not portable, and the
// failure mode is the worst kind: `playwright test` died before running a
// single test with
//
//   [WebServer] 'pnpm.cmd' is not recognized ...
//   Error: pnpm build exited 1
//
// which reads like a broken build rather than a missing shim. The obvious fix —
// try `corepack pnpm` instead — also fails: on Windows, Node 24 refuses to
// spawn ANY `.cmd` shim without a shell (`spawn corepack ENOENT`, then `EINVAL`
// for `pnpm.cmd`, `corepack.cmd` and `npm.cmd` alike).
//
// So this no longer needs a package manager at all. `tsc` and `vite` are both
// JavaScript programs; running them with the current Node executable works
// identically on every platform, needs nothing on PATH, and cannot break
// because someone's package manager shim is missing.
const TSC = resolve(root, 'node_modules/typescript/bin/tsc')
const VITE = resolve(root, 'node_modules/vite/bin/vite.js')

for (const [label, bin] of [
  ['tsc', TSC],
  ['vite', VITE],
]) {
  if (!existsSync(bin)) {
    console.error(
      `[e2e-server] ${label} is not installed at ${bin}.\n` +
        '            Run `pnpm install` (or `corepack pnpm install`) first.'
    )
    process.exit(1)
  }
}

function node(bin, args) {
  return new Promise((ok, fail) => {
    const child = spawn(process.execPath, [bin, ...args], {
      cwd: root,
      stdio: 'inherit',
      shell: false,
      env: process.env,
    })
    child.on('error', fail)
    child.on('exit', (code) => (code === 0 ? ok() : fail(new Error(`${args[0]} exited ${code}`))))
  })
}

// Mirrors the `build` script in package.json: type-check the app, type-check
// the tests, then bundle. Keeping the order means e2e can never run against a
// build that does not type-check.
const sourceFingerprint = computeE2EBuildFingerprint(root, resolve(root, '../..'))
const fingerprintPath = resolve(outputDirectory, '.minadent-e2e-build.json')
if (!process.env.E2E_SKIP_BUILD) {
  await node(TSC, ['-p', 'tsconfig.json', '--noEmit'])
  await node(TSC, ['-p', 'tsconfig.test.json', '--noEmit'])
  await node(VITE, ['build', '--config', 'vite.config.ts', '--outDir', outputDirectory])
  if (computeE2EBuildFingerprint(root, resolve(root, '../..')) !== sourceFingerprint)
    throw new Error('Application source changed during the E2E build; rebuild before testing')
  writeFileSync(fingerprintPath, JSON.stringify({ sourceFingerprint }))
}

if (
  !existsSync(fingerprintPath) ||
  JSON.parse(readFileSync(fingerprintPath, 'utf8')).sourceFingerprint !== sourceFingerprint
)
  throw new Error('Stale E2E build: source fingerprint differs. Run once without E2E_SKIP_BUILD.')

if (!existsSync(resolve(outputDirectory, 'index.html'))) {
  console.error(
    `[e2e-server] ${outputDirectory}/index.html is missing — the build did not produce an app.\n` +
      '            Run `pnpm run build` yourself to see the underlying error.'
  )
  process.exit(1)
}

const expectedVersion = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).version
const builtVersion = JSON.parse(readFileSync(resolve(outputDirectory, 'version.json'), 'utf8')).version
if (builtVersion !== expectedVersion)
  throw new Error(`Stale E2E build: expected ${expectedVersion}, found ${builtVersion}. Build the app before testing.`)
console.log(`[e2e-server] serving ${outputDirectory} (${builtVersion}) on http://127.0.0.1:${port}${basePath}`)
// Same thing `pnpm run serve` does, for the same reason as the build above:
// `vite preview` through node, with no package manager in the way.
await node(VITE, ['preview', '--config', 'vite.config.ts', '--outDir', outputDirectory, '--port', port])
