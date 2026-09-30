/**
 * MOD-CI-001 | `pnpm run verify` — the one command CI and humans both run.
 *
 * The project's docs claimed this script existed and reported results like
 * `→ tsc ✓ · vitest 1114/1114 ✓ · build ✓` in 30+ places across
 * docs/CHANGELOG.md. There was no `verify` script in package.json at all, so
 * `npm run verify` returned `Missing script: "verify"` and every one of those
 * claims was unverifiable. This is the missing script.
 *
 * Deliberately plain: no orchestration framework, no watch mode, no reporter
 * config. Each step is the same command a developer would type by hand, so a
 * failure here is a failure anyone can reproduce on its own.
 */
import { spawn } from 'node:child_process'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const isWindows = process.platform === 'win32'
const pnpm = isWindows ? 'pnpm.cmd' : 'pnpm'

/**
 * @param {string} name    what this step checks, for the log
 * @param {string[]} args  the pnpm invocation
 * @param {{ optional?: boolean }} [opts] `optional: true` reports the failure
 *   and carries on instead of stopping. Used for lint, because a repo that has
 *   just gained ESLint has hundreds of pre-existing violations and failing the
 *   whole pipeline on step one would mean the later steps never run.
 */
function step(name, args, opts = {}) {
  return new Promise((resolveStep) => {
    const started = Date.now()
    process.stdout.write(`\n▶ ${name}\n`)

    const child = spawn(pnpm, args, {
      cwd: root,
      stdio: 'inherit',
      shell: isWindows,
      env: process.env,
    })

    const finish = (code) => {
      const secs = ((Date.now() - started) / 1000).toFixed(1)
      if (code === 0) {
        console.log(`✔ ${name} (${secs}s)`)
        resolveStep('pass')
      } else if (opts.optional) {
        console.log(`✖ ${name} failed (${secs}s) — continuing`)
        resolveStep('fail-optional')
      } else {
        console.error(`\n✖ ${name} failed after ${secs}s`)
        resolveStep('fail')
      }
    }

    child.on('error', () => finish(1))
    child.on('exit', finish)
  })
}

const results = []

// Typecheck app sources, then the tests. They are separate projects on purpose:
// tsconfig.json excludes **/*.test.ts(x) so that test-only type errors never
// block an app build, and tsconfig.test.json covers the tests so they are not
// silently untyped. Before this, 1548 tests ran and none of them was ever
// typechecked.
results.push(['typecheck (src)', await step('typecheck (src)', ['run', 'typecheck'])])
results.push(['typecheck (tests)', await step('typecheck (tests)', ['run', 'typecheck:tests'])])
results.push(['lint', await step('lint', ['run', 'lint'], { optional: true })])

// The suite is the gate. A build that compiles is not a build that works.
results.push(['unit tests', await step('unit tests', ['run', 'test'])])
results.push(['build', await step('build', ['run', 'build'])])

console.log('\n' + '─'.repeat(60))
let failed = 0
let soft = 0

for (const [name, result] of results) {
  if (result === 'pass') console.log(`  ✔  ${name}`)
  else if (result === 'fail-optional') { console.log(`  ~  ${name} (non-blocking)`); soft++ }
  else { console.log(`  ✖  ${name}`); failed++ }
}

console.log('─'.repeat(60))

if (failed > 0) {
  console.error(`\nverify FAILED — ${failed} blocking step${failed > 1 ? 's' : ''} did not pass.`)
  process.exit(1)
}

console.log('\nverify passed.' + (soft ? ` (${soft} non-blocking step reported problems)` : ''))
