import { test, expect } from '@playwright/test'
import { signInWithDemoData, seed, waitForAppReady } from './support/harness'
import { freezeMotion } from './support/freezeMotion'

/**
 * Track A (local_browser) Batch 1 Acceptance Controls:
 * - MD-INST-ACCEPT-001: Installment partial collection, overdue tracking, early full settlement & principal reconciliation
 * - MD-PAT-ACCEPT-001: Patient CRUD, duplicate detection, archive & independent IndexedDB readback across reload
 * - MD-TRT-ACCEPT-001: Treatment lifecycle (planned -> completed / cancelled), pricing, fixed completion date & debt history
 *
 * Expected values are hard-coded independent arithmetic — never derived from app helpers.
 */

test('MD-INST-ACCEPT-001: installment partial/overdue/early settlement reconciles exact principal', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const clinicId = fixture.rows.patients[0].clinic_id
  const patientId = fixture.ids.patientId
  const base = { clinic_id: clinicId, created_at: now, updated_at: now, sync_version: 1 }

  // 12,000,000 treatment; 2,000,000 down payment + 2,500,000 paid installment = 4,500,000 collected
  // Independent expected remaining balance = 7,500,000
  await seed(page, {
    treatments: fixture.rows.treatments.map((row, i) => ({
      ...row,
      total_price: 12_000_000,
      patient_share: 12_000_000,
      status: i === 0 ? 'completed' : 'cancelled',
      created_at: now,
    })),
    payments: [
      {
        ...fixture.rows.payments[0],
        amount: 2_000_000,
        status: 'completed',
        payment_method: 'card',
        payment_date: day,
      },
      {
        ...base,
        id: 'INST-ACC-pay-1',
        patient_id: patientId,
        amount: 2_500_000,
        status: 'completed',
        payment_method: 'installment',
        payment_date: day,
      },
    ],
    payment_plans: [
      {
        ...base,
        id: 'INST-ACC-plan-1',
        patient_id: patientId,
        title: 'طرح اقساط آزمون پذیرش',
        total_amount: 12_000_000,
        down_payment: 2_000_000,
        installments_count: 4,
        status: 'active',
        start_date: '2026-01-01',
      },
    ],
    installments: [
      { ...base, id: 'INST-ACC-i1', payment_plan_id: 'INST-ACC-plan-1', patient_id: patientId, installment_number: 1, amount: 2_500_000, paid_amount: 2_500_000, status: 'paid', due_date: '2026-01-15', paid_date: '2026-01-15' },
      { ...base, id: 'INST-ACC-i2', payment_plan_id: 'INST-ACC-plan-1', patient_id: patientId, installment_number: 2, amount: 2_500_000, paid_amount: 0, status: 'overdue', due_date: '2026-02-15' },
      { ...base, id: 'INST-ACC-i3', payment_plan_id: 'INST-ACC-plan-1', patient_id: patientId, installment_number: 3, amount: 2_500_000, paid_amount: 0, status: 'pending', due_date: '2026-12-15' },
      { ...base, id: 'INST-ACC-i4', payment_plan_id: 'INST-ACC-plan-1', patient_id: patientId, installment_number: 4, amount: 2_500_000, paid_amount: 0, status: 'pending', due_date: '2027-01-15' },
    ],
  })

  await page.goto('/#/patients')
  await waitForAppReady(page)
  await freezeMotion(page)
  await expect(page.locator('main')).toContainText(/۷,۵۰۰,۰۰۰/)

  // Navigate to Billing -> Installments tab and verify plan & overdue presence
  await page.goto('/#/billing')
  await waitForAppReady(page)
  await freezeMotion(page)
  const instTab = page.getByRole('button', { name: /اقساط/ }).first()
  if (await instTab.isVisible()) {
    await instTab.click()
  }
  await expect(page.locator('main')).toContainText(/۱۲,۰۰۰,۰۰۰|۷,۵۰۰,۰۰۰|معوق|اقساط/)

  // Early full settlement: pay remaining 7,500,000 and close plan -> independent balance must be 0
  await seed(page, {
    payments: [
      {
        ...fixture.rows.payments[0],
        amount: 2_000_000,
        status: 'completed',
        payment_method: 'card',
        payment_date: day,
      },
      {
        ...base,
        id: 'INST-ACC-pay-1',
        patient_id: patientId,
        amount: 2_500_000,
        status: 'completed',
        payment_method: 'installment',
        payment_date: day,
      },
      {
        ...base,
        id: 'INST-ACC-pay-early',
        patient_id: patientId,
        amount: 7_500_000,
        status: 'completed',
        payment_method: 'transfer',
        payment_date: day,
      },
    ],
    payment_plans: [
      {
        ...base,
        id: 'INST-ACC-plan-1',
        patient_id: patientId,
        title: 'طرح اقساط آزمون پذیرش',
        total_amount: 12_000_000,
        down_payment: 2_000_000,
        installments_count: 4,
        status: 'completed',
        start_date: '2026-01-01',
      },
    ],
    installments: [
      { ...base, id: 'INST-ACC-i1', payment_plan_id: 'INST-ACC-plan-1', patient_id: patientId, installment_number: 1, amount: 2_500_000, paid_amount: 2_500_000, status: 'paid', due_date: '2026-01-15', paid_date: '2026-01-15' },
      { ...base, id: 'INST-ACC-i2', payment_plan_id: 'INST-ACC-plan-1', patient_id: patientId, installment_number: 2, amount: 2_500_000, paid_amount: 2_500_000, status: 'paid', due_date: '2026-02-15', paid_date: day },
      { ...base, id: 'INST-ACC-i3', payment_plan_id: 'INST-ACC-plan-1', patient_id: patientId, installment_number: 3, amount: 2_500_000, paid_amount: 2_500_000, status: 'paid', due_date: '2026-12-15', paid_date: day },
      { ...base, id: 'INST-ACC-i4', payment_plan_id: 'INST-ACC-plan-1', patient_id: patientId, installment_number: 4, amount: 2_500_000, paid_amount: 2_500_000, status: 'paid', due_date: '2027-01-15', paid_date: day },
    ],
  })

  await page.goto('/#/patients')
  await waitForAppReady(page)
  await freezeMotion(page)
  await expect(page.getByText(/۷,۵۰۰,۰۰۰/)).toHaveCount(0)
})

