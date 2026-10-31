import { doctorWorkDate, validateDoctorWorkPeriod, type DoctorWorkPeriod } from './doctorWorkPeriod'

/**
 * doctorShare.ts — محاسبه‌ی سهم پزشکان طبق قرارداد اجرایی مستر (Section 6)
 *
 * قوانین قفل‌شده کلینیک مینادنت:
 *  - فرمول سهم مهدی: کل کارکرد − کل هزینه لابراتوار
 *  - فرمول سهم مینا: (کل کارکرد − کل هزینه لابراتوار) ÷ ۲
 *  - استثنای ایمپلنت: فقط جراحی/کاشت در فرمول مینا؛ قطعات Fixture/Abutment برای مهدی
 *  - برای سایر پزشکان: بر اساس درصد توافقی (پیش‌فرض ۵۰٪) منهای هزینه لابراتوار
 */

export interface ShareTreatment {
  created_at?: string | null
  id: string
  doctor_id: string | null
  procedure_name?: string | null
  total_price: number | null
  patient_share?: number | null
  status: string
  /** هزینه یا ارزش قطعه ایمپلنت (فیکسچر، اباتمنت) که متعلق به کلینیک/مهدی است */
  is_implant_part?: boolean
  is_implant_surgery?: boolean
}

export interface ShareLabOrder {
  created_at?: string | null
  id: string
  doctor_id?: string | null
  treatment_id?: string | null
  cost: number | null
  status: string
}

export interface DoctorShareConfig {
  doctorId: string
  doctorName: string
  role?: 'mehdi' | 'mina' | 'doctor'
  commissionPercent?: number
}

export interface DoctorShareBreakdown {
  unpricedTreatmentCount: number
  undatedTreatmentCount: number
  undatedLabCount: number
  doctorId: string
  doctorName: string
  totalGrossWork: number
  implantPartsValue: number
  billableWork: number
  totalLabCost: number
  netBase: number
  commissionPercent: number
  finalDoctorShare: number
  clinicShare: number
}

export function hasAgreedTreatmentFee(treatment: Pick<ShareTreatment, 'total_price'>): boolean {
  return (
    typeof treatment.total_price === 'number' && Number.isFinite(treatment.total_price) && treatment.total_price >= 0
  )
}

export function calculateDoctorShare(
  config: DoctorShareConfig,
  treatments: ShareTreatment[],
  labOrders: ShareLabOrder[] = [],
  period?: DoctorWorkPeriod
): DoctorShareBreakdown {
  if (period) validateDoctorWorkPeriod(period)
  const inPeriod = (createdAt?: string | null) => {
    if (!period) return true
    const date = doctorWorkDate(createdAt)
    return date !== null && date >= period.start && date <= period.end
  }
  const undatedTreatmentCount = period
    ? treatments.filter(
        (t) => t.doctor_id === config.doctorId && t.status === 'completed' && !doctorWorkDate(t.created_at)
      ).length
    : 0
  const undatedLabCount = period
    ? labOrders.filter(
        (l) => l.doctor_id === config.doctorId && l.status !== 'cancelled' && !doctorWorkDate(l.created_at)
      ).length
    : 0
  const isDoctor = (t: ShareTreatment) => t.doctor_id === config.doctorId
  const earnedTreatments = treatments.filter((t) => isDoctor(t) && t.status === 'completed' && inPeriod(t.created_at))
  const unpricedTreatmentCount = earnedTreatments.filter((t) => !hasAgreedTreatmentFee(t)).length
  const billableTreatments = earnedTreatments.filter(hasAgreedTreatmentFee)

  let totalGrossWork = 0
  let implantPartsValue = 0

  for (const t of billableTreatments) {
    // Work is earned on the agreed service fee, not on the patient's copay
    // or on which payer eventually supplies the clinic's cash.
    const price = t.total_price || 0
    totalGrossWork += price
    if (t.is_implant_part) {
      implantPartsValue += price
    }
  }

  // هزینه لابراتوار مرتبط با این پزشک (کارهای لغوشده حساب نمی‌شوند)
  const activeLabs = labOrders.filter(
    (l) => l.doctor_id === config.doctorId && l.status !== 'cancelled' && inPeriod(l.created_at)
  )
  const totalLabCost = activeLabs.reduce((sum, l) => sum + (l.cost || 0), 0)

  let commissionPercent = config.commissionPercent ?? 50
  let billableWork = totalGrossWork

  if (config.role === 'mehdi') {
    commissionPercent = 100
    // کل کارکرد شامل قطعات و جراحی منهای هزینه لابراتوار
    const netBase = Math.max(0, totalGrossWork - totalLabCost)
    const finalDoctorShare = netBase
    return {
      unpricedTreatmentCount,
      undatedTreatmentCount,
      undatedLabCount,
      doctorId: config.doctorId,
      doctorName: config.doctorName,
      totalGrossWork,
      implantPartsValue,
      billableWork,
      totalLabCost,
      netBase,
      commissionPercent,
      finalDoctorShare,
      clinicShare: totalGrossWork - finalDoctorShare,
    }
  }

  if (config.role === 'mina') {
    commissionPercent = 50
    // استثنای ایمپلنت: قطعات (فیکسچر/اباتمنت) از مبنای محاسبه دکتر مینا کسر می‌شود
    billableWork = Math.max(0, totalGrossWork - implantPartsValue)
    const netBase = Math.max(0, billableWork - totalLabCost)
    const finalDoctorShare = Math.round(netBase / 2)
    return {
      unpricedTreatmentCount,
      undatedTreatmentCount,
      undatedLabCount,
      doctorId: config.doctorId,
      doctorName: config.doctorName,
      totalGrossWork,
      implantPartsValue,
      billableWork,
      totalLabCost,
      netBase,
      commissionPercent,
      finalDoctorShare,
      clinicShare: totalGrossWork - finalDoctorShare,
    }
  }

  // سایر پزشکان کلینیک
  billableWork = Math.max(0, totalGrossWork - implantPartsValue)
  const netBase = Math.max(0, billableWork - totalLabCost)
  const finalDoctorShare = Math.round((netBase * commissionPercent) / 100)

  return {
    unpricedTreatmentCount,
    undatedTreatmentCount,
    undatedLabCount,
    doctorId: config.doctorId,
    doctorName: config.doctorName,
    totalGrossWork,
    implantPartsValue,
    billableWork,
    totalLabCost,
    netBase,
    commissionPercent,
    finalDoctorShare,
    clinicShare: totalGrossWork - finalDoctorShare,
  }
}
