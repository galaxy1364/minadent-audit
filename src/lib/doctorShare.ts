import {
  doctorWorkDate,
  treatmentEarnedDate,
  validateDoctorWorkPeriod,
  type DoctorWorkPeriod,
} from './doctorWorkPeriod'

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
  completed_at?: string | null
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

export interface DoctorContractAgreement {
  effectiveFrom: string
  shareType?: 'net_split' | 'percentage' | 'fixed'
  commissionPercent?: number
  fixedAmount?: number
}

export interface DoctorShareConfig {
  doctorId: string
  doctorName: string
  role?: 'mehdi' | 'mina' | 'doctor'
  shareType?: 'net_split' | 'percentage' | 'fixed'
  commissionPercent?: number
  fixedAmount?: number
  agreements?: DoctorContractAgreement[]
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

export function parseAgreedTreatmentFee(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null
  }
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(/,/g, '')
    if (!cleaned) return null
    const parsed = Number(cleaned)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
  }
  return null
}

export function hasAgreedTreatmentFee(treatment: Pick<ShareTreatment, 'total_price'>): boolean {
  return parseAgreedTreatmentFee(treatment.total_price) !== null
}

/**
 * Resolves a canonical DoctorShareConfig from a Doctor database row (and optional Staff row),
 * preserving the locked clinic formulas for Dr. Mehdi (100% net_split) and Dr. Mina (50% net_split
 * minus implant parts & lab) while honoring explicit contract fields (`share_type`, `share_percentage`,
 * `fixed_salary`, `agreements`) for all associate doctors without hardcoding 50%.
 */
