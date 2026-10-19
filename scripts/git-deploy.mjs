import { execSync } from 'node:child_process'

console.log('🚀 Executing Minadent git deploy sequence...')

try {
  console.log('1. Staging modified files...')
  execSync('git add artifacts/ package.json scripts/ .claude/ .vercelignore', { encoding: 'utf8' })

  const status = execSync('git status --short', { encoding: 'utf8' }).trim()
  if (status) {
    console.log('2. Committing changes...')
    const commitMsg = 'feat(clinical-sinus-bewe-periimplant-space-endo): integrate ITI sinus elevation, BEWE Dahl tooth wear, AAP/EFP peri-implantitis CIST, Tanaka-Johnston space maintainers, and AAE endodontic irrigation safety (v3.4.0)'
    execSync(`git commit -m "${commitMsg}"`, { encoding: 'utf8' })

    console.log('3. Pushing to origin main...')
    const pushOut = execSync('git push origin main', { encoding: 'utf8' })
    console.log('Push output:\n', pushOut)
  } else {
    console.log('Nothing new to commit.')
  }

  console.log('4. Git latest commit:')
  console.log(execSync('git log -n 1 --oneline', { encoding: 'utf8' }))

  console.log('5. Triggering Vercel deployment...')
  execSync('node scripts/deploy-vercel.mjs', { stdio: 'inherit' })

  console.log('✅ Successfully completed deploy pipeline for Vercel project minadent-audit!')
} catch (err) {
  console.error('❌ Git deploy error:', err.message)
  if (err.stdout) console.log('Stdout:', err.stdout.toString())
  if (err.stderr) console.error('Stderr:', err.stderr.toString())
  process.exit(1)
}
