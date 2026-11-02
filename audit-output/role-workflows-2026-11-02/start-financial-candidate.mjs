import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Local backend only')
const port = process.env.FINANCIAL_SERVE_PORT || '4195'
if (!['4195', '4196'].includes(port)) throw Error('Task candidate ports only')
const child = spawn(process.execPath, ['scripts/e2e-server.mjs'], {
  cwd: path.resolve('artifacts/minadent'),
  env: {
    ...process.env,
    VITE_SUPABASE_URL: cfg.url,
    VITE_SUPABASE_ANON_KEY: cfg.anon,
    E2E_PORT: port,
    E2E_DIST_DIR: 'dist/financial-directory-candidate',
    E2E_SKIP_BUILD: '',
  },
  stdio: 'inherit',
})
child.on('exit', (code) => {
  process.exitCode = code || 0
})
