import { execSync } from 'node:child_process'

console.log('🚀 Executing Minadent git deploy sequence...')

try {
  console.log('1. Staging modified files...')
  execSync('git add artifacts/ package.json scripts/ .claude/ .vercelignore', { encoding: 'utf8' })

  const status = execSync('git status --short', { encoding: 'utf8' }).trim()
  if (status) {
    console.log('2. Committing changes...')
    const commitMsg = 'feat(clinical-ao4-aligner-cyp450-oncology-forensic): integrate All-on-4/6 biomechanics, aligner IPR staging, CYP450 pharmacokinetics, AJCC 8th oral oncology TNM, and Interpol DVI forensic odontology (v3.1.0)'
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
