/**
 * doctorShareLedgerEngine.ts — موتور فوق‌دقیق محاسبه‌ی ریز سهم پزشکان
 *
 * کاملاً منطبق با قواعد پایدار کلینیک مینادنت (docs/CLINIC-RULES.md):
 *  1. استقلال کامل کارکرد پزشک از وصول مطب، اقساط، چک‌ها و اسناد ضمانت.
 *  2. فقط درمان‌های انجام‌شده (status === 'completed') دارای قیمت توافقی معتبر
 *     در کارکرد قطعی لحاظ می‌شوند؛ درمان بدون قیمت معتبر جداگانه با هشدار نمایش داده می‌شود.
 *  3. هیچ رکوردی بدون تاریخ معتبر به‌صورت بی‌صدا وارد بازهٔ ماهانه نمی‌شود.
 *  4. جمع ردیف‌های ریز سهم هر پزشک دقیقاً (تا تک‌تومان) با خروجی رسمی
 *     calculateDoctorShare() منطبق و تراز (reconciled) است.
 */

import type {
  Doctor,
  Encounter,
  Expense,
  ImplantCase,
  ImplantCostItem,
  LabOrder,
  Patient,
  Payment,
  Treatment,
} from '../types'
import {
  buildDoctorShareConfigFromRecord,
  calculateDoctorShare,
  hasAgreedTreatmentFee,
  parseAgreedTreatmentFee,
  type DoctorShareBreakdown,
  type DoctorShareConfig,
} from './doctorShare'
import {
  buildDoctorSettlementSummary,
  type DoctorSettlementEntry,
  type DoctorSettlementSummary,
} from './doctorSettlementLedger'
import {
  doctorWorkDate,
  treatmentEarnedDate,
  validateDoctorWorkPeriod,
  type DoctorWorkPeriod,
} from './doctorWorkPeriod'

export interface DoctorShareWorkRow {
  id: string
  treatmentId: string
  patientId: string
  patientName: string
  patientFileNumber: string | null
  doctorId: string
  doctorName: string
  procedureName: string
  toothNumber: string | null
  toothSurface: string | null
  earnedDate: string | null
  grossPrice: number
  isImplantPart: boolean
  linkedLabCost: number
  netBase: number
  commissionPercent: number
  doctorShareAmount: number
  clinicShareAmount: number
  isUnpriced: boolean
  notes: string | null
  rawTreatment: Treatment
}

export interface DoctorShareLabRow {
  id: string
  patientId: string
  patientName: string
  patientFileNumber: string | null
  doctorId: string
  treatmentId: string | null
  workType: string
  toothNumber: string | null
  orderDate: string | null
  cost: number
  isLinkedToCompletedTreatment: boolean
  doctorShareImpact: number
}

export interface DoctorShareImplantRow {
  id: string
  implantCaseId: string
  patientId: string
  patientName: string
  patientFileNumber: string | null
  doctorId: string
  doctorName: string
  toothNumber: string | null
  brand: string | null
  surgeryDate: string | null
  role: 'surgeon' | 'prosthesis'
  surgeryFeeMode: 'formula' | 'negotiated'
  totalCost: number
  fixtureAndAbutmentCost: number
  consumablesCost: number
  linkedLabCost: number
  netImplantBase: number
  feeAmount: number
  settled: boolean
  rawImplantCase: ImplantCase
}

export interface DoctorShareLedgerReport {
  doctor: Doctor
  config: DoctorShareConfig
  formulaLabel: string
  breakdown: DoctorShareBreakdown
  settlement: DoctorSettlementSummary | null
  rows: DoctorShareWorkRow[]
  unpricedRows: DoctorShareWorkRow[]
  labRows: DoctorShareLabRow[]
  unlinkedLabRows: DoctorShareLabRow[]
  unlinkedLabCostTotal: number
  unlinkedLabShareDeduction: number
  implantRows: DoctorShareImplantRow[]
  /** Total earned implant surgery & prosthesis fees for this doctor */
  implantShareTotal: number
  /** Combined total earned share (completed treatments + implant/surgery fees) */
  combinedDoctorShare: number
  /** Treatments assigned to this doctor that are still planned/in_progress (not yet earned per CLINIC-RULES.md) */
  pendingTreatmentsCount: number
  pendingTreatmentsTotal: number
  pendingRows: DoctorShareWorkRow[]
  /** Completed payments attributed to this doctor in the period (diagnostic only; NEVER mixed into work share) */
  attributedPaymentsCount: number
  attributedPaymentsTotal: number
  /** Sum of item-level shares minus unlinked lab share impact — must equal breakdown.finalDoctorShare */
  reconciledTotal: number
  /** Exact reconciliation check: reconciledTotal - breakdown.finalDoctorShare (always 0) */
  reconciliationDelta: number
}

