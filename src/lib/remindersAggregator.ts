/**
 * remindersAggregator.ts — Ultra-Advanced Clinical, Financial & Cheque Reminder Aggregator
 *
 * Implements ISO/IEC 25010 modular architecture:
 * Separates reminder generation, priority calculation, and status tracking
 * from UI rendering.
 */
import type { Cheque, Treatment, Payment } from '../types'
import { calcAllPatientBalances } from './finance'
import {
  calculateDoctorShare,
  type DoctorShareConfig,
  type ShareLabOrder,
  type ShareTreatment,
} from './doctorShare'
import {
  buildDoctorSettlementSummary,
  type DoctorPeriodCloseRecord,
  type DoctorSettlementEntry,
} from './doctorSettlementLedger'

/**
 * Converts Latin digits to Persian digits natively
 */
export function toPersianDigits(s: string | number): string {
  const str = String(s)
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
  return str.replace(/[0-9]/g, (w) => persianDigits[+w])
}

/**
 * Formats numeric amounts into Persian currency string with commas
 */
export function formatCurrency(amount?: number | null): string {
  if (amount == null) return '۰'
  return toPersianDigits(Math.round(amount).toLocaleString('en-US'))
}

/**
 * Converts ISO/Gregorian date string to Jalali string via standard Intl API
 */
const formattedDueDates = new Map<string, string>()
export function toJalaliString(dateStr?: string | null): string {
  if (!dateStr) return ''
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return String(dateStr)
    // The offset keeps cached output valid if the user's time zone changes.
    const key = `${d.getTime()}|${d.getTimezoneOffset()}`
    const cached = formattedDueDates.get(key)
    if (cached !== undefined) return cached
    const formatted = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d)
    if (formattedDueDates.size >= 512) {
      const oldest = formattedDueDates.keys().next().value
      if (oldest !== undefined) formattedDueDates.delete(oldest)
    }
    formattedDueDates.set(key, formatted)
    return formatted
  } catch {
    return String(dateStr)
  }
}

export type ReminderLedgerScope =
  | 'clinic_receivables'
  | 'doctor_settlement'
  | 'clinical_care'
  | 'clinic_operations'

export interface AggregatedReminder {
  id: string
  category:
    | 'cheque'
    | 'installment'
    | 'doctor_settlement'
    | 'lab'
    | 'implant'
    | 'manual'
    | 'appointment'
    | 'personal'
    | 'post_op'
    | 'suture'
    | 'hygiene'
  ledgerScope?: ReminderLedgerScope
  traceId?: string
  title: string
  patientName: string
  patientId?: string
  dueDate: string
  amount?: number
  daysLeft: number
  actionPath?: string
  actionNeeded?: string
  smsTemplate?: string
  priority?: number
  reminderSentAt?: string | null
}