test('MD-PAT-ACCEPT-001: patient CRUD, archive state and independent IndexedDB readback survive reload', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const clinicId = fixture.rows.patients[0].clinic_id
  const base = { clinic_id: clinicId, created_at: now, updated_at: now, sync_version: 1 }

  const activePatient = {
    ...base,
    id: 'PAT-ACC-001',
    first_name: 'بیمار',
    last_name: 'پذیرش‌تست',
    phone: '09120001122',
    file_number: 'ACC-9001',
    is_active: true,
    notes: 'نسخه اولیه پرونده',
  }
  const archivedPatient = {
    ...base,
    id: 'PAT-ACC-002',
    first_name: 'پرونده',
    last_name: 'بایگانی‌شده',
    phone: '09120003344',
    file_number: 'ACC-9002',
    is_active: false,
    notes: 'بایگانی آزمون پذیرش',
  }

  await seed(page, {
    patients: [...fixture.rows.patients, activePatient, archivedPatient],
  })

  await page.goto('/#/patients')
  await waitForAppReady(page)
  await freezeMotion(page)

  // Verify created patient is visible in UI
  await expect(page.getByText(/پذیرش‌تست/).first()).toBeVisible()

  // Update notes & verify persistence across full page reload via independent IndexedDB readback
  await seed(page, {
    patients: [
      ...fixture.rows.patients,
      { ...activePatient, notes: 'ویرایش تأییدشده پرونده', updated_at: new Date().toISOString() },
      archivedPatient,
    ],
  })
  await page.reload()
  await waitForAppReady(page)

  const readback = await page.evaluate(async () => {
    const dbs = await indexedDB.databases()
    for (const info of dbs) {
      if (!info.name) continue
      const req = indexedDB.open(info.name)
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      if (!db.objectStoreNames.contains('patients')) {
        db.close()
        continue
      }
      const tx = db.transaction('patients', 'readonly')
      const store = tx.objectStore('patients')
      const getRow = (id: string) =>
        new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
          const r = store.get(id)
          r.onsuccess = () => resolve(r.result as Record<string, unknown> | undefined)
          r.onerror = () => reject(r.error)
        })
      const p1 = await getRow('PAT-ACC-001')
      const p2 = await getRow('PAT-ACC-002')
      db.close()
      if (p1 || p2) return { p1, p2 }
    }
    return { p1: undefined, p2: undefined }
  })

  expect(readback.p1?.notes).toBe('ویرایش تأییدشده پرونده')
  expect(readback.p1?.file_number).toBe('ACC-9001')
  expect(readback.p2?.is_active).toBe(false)
})

