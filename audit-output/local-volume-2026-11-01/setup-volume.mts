import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { allowedPaths, getAllModulePaths } from '../../artifacts/minadent/src/lib/permissions.ts'

const out = 'audit-output/local-volume-2026-11-01/'
const privateFile = path.join(process.env.LOCALAPPDATA!, 'MinadentAudit/volume-fixture.json')
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA!, 'MinadentAudit/local-acceptance-accounts.json'), 'utf8')
)
if (cfg.url !== 'http://127.0.0.1:54321') throw Error('Only local test server authorized')
const docker = 'C:/Program Files/Docker/Docker/resources/bin/docker.exe'
const project = execFileSync(
  docker,
  ['inspect', 'supabase_db_minadent', '--format', '{{index .Config.Labels "com.supabase.cli.project"}}'],
  { encoding: 'utf8' }
).trim()
if (project !== 'minadent') throw Error('Unexpected Docker project')
function sql(text: string) {
  return execFileSync(
    docker,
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
    { input: text, encoding: 'utf8', maxBuffer: 10_000_000 }
  )
}
async function admin(route: string, data: unknown) {
  const r = await fetch(cfg.url + route, {
    method: 'POST',
    headers: {
      apikey: cfg.service,
      Authorization: 'Bearer ' + cfg.service,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(20000),
  })
  return { status: r.status, data: await r.json().catch(() => null) }
}
let fixture: any
if (fs.existsSync(privateFile)) fixture = JSON.parse(fs.readFileSync(privateFile, 'utf8'))
else {
  fixture = { clinicId: crypto.randomUUID(), runId: crypto.randomUUID(), accounts: [], seeded: false }
  fs.writeFileSync(privateFile, JSON.stringify(fixture))
}
const roles = ['owner', 'doctor', 'receptionist', 'assistant', 'lab_technician', 'accountant']
const targetAccounts = Number(process.env.VOLUME_ACTORS || 32)
if (![32, 64].includes(targetAccounts)) throw Error('Unexpected account fixture size')
for (let i = fixture.accounts.length; i < targetAccounts; i++) {
  const role = roles[i % roles.length]
  const credentials = {
    email: `volume-${fixture.runId.slice(0, 8)}-${i}@minadent.test`,
    password: crypto.randomBytes(24).toString('base64url'),
  }
  const created = await admin('/auth/v1/admin/users', { ...credentials, email_confirm: true })
  if (created.status !== 200 && created.status !== 201) throw Error('Local Auth fixture failed ' + created.status)
  const id = created.data.id
  const profile = await admin('/rest/v1/users', {
    id,
    clinic_id: fixture.clinicId,
    full_name: 'SYNTHETIC VOLUME ' + role + ' ' + i,
    role,
  })
  if (profile.status !== 201) throw Error('Local profile fixture failed ' + profile.status)
  fixture.accounts.push({ ...credentials, id, role })
  fs.writeFileSync(privateFile, JSON.stringify(fixture))
  if (i % 8 === 7) console.log({ actualAuthAccountsReady: i + 1 })
}
if (!fixture.managerProbe) {
  const credentials = {
    email: `volume-manager-${fixture.runId}@minadent.test`,
    password: crypto.randomBytes(24).toString('base64url'),
  }
  const created = await admin('/auth/v1/admin/users', { ...credentials, email_confirm: true })
  if (created.status !== 200 && created.status !== 201) throw Error('Manager Auth probe failed')
  const r = await admin('/rest/v1/users', {
    id: created.data.id,
    clinic_id: fixture.clinicId,
    full_name: 'SYNTHETIC MANAGER PROBE',
    role: 'manager',
  })
  fixture.managerProbe = { ...credentials, id: created.data.id, status: r.status, code: r.data?.code }
  fs.writeFileSync(privateFile, JSON.stringify(fixture))
  fs.writeFileSync(
    out + 'manager-profile-probe.json',
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        id: 'MD-ROLE-MANAGER-CREATE-001',
        status: r.status === 201 ? 'passed' : 'failed',
        observed: { http: r.status, code: r.data?.code },
        expected: 'Built-in manager role supported by UI and server module permissions can receive a profile',
      },
      null,
      2
    )
  )
}
const roleFixture = roles
  .filter((r) => r !== 'owner')
  .flatMap((role) =>
    getAllModulePaths().map((module_path) => ({
      clinic_id: fixture.clinicId,
      role_key: role,
      module_path,
      allowed: allowedPaths(role).includes(module_path),
    }))
  )
