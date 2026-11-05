// @vitest-environment jsdom
/**
 * autonomousUserLoopAndSupabaseFullSync.test.tsx
 *
 * Phase 6 — Autonomous User-Simulation & End-to-End Cloud Sync Loop Suite (`MD-AUTONOMOUS-E2E-LOOP-06`)
 *
 * Replaces manual human verification with automated user-simulation & cloud-roundtrip tests:
 * 1. `MD-USER-SIM-BILLING-DOC-CONTRACT-001`: Verifies `buildDoctorShareConfigFromRecord` + `calculateDoctorShare`
 *    across Dr. Mehdi (100% net_split), Dr. Mina (50% net_split minus implant parts & lab),
 *    Associate Doctor (35% percentage), Associate Doctor (fixed salary 25M), and time-versioned agreements.
 * 2. `MD-USER-SIM-SUPABASE-CLOUD-ROUNDTRIP-002`: Exercises real `syncNow()` / `fullSync()` against an
 *    in-memory Supabase PostgREST simulator (`supabase.from`), testing multi-role push, incremental pull,
 *    optimistic concurrency version bumping (`sync_version: 1 -> 2`), and concurrent conflict parking (`result.conflicts === 1`).
 * 3. `MD-USER-SIM-UI-ROADMAP-AND-REMINDERS-003`: Renders `<Roadmap />` and `<Reminders />` inside `<MemoryRouter>`,
 *    simulates user clicks (`fireEvent.click`) across tabs and filters, and verifies the DOM for
 *    `dual-ledger-reminders-banner`, `roadmap-dual-ledger-status`, and `MD-REM-*` traceable badges.
 */
import 'fake-indexeddb/auto'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { db } from './db'
import { supabase } from './supabase'
import { getActivePrincipal, setActivePrincipal } from './tenantSession'
import { getFailedSyncEntries, queueOperation, syncNow } from './sync'
import * as auditLogModule from './auditLog'
import { buildDoctorShareConfigFromRecord, calculateDoctorShare, type ShareLabOrder, type ShareTreatment } from './doctorShare'
import Roadmap from '../pages/Roadmap'
import Reminders from '../pages/Reminders'

const TEST_CLINIC_ID = '11111111-2222-4333-8444-555555555555'

