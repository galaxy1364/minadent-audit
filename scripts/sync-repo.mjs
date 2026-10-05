import { execSync } from 'child_process'

try {
  console.log('--- Step 1: git add . ---')
  const addOut = execSync('git add .', { encoding: 'utf-8' })
  console.log(addOut || 'Staged successfully.')

  console.log('--- Step 2: git commit ---')
  try {
    const commitOut = execSync('git commit -m "feat: standardize Radiology, Prescriptions, Inventory and clinical ergonomics with dual view modes and quick filter rails (v1.236.66)"', { encoding: 'utf-8' })
    console.log(commitOut)
  } catch (cErr) {
    console.log('Commit note:', cErr.stdout || cErr.message)
  }

  console.log('--- Step 3: git push origin main ---')
  const pushOut = execSync('git push origin main', { encoding: 'utf-8' })
  console.log(pushOut || 'Pushed successfully.')

  console.log('SUCCESS: All changes pushed to GitHub and Vercel!')
} catch (err) {
  console.error('ERROR in sync-repo:', err.stdout || err.stderr || err.message)
  process.exit(1)
}
