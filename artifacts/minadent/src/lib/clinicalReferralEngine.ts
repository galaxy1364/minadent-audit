/**
 * clinicalReferralEngine.ts — Inter-Specialty Dental Referral & Medical Clearance Engine
 *
 * Implements inter-disciplinary communication and physician clearance standards:
 * 1. Dental Specialist Referrals (Endodontics, Periodontics, OMFS Surgery, Orthodontics, Pedodontics).
 * 2. Formal Medical Clearance (استعلام کتبی پزشک معالج):
 *    - Cardiologist clearance for anticoagulation management & epinephrine tolerance.
 *    - Endocrinologist clearance for uncontrolled diabetic HbA1c optimization.
 *    - Oncologist clearance for patients with radiation therapy / antiresorptive history.
 * 3. Surgical Gatekeeper: Blocks invasive treatments until valid clearance is documented.
 */

export type SpecialtyType =
  'ENDODONTICS' | 'PERIODONTICS' | 'ORAL_MAXILLOFACIAL_SURGERY' | 'ORTHODONTICS' | 'PEDIATRIC' | 'PROSTHODONTICS'

export type ClearanceStatus =
  'PENDING_PHYSICIAN_RESPONSE' | 'APPROVED_FIT_FOR_SURGERY' | 'APPROVED_WITH_PRECAUTIONS' | 'DENIED_UNFIT_FOR_SURGERY'

export interface MedicalClearanceRequest {
  clearanceId: string
  patientId: string
  patientNationalId: string
  physicianSpecialty: 'CARDIOLOGIST' | 'ENDOCRINOLOGIST' | 'ONCOLOGIST' | 'NEPHROLOGIST'
  physicianName: string
  plannedDentalProcedure: string
  specificQuestionsFa: string[]
  requestedDate: string
}

export interface MedicalClearanceResponse {
  clearanceId: string
  status: ClearanceStatus
  anticoagulationInstructionsFa?: string
  epinephrineAllowed: boolean
  maxEpinephrineCarpules?: number
  antibioticProphylaxisRequired: boolean
  physicianSignatureOrStamp: string
  signedDate: string
  advisoryNotesFa?: string
}

/**
 * Validates whether an invasive dental surgical procedure can proceed based on medical clearance status.
 */
export function evaluateSurgicalClearanceGate(
  requiresClearance: boolean,
  clearanceResponse?: MedicalClearanceResponse
): { canProceedWithSurgery: boolean; hardStopReasonFa?: string; clinicalPrecautionsFa: string[] } {
  if (!requiresClearance) {
    return { canProceedWithSurgery: true, clinicalPrecautionsFa: [] }
  }

  if (!clearanceResponse) {
    return {
      canProceedWithSurgery: false,
      hardStopReasonFa:
        'ایست بالینی: پرونده نیازمند تاییدیه پزشک معالج (Medical Clearance) است و هنوز پاسخی دریافت نشده است.',
      clinicalPrecautionsFa: [],
    }
  }

  if (clearanceResponse.status === 'DENIED_UNFIT_FOR_SURGERY') {
    return {
      canProceedWithSurgery: false,
      hardStopReasonFa: 'ممنوعیت مطلق جراحی: پزشک معالج بیمار را غیرقابل جراحی سرپایی دندانپزشکی اعلام نموده است.',
      clinicalPrecautionsFa: [],
    }
  }

  if (clearanceResponse.status === 'PENDING_PHYSICIAN_RESPONSE') {
    return {
      canProceedWithSurgery: false,
      hardStopReasonFa: 'منتظر دریافت پاسخ کتبی تاییدیه از پزشک متخصص معالج.',
      clinicalPrecautionsFa: [],
    }
  }

  // Approved with or without precautions
  const precautions: string[] = []
  if (!clearanceResponse.epinephrineAllowed) {
    precautions.push('منع قطعی تزریق کارپول حاوی اپی‌نفرین؛ استفاده انحصاری از مپیواکائین ۳٪ ساده.')
  }
  if (clearanceResponse.antibioticProphylaxisRequired) {
    precautions.push('الزام مصرف آنتی‌بیوتیک پیشگیرانه (پروفیلاکسی) ۳۰ تا ۶۰ دقیقه قبل از ورود به جراحی.')
  }
  if (clearanceResponse.anticoagulationInstructionsFa) {
    precautions.push(clearanceResponse.anticoagulationInstructionsFa)
  }

  return {
    canProceedWithSurgery: true,
    clinicalPrecautionsFa: precautions,
  }
}