function normalizeDoctorNameForFormula(raw: string | null | undefined): string {
  return (raw || '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function buildDoctorShareConfigFromRecord(
  doc: {
    id: string
    name?: string | null
    share_type?: 'net_split' | 'percentage' | 'fixed' | string | null
    share_percentage?: number | null
    fixed_salary?: number | null
    agreements?: DoctorContractAgreement[] | null
  },
  staffOverride?: {
    share_type?: 'net_split' | 'percentage' | 'fixed' | string | null
    share_percentage?: number | null
    fixed_salary?: number | null
    agreements?: DoctorContractAgreement[] | null
  } | null
): DoctorShareConfig {
  const name = doc.name || 'پزشک'
  const normalizedName = normalizeDoctorNameForFormula(name)
  const isMehdi = normalizedName.includes('مهدی')
  const isMina = normalizedName.includes('مینا')
  const rawShareType = (staffOverride?.share_type ?? doc.share_type) as
    | 'net_split'
    | 'percentage'
    | 'fixed'
    | undefined
  const rawPct = staffOverride?.share_percentage ?? doc.share_percentage
  const rawFixed = staffOverride?.fixed_salary ?? doc.fixed_salary
  const agreements = staffOverride?.agreements ?? doc.agreements ?? undefined

  const hasExplicitPct = typeof rawPct === 'number' && Number.isFinite(rawPct)
  const hasExplicitFixed = typeof rawFixed === 'number' && Number.isFinite(rawFixed) && rawFixed >= 0
  const hasExplicitShareType =
    rawShareType === 'percentage' || rawShareType === 'fixed' || rawShareType === 'net_split'

  const role: 'mehdi' | 'mina' | 'doctor' = isMehdi ? 'mehdi' : isMina ? 'mina' : 'doctor'
  const shareType: 'net_split' | 'percentage' | 'fixed' = hasExplicitShareType ? rawShareType : 'net_split'

  const clampedPct = hasExplicitPct ? Math.max(0, Math.min(100, rawPct)) : null
  const commissionPercent =
    role === 'mehdi'
      ? clampedPct ?? 100
      : clampedPct ?? 50

  const fixedAmount = hasExplicitFixed ? rawFixed : 0

  return {
    doctorId: doc.id,
    doctorName: name,
    role,
    shareType,
    commissionPercent,
    fixedAmount,
    ...(agreements && agreements.length > 0 ? { agreements } : {}),
  }
}

function resolveAgreementForDate(
  config: DoctorShareConfig,
  earnedDate: string | null
): { shareType: 'net_split' | 'percentage' | 'fixed'; commissionPercent: number; fixedAmount: number } {
  const defaultShareType = config.shareType ?? 'net_split'
  const defaultPct = config.commissionPercent ?? 50
  const defaultFixed = config.fixedAmount ?? 0

  if (!config.agreements || config.agreements.length === 0 || !earnedDate) {
    return { shareType: defaultShareType, commissionPercent: defaultPct, fixedAmount: defaultFixed }
  }

  const sorted = [...config.agreements].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
  let active = sorted[0]
  for (const ag of sorted) {
    if (ag.effectiveFrom <= earnedDate) {
      active = ag
    }
  }
  return {
    shareType: active.shareType ?? defaultShareType,
    commissionPercent: active.commissionPercent ?? defaultPct,
    fixedAmount: active.fixedAmount ?? defaultFixed,
  }
}

function clampCommissionPercent(raw: number | null | undefined, fallback = 50): number {
  const num = raw == null ? fallback : Number(raw)
  if (!Number.isFinite(num)) return fallback
  return Math.min(100, Math.max(0, num))
}

export function calculateDoctorShare(
  config: DoctorShareConfig,
  treatments: ShareTreatment[],
  labOrders: ShareLabOrder[] = [],
  period?: DoctorWorkPeriod
): DoctorShareBreakdown {
  if (period) validateDoctorWorkPeriod(period)
  const inTreatmentPeriod = (t: ShareTreatment) => {
    if (!period) return true
    const date = treatmentEarnedDate(t)
    return date !== null && date >= period.start && date <= period.end
  }
  const inLabPeriod = (createdAt?: string | null) => {
    if (!period) return true
    const date = doctorWorkDate(createdAt)
    return date !== null && date >= period.start && date <= period.end
  }
  const undatedTreatmentCount = period
    ? treatments.filter(
        (t) => t.doctor_id === config.doctorId && t.status === 'completed' && !treatmentEarnedDate(t)
      ).length
    : 0
  const undatedLabCount = period
    ? labOrders.filter(
        (l) => l.doctor_id === config.doctorId && l.status !== 'cancelled' && !doctorWorkDate(l.created_at)
      ).length
    : 0
  const isDoctor = (t: ShareTreatment) => t.doctor_id === config.doctorId
  const earnedTreatments = treatments.filter((t) => isDoctor(t) && t.status === 'completed' && inTreatmentPeriod(t))
  const unpricedTreatmentCount = earnedTreatments.filter((t) => !hasAgreedTreatmentFee(t)).length
  const billableTreatments = earnedTreatments.filter(hasAgreedTreatmentFee)

  let totalGrossWork = 0
  let implantPartsValue = 0

  for (const t of billableTreatments) {
    // Work is earned on the agreed service fee, not on the patient's copay
    // or on which payer eventually supplies the clinic's cash.
    const price = parseAgreedTreatmentFee(t.total_price) ?? 0
    totalGrossWork += price
    if (t.is_implant_part) {
      implantPartsValue += price
    }
  }

  // هزینه لابراتوار مرتبط با این پزشک (کارهای لغوشده حساب نمی‌شوند)
  const activeLabs = labOrders.filter(
    (l) => l.doctor_id === config.doctorId && l.status !== 'cancelled' && inLabPeriod(l.created_at)
  )
  const totalLabCost = activeLabs.reduce((sum, l) => sum + Math.max(0, Number(l.cost) || 0), 0)

  let commissionPercent = clampCommissionPercent(config.commissionPercent, 50)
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
    const shareType = config.shareType ?? 'net_split'
    commissionPercent = clampCommissionPercent(config.commissionPercent, 50)
    // استثنای ایمپلنت: قطعات (فیکسچر/اباتمنت) از مبنای محاسبه دکتر مینا کسر می‌شود
    billableWork = Math.max(0, totalGrossWork - implantPartsValue)
    const netBase = Math.max(0, billableWork - totalLabCost)
    let finalDoctorShare = 0
    if (shareType === 'fixed') {
      finalDoctorShare = Math.max(0, Math.round(config.fixedAmount ?? 0))
    } else if (shareType === 'percentage') {
      finalDoctorShare = Math.round((billableWork * commissionPercent) / 100)
    } else {
      finalDoctorShare = Math.round((netBase * commissionPercent) / 100)
    }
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

  // سایر پزشکان کلینیک (پشتیبانی از تاریخچه قراردادها و انواع net_split / percentage / fixed)
  billableWork = Math.max(0, totalGrossWork - implantPartsValue)
  const netBase = Math.max(0, billableWork - totalLabCost)
  const shareType = config.shareType ?? 'net_split'

  if (config.agreements && config.agreements.length > 0) {
    let weightedGrossShare = 0
    for (const t of billableTreatments) {
      if (t.is_implant_part) continue
      const price = parseAgreedTreatmentFee(t.total_price) ?? 0
      const ag = resolveAgreementForDate(config, treatmentEarnedDate(t))
      commissionPercent = clampCommissionPercent(ag.commissionPercent, commissionPercent)
      if (ag.shareType === 'fixed') {
        weightedGrossShare = ag.fixedAmount
      } else {
        weightedGrossShare += (price * commissionPercent) / 100
      }
    }
    const labDeductionShare =
      shareType === 'percentage' ? 0 : Math.round((totalLabCost * commissionPercent) / 100)
    const finalDoctorShare = Math.max(0, Math.round(weightedGrossShare - labDeductionShare))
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

  let finalDoctorShare = 0
  if (shareType === 'fixed') {
    finalDoctorShare = Math.max(0, Math.round(config.fixedAmount ?? 0))
  } else if (shareType === 'percentage') {
    finalDoctorShare = Math.round((billableWork * commissionPercent) / 100)
  } else {
    finalDoctorShare = Math.round((netBase * commissionPercent) / 100)
  }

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

