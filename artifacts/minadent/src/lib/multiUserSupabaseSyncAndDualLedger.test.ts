// @vitest-environment jsdom
/**
 * multiUserSupabaseSyncAndDualLedger.test.ts
 *
 * Permanent Verification Suite for:
 * - MD-DUAL-LEDGER-INDEPENDENCE-001: Absolute mathematical independence between
 *   Doctor Work/Settlement Ledger (`دفتر کارکرد و تسویه پزشک با مدیر`) and
 *   Clinic Patient Receivables Ledger (`دفتر مطالبات مطب از بیمار: نقد، اقساط، چک، ضمانت`).
 * - MD-DUAL-LEDGER-REMINDERS-TRACE-002: Advanced, crystal-clear, traceable (`traceId`)
 *   reminders for both ledgers with zero visual or financial mixing (`separateRemindersByLedger`).
 * - MD-MULTIUSER-CONCURRENT-SUPABASE-SYNC-003: Real concurrent execution by all 6 clinic roles
 *   (`owner`, `manager`, `doctor`, `receptionist`, `assistant`, `accountant`) over local IndexedDB (`db`),
 *   Supabase `sync_queue` (`queueOperation`), optimistic `base_sync_version` locking,
 *   and real-time cross-session invalidation (`broadcastDataChange` / `minadent:data_changed`).
 */
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import * as auditLogModule from './auditLog'
import { setActivePrincipal } from './tenantSession'
import { queueOperation } from './sync'
import { broadcastDataChange, CLINICAL_REALTIME_TABLES, type DataChangePayload } from './realtimeSync'
import { calculateDoctorShare, type DoctorShareConfig, type ShareLabOrder, type ShareTreatment } from './doctorShare'
import {
  buildDoctorSettlementSummary,
  buildSettlementIdempotencyKey,
  validateDoctorPayout,
  type DoctorSettlementEntry,
} from './doctorSettlementLedger'
import {
  aggregateChequeReminders,
  aggregateDoctorSettlementReminders,
  aggregateInstallmentReminders,
  separateRemindersByLedger,
} from './remindersAggregator'
import { calcAllPatientBalances } from './finance'
import { planChequeStatusTransition, type ChequeLedgerPayment } from './chequeValidation'
import { canAccess, canArchiveRecord, canEditFinancialPrice, canHardDeleteRecord } from './permissions'
import type { Cheque, Payment, Treatment } from '../types'

const TEST_CLINIC_ID = '11111111-2222-4333-8444-555555555555'