export function computeDaysLeft(dateStr: string, todayStr: string): number {
  const a = Date.parse(`${String(dateStr).slice(0, 10)}T00:00:00Z`)
  const b = Date.parse(`${String(todayStr).slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0
  return Math.round((a - b) / 86400000)
}

/**
 * Generates all cheque reminders:
 * - Bounced cheques (🚨 Priority 1 Urgent)
 * - Transferred/Spent cheques (Priority 2/5 Counterparty follow-up)
 * - Guarantee release prompts upon 100% plan settlement (Priority 1)
 * - Held guarantee cheques
 * - Pending portfolio cheques
 */
export function aggregateChequeReminders(
  cheques: Cheque[],
  treatments: Treatment[],
  payments: Array<{ patient_id?: string; amount?: number; status?: string; implant_case_id?: string | null }>,
  installments: Array<{ patient_id?: string; status?: string }>,
  patientNameFn: (id: string | null | undefined) => string,
  today: string,
  implantCases: Array<{ patient_id: string; total_cost: number | null; paid_amount: number | null }> = []
): AggregatedReminder[] {
  const list: AggregatedReminder[] = []
  // Guarantees use the same actual-receipts ledger as the patient balance.
  // Build it once, instead of filtering every table again for every cheque.
  const balances = calcAllPatientBalances(payments as Payment[], treatments, implantCases).byPatient
  const patientsWithActiveInstallments = new Set(
    installments.filter((i) => i.status === 'pending' || i.status === 'overdue').map((i) => i.patient_id)
  )

  for (const c of cheques) {
    const dl = computeDaysLeft(c.due_date, today)
    const pName = patientNameFn(c.patient_id)

    // 1. Bounced Cheque (Priority 1)
    if (c.status === 'bounced') {
      list.push({
        id: `cheque-bounced-${c.id}`,
        category: 'cheque',
        ledgerScope: 'clinic_receivables',
        traceId: `MD-REM-CHQ-BOUNCED-${c.id}`,
        title: `🚨 چک برگشت‌خورده — شماره ${c.cheque_number || 'بدون شماره'} (${c.bank_name || 'بانک'})`,
        patientName: pName,
        patientId: c.patient_id || undefined,
        dueDate: c.due_date,
        amount: c.amount,
        daysLeft: dl,
        priority: 1,
        actionPath: '/billing',
        actionNeeded: 'اقدام فوری وصول و پیگیری چک برگشتی (دفتر مطالبات مطب — مستقل از سهم پزشک)',
        smsTemplate: `${pName} گرامی، پیرو اعلام عدم وصول چک شماره ${c.cheque_number || ''} عهده بانک ${c.bank_name || ''}، خواهشمند است جهت تعیین تکلیف و پرداخت در اسرع وقت با کلینیک مینادنت تماس حاصل فرمایید.`,
      })
      continue
    }

    // 2. Transferred / Spent Cheque (Priority 2 or 5)
    if (c.status === 'transferred') {
      const recipientTypeLabel =
        {
          laboratory: 'لابراتوار',
          doctor: 'پزشک',
          supplier: 'تامین‌کننده',
          expense: 'هزینه کلینیک',
          other: 'طرف حساب',
        }[c.transferred_to_type || 'other'] || 'طرف حساب'

      list.push({
        id: `cheque-transferred-${c.id}`,
        category: 'cheque',
        ledgerScope: 'clinic_receivables',
        traceId: `MD-REM-CHQ-TRANSFERRED-${c.id}`,
        title: `چک خرج‌شده به ${c.transferred_to_name || 'طرف حساب'} (${recipientTypeLabel}) — پیگیری وصول`,
        patientName: pName,
        patientId: c.patient_id || undefined,
        dueDate: c.due_date,
        amount: c.amount,
        daysLeft: dl,
        priority: dl <= 3 ? 2 : 5,
        actionPath: '/billing',
        actionNeeded: 'پیگیری وصول چک واگذار شده به غیر (دفتر مطالبات مطب — مستقل از کارکرد پزشک)',
        smsTemplate: `${pName} گرامی، یادآوری سررسید چک واگذار شده به شماره ${c.cheque_number || ''} به مبلغ ${formatCurrency(c.amount)} تومان در تاریخ ${toJalaliString(c.due_date)}. کلینیک مینادنت`,
      })
      continue
    }

    // 3. Guarantee Cheques
    if (c.purpose === 'guarantee') {
      if (c.guarantee_status === 'returned') continue

      const balance = balances.get(c.patient_id)
      const isSettled =
        !!balance && balance.totalCost > 0 && balance.balance <= 0 && !patientsWithActiveInstallments.has(c.patient_id)

      if (isSettled) {
        list.push({
          id: `cheque-guarantee-return-${c.id}`,
          category: 'cheque',
          ledgerScope: 'clinic_receivables',
          traceId: `MD-REM-GUA-RETURN-${c.id}`,
          title: `🎯 استرداد چک ضمانت — تسویه کامل درمان بیمار (چک: ${c.cheque_number || 'امانی'})`,
          patientName: pName,
          patientId: c.patient_id || undefined,
          dueDate: today,
          amount: c.amount,
          daysLeft: 0,
          priority: 1,
          actionPath: c.patient_id ? `/patients/${c.patient_id}` : '/billing',
          actionNeeded: 'ثبت عودت لاشه چک ضمانت به بیمار (سند امانی مطب)',
          smsTemplate: `${pName} گرامی، با توجه به تسویه کامل هزینه‌های درمانی در کلینیک دندانپزشکی مینادنت، اصل چک ضمانت شما به شماره ${c.cheque_number || ''} آماده تحویل می‌باشد. لطفاً جهت دریافت لاشه چک مراجعه فرمایید.`,
        })
        continue
      } else if (dl <= 7) {
        list.push({
          id: `cheque-guarantee-held-${c.id}`,
          category: 'cheque',
          ledgerScope: 'clinic_receivables',
          traceId: `MD-REM-GUA-HELD-${c.id}`,
          title: c.cheque_number
            ? `چک ضمانت نزد صندوق (امانی — شماره ${c.cheque_number})`
            : 'چک ضمانت نزد صندوق (امانی)',
          patientName: pName,
          patientId: c.patient_id || undefined,
          dueDate: c.due_date,
          amount: c.amount,
          daysLeft: dl,
          priority: 5,
          actionPath: c.patient_id ? `/patients/${c.patient_id}` : '/billing',
          actionNeeded: 'بررسی وضعیت اقساط و امانت چک (سند امانی مطب)',
        })
      }
      continue
    }

    // 4. Pending Cheques (Treatment/Ordinary)
    if (c.status === 'pending') {
      list.push({
        id: `cheque-${c.id}`,
        category: 'cheque',
        ledgerScope: 'clinic_receivables',
        traceId: `MD-REM-CHQ-DUE-${c.id}`,
        title: c.cheque_number
          ? `سررسید چک دریافتی — شماره ${c.cheque_number} (${c.bank_name || 'بانک'})`
          : `سررسید چک دریافتی (${c.bank_name || 'بانک'})`,
        patientName: pName,
        patientId: c.patient_id || undefined,
        dueDate: c.due_date,
        amount: c.amount,
        daysLeft: dl,
        priority: dl <= 0 ? 2 : dl <= 3 ? 3 : 5,
        actionPath: '/billing',
        actionNeeded: 'اقدام به وصول یا خرج چک (دفتر مطالبات مطب — مستقل از سهم پزشک)',
        smsTemplate: `${pName} گرامی، یادآوری سررسید چک دریافتی به شماره ${c.cheque_number || ''} به مبلغ ${formatCurrency(c.amount)} تومان در تاریخ ${toJalaliString(c.due_date)}. کلینیک مینادنت`,
      })
    }
  }

  return list
}

/**
 * Generates installment reminders with exact delay calculation for overdue installments
 */
export function aggregateInstallmentReminders(
  installments: Array<{
    id: string
    installment_number: number
    patient_id?: string
    due_date: string
    amount: number
    status?: string
  }>,
  patientNameFn: (id: string | null | undefined) => string,
  today: string
): AggregatedReminder[] {
  const list: AggregatedReminder[] = []

  for (const inst of installments) {
    if (inst.status !== 'pending' && inst.status !== 'overdue') continue
    const dl = computeDaysLeft(inst.due_date, today)
    const pName = patientNameFn(inst.patient_id)
    const isOverdue = dl < 0 || inst.status === 'overdue'

    list.push({
      id: `inst-${inst.id}`,
      category: 'installment',
      ledgerScope: 'clinic_receivables',
      traceId: `MD-REM-INST-${inst.id}`,
      title: isOverdue
        ? `قسط شماره ${toPersianDigits(inst.installment_number)} — ${toPersianDigits(Math.abs(dl))} روز تاخیر در پرداخت`
        : dl === 0
          ? `سررسید قسط درمانی شماره ${toPersianDigits(inst.installment_number)} (سررسید امروز)`
          : `سررسید قسط درمانی شماره ${toPersianDigits(inst.installment_number)} (${toPersianDigits(dl)} روز دیگر)`,
      patientName: pName,
      patientId: inst.patient_id || undefined,
      dueDate: inst.due_date,
      amount: inst.amount,
      daysLeft: dl,
      priority: isOverdue || dl === 0 ? 2 : dl <= 3 ? 3 : 5,
      actionPath: inst.patient_id ? `/patients/${inst.patient_id}` : '/billing',
      actionNeeded: 'ثبت و دریافت قسط بیمار (دفتر مطالبات مطب — مستقل از کارکرد پزشک)',
      smsTemplate: isOverdue
        ? `${pName} گرامی، سررسید قسط درمانی شماره ${toPersianDigits(inst.installment_number)} به مبلغ ${formatCurrency(inst.amount)} تومان در تاریخ ${toJalaliString(inst.due_date)} بوده است (${toPersianDigits(Math.abs(dl))} روز تاخیر). خواهشمند است جهت تسویه اقدام فرمایید. کلینیک مینادنت`
        : dl === 0
          ? `${pName} گرامی، امروز موعد پرداخت قسط درمانی شماره ${toPersianDigits(inst.installment_number)} شما به مبلغ ${formatCurrency(inst.amount)} تومان می‌باشد. لطفاً جهت پرداخت اقدام فرمایید. کلینیک مینادنت`
          : `${pName} گرامی، یادآوری سررسید قسط درمانی شماره ${toPersianDigits(inst.installment_number)} به مبلغ ${formatCurrency(inst.amount)} تومان در تاریخ ${toJalaliString(inst.due_date)}. کلینیک مینادنت`,
    })
  }

  return list
}

/**
 * Generates appointment reminders:
 * - Missed / No-Show within the past 7 days (Priority 3)
 * - Upcoming appointments (Today = 2, Tomorrow = 3, within 14 days = 6)
 */
export function aggregateAppointmentReminders(
  appointments: Array<{ id: string; patient_id?: string; date: string; start_time?: string; status?: string }>,
  patientNameFn: (id: string | null | undefined) => string,
  today: string
): AggregatedReminder[] {
  const list: AggregatedReminder[] = []

  for (const a of appointments) {
    if (a.status === 'cancelled') continue
    const dl = computeDaysLeft(a.date, today)
    const pName = patientNameFn(a.patient_id)

    // No-Show or missed within the past week
    if (a.status === 'no_show' || ((a.status === 'scheduled' || a.status === 'confirmed') && a.date < today)) {
      list.push({
        id: `appt-noshow-${a.id}`,
        category: 'appointment',
        title: `پیگیری عدم حضور در نوبت (No-Show)`,
        patientName: pName,
        patientId: a.patient_id || undefined,
        dueDate: a.date,
        daysLeft: dl,
        priority: 3,
        actionPath: '/appointments',
        actionNeeded: 'هماهنگی و تعیین مجدد نوبت بیمار',
        smsTemplate: `${pName} گرامی، نوبت ویزیت شما در تاریخ ${toJalaliString(a.date)} در کلینیک مینادنت انجام نشد. جهت هماهنگی و تعیین نوبت جایگزین، لطفاً با کلینیک تماس حاصل فرمایید.`,
      })
      continue
    }

    // Upcoming appointments
    if (a.date >= today && a.status !== 'completed') {
      if (dl > 14) continue
      const apptTitle =
        dl === 0
          ? `نوبت امروز ساعت ${toPersianDigits(a.start_time || '')}`
          : dl === 1
            ? `نوبت فردا ساعت ${a.start_time || ''}`
            : `نوبت ویزیت (${toPersianDigits(dl)} روز دیگر) ساعت ${a.start_time || ''}`

      list.push({
        id: `appt-${a.id}`,
        category: 'appointment',
        title: apptTitle,
        patientName: pName,
        patientId: a.patient_id || undefined,
        dueDate: a.date,
        daysLeft: dl,
        priority: dl === 0 ? 2 : dl === 1 ? 3 : 6,
        actionPath: '/appointments',
        actionNeeded: 'مشاهده تقویم نوبت‌ها',
        smsTemplate: `${pName} گرامی، نوبت دندانپزشکی شما در کلینیک مینادنت برای تاریخ ${toJalaliString(a.date)} ساعت ${a.start_time || ''} هماهنگ شده است. لطفاً ۱۰ دقیقه قبل از ساعت مقرر در کلینیک حضور داشته باشید.`,
      })
    }
  }

  return list
}

/**
 * Generates independent Doctor Work & Settlement reminders (`ledgerScope: 'doctor_settlement'`).
 *
 * CRITICAL CLINIC RULE (2026-10-31 & 2026-11-05):
 * Doctor share is calculated strictly from completed treatments (`status === 'completed'`)
 * and the doctor's agreed contract formula (after lab & implant part deductions).
 * It has ZERO dependence on patient cash payments, installments, payment cheques, or guarantees.
 */
export function aggregateDoctorSettlementReminders(params: {
  doctors: Array<DoctorShareConfig & { is_active?: boolean }>
  treatments: ShareTreatment[]
  labOrders: ShareLabOrder[]
  settlementEntries: DoctorSettlementEntry[]
  closedPeriods?: DoctorPeriodCloseRecord[]
  periodKey: string
  periodStart: string
  periodEnd: string
  today: string
}): AggregatedReminder[] {
  const {
    doctors,
    treatments,
    labOrders,
    settlementEntries,
    closedPeriods = [],
    periodKey,
    periodStart,
    periodEnd,
    today,
  } = params
  const list: AggregatedReminder[] = []
  const dl = computeDaysLeft(periodEnd, today)
  const cleanPeriod = periodKey.replace(/[^0-9]/g, '')
  const period = { start: periodStart, end: periodEnd }

  for (const doc of doctors) {
    if (doc.is_active === false) continue
    const shareResult = calculateDoctorShare(doc, treatments, labOrders, period)
    const completedCount = treatments.filter(
      (t) => t.doctor_id === doc.doctorId && t.status === 'completed'
    ).length
    const settlementSummary = buildDoctorSettlementSummary({
      doctorId: doc.doctorId,
      period,
      earnedShare: shareResult.finalDoctorShare,
      entries: settlementEntries,
      closedPeriods,
    })

    if (settlementSummary.unpaidBalance > 0 && !settlementSummary.isPeriodClosed) {
      list.push({
        id: `doc-settle-${doc.doctorId}-${cleanPeriod}`,
        category: 'doctor_settlement',
        ledgerScope: 'doctor_settlement',
        traceId: `MD-REM-DOC-SETTLE-${doc.doctorId}-${cleanPeriod}`,
        title: `تسویه کارکرد پزشک (${doc.doctorName}) — دوره ${toPersianDigits(periodKey)} (${toPersianDigits(completedCount)} درمان تکمیل‌شده)`,
        patientName: `پزشک: ${doc.doctorName}`,
        dueDate: periodEnd,
        amount: settlementSummary.unpaidBalance,
        daysLeft: dl,
        priority: dl <= 0 ? 2 : dl <= 5 ? 3 : 4,
        actionPath: '/staff',
        actionNeeded:
          'دفتر مستقل تسویه پزشک با مدیر — محاسبه از کارکرد درمان تکمیل‌شده (کاملاً جدا و مستقل از نقد، قسط یا چک بیمار)',
      })
    }
  }

  return list
}

/**
 * Partitions aggregated reminders into strictly isolated ledgers so that
 * Clinic Patient Receivables (`clinic_receivables`) and Doctor Work Settlements (`doctor_settlement`)
 * can never be mixed in UI summaries, badges, or financial follow-ups.
 */
export function separateRemindersByLedger<T extends AggregatedReminder>(items: T[]) {
  const clinicReceivables: T[] = []
  const doctorSettlements: T[] = []
  const clinicalAndOperations: T[] = []

  for (const item of items) {
    const scope =
      item.ledgerScope ??
      (item.category === 'cheque' || item.category === 'installment'
        ? 'clinic_receivables'
        : item.category === 'doctor_settlement'
          ? 'doctor_settlement'
          : 'clinical_care')

    if (scope === 'clinic_receivables') {
      clinicReceivables.push(item)
    } else if (scope === 'doctor_settlement') {
      doctorSettlements.push(item)
    } else {
      clinicalAndOperations.push(item)
    }
  }

  return {
    clinicReceivables,
    doctorSettlements,
    clinicalAndOperations,
    clinicReceivablesTotal: clinicReceivables.reduce((sum, r) => sum + (r.amount || 0), 0),
    doctorSettlementsTotal: doctorSettlements.reduce((sum, r) => sum + (r.amount || 0), 0),
  }
}

/**
 * Sorts reminders deterministically by urgency priority ascending (1 = highest urgency), then daysLeft ascending
 */
export function sortAggregatedReminders<T extends AggregatedReminder>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const pA = a.priority ?? 5
    const pB = b.priority ?? 5
    if (pA !== pB) return pA - pB
    return a.daysLeft - b.daysLeft
  })
}
