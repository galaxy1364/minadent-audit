import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Local backend only')
const port = process.env.VOLUME_SERVE_PORT || '4188'
if (!['4188', '4189', '4191'].includes(port)) throw Error('Unexpected task preview port')
const buildDir =
  port === '4191'
    ? 'dist/local-volume-final'
    : port === '4189'
      ? 'dist/local-volume-paginated'
      : 'dist/local-volume-acceptance'
const child = spawn(process.execPath, ['scripts/e2e-server.mjs'], {
  cwd: path.resolve('artifacts/minadent'),
  env: {
    ...process.env,
    VITE_SUPABASE_URL: cfg.url,
    VITE_SUPABASE_ANON_KEY: cfg.anon,
    E2E_PORT: port,
    E2E_DIST_DIR: buildDir,
    E2E_SKIP_BUILD: '',
  },
  stdio: 'inherit',
})
child.on('exit', (code) => (process.exitCode = code || 0))
