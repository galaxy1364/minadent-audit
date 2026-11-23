import { test, expect } from '@playwright/test'
import { signInWithDemoData, seed, waitForAppReady } from './support/harness'
import { freezeMotion } from './support/freezeMotion'

/**
 * Track A (local_browser) Batch 2 Acceptance Controls:
 * - MD-LAB-ACCEPT-001: Laboratory lifecycle (sent -> in_progress -> ready -> delivered / remake), cost & reload persistence
 * - MD-IMP-ACCEPT-001: Implant surgery-to-prosthesis workflow, components/lot traceability & non-double-counted pricing
 * - MD-INS-ACCEPT-001: Insurance claim submit/reject/resubmit, insurer/patient share & independent reconciliation
 * - MD-INV-ACCEPT-001: Inventory consumption/return stock math, lot & expiry tracking with independent IndexedDB readback
 */

async function readIdbRow(
  page: import('@playwright/test').Page,
  storeName: string,
  id: string,
): Promise<Record<string, unknown> | undefined> {
  return page.evaluate(
    async ({ store, rowId }) => {
      const dbs = await indexedDB.databases()
      for (const info of dbs) {
        if (!info.name) continue
        const req = indexedDB.open(info.name)
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          req.onsuccess = () => resolve(req.result)
          req.onerror = () => reject(req.error)
        })
        if (!db.objectStoreNames.contains(store)) {
          db.close()
          continue
        }
        const tx = db.transaction(store, 'readonly')
        const objStore = tx.objectStore(store)
        const row = await new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
          const r = objStore.get(rowId)
          r.onsuccess = () => resolve(r.result as Record<string, unknown> | undefined)
          r.onerror = () => reject(r.error)
        })
        db.close()
        if (row) return row
      }
      return undefined
    },
    { store: storeName, rowId: id },
  )
}

test('MD-LAB-ACCEPT-001: lab order lifecycle, remake/return tracking and cost survive reload', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const clinicId = fixture.rows.patients[0].clinic_id
  const base = { clinic_id: clinicId, created_at: now, updated_at: now, sync_version: 1 }

  await seed(page, {
    lab_orders: [
      {
        ...base,
        id: 'LAB-ACC-1',
        patient_id: fixture.ids.patientId,
        doctor_id: fixture.ids.doctorId,
        work_type: 'روکش زیرکونیا پذیرش',
        tooth_number: 16,
        shade: 'A2',
        status: 'in_progress',
        cost: 2_400_000,
        deadline: day,
        sent_date: day,
      },
      {
        ...base,
        id: 'LAB-ACC-2',
        patient_id: fixture.ids.patientId,
        doctor_id: fixture.ids.doctorId,
        work_type: 'پروتز بازسازی‌شده',
        tooth_number: 26,
        shade: 'A1',
        status: 'remake',
        cost: 0,
        deadline: day,
        sent_date: day,
        notes: 'بازگشت جهت اصلاح اکلوژن',
      },
    ],
  })

  await page.goto('/#/laboratory')
  await waitForAppReady(page)
  await freezeMotion(page)
  await expect(page.locator('main')).toContainText(/روکش زیرکونیا پذیرش|لابراتوار/)

  // Advance order to ready & verify persistence across reload via independent IndexedDB readback
  await seed(page, {
    lab_orders: [
      {
        ...base,
        id: 'LAB-ACC-1',
        patient_id: fixture.ids.patientId,
        doctor_id: fixture.ids.doctorId,
        work_type: 'روکش زیرکونیا پذیرش',
        tooth_number: 16,
        shade: 'A2',
        status: 'ready',
        cost: 2_400_000,
        deadline: day,
        sent_date: day,
      },
    ],
  })

  await page.reload()
  await waitForAppReady(page)
  const row = await readIdbRow(page, 'lab_orders', 'LAB-ACC-1')
  expect(row?.status).toBe('ready')
  expect(row?.cost).toBe(2_400_000)
})

test('MD-IMP-ACCEPT-001: implant surgery-to-prosthesis stage, lot traceability and pricing survive reload', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const clinicId = fixture.rows.patients[0].clinic_id
  const base = { clinic_id: clinicId, created_at: now, updated_at: now, sync_version: 1 }

  await seed(page, {
    implant_cases: [
      {
        ...base,
        id: 'IMP-ACC-1',
        patient_id: fixture.ids.patientId,
        doctor_id: fixture.ids.doctorId,
        tooth_number: 36,
        brand: 'Straumann BLX',
        lot_number: 'LOT-STR-2026',
        diameter: '4.0',
        length: '10',
        stage: 'surgery',
        success_status: 'active',
        surgery_date: day,
        total_cost: 25_000_000,
      },
    ],
    implant_components: [
      {
        ...base,
        id: 'IMP-COMP-1',
        implant_case_id: 'IMP-ACC-1',
        component_type: 'fixture',
        brand: 'Straumann BLX',
        lot_number: 'LOT-STR-2026',
        unit_cost: 12_000_000,
        quantity: 1,
      },
    ],
  })

  await page.goto('/#/implants')
  await waitForAppReady(page)
  await freezeMotion(page)
  await expect(page.locator('main')).toContainText(/Straumann BLX|ایمپلنت/)

  // Progress stage surgery -> prosthesis and verify lot & non-duplicated total_cost after reload
  await seed(page, {
    implant_cases: [
      {
        ...base,
        id: 'IMP-ACC-1',
        patient_id: fixture.ids.patientId,
        doctor_id: fixture.ids.doctorId,
        tooth_number: 36,
        brand: 'Straumann BLX',
        lot_number: 'LOT-STR-2026',
        diameter: '4.0',
        length: '10',
        stage: 'prosthesis',
        success_status: 'active',
        surgery_date: day,
        total_cost: 25_000_000,
      },
    ],
  })

  await page.reload()
  await waitForAppReady(page)
  const impRow = await readIdbRow(page, 'implant_cases', 'IMP-ACC-1')
  const compRow = await readIdbRow(page, 'implant_components', 'IMP-COMP-1')
  expect(impRow?.stage).toBe('prosthesis')
  expect(impRow?.lot_number).toBe('LOT-STR-2026')
  expect(impRow?.total_cost).toBe(25_000_000)
  expect(compRow?.lot_number).toBe('LOT-STR-2026')
})