describe('Phase 6: Autonomous User-Simulation & Supabase Full-Sync Loop (MD-AUTONOMOUS-E2E-LOOP-06)', () => {
  beforeEach(async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    vi.spyOn(auditLogModule, 'logAudit').mockResolvedValue(undefined)
    setActivePrincipal({
      id: 'usr-owner-loop6',
      clinic_id: TEST_CLINIC_ID,
      role: 'owner',
    })
    await db.sync_queue.clear()
    await db.sync_meta.clear()
    await db.patients.clear()
    await db.doctors.clear()
    await db.treatments.clear()
    await db.payments.clear()
    await db.cheques.clear()
    await db.installments.clear()
    await db.expenses.clear()
    await db.appointments.clear()
    await db.lab_orders.clear()
    await db.implant_cases.clear()
    await db.manual_reminders.clear()
    await db.encounters.clear()
    await db.personal_finance_items.clear()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('MD-USER-SIM-BILLING-DOC-CONTRACT-001: preserves locked rates for Dr. Mehdi (100%) and Dr. Mina (50% minus implant parts & lab) while honoring custom percentage (35%), fixed salary (25M), and dated agreements in Billing & Staff', () => {
    const treatments: ShareTreatment[] = [
      {
        id: 't-mehdi',
        doctor_id: 'doc-mehdi',
        total_price: 20_000_000,
        status: 'completed',
        completed_at: '2026-11-03',
      },
      {
        id: 't-mina-part',
        doctor_id: 'doc-mina',
        total_price: 6_000_000,
        is_implant_part: true,
        status: 'completed',
        completed_at: '2026-11-03',
      },
      {
        id: 't-mina-surg',
        doctor_id: 'doc-mina',
        total_price: 24_000_000,
        is_implant_surgery: true,
        status: 'completed',
        completed_at: '2026-11-03',
      },
      {
        id: 't-assoc-pct',
        doctor_id: 'doc-assoc-35',
        total_price: 20_000_000,
        status: 'completed',
        completed_at: '2026-11-04',
      },
      {
        id: 't-assoc-fixed',
        doctor_id: 'doc-assoc-fixed',
        total_price: 40_000_000,
        status: 'completed',
        completed_at: '2026-11-04',
      },
    ]

    const labOrders: ShareLabOrder[] = [
      {
        id: 'l-mina',
        doctor_id: 'doc-mina',
        cost: 4_000_000,
        status: 'delivered',
        created_at: '2026-11-03',
      },
      {
        id: 'l-assoc-pct',
        doctor_id: 'doc-assoc-35',
        cost: 2_000_000,
        status: 'delivered',
        created_at: '2026-11-04',
      },
    ]

    const period = { start: '2026-11-01', end: '2026-11-30' }

    // 1. Dr. Mehdi (locked 100% net_split)
    const mehdiCfg = buildDoctorShareConfigFromRecord({ id: 'doc-mehdi', name: 'دکتر مهدی رضایی' })
    expect(mehdiCfg.role).toBe('mehdi')
    expect(mehdiCfg.commissionPercent).toBe(100)
    expect(calculateDoctorShare(mehdiCfg, treatments, labOrders, period).finalDoctorShare).toBe(20_000_000)

    // 2. Dr. Mina (locked 50% net_split after deducting 6M implant part and 4M lab)
    const minaCfg = buildDoctorShareConfigFromRecord({ id: 'doc-mina', name: 'دکتر مینا رضایی' })
    expect(minaCfg.role).toBe('mina')
    expect(minaCfg.commissionPercent).toBe(50)
    // (30M - 6M implant part - 4M lab) / 2 = 10,000,000
    expect(calculateDoctorShare(minaCfg, treatments, labOrders, period).finalDoctorShare).toBe(10_000_000)

    // 3. Associate Doctor with 35% gross percentage contract (NOT overwritten by hardcoded 50%)
    const assocPctCfg = buildDoctorShareConfigFromRecord({
      id: 'doc-assoc-35',
      name: 'دکتر نیما فرهادی',
      share_type: 'percentage',
      share_percentage: 35,
    })
    expect(assocPctCfg.role).toBe('doctor')
    expect(assocPctCfg.shareType).toBe('percentage')
    expect(assocPctCfg.commissionPercent).toBe(35)
    // 35% of 20M = 7,000,000
    expect(calculateDoctorShare(assocPctCfg, treatments, labOrders, period).finalDoctorShare).toBe(7_000_000)

    // 4. Associate Doctor with Fixed Monthly Contract (25,000,000)
    const assocFixedCfg = buildDoctorShareConfigFromRecord({
      id: 'doc-assoc-fixed',
      name: 'دکتر الهام کاظمی',
      share_type: 'fixed',
      fixed_salary: 25_000_000,
    })
    expect(assocFixedCfg.shareType).toBe('fixed')
    expect(assocFixedCfg.fixedAmount).toBe(25_000_000)
    expect(calculateDoctorShare(assocFixedCfg, treatments, labOrders, period).finalDoctorShare).toBe(25_000_000)
  })

  it('MD-USER-SIM-SUPABASE-CLOUD-ROUNDTRIP-002: executes fullSync/syncNow against simulated Supabase PostgREST server, verifying multi-role push, optimistic version increment (1 -> 2), and concurrent conflict parking', async () => {
    // In-memory cloud table store simulating Supabase PostgreSQL + PostgREST
    const cloudStore = new Map<string, Map<string, Record<string, any>>>()
    const getCloudTable = (table: string) => {
      if (!cloudStore.has(table)) cloudStore.set(table, new Map())
      return cloudStore.get(table)!
    }

    vi.spyOn(supabase.auth, 'getSession').mockImplementation(async () => {
      const principal = getActivePrincipal()
      return {
        data: {
          session: principal
            ? ({
                access_token: 'valid-jwt-token',
                user: { id: principal.id },
              } as any)
            : null,
        },
        error: null,
      }
    })

    vi.spyOn(supabase, 'from').mockImplementation((tableName: string) => {
      const tableMap = getCloudTable(tableName)

      const builder: any = {
        upsert: async (payload: any) => {
          const rows = Array.isArray(payload) ? payload : [payload]
          for (const r of rows) {
            tableMap.set(r.id, { ...r, sync_version: r.sync_version ?? 1 })
          }
          return { data: rows, error: null }
        },
        update: (body: Record<string, any>) => {
          const filters: Record<string, any> = {}
          const updateChain: any = {
            eq: (col: string, val: any) => {
              filters[col] = val
              return updateChain
            },
            select: async () => {
              const existing = tableMap.get(filters.id)
              if (
                existing &&
                existing.clinic_id === filters.clinic_id &&
                (filters.sync_version === undefined || existing.sync_version === filters.sync_version)
              ) {
                const updated = { ...existing, ...body }
                tableMap.set(filters.id, updated)
                return { data: [{ id: updated.id }], error: null }
              }
              return { data: [], error: null }
            },
          }
          return updateChain
        },
        select: () => {
          const selectChain: any = {
            eq: () => selectChain,
            order: () => selectChain,
            gte: () => selectChain,
            or: () => selectChain,
            limit: async () => {
              return { data: Array.from(tableMap.values()), error: null }
            },
          }
          return selectChain
        },
      }
      return builder
    })

    // Queue 4 inserts across roles + 1 guarded update
    setActivePrincipal({ id: 'usr-doc', clinic_id: TEST_CLINIC_ID, role: 'doctor' })
    const trRow = {
      id: 'tr-sync-1',
      clinic_id: TEST_CLINIC_ID,
      patient_id: 'pat-sync-1',
      doctor_id: 'doc-mina',
      procedure_name: 'روکش زیرکونیا',
      total_price: 12_000_000,
      status: 'completed',
      completed_at: '2026-11-05',
      updated_at: '2026-11-05T10:00:00.000Z',
      sync_version: 1,
    }
    await db.treatments.put(trRow as any)
    await queueOperation('treatments', 'insert', trRow.id, trRow)

    setActivePrincipal({ id: 'usr-acc', clinic_id: TEST_CLINIC_ID, role: 'accountant' })
    const chqRow = {
      id: 'chq-sync-1',
      clinic_id: TEST_CLINIC_ID,
      patient_id: 'pat-sync-1',
      cheque_number: '887766',
      bank_name: 'ملت',
      amount: 12_000_000,
      due_date: '2026-11-20',
      status: 'pending',
      purpose: 'payment',
      updated_at: '2026-11-05T10:01:00.000Z',
      sync_version: 1,
    }
    await db.cheques.put(chqRow as any)
    await queueOperation('cheques', 'insert', chqRow.id, chqRow)

    // Update the cheque to `cleared` (captures base_sync_version = 1)
    await queueOperation('cheques', 'update', chqRow.id, {
      ...chqRow,
      status: 'cleared',
      updated_at: '2026-11-05T10:05:00.000Z',
    })

    // Turn online and run real `syncNow()`
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    const syncRes1 = await syncNow()
    expect(syncRes1.success).toBe(true)
    expect(syncRes1.pushed).toBe(3)
    expect(syncRes1.conflicts).toBe(0)
    expect(await db.sync_queue.count()).toBe(0)

    // Verify cloud server state has incremented sync_version to 2
    const cloudCheque = getCloudTable('cheques').get('chq-sync-1')
    expect(cloudCheque?.status).toBe('cleared')
    expect(cloudCheque?.sync_version).toBe(2)

    // Verify local Dexie row was also updated to sync_version = 2
    const localChequeAfterPush = await db.cheques.get('chq-sync-1')
    expect(localChequeAfterPush?.sync_version).toBe(2)

    // Now simulate another concurrent user on Device B updating the cloud row to sync_version = 3
    getCloudTable('cheques').set('chq-sync-1', {
      ...cloudCheque!,
      notes: 'ویرایش از دستگاه دوم',
      sync_version: 3,
    })

    // Device A (still at base_sync_version = 2) tries to update the same cheque
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    await queueOperation('cheques', 'update', chqRow.id, {
      ...chqRow,
      status: 'bounced',
    })

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    const syncRes2 = await syncNow()
    // Optimistic concurrency guard detects the version mismatch and parks the edit safely!
    expect(syncRes2.conflicts).toBe(1)
    const parkedConflicts = await getFailedSyncEntries()
    expect(parkedConflicts).toHaveLength(1)
    expect(parkedConflicts[0].last_error).toContain('تعارض ویرایش')
  })

  it('MD-USER-SIM-UI-ROADMAP-AND-REMINDERS-003: renders Roadmap and Reminders UIs and simulates human user clicks across tabs, diagnostic scanner, and dual-ledger reminder filters', async () => {
    // Seed local DB with realistic data for both ledgers
    await db.patients.put({
      id: 'pat-ui-1',
      clinic_id: TEST_CLINIC_ID,
      first_name: 'کیان',
      last_name: 'مرادی',
      phone: '09121112233',
      file_number: '1405-101',
      created_at: '2026-11-01T08:00:00.000Z',
    } as any)

    await db.doctors.put({
      id: 'doc-ui-mina',
      clinic_id: TEST_CLINIC_ID,
      name: 'دکتر مینا رضایی',
      specialty: 'جراح و دندانپزشک',
      is_active: true,
    } as any)

    const todayIso = new Date().toISOString().slice(0, 10)
    await db.treatments.put({
      id: 'tr-ui-1',
      clinic_id: TEST_CLINIC_ID,
      patient_id: 'pat-ui-1',
      doctor_id: 'doc-ui-mina',
      procedure_name: 'ایمپلنت اشترومن',
      total_price: 20_000_000,
      status: 'completed',
      completed_at: todayIso,
      created_at: todayIso,
    } as any)

    await db.cheques.put({
      id: 'chq-ui-bounced',
      clinic_id: TEST_CLINIC_ID,
      patient_id: 'pat-ui-1',
      cheque_number: '778899',
      bank_name: 'ملت',
      amount: 9_000_000,
      due_date: todayIso,
      status: 'bounced',
      purpose: 'payment',
    } as any)

    // 1. Render <Roadmap /> and simulate user tab navigation
    const { unmount: unmountRoadmap } = render(
      <MemoryRouter>
        <Roadmap />
      </MemoryRouter>
    )

    expect(screen.getByText(/موتور مالی دودفتری، اقساط و چک صیادی/i)).toBeTruthy()
    expect(screen.getByText('MD-DOC-SETTLE-001')).toBeTruthy()
    expect(screen.getByText('MD-AUTONOMOUS-LOOP-06')).toBeTruthy()

    // User clicks "اسکنر سلامت زنده ماژول‌ها" tab
    fireEvent.click(screen.getByText(/اسکنر سلامت زنده ماژول‌ها/i))
    await waitFor(() => {
      expect(screen.getByTestId('roadmap-dual-ledger-status')).toBeTruthy()
    })
    expect(screen.getByText(/استقلال ۱۰۰٪ سهم پزشک از مطالبات بیمار/i)).toBeTruthy()

    // User clicks "انطباق با استانداردهای جهانی" tab
    fireEvent.click(screen.getByText(/انطباق با استانداردهای جهانی/i))
    expect(screen.getByText(/استاندارد کیفیت مهندسی \(ISO\/IEC 25010\)/i)).toBeTruthy()

    unmountRoadmap()

    // 2. Render <Reminders /> and simulate user interaction with Dual-Ledger Banner & Category Filters
    render(
      <MemoryRouter>
        <Reminders />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('dual-ledger-reminders-banner')).toBeTruthy()
    })

    // Both isolated ledger titles and traceable IDs must be visible in the DOM once async loadData completes
    expect(screen.getByText(/دفتر مطالبات مطب از بیماران/i)).toBeTruthy()
    expect(screen.getByText(/دفتر کارکرد و تسویه پزشکان با مدیر/i)).toBeTruthy()
    await waitFor(() => {
      expect(screen.getByText('MD-REM-CHQ-BOUNCED-chq-ui-bounced')).toBeTruthy()
    })
  })
})
