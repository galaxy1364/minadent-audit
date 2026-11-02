import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const f = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/volume-fixture.json')))
const cfg = JSON.parse(
  fs.readFileSync(path.join(process.env.LOCALAPPDATA, 'MinadentAudit/local-acceptance-accounts.json'))
)
if (cfg.url !== 'http://127.0.0.1:54321' || !/^[a-f0-9-]{36}$/.test(f.clinicId))
  throw Error('Only current local fixture authorized')
const query = (text) =>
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
const results = []
const tables = [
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
  'prescriptions',
  'radiology_images',
  'insurance_claims',
  'patient_policies',
  'waiting_list',
  'treatment_phases',
  'tooth_records',
  'patient_timeline',
]
for (const table of tables) {
  const mismatches = Number(
    query(
      `select count(*) from public.${table} t left join public.patients p on p.id=t.patient_id where t.clinic_id=${cid} and (p.id is null or p.clinic_id<>t.clinic_id)`
    ).trim()
  )
  results.push({
    id: 'MD-VOLUME-LINK-PATIENT-001',
    table,
    status: mismatches === 0 ? 'passed' : 'failed',
    orphanOrForeignClinicLinks: mismatches,
  })
}
const financial = JSON.parse(
  query(`select json_build_object(
 'treatmentTotal',(select sum(total_price) from treatments where clinic_id=${cid}),
 'completedReceipts',(select sum(amount) from payments where clinic_id=${cid} and status='completed'),
 'implantCost',(select sum(total_cost) from implant_cases where clinic_id=${cid}),
 'implantPaid',(select sum(paid_amount) from implant_cases where clinic_id=${cid}),
 'heldGuarantees',(select count(*) from cheques where clinic_id=${cid} and purpose='guarantee' and guarantee_status='held'),
 'pendingPaymentCheques',(select count(*) from cheques where clinic_id=${cid} and purpose='payment' and status='pending'),
 'badInstallmentLinks',(select count(*) from installments i left join payment_plans p on p.id=i.payment_plan_id where i.clinic_id=${cid} and (p.id is null or p.patient_id<>i.patient_id or p.clinic_id<>i.clinic_id)),
 'badPlanTotals',(select count(*) from payment_plans p where p.clinic_id=${cid} and (p.total_amount<>(select sum(amount) from installments i where i.payment_plan_id=p.id) or p.installment_count<>(select count(*) from installments i where i.payment_plan_id=p.id))),
 'duplicateInstallmentOrdinals',(select count(*) from(select payment_plan_id,installment_number from installments where clinic_id=${cid} group by 1,2 having count(*)>1)x),
 'appointmentConflicts',(select count(*) from appointments a join appointments b on a.clinic_id=b.clinic_id and a.date=b.date and a.id<b.id and a.start_time<b.end_time and b.start_time<a.end_time and(a.doctor_id=b.doctor_id or a.unit_id=b.unit_id) where a.clinic_id=${cid})
)`).trim()
)
const expected = {
  treatmentTotal: 10_000_000_000,
  completedReceipts: 2_000_000_000,
  implantCost: 20_000_000_000,
  implantPaid: 0,
  heldGuarantees: 500,
  pendingPaymentCheques: 500,
  badInstallmentLinks: 0,
  badPlanTotals: 0,
  duplicateInstallmentOrdinals: 0,
  appointmentConflicts: 0,
}
for (const [key, value] of Object.entries(expected))
  results.push({
    id: 'MD-VOLUME-RECONCILE-001',
    variant: key,
    status: financial[key] === value ? 'passed' : 'failed',
    expected: value,
    observed: financial[key],
  })
const balance = financial.treatmentTotal + financial.implantCost - financial.completedReceipts - financial.implantPaid
results.push({
  id: 'MD-VOLUME-FIN-BALANCE-001',
  status: balance === 28_000_000_000 ? 'passed' : 'failed',
  expected: 28_000_000_000,
  observed: balance,
  scope: 'Independent seeded clinic balance; pending cheques and held guarantees excluded from completed collections',
})
fs.writeFileSync(
  'audit-output/local-volume-2026-11-01/volume-integrity.json',
  JSON.stringify(
    {
      executedAt: new Date().toISOString(),
      environment: 'Independent aggregate SQL readback of local synthetic fixture',
      results,
      limitations:
        'Selected invariants only. Appointment fixture conflict-free is not proof that concurrent booking races are prevented; monthly doctor settlement and complete clinical lifecycles remain separate.',
    },
    null,
    2
  )
)
console.log({
  checks: results.length,
  passed: results.filter((r) => r.status === 'passed').length,
  failed: results.filter((r) => r.status !== 'passed'),
})
if (results.some((r) => r.status !== 'passed')) process.exitCode = 1
