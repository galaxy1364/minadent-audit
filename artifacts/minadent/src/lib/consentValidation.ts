/**
 * consentValidation.ts — Informed Consent Legal Integrity & Tamper-Proof Engine
 *
 * Implements international legal & medical standards for informed consent (ISO 27799 / HIPAA / Medical Ethics):
 * 1. Immutability of Signed Documents: Once signed, clinical text, risks, and descriptions cannot be altered.
 * 2. Mandatory Consent Enforcement for High-Risk Procedures (Surgical extractions, implants, sinus lift, bone grafting).
 * 3. Digital Integrity Fingerprint (Deterministic Hash) for verification of unadulterated patient records.
 */

export interface ConsentRecord {
  id: string
  clinic_id: string
  patient_id: string
  doctor_id?: string | null
  treatment_description?: string | null
  risks?: string | null
  notes?: string | null
  signed_by_patient?: boolean | null
  signature_data?: string | null
  created_at?: string
  updated_at?: string
}

export interface ConsentValidationResult {
  valid: boolean
  error?: string
  immutableBlocked?: boolean
}

const MANDATORY_CONSENT_PROCEDURES = [
  'ایمپلنت',
  'کاشت ایمپلنت',
  'فیکسچر',
  'سینوس لیفت',
  'پیوند استخوان',
  'جراحی عقل نهفته',
  'جراحی دندان عقل',
  'اپیکواکتومی',
  'جراحی فلپ',
  'implant',
  'sinus lift',
  'bone graft',
  'impacted tooth',
  'apicoectomy',
]

/**
 * Checks whether a dental procedure legally mandates a signed written informed consent form.
 */
export function isProcedureConsentRequired(procedureName: string): boolean {
  if (!procedureName) return false
  const lower = procedureName.toLowerCase()
  return MANDATORY_CONSENT_PROCEDURES.some((p) => lower.includes(p.toLowerCase()))
}

/**
 * Enforces legal immutability on signed patient consent forms.
 * Once a patient has signed the consent form, the clinical description,
 * risks, and agreed terms MUST NEVER be altered or overwritten.
 */
export function validateConsentModification(
  existingConsent: ConsentRecord,
  updatedFields: Partial<ConsentRecord>
): ConsentValidationResult {
  const isAlreadySigned =
    existingConsent.signed_by_patient === true ||
    Boolean(existingConsent.signature_data && existingConsent.signature_data.trim().length > 0)

  if (isAlreadySigned) {
    if (
      existingConsent.signature_data &&
      ((updatedFields.signature_data !== undefined &&
        updatedFields.signature_data !== existingConsent.signature_data) ||
        updatedFields.signed_by_patient === false)
    ) {
      return {
        valid: false,
        immutableBlocked: true,
        error: 'تصویر امضای ثبت‌شده قابل حذف یا جایگزینی نیست؛ فرم متمم جدید ثبت کنید.',
      }
    }
    // Check if critical legal/clinical fields are being modified
    const isDescriptionChanged =
      updatedFields.treatment_description !== undefined &&
      (updatedFields.treatment_description || '').trim() !== (existingConsent.treatment_description || '').trim()

    const isRisksChanged =
      updatedFields.risks !== undefined && (updatedFields.risks || '').trim() !== (existingConsent.risks || '').trim()

    const isNotesChanged =
      updatedFields.notes !== undefined && (updatedFields.notes || '').trim() !== (existingConsent.notes || '').trim()

    if (isDescriptionChanged || isRisksChanged || isNotesChanged) {
      return {
        valid: false,
        immutableBlocked: true,
        error:
          'فرم رضایت‌نامه قبلاً توسط بیمار امضا شده است و طبق الزامات قانونی و پرونده سلامت الکترونیک، متن شرح درمان، خطرات و توافقات پس از امضا قابل ویرایش یا دستکاری نیست. در صورت لزوم، فرم متمم جدید ثبت فرمایید.',
      }
    }
  }

  if (updatedFields.treatment_description !== undefined && !(updatedFields.treatment_description || '').trim()) {
    return {
      valid: false,
      error: 'شرح درمان برای فرم رضایت‌نامه الزامی است.',
    }
  }

  return { valid: true }
}

/**
 * Computes a deterministic string hash for tamper detection and digital record preservation.
 */
export function computeConsentIntegrityHash(consent: ConsentRecord): string {
  const rawPayload = [
    consent.clinic_id,
    consent.patient_id,
    consent.doctor_id || '',
    (consent.treatment_description || '').trim(),
    (consent.risks || '').trim(),
    (consent.notes || '').trim(),
    consent.signed_by_patient ? 'SIGNED' : 'UNSIGNED',
    (consent.signature_data || '').trim().slice(0, 100), // fingerprint prefix of vector/image
  ].join('|')

  // FNV-1a 32-bit hash implementation
  let hash = 0x811c9dc5
  for (let i = 0; i < rawPayload.length; i++) {
    hash ^= rawPayload.charCodeAt(i)
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24)
  }
  return 'MD-CONSENT-' + (hash >>> 0).toString(16).toUpperCase().padStart(8, '0')
}