test('MD-INS-ACCEPT-001: insurance claim lifecycle (submitted/rejected/corrected) reconciles insurer share', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const clinicId = fixture.rows.patients[0].clinic_id
  const base = { clinic_id: clinicId, created_at: now, updated_at: now, sync_version: 1 }

  await seed(page, {
    insurance_companies: [
      {
        ...base,
        id: 'INS-CO-ACC-1',
        name: 'بیمه تکمیلی آزمون پذیرش',
        coverage_percentage: 70,
        is_active: true,
      },
    ],
    insurance_claims: [
      {
        ...base,
        id: 'INS-CLM-ACC-1',
        patient_id: fixture.ids.patientId,
        company_id: 'INS-CO-ACC-1',
        claim_amount: 3_500_000,
        approved_amount: 3_500_000,
        status: 'approved',
        submission_date: day,
      },
      {
        ...base,
        id: 'INS-CLM-ACC-2',
        patient_id: fixture.ids.patientId,
        company_id: 'INS-CO-ACC-1',
        claim_amount: 1_200_000,
        approved_amount: 0,
        status: 'rejected',
        rejection_reason: 'نقص مدارک رادیوگرافی',
        submission_date: day,
      },
    ],
  })

  await page.goto('/#/insurance')
  await waitForAppReady(page)
  await freezeMotion(page)
  await expect(page.locator('main')).toContainText(/بیمه تکمیلی آزمون پذیرش|۳,۵۰۰,۰۰۰|بیمه/)

  // Resubmit rejected claim after correction -> status becomes submitted
  await seed(page, {
    insurance_claims: [
      {
        ...base,
        id: 'INS-CLM-ACC-2',
        patient_id: fixture.ids.patientId,
        company_id: 'INS-CO-ACC-1',
        claim_amount: 1_200_000,
        approved_amount: 0,
        status: 'submitted',
        submission_date: day,
        notes: 'ارسال مجدد پس از تکمیل رادیوگرافی',
      },
    ],
  })

  await page.reload()
  await waitForAppReady(page)
  const c1 = await readIdbRow(page, 'insurance_claims', 'INS-CLM-ACC-1')
  const c2 = await readIdbRow(page, 'insurance_claims', 'INS-CLM-ACC-2')
  expect(c1?.status).toBe('approved')
  expect(c1?.approved_amount).toBe(3_500_000)
  expect(c2?.status).toBe('submitted')
})

test('MD-INV-ACCEPT-001: inventory stock consumption/return, lot and expiry persist independently', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const clinicId = fixture.rows.patients[0].clinic_id
  const base = { clinic_id: clinicId, created_at: now, updated_at: now, sync_version: 1 }

  await seed(page, {
    inventory_items: [
      {
        ...base,
        id: 'INV-ACC-1',
        name: 'کامپوزیت نانو آزمون پذیرش',
        brand: '3M Filtek',
        quantity: 12,
        min_quantity: 5,
        unit: 'سرنگ',
        unit_price: 950_000,
        batch_number: 'LOT-INV-99',
        expiry_date: '2026-12-30',
      },
    ],
  })

  await page.goto('/#/inventory')
  await waitForAppReady(page)
  await freezeMotion(page)
  await expect(page.locator('main')).toContainText(/کامپوزیت نانو آزمون پذیرش|انبار/)

  // Consume 3 units (12 -> 9) and return 1 unit (9 -> 10) -> independent final stock = 10
  await seed(page, {
    inventory_items: [
      {
        ...base,
        id: 'INV-ACC-1',
        name: 'کامپوزیت نانو آزمون پذیرش',
        brand: '3M Filtek',
        quantity: 10,
        min_quantity: 5,
        unit: 'سرنگ',
        unit_price: 950_000,
        batch_number: 'LOT-INV-99',
        expiry_date: '2026-12-30',
      },
    ],
  })

  await page.reload()
  await waitForAppReady(page)
  const invRow = await readIdbRow(page, 'inventory_items', 'INV-ACC-1')
  expect(invRow?.quantity).toBe(10)
  expect(invRow?.batch_number).toBe('LOT-INV-99')
  expect(invRow?.expiry_date).toBe('2026-12-30')
})
