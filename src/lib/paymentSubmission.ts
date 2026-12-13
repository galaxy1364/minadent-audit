import { clinicLocalDate } from './clinicDate'
import { formatCurrency } from './persianDate'
import { recordAuditLog } from './auditLogger'
import {
  createPayment,
  fetchEncounters,
  fetchTreatments,
  updateTreatment,
  updateEncounter,
  updatePayment,
} from './api'
import { buildCanonicalPaymentNotes, formatToothForPaymentDisplay } from './unifiedPayment'
import type { UnifiedQuickPaymentPayload } from '../components/DentifyProPaymentModal'
import type { Payment } from '../types'

/**
 * Shared execution helper for every DentifyProPaymentModal caller:
 * 1) Skips creating an instant completed payment when a pending Cheque was created.
 * 2) Persists authorized discounts onto the linked treatment/encounter (or latest open billable treatment).
 * 3) Records the canonical Payment + audit log.
 */
export async function executeCanonicalPaymentSubmission(params: {
  payload: UnifiedQuickPaymentPayload
  patientId: string
  sourceLabel: string
  clinicId?: string
  defaultDoctorId?: string | null
  createdBy?: string | null
}): Promise<{ payment: Payment | null; chequeId: string | null }> {
  const { payload, patientId, sourceLabel, clinicId = '', defaultDoctorId = null, createdBy = null } = params
  const toothDisplay = formatToothForPaymentDisplay(payload.toothNumber)
  const baseNotes = buildCanonicalPaymentNotes(payload.description, payload.toothNumber)
  const notes =
    payload.discountAmount && payload.discountAmount > 0
      ? `${baseNotes ? `${baseNotes} — ` : ''}تخفیف اعمال‌شده: ${formatCurrency(payload.discountAmount)} تومان`
      : baseNotes

  if (payload.createdChequeId) {
    await recordAuditLog({
      table_name: 'cheques',
      operation: 'insert',
      record_id: payload.createdChequeId,
      summary: `ثبت چک صیادی ${formatCurrency(payload.amount)} ت (دندان ${toothDisplay}) از ${sourceLabel}`,
    })
    return { payment: null, chequeId: payload.createdChequeId }
  }

  if (!Number.isFinite(Number(payload.amount)) || Number(payload.amount) < 0) {
    throw new Error('مبلغ پرداخت نامعتبر است')
  }

  if (payload.editingPaymentId) {
    const updated = await updatePayment(payload.editingPaymentId, {
      amount: payload.amount,
      payment_method: payload.dbMethod,
      status: payload.status,
      payment_date: payload.paymentDate || clinicLocalDate(),
      doctor_id: payload.doctorId || null,
      treatment_id: payload.treatmentId || null,
      implant_case_id: payload.implantCaseId || null,
      encounter_id: payload.encounterId || null,
      reference: payload.referenceNumber?.trim() || null,
      notes,
    })
    await recordAuditLog({
      table_name: 'payments',
      operation: 'update',
      record_id: payload.editingPaymentId,
      summary: `ویرایش پرداخت ${formatCurrency(payload.amount)} ت (دندان ${toothDisplay}) در ${sourceLabel}`,
    })
    return { payment: updated, chequeId: null }
  }

  if (payload.discountAmount && Number.isFinite(payload.discountAmount) && payload.discountAmount > 0) {
    let remainingDisc = Math.round(payload.discountAmount)
    const updatedTreatmentIds = new Set<string>()
    const patientTreatments = (await fetchTreatments(undefined, patientId)).filter(
      (t) => t.status !== 'cancelled' && Number(t.total_price || 0) > 0
    )
    if (payload.treatmentId) {
      const tr = patientTreatments.find((t) => t.id === payload.treatmentId)
      if (tr) {
        const curTotal = Number(tr.total_price || 0)
        const deduct = Math.min(curTotal, remainingDisc)
        if (deduct > 0) {
          const nextTotal = Math.max(0, curTotal - deduct)
          const ins = Number(tr.insurance_share || 0)
          await updateTreatment(tr.id, {
            discount: (Number(tr.discount) || 0) + deduct,
            total_price: nextTotal,
            patient_share: Math.max(0, nextTotal - ins),
          })
          updatedTreatmentIds.add(tr.id)
          remainingDisc -= deduct
        }
      }
    } else if (payload.encounterId) {
      const encs = await fetchEncounters(patientId)
      const enc = encs.find((e) => e.id === payload.encounterId)
      if (enc) {
        await updateEncounter(enc.id, {
          discount_amount: (Number(enc.discount_amount) || 0) + remainingDisc,
        })
        remainingDisc = 0
      }
    }
    if (remainingDisc > 0) {
      for (const tr of patientTreatments) {
        if (remainingDisc <= 0) break
        if (updatedTreatmentIds.has(tr.id)) continue
        const curTotal = Number(tr.total_price || 0)
        const deduct = Math.min(curTotal, remainingDisc)
        if (deduct > 0) {
          const nextTotal = Math.max(0, curTotal - deduct)
          const ins = Number(tr.insurance_share || 0)
          await updateTreatment(tr.id, {
            discount: (Number(tr.discount) || 0) + deduct,
            total_price: nextTotal,
            patient_share: Math.max(0, nextTotal - ins),
          })
          updatedTreatmentIds.add(tr.id)
          remainingDisc -= deduct
        }
      }
    }
  }

  const created = await createPayment({
    clinic_id: clinicId,
    patient_id: patientId,
    encounter_id: payload.encounterId || null,
    implant_case_id: payload.implantCaseId || null,
    treatment_id: payload.treatmentId || null,
    doctor_id: payload.doctorId || defaultDoctorId || null,
    amount: payload.amount,
    payment_method: payload.dbMethod,
    status: payload.status || 'completed',
    payment_date: payload.paymentDate || clinicLocalDate(),
    reference: payload.referenceNumber?.trim() || null,
    notes,
    created_by: createdBy,
  })
  await recordAuditLog({
    table_name: 'payments',
    operation: 'insert',
    record_id: created.id,
    summary: `ثبت پرداخت یکپارچه ${formatCurrency(payload.amount)} ت (دندان ${toothDisplay}) از ${sourceLabel}`,
  })
  return { payment: created, chequeId: null }
}