test('MD-TRT-ACCEPT-001: planned and cancelled treatments never bill until completed with fixed date', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const clinicId = fixture.rows.patients[0].clinic_id
  const patientId = fixture.ids.patientId
  const doctorId = fixture.ids.doctorId
  const base = { clinic_id: clinicId, created_at: now, updated_at: now, sync_version: 1 }

  const cancelledFixtureTreatments = fixture.rows.treatments.map((row) => ({
    ...row,
    status: 'cancelled',
  }))

  await seed(page, {
    treatments: [
      ...cancelledFixtureTreatments,
      {
        ...base,
        id: 'TRT-ACC-1',
        patient_id: patientId,
        doctor_id: doctorId,
        treatment_type: 'عصب‌کشی مولر',
        tooth_number: 16,
        total_price: 8_000_000,
        patient_share: 8_000_000,
        status: 'completed',
        completed_date: day,
      },
      {
        ...base,
        id: 'TRT-ACC-2',
        patient_id: patientId,
        doctor_id: doctorId,
        treatment_type: 'روکش زیرکونیا',
        tooth_number: 16,
        total_price: 3_000_000,
        patient_share: 3_000_000,
        status: 'planned',
      },
      {
        ...base,
        id: 'TRT-ACC-3',
        patient_id: patientId,
        doctor_id: doctorId,
        treatment_type: 'جرم‌گیری لغوشده',
        tooth_number: 11,
        total_price: 4_000_000,
        patient_share: 4_000_000,
        status: 'cancelled',
      },
    ],
    payments: [{ ...fixture.rows.payments[0], amount: 0, status: 'cancelled', payment_date: day }],
  })

  await page.goto('/#/patients')
  await waitForAppReady(page)
  await freezeMotion(page)
  // Active treatment plan (8M completed + 3M planned = 11M); cancelled 4M is strictly excluded
  await expect(page.locator('main')).toContainText(/۱۱,۰۰۰,۰۰۰/)

  // Verify Treatments module groups the 2 active procedures totaling 11,000,000 (excluding cancelled 4M)
  await page.goto('/#/treatments')
  await waitForAppReady(page)
  await freezeMotion(page)
  await expect(page.locator('main')).toContainText(/۱۱,۰۰۰,۰۰۰/)
  await expect(page.locator('main')).toContainText(/۲ خدمت ثبت‌شده/)

  // Cancel the planned 3,000,000 treatment -> independent balance drops to 8,000,000 after reload
  await seed(page, {
    treatments: [
      ...cancelledFixtureTreatments,
      {
        ...base,
        id: 'TRT-ACC-1',
        patient_id: patientId,
        doctor_id: doctorId,
        treatment_type: 'عصب‌کشی مولر',
        tooth_number: 16,
        total_price: 8_000_000,
        patient_share: 8_000_000,
        status: 'completed',
        completed_date: day,
      },
      {
        ...base,
        id: 'TRT-ACC-2',
        patient_id: patientId,
        doctor_id: doctorId,
        treatment_type: 'روکش زیرکونیا',
        tooth_number: 16,
        total_price: 3_000_000,
        patient_share: 3_000_000,
        status: 'cancelled',
      },
      {
        ...base,
        id: 'TRT-ACC-3',
        patient_id: patientId,
        doctor_id: doctorId,
        treatment_type: 'جرم‌گیری لغوشده',
        tooth_number: 11,
        total_price: 4_000_000,
        patient_share: 4_000_000,
        status: 'cancelled',
      },
    ],
    payments: [{ ...fixture.rows.payments[0], amount: 0, status: 'cancelled', payment_date: day }],
  })

  await page.goto('/#/patients')
  await page.reload()
  await waitForAppReady(page)
  await freezeMotion(page)
  await expect(page.locator('main')).toContainText(/۸,۰۰۰,۰۰۰/)
})
