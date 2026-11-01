import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

// Existing clinic data must never be reset to make a test start.
const docker = process.platform === 'win32' ? 'C:/Program Files/Docker/Docker/resources/bin/docker.exe' : 'docker'
const container = 'supabase_db_minadent'
const run = (args, options = {}) => execFileSync(docker, args, { encoding: 'utf8', ...options })
const endpoint = process.env.DOCKER_HOST || run(['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}']).trim()
if (!/^(unix|npipe):\/\//.test(endpoint)) throw new Error('Remote Docker endpoint refused; local testing only')
const project = run(['inspect', container, '--format', '{{index .Config.Labels "com.supabase.cli.project"}}']).trim()
if (project !== 'minadent') throw new Error('Unexpected local Docker project; refusing initialization')
const counts = run([
  'exec',
  container,
  'psql',
  '-U',
  'postgres',
  '-d',
  'postgres',
  '-Atc',
  "select count(*) from pg_tables where schemaname='public'; select count(*) from auth.users;",
])
  .trim()
  .split(/\s+/)
if (counts.length !== 2 || counts.some((count) => count !== '0')) {
  throw new Error('Local database is not empty; existing tables/accounts preserved. No SQL applied.')
}
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sql = fs.readFileSync(path.join(app, 'supabase/local/schema-only-2026-11-01.sql'), 'utf8')
run(['exec', '-i', container, 'psql', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], {
  input: "SET minadent.local_acceptance = 'enabled';\n" + sql,
})
process.stdout.write('Local schema-only fixture initialized; no clinic records imported.\n')
