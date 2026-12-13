import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import {
  toJalali,
  jalaliToGregorian,
  isJalaliLeapYear,
  jalaliMonthLength,
  getHoliday,
  timeParts,
} from '../lib/persianDate'
import { currentDoctorWorkMonth, previousDoctorWorkMonth } from '../lib/doctorWorkPeriod'
import { calcSurgeryShare, validateImplantDates } from '../lib/implants'
import { isReadyForDelivery, alarmInfo, suggestAlarmDate, sortByUrgency } from '../lib/labShelf'
import { phaseSchedule } from '../lib/phases'
import { isNegativeValue, buildPatientAlerts } from '../lib/patientAlerts'
import { escapeHtml, buildPrintDocument } from '../lib/printDocument'
import { computeDaysLeft } from '../lib/remindersAggregator'
import { db } from '../lib/db'
import { setActiveClinicId, setActivePrincipal } from '../lib/tenantSession'
import {
  createPatient,
  createAppointment,
  createTreatment,
  createLabOrder,
  createImplantCase,
  createCheque,
  updatePatient,
  fetchTreatments,
  fetchPayments,
  fetchImplantCases,
  fetchDashboardStats,
} from '../lib/api'
import { buildMultiToothBasketItems } from '../lib/bulkTreatment'
import { executeCanonicalPaymentSubmission } from '../lib/paymentSubmission'
import { planChequeStatusTransition } from '../lib/chequeValidation'
import { calcPatientBalance } from '../lib/finance'
import { buildClinicDoctorSharesReport } from '../lib/doctorShareLedgerEngine'
import type { Doctor } from '../types'

