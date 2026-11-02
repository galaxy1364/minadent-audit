import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const file = path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json')
const f = JSON.parse(fs.readFileSync(file))
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
if (cfg.url !== 'http://127.0.0.1:54321' || !f.seeded) throw Error('Only prepared local fixture authorized')
const sql = (text) =>
  execFileSync(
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
const cid = `'${f.clinicId}'::uuid`
const uid = (t, g = 'g') => `md5('${f.runId}:${t}:'||(${g})::text)::uuid`
const patient = uid('patients')
const tables = [
  'inventory_items',
  'prescriptions',
  'radiology_images',
  'insurance_claims',
  'patient_policies',
  'waiting_list',
  'treatment_phases',
  'expenses',
  'tooth_records',
  'patient_timeline',
]
if (!f.extended) {
  for (const t of tables)
    if (Number(sql(`select count(*) from ${t} where clinic_id=${cid}`).trim()))
      throw Error('Unexpected existing extension records; inspect before retry')
  const statements = [
    `insert into insurance_companies(id,clinic_id,name) select ${uid('insurance_companies')},${cid},'SYNTHETIC INSURER '||g from generate_series(1,3)g`,
    `insert into inventory_items(id,clinic_id,name,quantity,min_quantity) select ${uid('inventory_items')},${cid},'SYNTHETIC STOCK '||g,100,10 from generate_series(1,1000)g`,
    `insert into prescriptions(id,clinic_id,patient_id,doctor_id,encounter_id,medications,notes) select ${uid('prescriptions')},${cid},${patient},${uid('doctors', '(g-1)%4+1')},${uid('encounters')},'[]'::jsonb,'SYNTHETIC DRAFT: no clinical prescribing validation' from generate_series(1,1000)g`,
    `insert into radiology_images(id,clinic_id,patient_id,notes) select ${uid('radiology_images')},${cid},${patient},'SYNTHETIC METADATA: no image upload' from generate_series(1,1000)g`,
    `insert into insurance_claims(id,clinic_id,patient_id,company_id,encounter_id,amount,status) select ${uid('insurance_claims')},${cid},${patient},${uid('insurance_companies', '(g-1)%3+1')},${uid('encounters')},1000000,'draft' from generate_series(1,1000)g`,
    `insert into patient_policies(id,clinic_id,patient_id,coverage_percentage,start_date,end_date) select ${uid('patient_policies')},${cid},${patient},10,CURRENT_DATE,CURRENT_DATE+365 from generate_series(1,1000)g`,
    `insert into waiting_list(id,clinic_id,patient_id,priority,status) select ${uid('waiting_list')},${cid},${patient},0,'waiting' from generate_series(1,1000)g`,
    `insert into treatment_phases(id,clinic_id,patient_id,phase_number,title,status,estimated_cost) select ${uid('treatment_phases')},${cid},${patient},1,'SYNTHETIC PHASE','planned',1000000 from generate_series(1,1000)g`,
    `insert into expenses(id,clinic_id,category,amount,date,description) select ${uid('expenses')},${cid},'supplies',100000,CURRENT_DATE,'SYNTHETIC EXPENSE' from generate_series(1,1000)g`,
    `insert into tooth_records(id,clinic_id,patient_id,tooth_number) select ${uid('tooth_records')},${cid},${patient},'36' from generate_series(1,1000)g`,
    `insert into patient_timeline(id,clinic_id,patient_id,event_type,event_date) select ${uid('patient_timeline')},${cid},${patient},'note',CURRENT_DATE from generate_series(1,1000)g`,
  ]
  sql("begin; set local statement_timeout='120s';" + statements.join(';') + ';commit;')
  f.extended = true
  fs.writeFileSync(file, JSON.stringify(f))
}
const counts = {}
for (const t of tables) counts[t] = Number(sql(`select count(*) from ${t} where clinic_id=${cid}`).trim())
const report = {
  executedAt: new Date().toISOString(),
  id: 'MD-VOLUME-EXTENDED-FIXTURE-001',
  status: Object.values(counts).every((n) => n === 1000) ? 'passed' : 'failed',
  counts,
  limitations:
    'Synthetic metadata and setup only; empty prescription medication arrays are drafts, no prescribing or radiology image-delivery acceptance. No provider sends.',
}
fs.writeFileSync('audit-output/local-volume-2026-11-01/sql-volume-extended.json', JSON.stringify(report, null, 2))
console.log(report)
if (report.status !== 'passed') process.exitCode = 1