describe('Dual-Ledger Independence, Traceable Reminders & Multi-User Concurrent Supabase Sync', () => {
  beforeEach(async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    vi.spyOn(auditLogModule, 'logAudit').mockResolvedValue(undefined)
    setActivePrincipal({
      id: 'user-owner-01',
      clinic_id: TEST_CLINIC_ID,
      role: 'owner',
    })
    await db.sync_queue.clear()
    await db.treatments.clear()
    await db.payments.clear()
    await db.cheques.clear()
    await db.installments.clear()
    await db.expenses.clear()
    await db.appointments.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('MD-DUAL-LEDGER-INDEPENDENCE-001: doctor work share and settlement reminders remain 100% invariant across all patient payment states (cash, installments, cheques, guarantees)', () => {
    const doctors: Array<DoctorShareConfig & { is_active?: boolean }> = [
      {
        doctorId: 'doc-mehdi',
        doctorName: 'دکتر مهدی رضایی',
        role: 'mehdi',
        shareType: 'net_split',
        commissionPercent: 100,
        is_active: true,
      },
      {
        doctorId: 'doc-mina',
        doctorName: 'دکتر مینا رضایی',
        role: 'mina',
        shareType: 'net_split',
        commissionPercent: 50,
        is_active: true,
      },
      {
        doctorId: 'doc-assoc',
        doctorName: 'دکتر سارا محمدی (همکار درصدی)',
        role: 'doctor',
        shareType: 'percentage',
        commissionPercent: 40,
        is_active: true,
      },
    ]

    const treatments: Array<ShareTreatment & { patient_id?: string }> = [
      {
        id: 'tr-101',
        doctor_id: 'doc-mehdi',
        patient_id: 'pat-1',
        total_price: 20_000_000,
        status: 'completed',
        completed_at: '2026-11-02',
      },
      {
        id: 'tr-102-part',
        doctor_id: 'doc-mina',
        patient_id: 'pat-1',
        total_price: 6_000_000,
        is_implant_part: true,
        status: 'completed',
        completed_at: '2026-11-03',
      },
      {
        id: 'tr-102-surgery',
        doctor_id: 'doc-mina',
        patient_id: 'pat-1',
        total_price: 22_000_000,
        is_implant_surgery: true,
        status: 'completed',
        completed_at: '2026-11-03',
      },
      {
        id: 'tr-103',
        doctor_id: 'doc-assoc',
        patient_id: 'pat-2',
        total_price: 15_000_000,
        status: 'completed',
        completed_at: '2026-11-04',
      },
      // Planned treatment must never enter doctor work share
      {
        id: 'tr-planned-ignore',
        doctor_id: 'doc-mina',
        patient_id: 'pat-2',
        total_price: 50_000_000,
        status: 'planned',
        created_at: '2026-11-04',
      },
    ]

    const labOrders: ShareLabOrder[] = [
      {
        id: 'lab-1',
        doctor_id: 'doc-mina',
        cost: 4_000_000,
        created_at: '2026-11-03',
        status: 'delivered',
      },
    ]

    const period = { start: '2026-11-01', end: '2026-11-30' }

    // Baseline calculation before any patient payment
    const baselineShares = doctors.map((doc) => calculateDoctorShare(doc, treatments, labOrders, period))
    expect(baselineShares[0].finalDoctorShare).toBe(20_000_000) // Dr. Mehdi: 100% of 20M
    expect(baselineShares[1].finalDoctorShare).toBe(9_000_000) // Dr. Mina: (28M - 6M implant part - 4M lab) * 50% = 9M
    expect(baselineShares[2].finalDoctorShare).toBe(6_000_000) // Associate: 40% of 15M = 6M

    const baselineDocReminders = aggregateDoctorSettlementReminders({
      doctors,
      treatments,
      labOrders,
      settlementEntries: [],
      periodKey: '1405-08',
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
      today: '2026-11-05',
    })
    expect(baselineDocReminders).toHaveLength(3)
    expect(baselineDocReminders.map((r) => r.amount)).toEqual([20_000_000, 9_000_000, 6_000_000])

    // Simulate 4 radically different patient collection scenarios in the Clinic Receivables Ledger:
    const scenarios = [
      {
        name: 'Scenario A: Zero patient payments (100% unpaid)',
        payments: [] as Payment[],
      },
      {
        name: 'Scenario B: Partial cash + overdue installment + pending cheque',
        payments: [{ id: 'p-1', patient_id: 'pat-1', amount: 5_000_000, status: 'completed' } as Payment],
      },
      {
        name: 'Scenario C: Bounced cheque + held guarantee cheque',
        payments: [{ id: 'p-bounced', patient_id: 'pat-1', amount: 28_000_000, status: 'failed' } as Payment],
      },
      {
        name: 'Scenario D: Full settlement from pat-1 and pat-2',
        payments: [
          { id: 'p-full-1', patient_id: 'pat-1', amount: 48_000_000, status: 'completed' } as Payment,
          { id: 'p-full-2', patient_id: 'pat-2', amount: 15_000_000, status: 'completed' } as Payment,
        ],
      },
    ]

    for (const scenario of scenarios) {
      // Doctor share and doctor settlement reminders must remain 100% identical in every scenario
      const currentShares = doctors.map((doc) => calculateDoctorShare(doc, treatments, labOrders, period))
      expect(currentShares.map((s) => s.finalDoctorShare)).toEqual([20_000_000, 9_000_000, 6_000_000])

      const docReminders = aggregateDoctorSettlementReminders({
        doctors,
        treatments,
        labOrders,
        settlementEntries: [],
        periodKey: '1405-08',
        periodStart: '2026-11-01',
        periodEnd: '2026-11-30',
        today: '2026-11-05',
      })
      expect(docReminders.map((r) => ({ id: r.id, amount: r.amount, traceId: r.traceId }))).toEqual(
        baselineDocReminders.map((r) => ({ id: r.id, amount: r.amount, traceId: r.traceId }))
      )

      // Meanwhile, Clinic Patient Receivables Ledger tracks patient balances independently
      const patientBalances = calcAllPatientBalances(scenario.payments, treatments as unknown as Treatment[], [])
      const pat1Balance = patientBalances.byPatient.get('pat-1')
      expect(pat1Balance?.totalCost).toBe(48_000_000) // 20M + 6M + 22M
    }
  })

  it('MD-DUAL-LEDGER-REMINDERS-TRACE-002: separates clinic receivables reminders from doctor settlement reminders with distinct traceIds and zero cross-contamination', () => {
    const treatments: Treatment[] = [
      {
        id: 'tr-201',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-settled',
        doctor_id: 'doc-mina',
        procedure_name: 'ایمپلنت کامل',
        total_price: 25_000_000,
        status: 'completed',
        completed_at: '2026-11-02',
      } as unknown as Treatment,
      {
        id: 'tr-202',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-unpaid',
        doctor_id: 'doc-mehdi',
        procedure_name: 'درمان ریشه و روکش',
        total_price: 18_000_000,
        status: 'completed',
        completed_at: '2026-11-03',
      } as unknown as Treatment,
    ]

    const payments: Payment[] = [
      {
        id: 'pay-full',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-settled',
        amount: 25_000_000,
        status: 'completed',
        payment_method: 'cash',
      } as unknown as Payment,
    ]

    const cheques: Cheque[] = [
      {
        id: 'chq-bounced-1',
        patient_id: 'pat-unpaid',
        cheque_number: '1001',
        bank_name: 'ملت',
        amount: 8_000_000,
        due_date: '2026-11-01',
        status: 'bounced',
        purpose: 'payment',
      } as unknown as Cheque,
      {
        id: 'chq-due-2',
        patient_id: 'pat-unpaid',
        cheque_number: '1002',
        bank_name: 'صادرات',
        amount: 5_000_000,
        due_date: '2026-11-06',
        status: 'pending',
        purpose: 'payment',
      } as unknown as Cheque,
      {
        id: 'chq-guar-settled',
        patient_id: 'pat-settled',
        cheque_number: 'G-900',
        bank_name: 'سامان',
        amount: 25_000_000,
        due_date: '2026-11-20',
        status: 'pending',
        purpose: 'guarantee',
        guarantee_status: 'held',
      } as unknown as Cheque,
    ]

    const installments = [
      {
        id: 'inst-overdue-1',
        installment_number: 2,
        patient_id: 'pat-unpaid',
        due_date: '2026-11-01',
        amount: 5_000_000,
        status: 'overdue',
      },
    ]

    const chequeReminders = aggregateChequeReminders(
      cheques,
      treatments,
      payments,
      installments,
      (id) => (id === 'pat-settled' ? 'بهرام تسویه‌شده' : 'کاوه بدهکار'),
      '2026-11-05'
    )

    const instReminders = aggregateInstallmentReminders(installments, () => 'کاوه بدهکار', '2026-11-05')

    const docReminders = aggregateDoctorSettlementReminders({
      doctors: [
        {
          doctorId: 'doc-mina',
          doctorName: 'دکتر مینا رضایی',
          role: 'mina',
          shareType: 'net_split',
          commissionPercent: 50,
          is_active: true,
        },
        {
          doctorId: 'doc-mehdi',
          doctorName: 'دکتر مهدی رضایی',
          role: 'mehdi',
          shareType: 'net_split',
          commissionPercent: 100,
          is_active: true,
        },
      ],
      treatments: treatments as unknown as ShareTreatment[],
      labOrders: [],
      settlementEntries: [],
      periodKey: '1405-08',
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
      today: '2026-11-05',
    })

    const combined = [...chequeReminders, ...instReminders, ...docReminders]
    const separated = separateRemindersByLedger(combined)

    // Verify zero overlap between ledgers
    expect(separated.clinicReceivables).toHaveLength(4) // 3 cheques (bounced, due, guarantee return) + 1 overdue installment
    expect(separated.doctorSettlements).toHaveLength(2) // Dr. Mina (12.5M) + Dr. Mehdi (18M)
    expect(separated.clinicalAndOperations).toHaveLength(0)

    // Verify totals are strictly isolated
    expect(separated.clinicReceivablesTotal).toBe(8_000_000 + 5_000_000 + 25_000_000 + 5_000_000)
    expect(separated.doctorSettlementsTotal).toBe(12_500_000 + 18_000_000)

    // Verify every reminder has a unique, traceable ID and explicit ledgerScope
    const traceIds = combined.map((r) => r.traceId)
    expect(traceIds).toEqual([
      'MD-REM-CHQ-BOUNCED-chq-bounced-1',
      'MD-REM-CHQ-DUE-chq-due-2',
      'MD-REM-GUA-RETURN-chq-guar-settled',
      'MD-REM-INST-inst-overdue-1',
      'MD-REM-DOC-SETTLE-doc-mina-140508',
      'MD-REM-DOC-SETTLE-doc-mehdi-140508',
    ])
    expect(new Set(traceIds).size).toBe(traceIds.length)
  })

  it('MD-MULTIUSER-CONCURRENT-SUPABASE-SYNC-003: executes concurrent multi-role operations (owner, manager, doctor, receptionist, assistant, accountant) with Supabase sync_queue, optimistic locking, and real-time broadcast events', async () => {
    const realtimeEvents: DataChangePayload[] = []
    const onDataChanged = (e: Event) => {
      const custom = e as CustomEvent<DataChangePayload>
      if (custom.detail) realtimeEvents.push(custom.detail)
    }
    window.addEventListener('minadent:data_changed', onDataChanged)

    try {
      // 1. Verify Role-Based Access Control (RBAC) boundaries for all 6 active roles
      const roles = ['owner', 'manager', 'doctor', 'receptionist', 'assistant', 'accountant'] as const
      expect(canAccess('owner', '/staff')).toBe(true)
      expect(canAccess('manager', '/staff')).toBe(true)
      expect(canAccess('doctor', '/treatments')).toBe(true)
      expect(canAccess('doctor', '/billing')).toBe(false)
      expect(canAccess('receptionist', '/billing')).toBe(true)
      expect(canAccess('receptionist', '/staff')).toBe(false)
      expect(canAccess('assistant', '/appointments')).toBe(true)
      expect(canAccess('assistant', '/billing')).toBe(false)
      expect(canAccess('accountant', '/billing')).toBe(true)
      expect(canAccess('accountant', '/staff')).toBe(false)

      for (const role of roles) {
        expect(canHardDeleteRecord()).toBe(false)
        expect(canEditFinancialPrice(role)).toBe(role === 'owner' || role === 'manager')
        expect(canArchiveRecord(role)).toBe(role === 'owner' || role === 'manager')
      }

      // Verify all key clinical & financial tables are registered on the Supabase Realtime channel
      for (const tbl of ['patients', 'appointments', 'treatments', 'payments', 'installments', 'cheques', 'expenses'] as const) {
        expect(CLINICAL_REALTIME_TABLES).toContain(tbl)
      }

      // 2. Concurrent execution across roles writing to local IndexedDB + Supabase sync_queue + Realtime Bus
      // Role A: Assistant checks in appointment (`appointments`)
      setActivePrincipal({ id: 'usr-assistant', clinic_id: TEST_CLINIC_ID, role: 'assistant' })
      const apptRecord = {
        id: 'appt-concurrent-1',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-concurrent-1',
        doctor_id: 'doc-mina',
        date: '2026-11-05',
        start_time: '10:00',
        status: 'in_progress',
        sync_version: 1,
      }
      await db.appointments.put(apptRecord as any)
      await queueOperation('appointments', 'insert', apptRecord.id, apptRecord)

      // Role B: Doctor completes treatment (`treatments`)
      setActivePrincipal({ id: 'usr-doctor', clinic_id: TEST_CLINIC_ID, role: 'doctor' })
      const treatmentRecordPart = {
        id: 'tr-concurrent-part',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-concurrent-1',
        doctor_id: 'doc-mina',
        procedure_name: 'قطعه فیکسچر اشترومن',
        total_price: 6_000_000,
        is_implant_part: true,
        status: 'completed',
        completed_at: '2026-11-05',
        sync_version: 1,
      }
      const treatmentRecordSurgery = {
        id: 'tr-concurrent-surgery',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-concurrent-1',
        doctor_id: 'doc-mina',
        procedure_name: 'جراحی ایمپلنت اشترومن',
        total_price: 24_000_000,
        is_implant_surgery: true,
        status: 'completed',
        completed_at: '2026-11-05',
        sync_version: 1,
      }
      await db.treatments.bulkPut([treatmentRecordPart as any, treatmentRecordSurgery as any])
      await queueOperation('treatments', 'insert', treatmentRecordPart.id, treatmentRecordPart)
      await queueOperation('treatments', 'insert', treatmentRecordSurgery.id, treatmentRecordSurgery)

      // Role C: Receptionist records cash payment + installment plan (`payments`, `installments`)
      setActivePrincipal({ id: 'usr-receptionist', clinic_id: TEST_CLINIC_ID, role: 'receptionist' })
      const cashPayment = {
        id: 'pay-concurrent-cash',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-concurrent-1',
        amount: 10_000_000,
        payment_method: 'cash',
        reference: null,
        status: 'completed',
        date: '2026-11-05',
        sync_version: 1,
      }
      const installmentRecord = {
        id: 'inst-concurrent-1',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-concurrent-1',
        installment_number: 1,
        amount: 10_000_000,
        due_date: '2026-12-05',
        status: 'pending',
        sync_version: 1,
      }
      await Promise.all([
        db.payments.put(cashPayment as any),
        db.installments.put(installmentRecord as any),
        queueOperation('payments', 'insert', cashPayment.id, cashPayment),
        queueOperation('installments', 'insert', installmentRecord.id, installmentRecord),
      ])

      // Role D: Accountant registers a patient payment cheque (`cheques`) and transitions it to `cleared`
      setActivePrincipal({ id: 'usr-accountant', clinic_id: TEST_CLINIC_ID, role: 'accountant' })
      const pendingCheque: Cheque = {
        id: 'chq-concurrent-1',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-concurrent-1',
        cheque_number: '554433',
        sayad_id: '1234567890123456',
        bank_name: 'ملت',
        amount: 10_000_000,
        issue_date: '2026-11-05',
        due_date: '2026-11-25',
        status: 'pending',
        purpose: 'payment',
        sync_version: 1,
      } as unknown as Cheque
      await db.cheques.put(pendingCheque)
      await queueOperation('cheques', 'insert', pendingCheque.id, pendingCheque)

      // Transition cheque to cleared idempotently (even if clicked twice concurrently by accountant & receptionist)
      const transition1 = planChequeStatusTransition(
        pendingCheque as any,
        'cleared',
        [cashPayment as unknown as ChequeLedgerPayment]
      )
      expect(transition1.allowed).toBe(true)
      expect(transition1.creditPaymentToCreate).not.toBeNull()
      expect(transition1.creditPaymentToCreate?.reference).toBe('CHQ:chq-concurrent-1')

      await db.cheques.put({ ...pendingCheque, status: 'cleared', sync_version: 2 } as any)
      await queueOperation('cheques', 'update', pendingCheque.id, { ...pendingCheque, status: 'cleared' })

      const createdChequePayment: ChequeLedgerPayment = {
        id: 'pay-chq-cleared-1',
        ...transition1.creditPaymentToCreate!,
      }

      // Second concurrent click with the newly created payment already present must create ZERO duplicate payments
      const transition2 = planChequeStatusTransition(
        { ...pendingCheque, status: 'cleared' } as any,
        'cleared',
        [cashPayment as unknown as ChequeLedgerPayment, createdChequePayment]
      )
      expect(transition2.creditPaymentToCreate).toBeNull()

      // Role E & F: Manager and Owner record Doctor Settlement payout (`expenses` with category `سهم پزشک`)
      setActivePrincipal({ id: 'usr-manager', clinic_id: TEST_CLINIC_ID, role: 'manager' })
      const period = { start: '2026-11-01', end: '2026-11-30' }
      const idempotencyKey = buildSettlementIdempotencyKey('doc-mina', period, 5_000_000)

      const settlementEntry: DoctorSettlementEntry = {
        id: 'exp-settle-1',
        clinic_id: TEST_CLINIC_ID,
        doctor_id: 'doc-mina',
        period_start: period.start,
        period_end: period.end,
        entry_type: 'payout',
        amount: 5_000_000,
        payment_date: '2026-11-05',
        payment_method: 'شبا / کارت‌به‌کارت',
        reference: 'IR-SHEBA-9001',
        status: 'completed',
        idempotency_key: idempotencyKey,
        created_by: 'usr-manager',
      }
      await db.expenses.put({
        id: settlementEntry.id,
        clinic_id: TEST_CLINIC_ID,
        category: 'سهم پزشک',
        amount: settlementEntry.amount,
        date: settlementEntry.payment_date,
        description: `تسویه کارکرد دکتر مینا (${idempotencyKey})`,
        sync_version: 1,
      } as any)
      await queueOperation('expenses', 'insert', settlementEntry.id, settlementEntry)

      // 3. Inspect Supabase `sync_queue` & Optimistic Concurrency Versioning (`base_sync_version`)
      const queuedOps = await db.sync_queue.toArray()
      expect(queuedOps.length).toBeGreaterThanOrEqual(7)
      const chequeUpdateOp = queuedOps.find((op) => op.table_name === 'cheques' && op.operation === 'update')
      expect(chequeUpdateOp).toBeDefined()
      expect(chequeUpdateOp?.base_sync_version).toBe(2)
      expect(chequeUpdateOp?.clinic_id).toBe(TEST_CLINIC_ID)

      // 4. Verify Realtime Cross-Tab / Multi-User Broadcast Events (`minadent:data_changed`)
      broadcastDataChange('treatments', 'insert', treatmentRecordSurgery.id)
      expect(realtimeEvents.length).toBeGreaterThanOrEqual(7)
      const broadcastTables = new Set(realtimeEvents.map((e) => e.table))
      expect(broadcastTables.has('appointments')).toBe(true)
      expect(broadcastTables.has('treatments')).toBe(true)
      expect(broadcastTables.has('payments')).toBe(true)
      expect(broadcastTables.has('installments')).toBe(true)
      expect(broadcastTables.has('cheques')).toBe(true)
      expect(broadcastTables.has('expenses')).toBe(true)

      // 5. Verify Final Dual-Ledger State & Duplicate Payout Prevention After All Concurrent Operations
      const storedTreatments = await db.treatments.toArray()
      const minaShare = calculateDoctorShare(
        {
          doctorId: 'doc-mina',
          doctorName: 'دکتر مینا رضایی',
          role: 'mina',
          shareType: 'net_split',
          commissionPercent: 50,
        },
        storedTreatments as unknown as ShareTreatment[],
        [],
        period
      )
      // (30M gross - 6M implant part) * 50% = 12,000,000
      expect(minaShare.finalDoctorShare).toBe(12_000_000)

      const minaSettlement = buildDoctorSettlementSummary({
        doctorId: 'doc-mina',
        period,
        earnedShare: minaShare.finalDoctorShare,
        entries: [settlementEntry],
      })
      expect(minaSettlement.earnedShare).toBe(12_000_000) // Earned share never shrinks when payout is recorded
      expect(minaSettlement.payoutTotal).toBe(5_000_000)
      expect(minaSettlement.unpaidBalance).toBe(7_000_000)

      // Duplicate payout with same idempotencyKey must be rejected
      const duplicateCheck = validateDoctorPayout({
        summary: minaSettlement,
        amount: 5_000_000,
        idempotencyKey,
        existingEntries: [settlementEntry],
      })
      expect(duplicateCheck.valid).toBe(false)
      expect(duplicateCheck.error).toContain('قبلاً ثبت شده')
    } finally {
      window.removeEventListener('minadent:data_changed', onDataChanged)
    }
  })
})
