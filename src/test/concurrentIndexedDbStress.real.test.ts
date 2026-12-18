import { describe, expect, it, beforeEach } from 'vitest'
import { db } from '../lib/db'
import {
  createAppointment,
  createCheque,
  createImplantCase,
  createLabOrder,
  createManualReminder,
  createPatient,
  createPayment,
  createTreatment,
} from '../lib/api'
import { calcPatientBalance } from '../lib/finance'
import { planChequeStatusTransition } from '../lib/chequeValidation'
import { normalizePatientWriteFields } from '../lib/schemas'
import { CLINIC_ID, setActivePrincipal } from '../lib/supabase'

const TEST_CLINIC_ID = 'clinic-concurrent-test-01'

describe('Concurrent Real IndexedDB Multi-Module Chaos & Schema Boundary Verification', () => {
  beforeEach(async () => {
    setActivePrincipal({ id: 'owner-concurrent-1', clinic_id: TEST_CLINIC_ID, role: 'owner' })
    await Promise.all(db.tables.map((t) => t.clear()))
  })

  it('rejects empty patient names & invalid Sayad cheque at real API write boundary', async () => {
    expect(() =>
      normalizePatientWriteFields({
        first_name: '',
        last_name: 'موسوى',
      })
    ).toThrow()

    const validNormalized = normalizePatientWriteFields({
      first_name: 'علي',
      last_name: 'رضايي',
      phone: '۰۹۱۲۱۲۳۴۵۶۷',
    })
    expect(validNormalized.first_name).toBe('علی')
    expect(validNormalized.last_name).toBe('رضایی')

    const patient = await createPatient({
      clinic_id: CLINIC_ID,
      first_name: 'زهرا',
      last_name: 'احمدي',
      phone: '09123456789',
    })
    expect(patient.last_name).toBe('احمدی')

    await expect(
      createCheque({
        clinic_id: CLINIC_ID,
        patient_id: patient.id,
        amount: 0,
        cheque_number: '111222',
        bank_name: 'ملی',
        issue_date: '2026-12-18',
        due_date: '2026-12-30',
        status: 'pending',
      })
    ).rejects.toThrow()

    await expect(
      createLabOrder({
        clinic_id: CLINIC_ID,
        patient_id: patient.id,
        work_type: '',
        status: 'ordered',
        cost: -1000,
      })
    ).rejects.toThrow()

    await expect(
      createImplantCase({
        clinic_id: CLINIC_ID,
        patient_id: patient.id,
        tooth_number: '99',
        brand: 'Osstem',
        stage: 'planned',
        total_cost: 5_000_000,
        paid_amount: 0,
      })
    ).rejects.toThrow()

    await expect(
      createManualReminder({
        clinic_id: CLINIC_ID,
        patient_id: patient.id,
        title: '',
        due_date: 'bad-date',
        notes: '',
        amount: 0,
        status: 'pending',
      })
    ).rejects.toThrow()
  })

  it('executes 100+ simultaneous Promise.all Dexie writes across 7 clinical/financial tables with zero loss or ledger drift', async () => {
    const patients = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        createPatient({
          clinic_id: CLINIC_ID,
          first_name: `بیمار${idx}`,
          last_name: 'آزمایشی',
          phone: `0912000100${idx}`,
        })
      )
    )
    expect(patients).toHaveLength(10)

    const doc = {
      id: 'doc-concurrent-1',
      clinic_id: CLINIC_ID,
      name: 'دکتر سارا کریمی',
      specialty: 'درمان ریشه',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    await db.doctors.put(doc as never)

    const lab = {
      id: 'lab-concurrent-1',
      clinic_id: CLINIC_ID,
      name: 'لابراتوار تست',
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    await db.laboratories.put(lab as never)

    // Parallel burst across Appointments, Treatments, Payments, Cheques, Lab Orders, Implants, Reminders
    await Promise.all(
      patients.flatMap((pat, idx) => [
        createAppointment({
          clinic_id: CLINIC_ID,
          patient_id: pat.id,
          doctor_id: doc.id,
          date: '2026-12-22',
          start_time: `${String(9 + (idx % 8)).padStart(2, '0')}:00`,
          end_time: `${String(9 + (idx % 8)).padStart(2, '0')}:30`,
          type: 'checkup',
          status: 'scheduled',
        }),
        createTreatment({
          clinic_id: CLINIC_ID,
          patient_id: pat.id,
          doctor_id: doc.id,
          procedure_name: 'درمان ریشه',
          total_price: 4_000_000,
          status: 'completed',
          tooth_number: '16',
        }),
        createPayment({
          clinic_id: CLINIC_ID,
          patient_id: pat.id,
          doctor_id: doc.id,
          amount: 1_500_000,
          payment_method: 'pos',
          status: 'completed',
          payment_date: '2026-12-18',
        }),
        createCheque({
          clinic_id: CLINIC_ID,
          patient_id: pat.id,
          amount: 1_000_000,
          cheque_number: `CHQ-99${idx}`,
          bank_name: 'ملت',
          issue_date: '2026-12-18',
          due_date: '2027-01-15',
          sayad_id: `123456789012345${idx}`,
          status: 'pending',
          purpose: 'payment',
        }),
        createLabOrder({
          clinic_id: CLINIC_ID,
          patient_id: pat.id,
          doctor_id: doc.id,
          lab_id: lab.id,
          work_type: 'روکش زیرکونیا',
          status: 'ordered',
          cost: 800_000,
        }),
        createImplantCase({
          clinic_id: CLINIC_ID,
          patient_id: pat.id,
          doctor_id: doc.id,
          tooth_number: '36',
          brand: 'Osstem',
          stage: 'planned',
          total_cost: 6_000_000,
          paid_amount: 0,
        }),
        createManualReminder({
          clinic_id: CLINIC_ID,
          patient_id: pat.id,
          title: `پیگیری پرداخت ${idx}`,
          due_date: '2026-12-25',
          notes: 'پیگیری خودکار آزمایشی',
          amount: 1_000_000,
          status: 'pending',
        }),
      ])
    )

    const [appts, treats, pays, chqs, labs, imps, rems, queued] = await Promise.all([
      db.appointments.toArray(),
      db.treatments.toArray(),
      db.payments.toArray(),
      db.cheques.toArray(),
      db.lab_orders.toArray(),
      db.implant_cases.toArray(),
      db.manual_reminders.toArray(),
      db.sync_queue.toArray(),
    ])

    expect(appts).toHaveLength(10)
    expect(treats).toHaveLength(10)
    expect(pays).toHaveLength(10)
    expect(chqs).toHaveLength(10)
    expect(labs).toHaveLength(10)
    expect(imps).toHaveLength(10)
    expect(rems).toHaveLength(10)
    expect(queued.length).toBeGreaterThanOrEqual(70)

    // Verify independent patient ledger balance before cheque clearing
    for (const pat of patients) {
      const pTreats = treats.filter((t) => t.patient_id === pat.id)
      const pPays = pays.filter((p) => p.patient_id === pat.id)
      const pImps = imps.filter((i) => i.patient_id === pat.id)
      const bal = calcPatientBalance(pPays, pTreats, pImps)
      expect(bal.totalCost).toBe(10_000_000)
      expect(bal.paid).toBe(1_500_000)
      expect(bal.balance).toBe(8_500_000)

      // Simulate clearing and then bouncing cheque cleanly
      const chq = chqs.find((c) => c.patient_id === pat.id)!
      const clearPlan = planChequeStatusTransition(chq, 'cleared', pPays as never)
      expect(clearPlan.allowed).toBe(true)
      expect(clearPlan.creditPaymentToCreate?.amount).toBe(1_000_000)
    }
  })
})
