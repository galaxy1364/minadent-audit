import { execSync } from 'node:child_process'
import './deploy-vercel.mjs'

console.log('🚀 Executing Minadent git deploy sequence...')

try {
  console.log('1. Staging modified files...')
  execSync('git add artifacts/ package.json scripts/ .claude/ .vercelignore', { encoding: 'utf8' })

  const status = execSync('git status --short', { encoding: 'utf8' }).trim()
  if (status) {
    console.log('2. Committing changes...')
    const commitMsg = 'test(verify-suite): add automated tests for clinical debt bar, dialers and WCAG 2.2 AA targets'
    execSync(`git commit -m "${commitMsg}"`, { encoding: 'utf8' })

    console.log('3. Pushing to origin main...')
    const pushOut = execSync('git push origin main', { encoding: 'utf8' })
    console.log('Push output:\n', pushOut)
  } else {
    console.log('Nothing new to commit.')
  }

  console.log('4. Git latest commit:')
  console.log(execSync('git log -n 1 --oneline', { encoding: 'utf8' }))

  console.log('✅ Successfully synced to origin main for Vercel project minadent-audit!')
} catch (err) {
  console.error('❌ Git deploy error:', err.message)
  if (err.stdout) console.log('Stdout:', err.stdout.toString())
  if (err.stderr) console.error('Stderr:', err.stderr.toString())
  process.exit(1)
}