const perms = await fetch(cfg.url + '/rest/v1/role_permissions?on_conflict=clinic_id,role_key,module_path', {
  method: 'POST',
  headers: {
    apikey: cfg.service,
    Authorization: 'Bearer ' + cfg.service,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  },
  body: JSON.stringify(roleFixture),
})
if (!perms.ok) throw Error('Test-only permissions fixture failed')
if (!fixture.seeded) {
  if (Number(sql(`select count(*) from public.patients where clinic_id='${fixture.clinicId}';`).trim()) !== 0)
    throw Error('Unexpected existing volume clinic records; inspect before retry')
  const cid = `'${fixture.clinicId}'::uuid`
  const uid = (table: string, expr = 'g') => `md5('${fixture.runId}:${table}:'||(${expr})::text)::uuid`
  const patient = uid('patients')
  const doctor = uid('doctors', '(g-1)%4+1')
  const unit = uid('units', '(g-1)%4+1')
  const date = `CURRENT_DATE + ((g-1)/32-15)`
  const start = `(time '08:00' + ((g-1)%32)*interval '15 minutes')`
  const ownerId = fixture.accounts[0].id
  const doctorId = fixture.accounts[1].id
  const commands = [
    `insert into public.units(id,clinic_id,name) select ${uid('units')},${cid},'SYNTHETIC UNIT '||g from generate_series(1,4)g`,
    `insert into public.doctors(id,clinic_id,name,user_id) select ${uid('doctors')},${cid},'SYNTHETIC DOCTOR '||g,case when g=1 then '${doctorId}'::uuid else null end from generate_series(1,4)g`,
    `insert into public.laboratories(id,clinic_id,name) select ${uid('laboratories')},${cid},'SYNTHETIC LAB '||g from generate_series(1,3)g`,
    `insert into public.patients(id,clinic_id,first_name,last_name,file_number,is_active) select ${patient},${cid},'SYNTHETIC','Volume '||lpad(g::text,5,'0'),'VOL-'||lpad(g::text,5,'0'),true from generate_series(1,50000)g`,
    `insert into public.appointments(id,clinic_id,patient_id,doctor_id,unit_id,date,start_time,end_time,status,reminder_enabled,created_by) select ${uid('appointments')},${cid},${patient},${doctor},${unit},${date},${start},${start}+interval '15 minutes','scheduled',false,'${ownerId}'::uuid from generate_series(1,1000)g`,
    `insert into public.encounters(id,clinic_id,patient_id,doctor_id,appointment_id,encounter_date,status,total_amount,paid_amount) select ${uid('encounters')},${cid},${patient},${doctor},${uid('appointments')},${date},'completed',10000000,2000000 from generate_series(1,1000)g`,
    `insert into public.treatments(id,clinic_id,patient_id,encounter_id,doctor_id,procedure_name,quantity,unit_price,total_price,status,lab_cost) select ${uid('treatments')},${cid},${patient},${uid('encounters')},${doctor},'SYNTHETIC RESTORATION',1,10000000,10000000,'completed',0 from generate_series(1,1000)g`,
    `insert into public.payments(id,clinic_id,patient_id,encounter_id,amount,payment_method,payment_date,status) select ${uid('payments')},${cid},${patient},${uid('encounters')},2000000,'cash',CURRENT_DATE,'completed' from generate_series(1,1000)g`,
    `insert into public.payment_plans(id,clinic_id,patient_id,encounter_id,total_amount,installment_count,start_date,status) select ${uid('payment_plans')},${cid},${patient},${uid('encounters')},8000000,5,CURRENT_DATE,'active' from generate_series(1,1000)g`,
    `insert into public.installments(id,clinic_id,patient_id,payment_plan_id,installment_number,amount,due_date,status) select ${uid('installments')},${cid},${uid('patients', '(g-1)/5+1')},${uid('payment_plans', '(g-1)/5+1')},(g-1)%5+1,1600000,CURRENT_DATE+30*((g-1)%5+1),'pending' from generate_series(1,5000)g`,
    `insert into public.cheques(id,clinic_id,patient_id,payment_plan_id,amount,issue_date,due_date,purpose,status,guarantee_status) select ${uid('cheques')},${cid},${patient},${uid('payment_plans')},case when g%2=0 then 8000000 else 1600000 end,CURRENT_DATE,CURRENT_DATE+30,case when g%2=0 then 'guarantee' else 'payment' end,'pending',case when g%2=0 then 'held' else null end from generate_series(1,1000)g`,
    `insert into public.lab_orders(id,clinic_id,patient_id,doctor_id,encounter_id,lab_id,work_type,cost,deadline,status,stage) select ${uid('lab_orders')},${cid},${patient},${doctor},${uid('encounters')},${uid('laboratories', '(g-1)%3+1')},'SYNTHETIC CROWN',1000000,CURRENT_DATE+7,'pending','scan_impression' from generate_series(1,1000)g`,
    `insert into public.implant_cases(id,clinic_id,patient_id,doctor_id,tooth_number,brand,stage,total_cost,paid_amount,lab_order_id) select ${uid('implant_cases')},${cid},${patient},${doctor},'36','SYNTHETIC','planned',20000000,0,${uid('lab_orders')} from generate_series(1,1000)g`,
    `insert into public.manual_reminders(id,clinic_id,patient_id,title,due_date,status) select ${uid('manual_reminders')},${cid},${patient},'SYNTHETIC FOLLOWUP '||g,CURRENT_DATE+(g%60),'pending' from generate_series(1,5000)g`,
  ]
  const startAt = performance.now()
  sql(`BEGIN; SET LOCAL statement_timeout='120s'; ${commands.join(';\n')}; COMMIT;`)
  fixture.seeded = true
  fixture.seedDurationMs = Math.round(performance.now() - startAt)
  fs.writeFileSync(privateFile, JSON.stringify(fixture))
}
const counts: Record<string, number> = {}
for (const table of [
  'patients',
  'appointments',
  'encounters',
  'treatments',
  'payments',
  'payment_plans',
  'installments',
  'cheques',
  'lab_orders',
  'implant_cases',
  'manual_reminders',
])
  counts[table] = Number(sql(`select count(*) from public.${table} where clinic_id='${fixture.clinicId}'`).trim())