describe('Ultra-Heavy Jalali 33-Year Leap Cycle, Clinical Safety, Implants, Lab & Reminders Suite', () => {
  it('MD-TST-ULTRA-JALALI-0001: 2,000-day Jalali <-> Gregorian round-trip, Esfand 29/30 leap rejection, contiguous work months & Persian holiday/time edge cases', () => {
    // 1. Leap year verification (1403 leap = 30 Esfand, 1404 non-leap = 29 Esfand)
    expect(isJalaliLeapYear(1403)).toBe(true)
    expect(jalaliMonthLength(1403, 12)).toBe(30)
    expect(isJalaliLeapYear(1404)).toBe(false)
    expect(jalaliMonthLength(1404, 12)).toBe(29)

    // Impossible non-leap Esfand 30 must NOT silently overflow to Nowruz 1405 (2026-03-21)
    expect(jalaliToGregorian(1404, 12, 30)).toBe('')
    expect(jalaliToGregorian(1404, 7, 31)).toBe('')
    expect(jalaliToGregorian(1403, 12, 30)).toBe('2025-03-20')

    // 2. 2,000 consecutive calendar days round-trip (5.5+ years across leap boundary)
    const start = new Date(Date.UTC(2023, 0, 1))
    for (let d = 0; d < 2000; d++) {
      const cur = new Date(start.getTime() + d * 86400000)
      const gy = cur.getUTCFullYear()
      const gm = cur.getUTCMonth() + 1
      const gd = cur.getUTCDate()
      const iso = `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`
      const [jy, jm, jd] = toJalali(gy, gm, gd)
      expect(jalaliToGregorian(jy, jm, jd)).toBe(iso)

      // Every 10th day verify currentDoctorWorkMonth & previousDoctorWorkMonth contiguity
      if (d % 10 === 0) {
        const curM = currentDoctorWorkMonth(iso)
        const prevM = previousDoctorWorkMonth(iso)
        expect(curM.start <= iso && iso <= curM.end).toBe(true)
        const prevEnd = new Date(prevM.end + 'T12:00:00Z')
        const curStart = new Date(curM.start + 'T12:00:00Z')
        expect(Math.round((curStart.getTime() - prevEnd.getTime()) / 86400000)).toBe(1)
      }
    }

    // 3. Persian digits in getHoliday & malformed timeParts
    expect(getHoliday('۱۴۰۵/۰۱/۰۱')).toBeTruthy()
    expect(timeParts('09').clock).not.toContain('undefined')
  })

  it('MD-TST-ULTRA-CLINICAL-0002: enforces implant clamping/quantity=0/date order, lab shelf NaN/delivered safety, cancelled phases, ZWNJ alerts, Tehran midnight reminders & print security', () => {
    // 1. Implants: negative surgery_fee_amount clamped to 0; quantity=0 NOT billed as 1; same-day timestamp not out-of-order
    expect(
      calcSurgeryShare({ surgery_fee_mode: 'negotiated', surgery_fee_amount: -500_000, total_cost: 10_000_000 })
    ).toBe(0)
    const zeroQtyShare = calcSurgeryShare(
      { total_cost: 0 },
      { commissionPercent: 50, costItems: [{ kind: 'fixture', quantity: 0, unit_price: 5_000_000, is_active: true }] }
    )
    expect(zeroQtyShare).toBe(0)
    expect(
      validateImplantDates({
        surgery_date: '2026-03-10T10:00:00Z',
        healing_abutment_date: '2026-03-10',
      })
    ).toEqual([])

    // 2. Lab shelf: status='delivered' never readyForDelivery; malformed dates never NaN/RangeError; sortByUrgency deterministic
    expect(isReadyForDelivery({ status: 'delivered', work_done: true, delivered: false })).toBe(false)
    const badAlarm = alarmInfo({ status: 'sent', alarm_date: 'not-a-date' }, '2026-12-12')
    expect(Number.isNaN(badAlarm.daysUntil ?? 0)).toBe(false)
    expect(() => suggestAlarmDate('bad-date', '2026-12-12')).not.toThrow()
    expect(suggestAlarmDate('bad-date', '2026-12-12')).toBeNull()
    const sorted = sortByUrgency(
      [
        { status: 'sent', alarm_date: null },
        { status: 'sent', alarm_date: '2026-12-10' },
        { status: 'sent', alarm_date: null },
      ],
      '2026-12-12'
    )
    expect(sorted[0].alarm_date).toBe('2026-12-10')

    // 3. Phases: cancelled phase must NEVER be overdue
    const cancelledSched = phaseSchedule({ phase_number: 1, status: 'cancelled', end_date: '2020-01-01' }, '2026-12-12')
    expect(cancelledSched.timing).not.toBe('overdue')

    // 4. Patient alerts: ZWNJ 'سابقه‌ای ندارد' must NOT trigger red alert; normal HbA1c 4.9% must NOT trigger diabetes alert
    expect(isNegativeValue('سابقه‌ای ندارد')).toBe(true)
    expect(isNegativeValue('ندارد.')).toBe(true)
    const alerts = buildPatientAlerts(
      {
        id: 'p-alert-1',
        allergies: 'سابقه‌ای ندارد',
        medical_history: 'ندارد.',
        diabetes_hba1c: 4.9,
      },
      null
    )
    expect(alerts.length).toBe(0)

    // 5. Reminders: Tehran timestamp on same calendar day must be daysLeft === 0 (NOT -1 overdue!)
    expect(computeDaysLeft('2026-12-12T01:30:00+03:30', '2026-12-12')).toBe(0)
    expect(computeDaysLeft('2026-12-11', '2026-12-12')).toBe(-1)

    // 6. Print document: escapeHtml null-safe & </style> breakout stripped
    expect(escapeHtml(null as unknown as string)).toBe('')
    const doc = buildPrintDocument({
      title: 'تست',
      bodyHtml: '<p>سلام</p>',
      styles: 'body{} </style><script>alert(1)</script><style>',
    })
    expect(doc.toLowerCase()).not.toContain('</style><script>')
  })

  it('MD-TST-ULTRA-CASCADE-0003: executes full cross-module Dexie lifecycle (Patient -> Appointment -> Bulk Multi-Tooth -> Lab -> Implant -> Payment -> Cheque Clear/Bounce -> Doctor Share -> Archive)', async () => {
    const clinicId = 'clinic-ultra-cascade-e2e-001'
    setActiveClinicId(clinicId)
    setActivePrincipal({
      id: 'owner-cascade-01',
      clinic_id: clinicId,
      role: 'owner',
    })
    await Promise.all([
      db.patients.clear(),
      db.doctors.clear(),
      db.appointments.clear(),
      db.treatments.clear(),
      db.lab_orders.clear(),
      db.implant_cases.clear(),
      db.payments.clear(),
      db.cheques.clear(),
      db.sync_queue.clear(),
    ])

    const doctor: Doctor = {
      id: 'doc-cascade-01',
      clinic_id: clinicId,
      name: 'دکتر مریم حسینی',
      share_type: 'net_split',
      share_percentage: 50,
      is_active: true,
    } as unknown as Doctor
    await db.doctors.put(doctor)

    // 1. Patient + Appointment
    const pat = await createPatient({
      first_name: 'آرش',
      last_name: 'تهرانی',
      phone: '09124445566',
      file_number: 'MD-5501',
    })
    const appt = await createAppointment({
      patient_id: pat.id,
      doctor_id: doctor.id,
      appointment_date: '2026-12-12',
      start_time: '10:00',
      end_time: '10:45',
      status: 'confirmed',
    } as never)
    expect(appt.patient_id).toBe(pat.id)

    // 2. Bulk multi-tooth treatments (3 teeth x 2,000,000 = 6,000,000)
    const { added } = buildMultiToothBasketItems(
      ['16', '26', '36'],
      { code: 'RCT', name: 'عصب‌کشی مولر', defaultPrice: 2_000_000 },
      'completed'
    )
    for (const item of added) {
      await createTreatment({
        patient_id: pat.id,
        doctor_id: doctor.id,
        tooth_number: item.toothNumber,
        procedure_name: item.procedureName,
        total_price: item.unitPrice,
        patient_share: item.unitPrice,
        status: 'completed',
        completed_at: '2026-12-12T10:30:00Z',
      })
    }

    // 3. Linked Lab Order (1,000,000) + Implant Case (10,000,000)
    const lab = await createLabOrder({
      patient_id: pat.id,
      doctor_id: doctor.id,
      work_type: 'روکش زیرکونیا',
      cost: 1_000_000,
      status: 'delivered',
    } as never)
    const implant = await createImplantCase({
      patient_id: pat.id,
      doctor_id: doctor.id,
      tooth_number: '46',
      brand: 'straumann',
      total_cost: 10_000_000,
      paid_amount: 0,
      surgery_fee_mode: 'negotiated',
      surgery_fee_amount: 3_000_000,
      stage: 'surgery_done',
    } as never)
    expect(implant.id).toBeTruthy()

    // 4. Card Payment (4,000,000) + Cheque (2,000,000) clear -> bounce state machine
    await executeCanonicalPaymentSubmission({
      patientId: pat.id,
      sourceLabel: 'cascade-test',
      clinicId,
      defaultDoctorId: doctor.id,
      payload: {
        amount: 4_000_000,
        dbMethod: 'card',
        paymentDate: '2026-12-12',
        doctorId: doctor.id,
        toothNumber: '16',
      } as never,
    })

    const cheque = await createCheque({
      patient_id: pat.id,
      cheque_number: '998877',
      bank_name: 'ملت',
      amount: 2_000_000,
      due_date: '2026-12-20',
      status: 'pending',
      purpose: 'payment',
    } as never)
    const clearPlan = planChequeStatusTransition(cheque, 'cleared', [])
    expect(clearPlan.allowed).toBe(true)
    expect(clearPlan.creditPaymentToCreate?.amount).toBe(2_000_000)

    const bouncePlan = planChequeStatusTransition(
      { ...cheque, status: 'cleared' },
      'bounced',
      [
        {
          id: 'pay-chq-1',
          patient_id: pat.id,
          amount: 2_000_000,
          payment_method: 'cheque',
          reference: `CHQ:${cheque.id}`,
          status: 'completed',
        },
      ]
    )
    expect(bouncePlan.allowed).toBe(true)
    expect(bouncePlan.paymentIdToCancel).toBe('pay-chq-1')

    // 5. Verify exact balance conservation & doctor share calculation
    const patTrts = await fetchTreatments(undefined, pat.id)
    const patPays = (await fetchPayments()).filter((p) => p.patient_id === pat.id)
    const patImplants = (await fetchImplantCases()).filter((ic) => ic.patient_id === pat.id)
    const bal = calcPatientBalance(patPays, patTrts, patImplants)
    // Total: 6M treatments + 10M implant = 16M; Paid: 4M card -> Balance = 12M
    expect(bal.totalCost).toBe(16_000_000)
    expect(bal.paid).toBe(4_000_000)
    expect(bal.balance).toBe(12_000_000)

    const shareReport = buildClinicDoctorSharesReport({
      doctors: [doctor],
      treatments: patTrts,
      labOrders: [lab],
      patients: [pat],
      expenses: [],
      implantCases: patImplants,
    })
    const docRow = shareReport.reports[0]
    // Net split 50% of (6M - 1M lab) = 2.5M treatment share + 3M negotiated implant surgery share
    expect(docRow.breakdown.finalDoctorShare).toBe(2_500_000)
    expect(docRow.implantShareTotal).toBe(3_000_000)
    expect(docRow.reconciliationDelta).toBe(0)

    // 6. Archive patient -> dashboard active patient count must drop to 0
    const beforeStats = await fetchDashboardStats()
    expect(beforeStats.patientCount).toBe(1)
    await updatePatient(pat.id, { is_active: false })
    const afterStats = await fetchDashboardStats()
    expect(afterStats.patientCount).toBe(0)
  })
})
