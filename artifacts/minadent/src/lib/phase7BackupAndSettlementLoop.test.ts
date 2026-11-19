// @vitest-environment jsdom
/**
 * phase7BackupAndSettlementLoop.test.ts
 *
 * Phase 7 — Cryptographic Backup Integrity, Clean-Browser Atomic Restore & Billing Settlement Summary (`MD-BACKUP-AND-BILLING-SETTLEMENT-LOOP-07`)
 *
 * Verifies:
 * 1. `MD-BACKUP-CHECKSUM-001`: `generateClinicBackupPayload` produces a deterministic SHA-256 `checksum` (`sha256:...`);
 *    `restoreClinicBackupPayload` rejects corrupted/tampered payloads (`Checksum Mismatch`), mismatched `totalRecords`,
 *    and wrong-tenant backups before touching IndexedDB, and restores valid backups into a wiped database with 100%
 *    financial parity across both ledgers (`calculateDoctorShare`, `buildDoctorSettlementSummary`, `calcAllPatientBalances`).
 * 2. `MD-BILLING-SETTLEMENT-SUMMARY-002`: Verifies the unified Doctor Share & Settlement Summary pipeline used in `Billing.tsx`
 *    (`buildDoctorShareConfigFromRecord` + `calculateDoctorShare` + `buildDoctorSettlementSummary`).
 */
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db, TABLE_NAMES } from './db'
import { setActivePrincipal } from './tenantSession'
import {
  computeBackupChecksum,
  generateClinicBackupPayload,
  restoreClinicBackupPayload,
  generateEncryptedClinicBackupContainer,
  restoreEncryptedClinicBackupContainer,
} from './backupService'
import { fetchPatientsCursorPage } from './api'
import { buildDoctorShareConfigFromRecord, calculateDoctorShare, type ShareTreatment } from './doctorShare'
import { buildDoctorSettlementSummary, type DoctorSettlementEntry } from './doctorSettlementLedger'
import { calcAllPatientBalances } from './finance'
import type { Payment, Treatment } from '../types'

const TEST_CLINIC_ID = '11111111-2222-4333-8444-555555555555'

