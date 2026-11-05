// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { db } from './db'
import { setActivePrincipal } from './tenantSession'
import * as auditLogModule from './auditLog'
import {
  createPatient,
  createAppointment,
  updateAppointment,
  createEncounter,
  createTreatment,
  createLabOrder,
  createImplantCase,
  createPayment,
  createCheque,
  createExpense,
  createDoctor,
} from './api'
import { calcAllPatientBalances } from './finance'
import { calculateDoctorShare, buildDoctorShareConfigFromRecord, type ShareTreatment } from './doctorShare'
import { buildDoctorSettlementSummary, type DoctorSettlementEntry } from './doctorSettlementLedger'
import { planChequeStatusTransition, separateCashAndEndorsementFlows } from './chequeValidation'
import {
  aggregateChequeReminders,
  aggregateInstallmentReminders,
  aggregateDoctorSettlementReminders,
  separateRemindersByLedger,
} from './remindersAggregator'
import { currentDoctorWorkMonth } from './doctorWorkPeriod'
import Reports from '../pages/Reports'

const TEST_CLINIC_ID = '11111111-2222-4333-8444-555555555555'

describe('Phase 8 — Full 8-Step Clinical Workflow E2E Loop & Dual-Ledger Executive Reports (MD-REPORTS-E2E-LOOP-08)', () => {
  beforeEach(async () => {
    ;(globalThis as any).ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    vi.spyOn(auditLogModule, 'logAudit').mockResolvedValue(undefined)
    setActivePrincipal({
      id: 'usr-owner-loop8',
      clinic_id: TEST_CLINIC_ID,
      role: 'owner',
    })
    await Promise.all(db.tables.map((t) => t.clear()))
  })

  it('[MD-E2E-CLINICAL-JOURNEY-001] executes the complete 8-step patient journey (Admission -> Appointment -> Cancel/Retry -> Encounter -> Treatment -> Lab -> Implant -> Dual-Ledger Finance & Reminders) with zero cross-contamination', async () => {
    const period = currentDoctorWorkMonth()
    const todayIso = period.start

    // Setup Doctor (Dr. Mina: 50% share after implant part & lab cost deduction)
    const drMina = await createDoctor({
      id: 'doc-mina-e2e-08',
      name: 'دکتر مینا رضایی',
      specialty: 'جراحی و ایمپلنت',
      share_type: 'net_split',
      share_percentage: 50,
      is_active: true,
    } as any)

    // Step 1: Patient Admission (پذیرش بیمار)
    const patient = await createPatient({
      first_name: 'کیوان',
      last_name: 'شمسایی',
      phone: '09125558899',
      national_id: '0079096045',
      allergies: 'پنی‌سیلین',
      medical_conditions: 'فشار خون',
    })
    expect(patient.id).toBeTruthy()

    // Step 2: Appointment -> Cancel -> Retry/Reschedule (نوبت‌دهی + لغو و تلاش مجدد بدون رکورد تکراری مخرب)
    const initialAppt = await createAppointment({
      patient_id: patient.id,
      doctor_id: drMina.id,
      date: todayIso,
      start_time: '10:00',
      end_time: '11:00',
      type: 'implant',
      status: 'scheduled',
    } as any)
    const cancelledAppt = await updateAppointment(initialAppt.id, { status: 'cancelled' })
    expect(cancelledAppt.status).toBe('cancelled')

    const activeAppt = await createAppointment({
      patient_id: patient.id,
      doctor_id: drMina.id,
      date: todayIso,
      start_time: '11:30',
      end_time: '12:30',
      type: 'implant',
      status: 'completed',
    } as any)
    expect(activeAppt.status).toBe('completed')

    // Step 3: Clinical Encounter (تشکیل ویزیت بالینی)
    const encounter = await createEncounter({
      patient_id: patient.id,
      doctor_id: drMina.id,
      encounter_date: todayIso,
      chief_complaint: 'کاشت ایمپلنت دندان ۶ پایین راست',
      status: 'completed',
    } as any)
    expect(encounter.id).toBeTruthy()

    // Step 4: Completed Implant Treatments (ثبت قطعه ایمپلنت ۶ میلیون + جراحی ایمپلنت ۲۴ میلیون = کل ۳۰ میلیون)
    // Net Distributable: 30,000,000 - 6,000,000 (part) - 4,000,000 (lab) = 20,000,000 -> Dr. Mina 50% = 10,000,000
    await createTreatment({
      patient_id: patient.id,
      encounter_id: encounter.id,
      doctor_id: drMina.id,
      procedure_name: 'قطعه فیکسچر ایمپلنت اشترومن دندان ۴۶',
      procedure_category: 'implant',
      tooth_number: '46',
      is_implant_part: true,
      status: 'completed',
      completed_at: todayIso,
      unit_price: 6_000_000,
      total_price: 6_000_000,
    } as any)

    const surgTreatment = await createTreatment({
      patient_id: patient.id,
      encounter_id: encounter.id,
      doctor_id: drMina.id,
      procedure_name: 'جراحی و روکش ایمپلنت کامل دندان ۴۶',
      procedure_category: 'implant',
      tooth_number: '46',
      is_implant_surgery: true,
      status: 'completed',
      completed_at: todayIso,
      unit_price: 24_000_000,
      total_price: 24_000_000,
    } as any)
    expect(surgTreatment.status).toBe('completed')

    // Step 5: Lab Order (ثبت سفارش لابراتوار ۴ میلیون تومان)
    const labOrder = await createLabOrder({
      patient_id: patient.id,
      doctor_id: drMina.id,
      lab_name: 'لابراتوار تخصصی دیجیتال پارس',
      prosthesis_type: 'روکش زیرکونیا ایمپلنت',
      tooth_numbers: '46',
      shade: 'A2',
      cost: 4_000_000,
      status: 'in_lab',
      sent_date: todayIso,
      due_date: period.end,
    } as any)
    expect(labOrder.cost).toBe(4_000_000)

    // Step 6: Implant Case Registry (ثبت شناسنامه ایمپلنت بدون دوباره‌شماری مالی چون درمان ایمپلنت ثبت شده)
    const implantCase = await createImplantCase({
      patient_id: patient.id,
      doctor_id: drMina.id,
      tooth_number: '46',
      brand: 'Straumann',
      diameter: '4.1',
      length: '10',
      surgery_date: todayIso,
      stage: 'surgery_done',
      total_fee: 30_000_000,
    } as any)
    expect(implantCase.brand).toBe('Straumann')

    // Step 7: Patient Payments (POS + Sayad Cheque Endorsement + Custodial Guarantee Cheque + Installment)
    await createPayment({
      patient_id: patient.id,
      encounter_id: encounter.id,
      amount: 10_000_000,
      payment_method: 'pos',
      payment_date: todayIso,
      status: 'completed',
    })

    const tradeCheque = await createCheque({
      patient_id: patient.id,
      cheque_type: 'received',
      purpose: 'payment',
      sayad_id: '1234567890123456',
      serial_number: 'CHQ-E2E-08',
      cheque_number: 'CHQ-E2E-08',
      bank_name: 'ملت',
      amount: 10_000_000,
      issue_date: todayIso,
      due_date: todayIso,
      status: 'pending',
    } as any)

    // Endorse the trade cheque to lab supplier (creates 1 non-cash endorsement credit)
    const endorsePlan = planChequeStatusTransition(
      tradeCheque as any,
      'transferred',
      await db.payments.toArray(),
      {
        transferred_to_name: 'لابراتوار دیجیتال پارس',
        transferred_to_type: 'laboratory',
        transferred_date: todayIso,
      }
    )
    expect(endorsePlan.allowed).toBe(true)
    if (endorsePlan.creditPaymentToCreate) {
      await createPayment(endorsePlan.creditPaymentToCreate as any)
    }

    // Custodial guarantee cheque for remaining installment (must NEVER reduce balance or be endorsed)
    const guaranteeCheque = await createCheque({
      patient_id: patient.id,
      cheque_type: 'guarantee',
      purpose: 'guarantee',
      sayad_id: '9999888877776666',
      serial_number: 'CHQ-GUAR-08',
      cheque_number: 'CHQ-GUAR-08',
      bank_name: 'ملی',
      amount: 10_000_000,
      issue_date: todayIso,
      due_date: period.end,
      status: 'pending',
    } as any)
    const guaranteeEndorseAttempt = planChequeStatusTransition(
      guaranteeCheque as any,
      'transferred',
      await db.payments.toArray(),
      {
        transferred_to_name: 'شخص ثالث',
        transferred_to_type: 'supplier',
        transferred_date: todayIso,
      }
    )
    expect(guaranteeEndorseAttempt.allowed).toBe(false)

    // Overdue installment for the remaining 10,000,000
    const installmentRow = {
      id: 'inst-e2e-08-1',
      clinic_id: TEST_CLINIC_ID,
      patient_id: patient.id,
      installment_number: 1,
      amount: 10_000_000,
      due_date: todayIso,
      status: 'overdue',
    }
    await db.installments.put(installmentRow as any)

    // Step 8: Verify Dual-Ledger Independence + Reminders Traceability
    const allTreatments = await db.treatments.toArray()
    const allPayments = await db.payments.toArray()
    const allImplantCases = await db.implant_cases.toArray()
    const allLabOrders = await db.lab_orders.toArray()

    // Clinic Patient Receivables Ledger:
    // Total billed = 30,000,000 (no double-counting of implantCase since implant treatment exists).
    // Paid = 10,000,000 (POS) + 10,000,000 (Endorsed trade cheque credit) = 20,000,000.
    // Remaining balance = 10,000,000 (Guarantee cheque did NOT reduce debt).
    const { byPatient } = calcAllPatientBalances(allPayments, allTreatments, allImplantCases)
    const patBalance = byPatient.get(patient.id)!
    expect(patBalance.totalCost).toBe(30_000_000)
    expect(patBalance.paid).toBe(20_000_000)
    expect(patBalance.balance).toBe(10_000_000)

    // Doctor Work & Settlement Ledger:
    // Earned share = 50% of (30,000,000 - 6,000,000 - 4,000,000) = 10,000,000 regardless of patient debt or cheque status
    const minaConfig = buildDoctorShareConfigFromRecord(drMina)
    const minaShare = calculateDoctorShare(
      minaConfig,
      allTreatments as unknown as ShareTreatment[],
      allLabOrders as any,
      period
    )
    expect(minaShare.finalDoctorShare).toBe(10_000_000)

    // Pay 4,000,000 partial settlement to Dr. Mina
    await createExpense({
      doctor_id: drMina.id,
      category: 'سهم پزشک',
      amount: 4_000_000,
      date: todayIso,
      description: `تسویه سهم پزشک — ${drMina.name}`,
    } as any)

    const allExpenses = await db.expenses.toArray()
    const settlementEntries: DoctorSettlementEntry[] = allExpenses.map((e: any) => ({
      id: e.id,
      clinic_id: e.clinic_id || '',
      doctor_id: drMina.id,
      period_start: period.start,
      period_end: period.end,
      entry_type: 'payout',
      amount: Number(e.amount),
      payment_date: e.date,
      status: 'completed',
    }))

    const settlementSummary = buildDoctorSettlementSummary({
      doctorId: drMina.id,
      period,
      earnedShare: minaShare.finalDoctorShare,
      entries: settlementEntries,
    })
    expect(settlementSummary.earnedShare).toBe(10_000_000)
    expect(settlementSummary.paidAmount).toBe(4_000_000)
    expect(settlementSummary.unpaidBalance).toBe(6_000_000)

    // Verify Dual-Ledger Reminders do not mix
    const chqRems = aggregateChequeReminders(
      [tradeCheque],
      allTreatments,
      allPayments,
      [installmentRow as any],
      () => 'کیوان شمسایی',
      todayIso
    )
    const instRems = aggregateInstallmentReminders([installmentRow as any], () => 'کیوان شمسایی', todayIso)
    const docRems = aggregateDoctorSettlementReminders({
      doctors: [{ ...minaConfig, is_active: true }],
      treatments: allTreatments as unknown as ShareTreatment[],
      labOrders: allLabOrders as any,
      settlementEntries,
      periodKey: `${period.start}..${period.end}`,
      periodStart: period.start,
      periodEnd: period.end,
      today: todayIso,
    })
    const separated = separateRemindersByLedger([...chqRems, ...instRems, ...docRems])
    expect(separated.clinicReceivablesTotal).toBe(20_000_000) // 10M cheque + 10M installment
    expect(separated.doctorSettlementsTotal).toBe(6_000_000) // 6M unpaid doctor share
  })

  it('[MD-REPORTS-DUAL-LEDGER-UI-002] renders the Dual-Ledger Executive Summary Banner in Reports.tsx separating Cash/Bank, Non-Cash Endorsements, Operating Expenses, and Doctor Settlement Ledger', async () => {
    const period = currentDoctorWorkMonth()
    const todayIso = period.start

    const doc = await createDoctor({
      id: 'doc-rep-08',
      name: 'دکتر مهدی رضایی',
      specialty: 'جراحی و پروتز',
      share_type: 'percentage',
      share_percentage: 100,
      is_active: true,
    } as any)

    const pat = await createPatient({
      first_name: 'سارا',
      last_name: 'موسوی',
      phone: '09127774411',
    })

    // Completed treatment: 18,000,000 -> Dr. Mehdi 100% = 18,000,000
    await createTreatment({
      patient_id: pat.id,
      doctor_id: doc.id,
      procedure_name: 'روکش زیرکونیا',
      procedure_category: 'prosthetics',
      status: 'completed',
      completed_at: todayIso,
      unit_price: 18_000_000,
      total_price: 18_000_000,
    } as any)

    // 1. Cash/POS payment: 12,000,000
    await createPayment({
      patient_id: pat.id,
      amount: 12_000_000,
      payment_method: 'pos',
      payment_date: todayIso,
      status: 'completed',
    })

    // 2. Non-cash cheque endorsement credit: 5,000,000
    await createPayment({
      patient_id: pat.id,
      amount: 5_000_000,
      payment_method: 'cheque_endorsement' as any,
      reference: 'CHQ:END:rep-chq-1',
      payment_date: todayIso,
      status: 'completed',
    })

    // 3. Clinic operating expense: 3,000,000
    await createExpense({
      title: 'خرید مواد قالب‌گیری',
      category: 'مواد مصرفی',
      amount: 3_000_000,
      date: todayIso,
    } as any)

    // 4. Doctor settlement payout expense: 8,000,000
    await createExpense({
      doctor_id: doc.id,
      title: `تسویه سهم پزشک — ${doc.name}`,
      category: 'سهم پزشک',
      amount: 8_000_000,
      date: todayIso,
      description: `[SETTLE:${doc.id}:${period.start}]`,
    } as any)

    const flowCheck = separateCashAndEndorsementFlows(await db.payments.toArray())
    expect(flowCheck.cashAndBankTotal).toBe(12_000_000)
    expect(flowCheck.nonCashEndorsementTotal).toBe(5_000_000)

    render(
      <MemoryRouter>
        <Reports />
      </MemoryRouter>
    )

    const summaryBanner = await waitFor(() => screen.getByTestId('reports-dual-ledger-summary'))
    expect(summaryBanner).toBeTruthy()
    expect(summaryBanner.textContent).toContain('MD-REP-CLINIC-LEDGER')
    expect(summaryBanner.textContent).toContain('MD-REP-DOCTOR-LEDGER')

    // Verify exact isolated figures in Persian digits:
    // Cash & Bank = ۱۲,۰۰۰,۰۰۰ | Non-cash endorsement = ۵,۰۰۰,۰۰۰ | Operating Expense = ۳,۰۰۰,۰۰۰
    // Doctor Earned = ۱۸,۰۰۰,۰۰۰ | Settled = ۸,۰۰۰,۰۰۰ | Unpaid = ۱۰,۰۰۰,۰۰۰
    expect(screen.getByTestId('reports-cash-bank-total').textContent).toContain('۱۲,۰۰۰,۰۰۰')
    expect(screen.getByTestId('reports-noncash-endorsement-total').textContent).toContain('۵,۰۰۰,۰۰۰')
    expect(screen.getByTestId('reports-clinic-operating-expenses').textContent).toContain('۳,۰۰۰,۰۰۰')
    expect(screen.getByTestId('reports-doctor-earned-total').textContent).toContain('۱۸,۰۰۰,۰۰۰')
    expect(screen.getByTestId('reports-doctor-settled-total').textContent).toContain('۸,۰۰۰,۰۰۰')
    expect(screen.getByTestId('reports-doctor-unpaid-total').textContent).toContain('۱۰,۰۰۰,۰۰۰')
  })
})
