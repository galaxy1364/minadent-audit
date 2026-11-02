import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const f = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json')))
const phase = process.argv[2] || 'red'
const results = []
for (const role of ['owner', 'lab_technician']) {
  const a = f.accounts.find((a) => a.role === role)
  const claims = JSON.stringify({ sub: a.id, role: 'authenticated' })
  const query =
    role === 'owner'
      ? `select * from public.patients where clinic_id='${f.clinicId}' order by updated_at,id limit 1000`
      : 'select id,clinic_id from public.patients order by id limit 20'
  const sql = `begin; set local statement_timeout='30s'; set local role authenticated; select set_config('request.jwt.claims','${claims}',true); explain(analyze,buffers,format json) ${query}; rollback;`
  const text = execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_minadent',
      'psql',
      '-X',
      '-q',
      '-A',
      '-t',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    { input: sql, encoding: 'utf8' }
  )
  const plan = JSON.parse(text.slice(text.indexOf('[\n')))
  const safe = JSON.parse(
    JSON.stringify(plan).replace(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/gi, '[fixture UUID]')
  )
  results.push({ role, executionMs: plan[0]['Execution Time'], planningMs: plan[0]['Planning Time'], plan: safe })
}
fs.writeFileSync(
  `audit-output/local-volume-2026-11-01/patient-rls-plan-${phase}.json`,
  JSON.stringify(
    {
      executedAt: new Date().toISOString(),
      environment: 'Actual local PostgreSQL EXPLAIN ANALYZE under authenticated role with each real account claim',
      results,
    },
    null,
    2
  )
)
console.log(results.map(({ role, executionMs, planningMs }) => ({ role, executionMs, planningMs })))