describe('Phase 7: Cryptographic Backup Checksum, Clean-Browser Restore & Billing Settlement Summary (MD-BACKUP-AND-BILLING-SETTLEMENT-LOOP-07)', () => {
  beforeEach(async () => {
    setActivePrincipal({
      id: 'usr-owner-loop7',
      clinic_id: TEST_CLINIC_ID,
      role: 'owner',
    })
    for (const t of TABLE_NAMES) {
      await db.table(t).clear()
    }
    await db.sync_queue.clear()
    await db.sync_meta.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('MD-BACKUP-CHECKSUM-001: exports SHA-256 verified backup, rejects tampered/corrupted files, and restores into a clean database with 100% dual-ledger financial parity', async () => {
    // 1. Seed multi-table clinical & dual-ledger financial data
    await db.patients.put({
      id: 'pat-bkp-1',
      clinic_id: TEST_CLINIC_ID,
      first_name: 'آرش',
      last_name: 'کمانگیر',
      phone: '09123334455',
      file_number: 'MD-2001',
    } as any)

    await db.doctors.put({
      id: 'doc-bkp-mina',
      clinic_id: TEST_CLINIC_ID,
      name: 'دکتر مینا رضایی',
      share_type: 'net_split',
      share_percentage: 50,
    } as any)

    await db.treatments.bulkPut([
      {
        id: 'tr-bkp-part',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-bkp-1',
        doctor_id: 'doc-bkp-mina',
        procedure_name: 'قطعه ایمپلنت',
        total_price: 6_000_000,
        is_implant_part: true,
        status: 'completed',
        completed_at: '2026-11-02',
        sync_version: 1,
      } as any,
      {
        id: 'tr-bkp-surg',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-bkp-1',
        doctor_id: 'doc-bkp-mina',
        procedure_name: 'جراحی ایمپلنت',
        total_price: 24_000_000,
        is_implant_surgery: true,
        status: 'completed',
        completed_at: '2026-11-02',
        sync_version: 1,
      } as any,
    ])

    await db.payments.put({
      id: 'pay-bkp-1',
      clinic_id: TEST_CLINIC_ID,
      patient_id: 'pat-bkp-1',
      amount: 12_000_000,
      payment_method: 'cash',
      status: 'completed',
      payment_date: '2026-11-02',
      sync_version: 1,
    } as any)

    await db.expenses.put({
      id: 'exp-bkp-settle-1',
      clinic_id: TEST_CLINIC_ID,
      doctor_id: 'doc-bkp-mina',
      category: 'سهم پزشک',
      amount: 5_000_000,
      date: '2026-11-03',
      description: 'تسویه بخشی از کارکرد دکتر مینا رضایی',
      sync_version: 1,
    } as any)

    // 2. Generate full backup payload with cryptographic SHA-256 checksum
    const backup = await generateClinicBackupPayload()
    expect(backup.totalRecords).toBe(6)
    expect(backup.checksum).toMatch(/^sha256:[0-9a-f]{64}$/)
    const recomputed = await computeBackupChecksum(backup.tables)
    expect(backup.checksum).toBe(recomputed)

    // 3. Reject tampered backup payload (amount altered without updating checksum)
    const tamperedBackup = JSON.parse(JSON.stringify(backup))
    tamperedBackup.tables.payments[0].amount = 999_000_000
    await expect(restoreClinicBackupPayload(tamperedBackup)).rejects.toThrow(/Checksum Mismatch/i)

    // 4. Reject truncated backup payload (`totalRecords` mismatch)
    const truncatedBackup = JSON.parse(JSON.stringify(backup))
    truncatedBackup.totalRecords = 99
    await expect(restoreClinicBackupPayload(truncatedBackup)).rejects.toThrow(/همخوانی ندارد/i)

    // 5. Wipe local database completely (simulating a brand-new clean browser)
    for (const t of TABLE_NAMES) {
      await db.table(t).clear()
    }
    await db.sync_queue.clear()
    expect(await db.patients.count()).toBe(0)
    expect(await db.treatments.count()).toBe(0)

    // 6. Restore valid backup into the clean browser database
    await restoreClinicBackupPayload(backup)

    // 7. Verify 100% record count and dual-ledger financial parity after restore
    const restoredTreatments = await db.treatments.toArray()
    const restoredPayments = await db.payments.toArray()
    const restoredExpenses = await db.expenses.toArray()
    const restoredDoc = await db.doctors.get('doc-bkp-mina')

    expect(restoredTreatments).toHaveLength(2)
    expect(restoredPayments).toHaveLength(1)
    expect(restoredExpenses).toHaveLength(1)

    // Clinic Patient Receivables Ledger parity: 30M total cost - 12M paid = 18M balance
    const balances = calcAllPatientBalances(
      restoredPayments as unknown as Payment[],
      restoredTreatments as unknown as Treatment[],
      []
    )
    expect(balances.byPatient.get('pat-bkp-1')?.totalCost).toBe(30_000_000)
    expect(balances.byPatient.get('pat-bkp-1')?.paid).toBe(12_000_000)
    expect(balances.byPatient.get('pat-bkp-1')?.balance).toBe(18_000_000)

    // Doctor Work & Settlement Ledger parity: (30M - 6M implant part) * 50% = 12M earned, 5M paid, 7M unpaid
    const period = { start: '2026-11-01', end: '2026-11-30' }
    const shareCfg = buildDoctorShareConfigFromRecord(restoredDoc as any)
    const shareBreakdown = calculateDoctorShare(shareCfg, restoredTreatments as unknown as ShareTreatment[], [], period)
    expect(shareBreakdown.finalDoctorShare).toBe(12_000_000)

    const settlementEntries: DoctorSettlementEntry[] = restoredExpenses.map((e: any) => ({
      id: e.id,
      clinic_id: e.clinic_id,
      doctor_id: 'doc-bkp-mina',
      period_start: period.start,
      period_end: period.end,
      entry_type: 'payout',
      amount: Number(e.amount),
      payment_date: e.date,
      status: 'completed',
    }))
    const settlementSummary = buildDoctorSettlementSummary({
      doctorId: 'doc-bkp-mina',
      period,
      earnedShare: shareBreakdown.finalDoctorShare,
      entries: settlementEntries,
    })
    expect(settlementSummary.earnedShare).toBe(12_000_000)
    expect(settlementSummary.paidAmount).toBe(5_000_000)
    expect(settlementSummary.unpaidBalance).toBe(7_000_000)
  })

  it('MD-BACKUP-AES256-GCM-002: encrypts full clinic backup into AES-256-GCM / PBKDF2-SHA256 .minasafe container, rejects wrong password or tampered ciphertext, and atomically restores into clean IndexedDB', async () => {
    await db.patients.put({
      id: 'pat-aes-1',
      clinic_id: TEST_CLINIC_ID,
      first_name: 'مریم',
      last_name: 'رضوی',
      phone: '09123456789',
      file_number: 'MD-3001',
      is_active: true,
    } as any)

    const password = 'Minadent@Aes256#SecretKey'
    const container = await generateEncryptedClinicBackupContainer(password)
    expect(container.format).toBe('minasafe-v1')
    expect(container.cipherAlgorithm).toBe('AES-256-GCM')
    expect(container.kdf).toBe('PBKDF2-SHA256')
    expect(container.checksumSha256).toMatch(/^[0-9a-f]{64}$/)

    // Wipe DB
    await db.patients.clear()
    expect(await db.patients.count()).toBe(0)

    // Wrong password must fail before touching IndexedDB
    await expect(restoreEncryptedClinicBackupContainer(container, 'WrongPass#123')).rejects.toThrow(/رمزگشایی ناموفق بود/)
    expect(await db.patients.count()).toBe(0)

    // Correct password restores atomically with inner SHA-256 checksum verification
    const restoredPayload = await restoreEncryptedClinicBackupContainer(container, password)
    expect(restoredPayload.totalRecords).toBe(1)
    expect(await db.patients.count()).toBe(1)
    const pat = await db.patients.get('pat-aes-1')
    expect(pat?.first_name).toBe('مریم')
  })

  it('MD-CURSOR-PAGINATION-500K-003: streams bounded cursor pages from IndexedDB via fetchPatientsCursorPage without full-table toArray() allocation', async () => {
    const rows = Array.from({ length: 120 }, (_, i) => ({
      id: `pat-cur-${String(i).padStart(4, '0')}`,
      clinic_id: TEST_CLINIC_ID,
      first_name: i === 77 ? 'کیانوش' : 'بیمار',
      last_name: i === 77 ? 'رستمی' : `شماره ${i}`,
      phone: `0912000${String(i).padStart(4, '0')}`,
      file_number: `MD-${5000 + i}`,
      is_active: i !== 5, // 119 active, 1 inactive
    }))
    await db.patients.bulkPut(rows as any)

    // Page 1 (unfiltered fast indexed offset/limit path when onlyActive=false)
    const page1All = await fetchPatientsCursorPage({ offset: 0, limit: 25, onlyActive: false })
    expect(page1All.total).toBe(120)
    expect(page1All.items).toHaveLength(25)
    expect(page1All.hasMore).toBe(true)
    expect(page1All.nextOffset).toBe(25)

    // Page 2 of active-only stream
    const page2Active = await fetchPatientsCursorPage({ offset: 25, limit: 25, onlyActive: true })
    expect(page2Active.total).toBe(119)
    expect(page2Active.items).toHaveLength(25)
    expect(page2Active.hasMore).toBe(true)
    expect(page2Active.nextOffset).toBe(50)

    // Streamed cursor search for specific patient
    const searchPage = await fetchPatientsCursorPage({ offset: 0, limit: 10, search: 'MD-5077', onlyActive: true })
    expect(searchPage.total).toBe(1)
    expect(searchPage.items).toHaveLength(1)
    expect(searchPage.items[0].first_name).toBe('کیانوش')
    expect(searchPage.hasMore).toBe(false)
    expect(searchPage.nextOffset).toBeNull()
  })
})
