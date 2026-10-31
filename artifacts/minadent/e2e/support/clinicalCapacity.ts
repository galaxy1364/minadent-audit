/** Synthetic, local-only acceptance data. Never call a remote API from this module. */
type Row = Record<string, any>
type Fixture = { ids: { doctorId: string; labId: string; unitId: string }; rows: Record<string, Row[]> }
export type ClinicalCapacityRows = Record<string, Row[]>

export function buildClinicalCapacityBatch(
  fixture: Fixture,
  start: number,
  count: number,
  now = '2026-10-31T08:00:00Z'
): ClinicalCapacityRows {
  if (
    !Number.isInteger(start) ||
    start < 0 ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 1000 ||
    start + count > 50_000
  )
    throw new Error('Local clinical capacity batch must contain 1..1000 patients within 0..49999')
  const rows: ClinicalCapacityRows = Object.fromEntries(
    [
      'patients',
      'appointments',
      'treatments',
      'payments',
      'lab_orders',
      'implant_cases',
      'payment_plans',
      'installments',
      'cheques',
      'manual_reminders',
    ].map((name) => [name, []])
  )
  const common = { clinic_id: fixture.rows.patients[0].clinic_id, created_at: now, updated_at: now, sync_version: 1 }
  const date = now.slice(0, 10)
  for (let i = start; i < start + count; i++) {
    const key = String(i).padStart(5, '0')
    const patientId = `RICH-P-${key}`
    const treatmentId = `RICH-T-${key}`
    const implantId = `RICH-IM-${key}`
    const planId = `RICH-PLAN-${key}`
    const belongs = { ...common, patient_id: patientId }
    rows.patients.push({
      ...fixture.rows.patients[0],
      ...common,
      id: patientId,
      first_name: 'آزمون مرتبط',
      last_name: key,
      national_id: null,
      phone: '09000000000',
      file_number: `RICH-${key}`,
    })
    rows.appointments.push({
      ...fixture.rows.appointments[0],
      ...belongs,
      id: `RICH-A-${key}`,
      doctor_id: fixture.ids.doctorId,
      unit_id: fixture.ids.unitId,
      date,
      start_time: '09:00',
      end_time: '09:30',
      status: 'completed',
      encounter_id: null,
      notes: 'Synthetic capacity history; not an active clinic booking',
    })
    const treatment = {
      ...fixture.rows.treatments[0],
      ...belongs,
      id: treatmentId,
      encounter_id: null,
      doctor_id: fixture.ids.doctorId,
      procedure_name: 'درمان مصنوعی انجام‌شده',
      quantity: 1,
      unit_price: 10_000_000,
      discount: 0,
      total_price: 10_000_000,
      patient_share: 8_000_000,
      status: 'completed',
      lab_id: null,
      lab_cost: null,
    }
    rows.treatments.push(treatment)
    if (i % 5 === 0)
      rows.treatments.push({
        ...treatment,
        id: `RICH-CANCEL-${key}`,
        total_price: 50_000_000,
        patient_share: 50_000_000,
        status: 'cancelled',
      })
    const payment = {
      ...fixture.rows.payments[0],
      ...belongs,
      encounter_id: null,
      doctor_id: fixture.ids.doctorId,
      implant_case_id: null,
      treatment_id: treatmentId,
      amount: 2_000_000,
      status: 'completed',
      payment_method: 'cash',
      payment_date: date,
    }
    if (i % 2 === 0) rows.payments.push({ ...payment, id: `RICH-PAY-${key}` })
    if (i % 10 === 0) {
      rows.lab_orders.push({
        ...fixture.rows.lab_orders[0],
        ...belongs,
        id: `RICH-L-${key}`,
        treatment_id: treatmentId,
        lab_id: fixture.ids.labId,
        doctor_id: fixture.ids.doctorId,
        cost: 1_000_000,
        status: 'delivered',
      })
      rows.implant_cases.push({
        ...belongs,
        id: implantId,
        doctor_id: fixture.ids.doctorId,
        tooth_number: '46',
        total_cost: 6_000_000,
        paid_amount: 1_000_000,
        status: 'in_progress',
        stage: 'surgery',
        success_status: 'pending',
        notes: 'Synthetic record only; no actual surgery',
      })
      rows.payments.push({
        ...payment,
        id: `RICH-IPAY-${key}`,
        treatment_id: null,
        implant_case_id: implantId,
        amount: 1_000_000,
      })
    }
    if (i % 5 === 0) {
      const outstanding = 8_000_000 - (i % 2 === 0 ? 2_000_000 : 0) + (i % 10 === 0 ? 5_000_000 : 0)
      rows.payment_plans.push({
        ...belongs,
        id: planId,
        encounter_id: null,
        total_amount: outstanding,
        installment_count: 4,
        start_date: date,
        status: 'active',
        notes: 'Synthetic local capacity',
        created_by: null,
      })
      for (let n = 1; n <= 4; n++) {
        const due = new Date(`${date}T12:00:00Z`)
        due.setUTCDate(due.getUTCDate() + n * 30)
        rows.installments.push({
          ...belongs,
          id: `RICH-INST-${key}-${n}`,
          payment_plan_id: planId,
          installment_number: n,
          amount: outstanding / 4,
          due_date: due.toISOString().slice(0, 10),
          payment_date: null,
          status: 'pending',
          reminder_sent: false,
          notes: null,
        })
      }
      const cheque = {
        ...belongs,
        bank_name: 'بانک آزمایشی',
        branch: null,
        cheque_number: `TEST-${key}`,
        account_number: null,
        issue_date: date,
        due_date: rows.installments.at(-4)!.due_date,
        payee_name: null,
        sayad_id: null,
        payment_plan_id: planId,
        status: 'pending',
        created_by: null,
        notes: 'Synthetic cheque; no bank transaction',
      }
      rows.cheques.push({
        ...cheque,
        id: `RICH-CH-${key}`,
        amount: outstanding / 4,
        purpose: 'payment',
        installment_id: `RICH-INST-${key}-1`,
      })
      rows.cheques.push({
        ...cheque,
        id: `RICH-G-${key}`,
        amount: outstanding,
        purpose: 'guarantee',
        installment_id: null,
        guarantee_status: 'held',
      })
    }
    rows.manual_reminders.push({
      ...belongs,
      id: `RICH-R-${key}`,
      title: 'پیگیری مصنوعی؛ بدون ارسال',
      due_date: date,
      status: 'pending',
      reminder_type: 'followup',
      amount: null,
      notes: null,
    })
  }
  return rows
}