const sums = JSON.parse(
  sql(
    `select json_build_object('treatments', (select sum(total_price) from treatments where clinic_id='${fixture.clinicId}'),'receipts',(select sum(amount) from payments where clinic_id='${fixture.clinicId}'),'plans',(select sum(total_amount) from payment_plans where clinic_id='${fixture.clinicId}'),'installments',(select sum(amount) from installments where clinic_id='${fixture.clinicId}'),'implants',(select sum(total_cost) from implant_cases where clinic_id='${fixture.clinicId}'),'orphans',(select count(*) from treatments t left join patients p on p.id=t.patient_id where t.clinic_id='${fixture.clinicId}' and p.id is null))`
  ).trim()
)
const expectedCounts = {
  patients: 50000,
  appointments: 1000,
  encounters: 1000,
  treatments: 1000,
  payments: 1000,
  payment_plans: 1000,
  installments: 5000,
  cheques: 1000,
  lab_orders: 1000,
  implant_cases: 1000,
  manual_reminders: 5000,
}
const passed =
  Object.entries(expectedCounts).every(([t, n]) => counts[t] === n) &&
  sums.treatments === 10_000_000_000 &&
  sums.receipts === 2_000_000_000 &&
  sums.plans === 8_000_000_000 &&
  sums.installments === sums.plans &&
  sums.implants === 20_000_000_000 &&
  sums.orphans === 0
const report = {
  executedAt: new Date().toISOString(),
  id: 'MD-VOLUME-SQL-FIXTURE-001',
  status: passed ? 'passed' : 'failed',
  environment: 'Actual isolated local PostgreSQL, transactionally imported synthetic setup data, not UI submissions',
  counts,
  sums,
  actualAuthAccounts: fixture.accounts.length,
  seedDurationMs: fixture.seedDurationMs,
  limitations:
    'Counts/selected sums only; full relationship/lifecycle and real browser behavior are separate tests. No provider delivery or hosted capacity claim.',
}
fs.writeFileSync(out + 'sql-volume-fixture.json', JSON.stringify(report, null, 2))
console.log(report)
if (!passed) process.exitCode = 1
