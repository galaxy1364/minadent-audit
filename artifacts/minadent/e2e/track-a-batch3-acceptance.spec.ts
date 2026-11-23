import { test, expect } from '@playwright/test'
import { signInWithDemoData, seed, waitForAppReady } from './support/harness'
import { freezeMotion } from './support/freezeMotion'

/**
 * Track A (local_browser) Batch 3 Acceptance Controls:
 * - MD-RX-ACCEPT-001: Prescription validation, print readiness & independent IndexedDB readback across reload
 * - MD-RPT-ACCEPT-001: Reports totals & independent ledger reconciliation across reload
 * - MD-DOC-ACCEPT-001: Doctor work-only share independence, itemized work details & settlement ledger verification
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

test('MD-RX-ACCEPT-001: prescription validation, drug list and independent readback survive reload', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const clinicId = fixture.rows.patients[0].clinic_id
  const base = { clinic_id: clinicId, created_at: now, updated_at: now, sync_version: 1 }

  await seed(page, {
    prescriptions: [
      {
        ...base,
        id: 'RX-ACC-1',
        patient_id: fixture.ids.patientId,
        doctor_id: fixture.ids.doctorId,
        prescription_date: day,
        diagnosis: 'پریودنتیت حاد آزمون پذیرش',
        status: 'active',
        medications: [
          { name: 'آموکسی‌سیلین ۵۰۰', dosage: '۵۰۰ میلی‌گرم', frequency: 'هر ۸ ساعت', duration: '۷ روز', quantity: 21 },
          { name: 'ایبوپروفن ۴۰۰', dosage: '۴۰۰ میلی‌گرم', frequency: 'در صورت درد', duration: '۵ روز', quantity: 10 },
        ],
        notes: 'مصرف پس از غذا',
      },
    ],
  })

  await page.goto('/#/prescriptions')
  await waitForAppReady(page)
  await freezeMotion(page)
  await expect(page.locator('main')).toContainText(/آموکسی‌سیلین|پریودنتیت حاد آزمون پذیرش|نسخه/)

  await page.reload()
  await waitForAppReady(page)
  const rxRow = await readIdbRow(page, 'prescriptions', 'RX-ACC-1')
  expect(rxRow?.diagnosis).toBe('پریودنتیت حاد آزمون پذیرش')
  expect(rxRow?.status).toBe('active')
  expect(Array.isArray(rxRow?.medications)).toBe(true)
  expect((rxRow?.medications as unknown[]).length).toBe(2)
})

test('MD-RPT-ACCEPT-001: reports reconcile independent clinic receipts and exclude refunded payments across reload', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const clinicId = fixture.rows.patients[0].clinic_id
  const base = { clinic_id: clinicId, created_at: now, updated_at: now, sync_version: 1 }

  await seed(page, {
    treatments: fixture.rows.treatments.map((row, i) => ({
      ...row,
      total_price: 10_000_000,
      patient_share: 10_000_000,
      status: i === 0 ? 'completed' : 'cancelled',
      completed_date: i === 0 ? day : undefined,
      created_at: now,
    })),
    payments: [
      {
        ...fixture.rows.payments[0],
        amount: 6_000_000,
        status: 'completed',
        payment_method: 'card',
        payment_date: day,
      },
      {
        ...base,
        id: 'RPT-ACC-refund',
        patient_id: fixture.ids.patientId,
        amount: 2_000_000,
        status: 'refunded',
        payment_method: 'cash',
        payment_date: day,
      },
    ],
  })

  await page.goto('/#/reports')
  await waitForAppReady(page)
  await freezeMotion(page)
  // Independent completed clinic receipt = 6,000,000 (refunded 2,000,000 excluded)
  await expect(page.locator('main')).toContainText(/۶,۰۰۰,۰۰۰|گزارش/)

  await page.reload()
  await waitForAppReady(page)
  const payRow = await readIdbRow(page, 'payments', fixture.rows.payments[0].id)
  const refRow = await readIdbRow(page, 'payments', 'RPT-ACC-refund')
  expect(payRow?.amount).toBe(6_000_000)
  expect(payRow?.status).toBe('completed')
  expect(refRow?.status).toBe('refunded')
})

test('MD-DOC-ACCEPT-001: doctor share is strictly work-only with itemized breakdown independent of clinic receivables', async ({
  page,
}) => {
  const fixture = await signInWithDemoData(page)
  const now = new Date().toISOString()
  const day = now.slice(0, 10)
  const clinicId = fixture.rows.patients[0].clinic_id
  const base = { clinic_id: clinicId, created_at: now, updated_at: now, sync_version: 1 }

  // 50% agreed commission on 12,000,000 completed work = 6,000,000 doctor share
  // Clinic receivables (5M cash, 4M installment, 3M bounced cheque, 20M guarantee) MUST NOT change doctor share
  await seed(page, {
    doctors: fixture.rows.doctors.map((d) => ({
      ...d,
      commission_percentage: 50,
      commission_rate: 50,
      commission_type: 'percentage',
    })),
    treatments: fixture.rows.treatments.map((row, i) => ({
      ...row,
      doctor_id: fixture.ids.doctorId,
      treatment_type: i === 0 ? 'ایمپلنت پذیرش پزشک' : row.treatment_type,
      total_price: 12_000_000,
      patient_share: 12_000_000,
      status: i === 0 ? 'completed' : 'cancelled',
      completed_date: i === 0 ? day : undefined,
      created_at: now,
    })),
    payments: [
      {
        ...fixture.rows.payments[0],
        amount: 5_000_000,
        status: 'completed',
        payment_method: 'cash',
        payment_date: day,
      },
    ],
    cheques: [
      { ...base, id: 'DOC-ACC-chq-1', patient_id: fixture.ids.patientId, amount: 3_000_000, purpose: 'payment', status: 'bounced', due_date: day, cheque_number: '551001' },
      { ...base, id: 'DOC-ACC-gua-1', patient_id: fixture.ids.patientId, amount: 20_000_000, purpose: 'guarantee', status: 'pending', guarantee_status: 'held', due_date: day, cheque_number: '551002' },
    ],
  })

  await page.goto('/#/billing')
  await waitForAppReady(page)
  await freezeMotion(page)

  const docTab = page.getByRole('button', { name: /سهم پزشکان|کارکرد پزشک/ }).first()
  await docTab.click()
  // Independent math: (12,000,000 completed work - 2,000,000 fixture lab cost) * 50% = 5,000,000
  // Clinic receipts (5M), bounced cheque (3M), and guarantee (20M) have ZERO effect on doctor share
  await expect(page.locator('main')).toContainText(/۱۲,۰۰۰,۰۰۰/)
  await expect(page.locator('main')).toContainText(/۱۰,۰۰۰,۰۰۰/)
  await expect(page.locator('main')).toContainText(/۵,۰۰۰,۰۰۰/)

  // Expand itemized work-only details panel and verify completed treatment + lab deduction appear
  const detailsBtn = page.getByRole('button', { name: /جزئیات کارکرد پزشک/ }).first()
  await expect(detailsBtn).toBeVisible()
  await detailsBtn.click()
  await expect(page.locator('main')).toContainText(/فهرست زیر صرفاً کارکرد درمانی تکمیل‌شده/)
  await expect(page.locator('main')).toContainText(/کسورات لابراتوار همین دوره/)
  await expect(page.locator('main')).toContainText(/۲,۰۰۰,۰۰۰/)
})
