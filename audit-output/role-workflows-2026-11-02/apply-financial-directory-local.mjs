import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const file = process.argv[2]
if (
  !file ||
  file !== 'artifacts/minadent/supabase/migrations/20261102053927_billing_patient_directory.sql' ||
  !file.endsWith('.sql')
)
  throw Error('Expected explicitly named current task migration')
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Only local test server authorized')
const project = execFileSync(
  'docker',
  ['inspect', 'supabase_db_minadent', '--format', '{{index .Config.Labels "com.supabase.cli.project"}}'],
  { encoding: 'utf8' }
).trim()
if (project !== 'minadent') throw Error('Wrong Docker project')
execFileSync(
  'docker',
  [
    'exec',
    '-i',
    'supabase_db_minadent',
    'psql',
    '-X',
    '-q',
    '-v',
    'ON_ERROR_STOP=1',
    '-U',
    'postgres',
    '-d',
    'postgres',
  ],
  { input: fs.readFileSync(file), stdio: ['pipe', 'pipe', 'pipe'] }
)
console.log({ appliedNamedMigration: file, environment: 'local minadent only' })
