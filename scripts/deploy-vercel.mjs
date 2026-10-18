import { execSync } from 'node:child_process'

console.log('🚀 Triggering Vercel Production Deployment for project minadent-audit...')

try {
  const deployCmd = 'npx --yes vercel deploy --prod --yes'
  console.log(`Executing: ${deployCmd}`)
  const out = execSync(deployCmd, {
    encoding: 'utf8',
    env: { ...process.env, CI: '1' }
  })
  console.log('✅ Vercel Deployment Output:\n', out)

  // Verify live URL
  console.log('Verifying live deployment at https://minadent-audit.vercel.app/version.json...')
  const res = await fetch(`https://minadent-audit.vercel.app/version.json?t=${Date.now()}`)
  if (res.ok) {
    const data = await res.json()
    console.log('🎉 Live Vercel version.json is now:', JSON.stringify(data, null, 2))
  } else {
    console.warn('⚠️ Could not fetch live version.json:', res.status, res.statusText)
  }
} catch (err) {
  console.error('❌ Vercel Deployment Error:', err.message)
  if (err.stdout) console.log('Stdout:\n', err.stdout.toString())
  if (err.stderr) console.error('Stderr:\n', err.stderr.toString())
}
