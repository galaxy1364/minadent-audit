import { execSync } from 'node:child_process'

try {
  const out = execSync('npx --yes vercel inspect AD9ucyBGimMnsX9KMF4X8K4sCNXH', { encoding: 'utf8' })
  console.log('Inspect output:\n', out)
} catch (e) {
  console.log('Inspect failed:\n', e.stdout?.toString(), e.stderr?.toString())
}
