import { execSync } from 'node:child_process'

console.log('🚀 Executing Minadent git deploy sequence...')

try {
  const remotes = execSync('git remote -v', { encoding: 'utf8' })
  console.log('Git Remotes:\n', remotes)

  console.log('1. Staging modified files...')
  execSync('git add artifacts/ package.json scripts/ .claude/', { encoding: 'utf8' })

  console.log('2. Committing v2.5.0...')
  const commitMsg = 'feat(v2.5.0): super-audit clinical debt context, 1-click dialer and WCAG 2.2 AA touch targets'
  execSync(`git commit -m "${commitMsg}"`, { encoding: 'utf8' })

  console.log('3. Pushing to origin main...')
  const pushOut = execSync('git push origin main', { encoding: 'utf8' })
  console.log('Push output:\n', pushOut)

  console.log('✅ Successfully deployed v2.5.0 to origin main for Vercel project minadent-audit!')
} catch (err) {
  console.error('❌ Git deploy error:', err.message)
  if (err.stdout) console.log('Stdout:', err.stdout.toString())
  if (err.stderr) console.error('Stderr:', err.stderr.toString())
  process.exit(1)
}