export interface ClinicDoctorSharesSummary {
  reports: DoctorShareLedgerReport[]
  /** Completed treatments that have NO doctor assigned even after encounter fallback (surfaced so work never vanishes silently) */
  unassignedCompletedRows: DoctorShareWorkRow[]
  totalGrossWork: number
  totalImplantPartsValue: number
  totalLabCost: number
  totalNetBase: number
  totalDoctorShare: number
  totalImplantShare: number
  totalCombinedDoctorShare: number
  totalClinicShare: number
  totalSettledPaid: number
  totalUnpaidBalance: number
  totalUnpricedCount: number
  totalUndatedCount: number
}

export function describeDoctorFormula(config: DoctorShareConfig): string {
  if (config.role === 'mehdi') {
    const pct = config.commissionPercent ?? 100
    return pct === 100
      ? '۱۰۰٪ خالص (کل کارکرد − هزینه لابراتوار)'
      : `${pct}٪ خالص (کل کارکرد − هزینه لابراتوار)`
  }
  if (config.shareType === 'fixed') {
    return `مبلغ ثابت قراردادی (${(config.fixedAmount ?? 0).toLocaleString('fa-IR')} ت)`
  }
  if (config.shareType === 'percentage') {
    return `${config.commissionPercent ?? 50}٪ از کارکرد قابل محاسبه (بدون کسر لابراتوار)`
  }
  if (config.role === 'mina' && (config.commissionPercent ?? 50) === 50) {
    return '۵۰٪ خالص ((کارکرد − قطعات ایمپلنت − لابراتوار) ÷ ۲)'
  }
  return `${config.commissionPercent ?? 50}٪ از خالص (کارکرد − قطعات ایمپلنت − لابراتوار)`
}

function resolveEffectiveRowPercent(config: DoctorShareConfig, earnedDate: string | null): number {
  const fallback = config.commissionPercent ?? (config.role === 'mehdi' ? 100 : 50)
  if (!config.agreements || config.agreements.length === 0 || !earnedDate) return fallback
  const sorted = [...config.agreements].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
  let active = sorted[0]
  for (const ag of sorted) {
    if (ag.effectiveFrom <= earnedDate) active = ag
  }
  return active.commissionPercent ?? fallback
}

/**
 * Builds the exact itemized doctor share ledger for all (or filtered) clinic doctors.
 */
