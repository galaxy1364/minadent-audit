import { execSync } from 'node:child_process'

if (process.argv.includes('--bump')) {
  console.log('🔼 Auto-incrementing build version before deployment...')
  execSync('node artifacts/minadent/scripts/sync-version.mjs && node artifacts/minadent/scripts/sync-sw-version.mjs', {
    encoding: 'utf8',
    env: { ...process.env, MINADENT_BUMP: 'true' },
    stdio: 'inherit',
  })
}

console.log('🚀 Triggering Vercel Production Deployment for project minadent-audit...')

let deployed = false
let attempts = 0
const maxAttempts = 3

while (!deployed && attempts < maxAttempts) {
  attempts++
  try {
    console.log(`[Attempt ${attempts}/${maxAttempts}] Executing: npx --yes vercel deploy --prod --yes`)
    const out = execSync('npx --yes vercel deploy --prod --yes', {
      encoding: 'utf8',
      env: { ...process.env, CI: '1' },
      timeout: 360000 // 6 minutes timeout
    })
    console.log('✅ Vercel Deployment Output:\n', out)
    deployed = true
  } catch (err) {
    console.error(`❌ Vercel Deployment Error on attempt ${attempts}:`, err.message)
    if (err.stdout) console.log('Stdout:\n', err.stdout.toString())
    if (err.stderr) console.error('Stderr:\n', err.stderr.toString())
    if (attempts < maxAttempts) {
      console.log('Retrying in 5 seconds...')
      execSync('node -e "setTimeout(() => {}, 5000)"')
    }
  }
}

if (deployed) {
  console.log('Verifying live deployment at https://minadent-audit.vercel.app/version.json...')
  try {
    const res = await fetch(`https://minadent-audit.vercel.app/version.json?t=${Date.now()}`)
    if (res.ok) {
      const data = await res.json()
      console.log('🎉 Live Vercel version.json is now:', JSON.stringify(data, null, 2))
    } else {
      console.warn('⚠️ Could not fetch live version.json:', res.status, res.statusText)
    }
  } catch (e) {
    console.warn('⚠️ Verification fetch error:', e.message)
  }
} else {
  console.error('❌ Failed to deploy to Vercel after', maxAttempts, 'attempts.')
}
