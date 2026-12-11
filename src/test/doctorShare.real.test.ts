import { describe, it, expect, beforeEach } from 'vitest'
import { buildDoctorShareConfigFromRecord, calculateDoctorShare } from '../lib/doctorShare'
import { buildClinicDoctorSharesReport } from '../lib/doctorShareLedgerEngine'
import { currentDoctorWorkMonth } from '../lib/doctorWorkPeriod'
import { db } from '../lib/db'
import { setActivePrincipal } from '../lib/supabase'
import { updateStaff, fetchDoctors } from '../lib/api'
import type { Doctor, Encounter, LabOrder, Patient, Payment, Staff, Treatment } from '../types'

const TEST_CLINIC_ID = 'clinic-test-synthetic-001'

describe('MD-ENG-MASTER-019 — Real Doctor Share, Staff Sync & Dual Ledger Regression Suite', () => {
  beforeEach(async () => {
    setActivePrincipal({ id: 'test-owner-1', clinic_id: TEST_CLINIC_ID, role: 'owner' })
    await db.doctors.clear()
    await db.staff.clear()
    await db.sync_queue.clear()
  })

  it('MD-TST-G03-CAT46-0001: honors edited share_percentage and share_type for Dr. Mina instead of hardcoding 50%', () => {
    // Default (unedited) Mina keeps clinic 50% net_split default
    const defaultCfg = buildDoctorShareConfigFromRecord({
      id: 'doc-mina',
      name: 'دکتر مینا مازندارنی',
    })
    expect(defaultCfg.commissionPercent).toBe(50)
    expect(defaultCfg.shareType).toBe('net_split')

    // After manager edits Mina to 60% net_split
    const editedPctCfg = buildDoctorShareConfigFromRecord(
      { id: 'doc-mina', name: 'دکتر مینا مازندارنی' },
      { share_type: 'net_split', share_percentage: 60 }
    )
    expect(editedPctCfg.commissionPercent).toBe(60)

    const treatments = [
      {
        id: 'trt-1',
        doctor_id: 'doc-mina',
        procedure_name: 'درمان ریشه',
        total_price: 50_000_000,
        status: 'completed',
        completed_at: '2026-12-11T10:00:00Z',
        created_at: '2026-12-11T09:00:00Z',
      },
    ]
    const labs = [
      {
        id: 'lab-1',
        doctor_id: 'doc-mina',
        treatment_id: 'trt-1',
        cost: 10_000_000,
        status: 'delivered',
        created_at: '2026-12-11T10:00:00Z',
      },
    ]

    const breakdown60 = calculateDoctorShare(editedPctCfg, treatments, labs, {
      start: '2026-11-22',
      end: '2026-12-21',
    })
    // Net = 50,000,000 - 10,000,000 = 40,000,000 -> 60% = 24,000,000
    expect(breakdown60.totalGrossWork).toBe(50_000_000)
    expect(breakdown60.totalLabCost).toBe(10_000_000)
    expect(breakdown60.netBase).toBe(40_000_000)
    expect(breakdown60.commissionPercent).toBe(60)
    expect(breakdown60.finalDoctorShare).toBe(24_000_000)

    // After manager edits Mina to percentage (gross, no lab deduction) 40%
    const editedGrossCfg = buildDoctorShareConfigFromRecord(
      { id: 'doc-mina', name: 'دکتر مینا مازندارنی' },
      { share_type: 'percentage', share_percentage: 40 }
    )
    const breakdownGross40 = calculateDoctorShare(editedGrossCfg, treatments, labs, {
      start: '2026-11-22',
      end: '2026-12-21',
    })
    expect(breakdownGross40.commissionPercent).toBe(40)
    expect(breakdownGross40.finalDoctorShare).toBe(20_000_000)

    // After manager edits Mina to fixed monthly amount 25,000,000
    const editedFixedCfg = buildDoctorShareConfigFromRecord(
      { id: 'doc-mina', name: 'دکتر مینا مازندارنی' },
      { share_type: 'fixed', fixed_salary: 25_000_000 }
    )
    const breakdownFixed = calculateDoctorShare(editedFixedCfg, treatments, labs, {
      start: '2026-11-22',
      end: '2026-12-21',
    })
    expect(breakdownFixed.finalDoctorShare).toBe(25_000_000)
  })

  it('MD-TST-G03-CAT14-0002: reconciles itemized ledger to zero delta and links staff overrides + encounter doctor fallback', () => {
    const doctor: Doctor & { share_type?: string; share_percentage?: number } = {
      id: 'doc-mina',
      user_id: null,
      clinic_id: TEST_CLINIC_ID,
      staff_id: 'staff-mina',
      name: 'دکتر مینا مازندارنی',
      specialty: 'عمومی',
      license_number: null,
      color: '#0d9488',
      is_active: true,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      sync_version: 1,
      share_type: 'net_split',
      share_percentage: 60,
    }
    const patient = {
      id: 'pat-1',
      clinic_id: TEST_CLINIC_ID,
      first_name: 'محمد رضا',
      last_name: 'سمالی',
      file_number: 'MD-1006',
    } as Patient
    const encounter = {
      id: 'enc-1',
      clinic_id: TEST_CLINIC_ID,
      patient_id: 'pat-1',
      doctor_id: 'doc-mina',
      encounter_date: '2026-12-11',
      status: 'completed',
    } as Encounter
    const treatment = {
      id: 'trt-1',
      clinic_id: TEST_CLINIC_ID,
      patient_id: 'pat-1',
      encounter_id: 'enc-1',
      doctor_id: null, // Inherits doctor from encounter!
      procedure_name: 'روکش زیرکونیا',
      total_price: 50_000_000,
      status: 'completed',
      completed_at: '2026-12-11T10:00:00Z',
      created_at: '2026-12-11T09:00:00Z',
    } as unknown as Treatment
    const labOrder = {
      id: 'lab-1',
      clinic_id: TEST_CLINIC_ID,
      patient_id: 'pat-1',
      doctor_id: 'staff-mina', // Legacy staff_id stored on lab order!
      treatment_id: 'trt-1',
      work_type: 'روکش',
      cost: 5_000_000,
      status: 'delivered',
      created_at: '2026-12-11T10:30:00Z',
    } as unknown as LabOrder

    const summary = buildClinicDoctorSharesReport({
      doctors: [doctor],
      treatments: [treatment],
      encounters: [encounter],
      labOrders: [labOrder],
      patients: [patient],
      expenses: [],
      period: { start: '2026-11-22', end: '2026-12-21' },
    })

    expect(summary.reports).toHaveLength(1)
    const rep = summary.reports[0]
    expect(rep.breakdown.totalGrossWork).toBe(50_000_000)
    expect(rep.breakdown.totalLabCost).toBe(5_000_000)
    expect(rep.breakdown.netBase).toBe(45_000_000)
    expect(rep.breakdown.finalDoctorShare).toBe(27_000_000) // 60% of 45M
    expect(rep.reconciliationDelta).toBe(0)
    expect(rep.rows).toHaveLength(1)
    expect(rep.rows[0].doctorShareAmount).toBe(27_000_000)
  })

  it('MD-TST-G03-CAT46-0003: preserves Dual Ledger isolation while surfacing attributed doctor payments when treatments are missing', () => {
    const doctor = {
      id: 'doc-mina',
      user_id: null,
      clinic_id: TEST_CLINIC_ID,
      staff_id: null,
      name: 'دکتر مینا مازندارنی',
      specialty: 'عمومی',
      license_number: null,
      color: '#0d9488',
      is_active: true,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      sync_version: 1,
    } as Doctor
    const payments = [
      {
        id: 'pay-1',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-1',
        doctor_id: 'doc-mina',
        amount: 50_000_000,
        payment_date: '2026-12-11',
        status: 'completed',
      },
      {
        id: 'pay-2',
        clinic_id: TEST_CLINIC_ID,
        patient_id: 'pat-2',
        doctor_id: 'doc-mina',
        amount: 14_000_000,
        payment_date: '2026-11-29',
        status: 'pending',
      },
    ] as unknown as Payment[]

    const summary = buildClinicDoctorSharesReport({
      doctors: [doctor],
      treatments: [],
      labOrders: [],
      patients: [],
      expenses: [],
      payments,
      period: { start: '2026-11-22', end: '2026-12-21' },
    })

    const rep = summary.reports[0]
    // Dual ledger rule: payments alone NEVER inflate earned doctor work share
    expect(rep.breakdown.finalDoctorShare).toBe(0)
    // But attributed completed payments MUST be surfaced transparently so 0 is never a mystery
    expect(rep.attributedPaymentsCount).toBe(1)
    expect(rep.attributedPaymentsTotal).toBe(50_000_000)
  })

  it('MD-TST-G00-CAT14-0004: updateStaff links legacy unlinked doctors row by normalized name without creating a duplicate doctor', async () => {
    const legacyDoctor: Doctor = {
      id: 'doc-legacy-mina',
      user_id: null,
      clinic_id: TEST_CLINIC_ID,
      staff_id: null, // Legacy row imported before staff_id linking
      name: 'دکتر مینا مازندارنی',
      specialty: 'عمومی',
      license_number: null,
      color: '#0d9488',
      is_active: true,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      sync_version: 1,
    }
    const staffMina: Staff = {
      id: 'staff-mina',
      clinic_id: TEST_CLINIC_ID,
      full_name: 'مینا مازندارنی', // Notice no "دکتر " prefix!
      role: 'doctor',
      phone: '09120000000',
      email: null,
      hire_date: '2026-01-01',
      salary: null,
      is_active: true,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      is_doctor: true,
      share_percentage: 50,
      share_type: 'net_split',
      fixed_share_amount: null,
      specialty: 'عمومی',
      license_number: null,
      is_clinic_owner: false,
    }

    await db.doctors.put(legacyDoctor)
    await db.staff.put(staffMina)

    await updateStaff('staff-mina', {
      share_percentage: 60,
      share_type: 'net_split',
      is_doctor: true,
    })

    const docsAfter = await fetchDoctors()
    expect(docsAfter).toHaveLength(1)
    expect(docsAfter[0].id).toBe('doc-legacy-mina')
    expect(docsAfter[0].staff_id).toBe('staff-mina')
  })

  it('MD-TST-G03-CAT33-0005: currentDoctorWorkMonth uses Persian Jalali month boundaries (1 Azar to 30 Azar 1405)', () => {
    const period = currentDoctorWorkMonth('2026-12-11') // 20 Azar 1405
    expect(period.start).toBe('2026-11-22') // 1 Azar 1405 (NOT 2026-12-01 = 10 Azar!)
    expect(period.end).toBe('2026-12-21') // 30 Azar 1405
  })

  it('MD-TST-G03-CAT18-0006: excludes implant parts for non-owner doctors even after percentage edit and counts unpriced treatments safely', () => {
    const cfg = buildDoctorShareConfigFromRecord(
      { id: 'doc-mina', name: 'دکتر مینا مازندارنی' },
      { share_type: 'net_split', share_percentage: 60 }
    )
    const breakdown = calculateDoctorShare(
      cfg,
      [
        {
          id: 't-surgery',
          doctor_id: 'doc-mina',
          procedure_name: 'جراحی ایمپلنت',
          total_price: 20_000_000,
          status: 'completed',
          completed_at: '2026-12-10T10:00:00Z',
        },
        {
          id: 't-fixture',
          doctor_id: 'doc-mina',
          procedure_name: 'فیکسچر ایمپلنت',
          total_price: 10_000_000,
          status: 'completed',
          is_implant_part: true,
          completed_at: '2026-12-10T10:00:00Z',
        },
        {
          id: 't-unpriced',
          doctor_id: 'doc-mina',
          procedure_name: 'جرمگیری بدون قیمت',
          total_price: null,
          status: 'completed',
          completed_at: '2026-12-10T10:00:00Z',
        },
      ],
      [],
      { start: '2026-11-22', end: '2026-12-21' }
    )

    expect(breakdown.totalGrossWork).toBe(30_000_000)
    expect(breakdown.implantPartsValue).toBe(10_000_000)
    expect(breakdown.billableWork).toBe(20_000_000)
    expect(breakdown.finalDoctorShare).toBe(12_000_000) // 60% of 20M (fixture excluded)
    expect(breakdown.unpricedTreatmentCount).toBe(1)
  })
})