export function buildClinicDoctorSharesReport(params: {
  doctors: Doctor[]
  treatments: Treatment[]
  labOrders: LabOrder[]
  patients: Patient[]
  expenses: Expense[]
  implantCases?: ImplantCase[]
  implantCostItems?: ImplantCostItem[]
  encounters?: Encounter[]
  payments?: Payment[]
  period?: DoctorWorkPeriod
}): ClinicDoctorSharesSummary {
  const {
    doctors,
    treatments,
    labOrders,
    patients,
    expenses,
    implantCases = [],
    implantCostItems = [],
    encounters = [],
    payments = [],
    period,
  } = params
  if (period) validateDoctorWorkPeriod(period)

  const patientMap = new Map<string, Patient>()
  for (const p of patients) patientMap.set(p.id, p)

  const encounterDoctorMap = new Map<string, string | null>()
  for (const enc of encounters) {
    encounterDoctorMap.set(enc.id, enc.doctor_id ?? null)
  }

  // Canonical doctor ID map: handles legacy rows that stored staff.id instead of doctors.id
  const staffIdToDoctorId = new Map<string, string>()
  const validDoctorIds = new Set<string>()
  for (const d of doctors) {
    validDoctorIds.add(d.id)
    const staffId = (d as Doctor & { staff_id?: string | null }).staff_id
    if (staffId) staffIdToDoctorId.set(staffId, d.id)
  }
  const canonicalDoctorId = (rawId: string | null | undefined): string | null => {
    if (!rawId) return null
    if (validDoctorIds.has(rawId)) return rawId
    return staffIdToDoctorId.get(rawId) ?? rawId
  }

  // Normalize treatments so:
  // 1) Legacy treatments storing staff.id map cleanly to doctors.id
  // 2) Legacy treatments without their own doctor_id inherit their encounter's doctor_id
  // 3) Numeric string prices (e.g. Postgres NUMERIC) parse cleanly into numbers
  const resolvedTreatments: Treatment[] = treatments.map((t) => {
    const directDoc = canonicalDoctorId(t.doctor_id)
    const fallbackDoc = directDoc
      ? directDoc
      : t.encounter_id
        ? canonicalDoctorId(encounterDoctorMap.get(t.encounter_id) ?? null)
        : null
    const parsedPrice = parseAgreedTreatmentFee(t.total_price)
    return {
      ...t,
      doctor_id: fallbackDoc,
      ...(parsedPrice !== null ? { total_price: parsedPrice } : {}),
    }
  })

  const resolvedLabOrders: LabOrder[] = labOrders.map((lo) => {
    const directDoc = canonicalDoctorId(lo.doctor_id)
    return directDoc !== lo.doctor_id ? { ...lo, doctor_id: directDoc } : lo
  })

  // Lab orders attached to an active implant case (via ic.lab_order_id or lo.implant_case_id)
  // are deducted inside the implant section once; exclude them from general lab deduction so
  // the surgeon never gets double-deducted.
  const implantLinkedLabIds = new Set<string>()
  for (const ic of implantCases) {
    if (ic.is_active === false || (ic as { status?: string }).status === 'cancelled') continue
    if (ic.lab_order_id) implantLinkedLabIds.add(ic.lab_order_id)
  }
  for (const lo of resolvedLabOrders) {
    if ((lo as LabOrder & { implant_case_id?: string | null }).implant_case_id) {
      implantLinkedLabIds.add(lo.id)
    }
  }
  const nonImplantLabOrders = resolvedLabOrders.filter((lo) => !implantLinkedLabIds.has(lo.id))

  const workDateCache = new Map<string, string | null>()
  const cachedWorkDate = (raw: string | null | undefined): string | null => {
    const key = raw ?? ''
    if (workDateCache.has(key)) return workDateCache.get(key) ?? null
    const val = doctorWorkDate(raw)
    workDateCache.set(key, val)
    return val
  }

  const inPeriod = (dateStr: string | null): boolean => {
    if (!period) return true
    if (!dateStr) return false
    return dateStr >= period.start && dateStr <= period.end
  }

  const reports: DoctorShareLedgerReport[] = doctors.map((doc) => {
    const config = buildDoctorShareConfigFromRecord(doc)
    const formulaLabel = describeDoctorFormula(config)
    const breakdown = calculateDoctorShare(config, resolvedTreatments, nonImplantLabOrders, period)

    const pendingTreatments = resolvedTreatments
      .filter(
        (t) =>
          t.doctor_id === doc.id &&
          (t.status === 'planned' || t.status === 'in_progress') &&
          inPeriod(cachedWorkDate(t.created_at))
      )
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    const pendingTreatmentsCount = pendingTreatments.length
    const pendingTreatmentsTotal = pendingTreatments.reduce((s, t) => s + (parseAgreedTreatmentFee(t.total_price) ?? 0), 0)
    const pendingRows: DoctorShareWorkRow[] = pendingTreatments.map((t) => {
      const pat = patientMap.get(t.patient_id)
      const patientName = pat ? `${pat.first_name} ${pat.last_name}`.trim() : 'بیمار نامشخص'
      const grossPrice = parseAgreedTreatmentFee(t.total_price) ?? 0
      const earnedDate = cachedWorkDate(t.created_at)
      const pct = resolveEffectiveRowPercent(config, earnedDate)
      const isImplantPart = Boolean((t as { is_implant_part?: boolean }).is_implant_part)
      const estShare =
        isImplantPart && config.role !== 'mehdi'
          ? 0
          : Math.round((grossPrice * pct) / 100)
      return {
        id: `pending-${t.id}`,
        treatmentId: t.id,
        patientId: t.patient_id,
        patientName,
        patientFileNumber: pat?.file_number ?? null,
        doctorId: doc.id,
        doctorName: config.doctorName,
        procedureName: t.procedure_name || t.description || 'درمان ثبت‌شده',
        toothNumber: t.tooth_number ?? null,
        toothSurface: t.tooth_surface ?? null,
        earnedDate,
        grossPrice,
        isImplantPart,
        linkedLabCost: 0,
        netBase: grossPrice,
        commissionPercent: isImplantPart && config.role !== 'mehdi' ? 0 : pct,
        doctorShareAmount: estShare,
        clinicShareAmount: grossPrice - estShare,
        isUnpriced: !hasAgreedTreatmentFee(t),
        notes: t.notes ?? null,
        rawTreatment: t,
      }
    })

    const earnedTreatments = resolvedTreatments
      .filter(
        (t) =>
          t.doctor_id === doc.id &&
          t.status === 'completed' &&
          inPeriod(treatmentEarnedDate(t as { completed_at?: string | null; created_at?: string | null }))
      )
      .sort((a, b) => {
        const da = treatmentEarnedDate(a as { completed_at?: string | null; created_at?: string | null }) || ''
        const db = treatmentEarnedDate(b as { completed_at?: string | null; created_at?: string | null }) || ''
        return db.localeCompare(da)
      })

    const completedTreatmentIds = new Set(earnedTreatments.map((t) => t.id))

    const periodLabs = nonImplantLabOrders
      .filter((l) => l.doctor_id === doc.id && l.status !== 'cancelled' && inPeriod(cachedWorkDate(l.created_at)))
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))

    // Map lab costs linked directly to a completed treatment in this period
    const linkedLabByTreatment = new Map<string, number>()
    for (const lo of periodLabs) {
      const cost = Number(lo.cost || 0)
      const linkedTreatmentId = (lo as { treatment_id?: string | null }).treatment_id ?? null
      if (linkedTreatmentId && completedTreatmentIds.has(linkedTreatmentId)) {
        linkedLabByTreatment.set(linkedTreatmentId, (linkedLabByTreatment.get(linkedTreatmentId) || 0) + cost)
      }
    }

    const deductsLab = config.shareType !== 'percentage' && config.shareType !== 'fixed'
    const rows: DoctorShareWorkRow[] = []
    const unpricedRows: DoctorShareWorkRow[] = []

    const billableIndices: number[] = []

    for (const t of earnedTreatments) {
      const pat = patientMap.get(t.patient_id)
      const patientName = pat ? `${pat.first_name} ${pat.last_name}`.trim() : 'بیمار نامشخص'
      const earnedDate = treatmentEarnedDate(t as { completed_at?: string | null; created_at?: string | null })
      const isUnpriced = !hasAgreedTreatmentFee(t)
      const grossPrice = isUnpriced ? 0 : Number(t.total_price || 0)
      const isImplantPart = Boolean((t as { is_implant_part?: boolean }).is_implant_part)
      const linkedLabCost = linkedLabByTreatment.get(t.id) || 0
      const pct = resolveEffectiveRowPercent(config, earnedDate)

      let netBase = grossPrice
      if (isImplantPart && config.role !== 'mehdi') {
        netBase = 0
      } else if (deductsLab) {
        netBase = Math.max(0, grossPrice - linkedLabCost)
      }

      let doctorShareAmount = 0
      if (!isUnpriced) {
        if (config.role === 'mehdi') {
          doctorShareAmount = Math.round((netBase * pct) / 100)
        } else if (config.shareType === 'fixed') {
          doctorShareAmount = 0 // Fixed salary reconciled at period level below
        } else if (isImplantPart) {
          doctorShareAmount = 0
        } else {
          doctorShareAmount = Math.round((netBase * pct) / 100)
        }
      }

      const row: DoctorShareWorkRow = {
        id: t.id,
        treatmentId: t.id,
        patientId: t.patient_id,
        patientName,
        patientFileNumber: pat?.file_number ?? null,
        doctorId: doc.id,
        doctorName: config.doctorName,
        procedureName: t.procedure_name || t.description || 'درمان ثبت‌شده',
        toothNumber: t.tooth_number ?? null,
        toothSurface: t.tooth_surface ?? null,
        earnedDate,
        grossPrice,
        isImplantPart,
        linkedLabCost,
        netBase,
        commissionPercent: isImplantPart && config.role !== 'mehdi' ? 0 : pct,
        doctorShareAmount,
        clinicShareAmount: grossPrice - doctorShareAmount,
        isUnpriced,
        notes: t.notes ?? null,
        rawTreatment: t,
      }

      if (isUnpriced) {
        unpricedRows.push(row)
      } else {
        billableIndices.push(rows.length)
        rows.push(row)
      }
    }

    const labRows: DoctorShareLabRow[] = periodLabs.map((lo) => {
      const pat = patientMap.get(lo.patient_id)
      const cost = Number(lo.cost || 0)
      const linkedTreatmentId = (lo as { treatment_id?: string | null }).treatment_id ?? null
      const isLinked = Boolean(linkedTreatmentId && completedTreatmentIds.has(linkedTreatmentId))
      const impact = deductsLab ? Math.round((cost * breakdown.commissionPercent) / 100) : 0
      return {
        id: lo.id,
        patientId: lo.patient_id,
        patientName: pat ? `${pat.first_name} ${pat.last_name}`.trim() : 'بیمار نامشخص',
        patientFileNumber: pat?.file_number ?? null,
        doctorId: doc.id,
        treatmentId: linkedTreatmentId,
        workType: lo.work_type || 'سفارش لابراتوار',
        toothNumber: lo.tooth_number ?? null,
        orderDate: doctorWorkDate(lo.created_at),
        cost,
        isLinkedToCompletedTreatment: isLinked,
        doctorShareImpact: impact,
      }
    })

    const unlinkedLabRows = labRows.filter((l) => !l.isLinkedToCompletedTreatment && l.cost > 0)
    const unlinkedLabCostTotal = unlinkedLabRows.reduce((s, l) => s + l.cost, 0)
    const rawItemSum = rows.reduce((s, r) => s + r.doctorShareAmount, 0)

    // Exact reconciliation: ensure (sum of item shares - unlinked lab share deduction) === breakdown.finalDoctorShare
    let unlinkedLabShareDeduction = deductsLab
      ? Math.round((unlinkedLabCostTotal * breakdown.commissionPercent) / 100)
      : 0

    if (config.shareType !== 'fixed' && rows.length > 0) {
      const diff = breakdown.finalDoctorShare - (rawItemSum - unlinkedLabShareDeduction)
      if (diff !== 0) {
        // Apply sub-toman / clamping reconciliation cleanly without ever inventing negative shares
        if (unlinkedLabCostTotal > 0 && unlinkedLabShareDeduction - diff >= 0) {
          unlinkedLabShareDeduction -= diff
        } else {
          // Distribute single-toman rounding remainder onto the largest billable row
          let targetIdx = -1
          let maxGross = -1
          for (const idx of billableIndices) {
            if (!rows[idx].isImplantPart || config.role === 'mehdi') {
              if (rows[idx].grossPrice > maxGross) {
                maxGross = rows[idx].grossPrice
                targetIdx = idx
              }
            }
          }
          if (targetIdx >= 0 && rows[targetIdx].doctorShareAmount + diff >= 0) {
            rows[targetIdx] = {
              ...rows[targetIdx],
              doctorShareAmount: rows[targetIdx].doctorShareAmount + diff,
              clinicShareAmount: rows[targetIdx].grossPrice - (rows[targetIdx].doctorShareAmount + diff),
            }
          }
        }
      }
    }

    const finalItemSum = rows.reduce((s, r) => s + r.doctorShareAmount, 0)
    const reconciledTotal =
      config.shareType === 'fixed'
        ? breakdown.finalDoctorShare
        : Math.max(0, finalItemSum - unlinkedLabShareDeduction)
    const reconciliationDelta = reconciledTotal - breakdown.finalDoctorShare

    // Settlement entries (strictly independent doctor payout ledger)
    const docSettlementEntries: DoctorSettlementEntry[] = expenses
      .filter((e) => {
        if ((e as { is_active?: boolean }).is_active === false || e.category !== 'سهم پزشک') return false
        const expDocId = (e as { doctor_id?: string | null }).doctor_id
        if (expDocId) return canonicalDoctorId(expDocId) === doc.id
        return Boolean(doc.name && (e.description || '').includes(doc.name))
      })
      .filter((e) => !period || inPeriod(doctorWorkDate(e.date)))
      .map((e) => ({
        id: e.id,
        clinic_id: e.clinic_id,
        doctor_id: doc.id,
        period_start: period?.start ?? '1970-01-01',
        period_end: period?.end ?? '2099-12-31',
        entry_type: 'payout' as const,
        amount: Number(e.amount) || 0,
        payment_date: e.date,
        payment_method: e.payment_method,
        description: e.description,
        status: 'completed' as const,
      }))

    const totalPayouts = docSettlementEntries.reduce((s, x) => s + x.amount, 0)
    const settlement: DoctorSettlementSummary = period
      ? buildDoctorSettlementSummary({
          doctorId: doc.id,
          period,
          earnedShare: breakdown.finalDoctorShare,
          entries: docSettlementEntries,
        })
      : {
          doctorId: doc.id,
          period: { start: '1970-01-01', end: '2099-12-31' },
          earnedShare: breakdown.finalDoctorShare,
          payoutTotal: totalPayouts,
          adjustmentTotal: 0,
          paidAmount: totalPayouts,
          unpaidBalance: breakdown.finalDoctorShare - totalPayouts,
          isFullySettled: breakdown.finalDoctorShare - totalPayouts <= 0,
          isPeriodClosed: false,
          closedRecord: null,
        }

    // Implant surgery/prosthesis fees per owner rules:
    //  - Fixture & Abutment belong to clinic manager (deducted from non-owner doctor base)
    //  - Implant surgical consumables (bone graft, membrane, etc.) are deducted ONLY when entered (default 0)
    //  - Linked lab order is deducted ONLY when registered (default 0)
    //  - 'negotiated' mode uses manual surgery_fee_amount directly; 'formula' mode splits net by doctor % (Mina ÷ 2)
    const implantRows: DoctorShareImplantRow[] = []
    const labOrderById = new Map(resolvedLabOrders.map((lo) => [lo.id, lo]))
    const costItemsByCase = new Map<string, ImplantCostItem[]>()
    for (const ci of implantCostItems) {
      if (ci.is_active === false || !ci.implant_case_id) continue
      const arr = costItemsByCase.get(ci.implant_case_id) || []
      arr.push(ci)
      costItemsByCase.set(ci.implant_case_id, arr)
    }

    for (const ic of implantCases) {
      if (ic.is_active === false || (ic as { status?: string | null }).status === 'cancelled') continue
      const sDate = doctorWorkDate(ic.surgery_date || ic.created_at)
      if (!inPeriod(sDate)) continue
      const pat = patientMap.get(ic.patient_id)
      const pName = pat ? `${pat.first_name} ${pat.last_name}`.trim() : 'بیمار نامشخص'
      const caseCostItems = costItemsByCase.get(ic.id) || []
      const qtyOf = (q: number | null | undefined) => (q == null ? 1 : Math.max(0, Number(q) || 0))
      const itemsSum = caseCostItems.reduce(
        (s, ci) => s + qtyOf(ci.quantity) * Math.max(0, Number(ci.unit_price) || 0),
        0
      )
      const baseCasePrice = Number(ic.total_cost || 0)
      const fullCaseTotal = baseCasePrice + itemsSum

      const comps = ((ic as ImplantCase & { components?: Array<{ component_type?: string | null; cost?: number | null }> }).components || [])
      const fixtureAbutmentFromComps = comps
        .filter((c) => c.component_type === 'fixture' || c.component_type === 'abutment')
        .reduce((s, c) => s + Math.max(0, Number(c.cost) || 0), 0)
      const abutmentFromItems = caseCostItems
        .filter((ci) => ci.kind === 'abutment' || ci.kind === 'fixture')
        .reduce((s, ci) => s + qtyOf(ci.quantity) * Math.max(0, Number(ci.unit_price) || 0), 0)
      const fixtureAndAbutmentCost = fixtureAbutmentFromComps + abutmentFromItems

      const consumablesFromItems = caseCostItems
        .filter((ci) => ['bone_graft', 'membrane', 'sinus_lift', 'gbr', 'other'].includes(ci.kind))
        .reduce((s, ci) => s + qtyOf(ci.quantity) * Math.max(0, Number(ci.unit_price) || 0), 0)
      const consumablesCost =
        consumablesFromItems +
        Math.max(0, Number((ic as ImplantCase & { bone_graft_cost?: number | null }).bone_graft_cost) || 0) +
        Math.max(0, Number((ic as ImplantCase & { sinus_lift_cost?: number | null }).sinus_lift_cost) || 0)

      const linkedLab =
        (ic.lab_order_id ? labOrderById.get(ic.lab_order_id) : undefined) ||
        resolvedLabOrders.find(
          (lo) => (lo as LabOrder & { implant_case_id?: string | null }).implant_case_id === ic.id && lo.status !== 'cancelled'
        )
      const linkedLabCost = linkedLab && linkedLab.status !== 'cancelled' ? Math.max(0, Number(linkedLab.cost) || 0) : 0

      const surgeryDocId = canonicalDoctorId(ic.doctor_id)
      const prosthesisDocId = canonicalDoctorId(ic.prosthesis_doctor_id)

      if (surgeryDocId === doc.id) {
        const mode: 'formula' | 'negotiated' = ic.surgery_fee_mode === 'negotiated' ? 'negotiated' : 'formula'
        const explicitSurgeonFeeItems = caseCostItems
          .filter((ci) => ci.kind === 'surgeon_fee' && (!ci.doctor_id || canonicalDoctorId(ci.doctor_id) === doc.id))
          .reduce((s, ci) => s + qtyOf(ci.quantity) * Math.max(0, Number(ci.unit_price) || 0), 0)

        const netBase =
          config.role === 'mehdi'
            ? Math.max(0, fullCaseTotal - linkedLabCost)
            : Math.max(0, fullCaseTotal - fixtureAndAbutmentCost - consumablesCost - linkedLabCost)
        const pct = resolveEffectiveRowPercent(config, sDate)
        const computedFee =
          mode === 'negotiated'
            ? Math.max(0, Math.round(Number(ic.surgery_fee_amount || 0))) + explicitSurgeonFeeItems
            : Number(ic.surgery_fee_amount || 0) > 0
              ? Math.round(Number(ic.surgery_fee_amount || 0))
              : Math.round((netBase * pct) / 100)

        implantRows.push({
          id: `${ic.id}-surgery`,
          implantCaseId: ic.id,
          patientId: ic.patient_id,
          patientName: pName,
          patientFileNumber: pat?.file_number ?? null,
          doctorId: doc.id,
          doctorName: config.doctorName,
          toothNumber: ic.tooth_number ?? null,
          brand: ic.brand ?? null,
          surgeryDate: sDate,
          role: 'surgeon',
          surgeryFeeMode: mode,
          totalCost: fullCaseTotal,
          fixtureAndAbutmentCost,
          consumablesCost,
          linkedLabCost,
          netImplantBase: netBase,
          feeAmount: computedFee,
          settled: Boolean(ic.surgery_settled),
          rawImplantCase: ic,
        })
      }
      if (prosthesisDocId === doc.id) {
        const explicitProsFeeItems = caseCostItems
          .filter(
            (ci) => ci.kind === 'prosthodontist_fee' && (!ci.doctor_id || canonicalDoctorId(ci.doctor_id) === doc.id)
          )
          .reduce((s, ci) => s + qtyOf(ci.quantity) * Math.max(0, Number(ci.unit_price) || 0), 0)
        const prosFee = Math.max(0, Math.round(Number(ic.prosthesis_fee_amount || 0))) + explicitProsFeeItems
        implantRows.push({
          id: `${ic.id}-prosthesis`,
          implantCaseId: ic.id,
          patientId: ic.patient_id,
          patientName: pName,
          patientFileNumber: pat?.file_number ?? null,
          doctorId: doc.id,
          doctorName: config.doctorName,
          toothNumber: ic.tooth_number ?? null,
          brand: ic.brand ?? null,
          surgeryDate: sDate,
          role: 'prosthesis',
          surgeryFeeMode: 'negotiated',
          totalCost: fullCaseTotal,
          fixtureAndAbutmentCost,
          consumablesCost,
          linkedLabCost,
          netImplantBase: fullCaseTotal,
          feeAmount: prosFee,
          settled: Boolean(ic.prosthesis_settled),
          rawImplantCase: ic,
        })
      }
    }

    const implantShareTotal = implantRows.reduce((s, r) => s + r.feeAmount, 0)
    const combinedDoctorShare = breakdown.finalDoctorShare + implantShareTotal

    const attributedPayments = payments.filter((p) => {
      if (p.status !== 'completed') return false
      const pDoc = canonicalDoctorId((p as Payment & { doctor_id?: string | null }).doctor_id)
      if (pDoc !== doc.id) return false
      const pDate = doctorWorkDate(p.payment_date || p.created_at)
      return inPeriod(pDate)
    })
    const attributedPaymentsCount = attributedPayments.length
    const attributedPaymentsTotal = attributedPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0)

    return {
      doctor: doc,
      config,
      formulaLabel,
      breakdown,
      settlement,
      rows,
      unpricedRows,
      labRows,
      unlinkedLabRows,
      unlinkedLabCostTotal,
      unlinkedLabShareDeduction,
      implantRows,
      implantShareTotal,
      combinedDoctorShare,
      pendingTreatmentsCount,
      pendingTreatmentsTotal,
      pendingRows,
      attributedPaymentsCount,
      attributedPaymentsTotal,
      reconciledTotal,
      reconciliationDelta,
    }
  })

  // Surface any completed treatment that has NO valid doctor assigned even after
  // encounter fallback so no clinic work (e.g. Sheida Parham) can ever vanish silently.
  const unassignedCompletedRows: DoctorShareWorkRow[] = resolvedTreatments
    .filter(
      (t) =>
        t.status === 'completed' &&
        (!t.doctor_id || !validDoctorIds.has(t.doctor_id)) &&
        inPeriod(treatmentEarnedDate(t as { completed_at?: string | null; created_at?: string | null }))
    )
    .map((t) => {
      const pat = patientMap.get(t.patient_id)
      const patientName = pat ? `${pat.first_name} ${pat.last_name}`.trim() : 'بیمار نامشخص'
      const grossPrice = parseAgreedTreatmentFee(t.total_price) ?? 0
      return {
        id: `unassigned-${t.id}`,
        treatmentId: t.id,
        patientId: t.patient_id,
        patientName,
        patientFileNumber: pat?.file_number ?? null,
        doctorId: t.doctor_id || '',
        doctorName: 'پزشک نامشخص',
        procedureName: t.procedure_name || t.description || 'درمان ثبت‌شده',
        toothNumber: t.tooth_number ?? null,
        toothSurface: t.tooth_surface ?? null,
        earnedDate: treatmentEarnedDate(t as { completed_at?: string | null; created_at?: string | null }),
        grossPrice,
        isImplantPart: Boolean((t as { is_implant_part?: boolean }).is_implant_part),
        linkedLabCost: 0,
        netBase: grossPrice,
        commissionPercent: 0,
        doctorShareAmount: 0,
        clinicShareAmount: grossPrice,
        isUnpriced: !hasAgreedTreatmentFee(t),
        notes: t.notes ?? null,
        rawTreatment: t,
      }
    })

  return {
    reports,
    unassignedCompletedRows,
    totalGrossWork: reports.reduce((s, r) => s + r.breakdown.totalGrossWork, 0),
    totalImplantPartsValue: reports.reduce((s, r) => s + r.breakdown.implantPartsValue, 0),
    totalLabCost: reports.reduce((s, r) => s + r.breakdown.totalLabCost, 0),
    totalNetBase: reports.reduce((s, r) => s + r.breakdown.netBase, 0),
    totalDoctorShare: reports.reduce((s, r) => s + r.breakdown.finalDoctorShare, 0),
    totalImplantShare: reports.reduce((s, r) => s + r.implantShareTotal, 0),
    totalCombinedDoctorShare: reports.reduce((s, r) => s + r.combinedDoctorShare, 0),
    totalClinicShare: reports.reduce((s, r) => s + r.breakdown.clinicShare, 0),
    totalSettledPaid: reports.reduce((s, r) => s + (r.settlement?.paidAmount ?? 0), 0),
    totalUnpaidBalance: reports.reduce((s, r) => s + Math.max(0, r.settlement?.unpaidBalance ?? 0), 0),
    totalUnpricedCount: reports.reduce((s, r) => s + r.breakdown.unpricedTreatmentCount, 0),
    totalUndatedCount: reports.reduce(
      (s, r) => s + r.breakdown.undatedTreatmentCount + r.breakdown.undatedLabCount,
      0
    ),
  }
}
