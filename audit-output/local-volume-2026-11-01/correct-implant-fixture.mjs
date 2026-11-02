import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const f = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json')))
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
if (cfg.url !== 'http://127.0.0.1:54321' || !/^[a-f0-9-]{36}$/.test(f.clinicId) || !/^[a-f0-9-]{36}$/.test(f.runId))
  throw Error('Invalid local fixture scope')
const text = `begin; update public.implant_cases set stage='planned',updated_at=now(),sync_version=sync_version+1 where clinic_id='${f.clinicId}' and stage='consultation' and id in(select md5('${f.runId}:implant_cases:'||g::text)::uuid from generate_series(1,1000)g);select json_build_object('planned',count(*) filter(where stage='planned'),'invalid',count(*) filter(where stage not in('planned','surgery_done','lab','healing','impression','crown_delivery','completed','failed'))) from public.implant_cases where clinic_id='${f.clinicId}';commit;`
const raw = execFileSync(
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
  { input: text, encoding: 'utf8' }
)
const observed = JSON.parse(raw.trim())
const report = {
  executedAt: new Date().toISOString(),
  id: 'MD-VOLUME-FIXTURE-STAGE-CORRECTION-001',
  status: observed.planned === 1000 && observed.invalid === 0 ? 'passed' : 'failed',
  observed,
  scope:
    'Corrected only generated implant IDs in the isolated synthetic clinic from an unsupported seed stage to actual UI stage planned; not an application bug fix or existing clinic update',
}
fs.writeFileSync(
  'audit-output/local-volume-2026-11-01/implant-fixture-correction.json',
  JSON.stringify(report, null, 2)
)
console.log(report)
if (report.status !== 'passed') process.exitCode = 1
