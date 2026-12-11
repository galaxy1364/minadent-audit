/**
 * tenantSecurity.ts — Multi-Tenant Isolation & PHI/PII Privacy Protection
 *
 * Implements strict tenant security boundaries and HIPAA / GDPR health data privacy:
 * 1. Multi-Tenant Clinic Isolation: Guarantees that records are strictly isolated by clinic_id.
 * 2. PHI (Protected Health Information) Redaction: Masks phone numbers and national IDs in client logs.
 * 3. Cross-Tenant Query Protection: Rejects queries attempting to breach tenant isolation.
 */

import { CLINIC_ID } from './tenantSession'
// Kept only as a fixture/legacy identifier; authorization defaults to the active session.
export const DEFAULT_CLINIC_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'

export interface TenantRecord {
  id?: string
  clinic_id?: string | null
  [key: string]: unknown
}

/**
 * Validates that a record belongs strictly to the active clinic tenant.
 */
export function validateTenantIsolation<T extends TenantRecord>(
  record: T,
  activeClinicId: string = CLINIC_ID
): { valid: boolean; error?: string } {
  if (!record) {
    return { valid: false, error: 'رکورد خالی ارسال شده است.' }
  }
  if (!activeClinicId) return { valid: false, error: 'نشست معتبر کلینیک لازم است.' }

  if (!record.clinic_id || typeof record.clinic_id !== 'string') {
    return { valid: false, error: 'شناسه کلینیک (clinic_id) در رکورد الزامی است و نمی‌تواند خالی باشد.' }
  }

  if (record.clinic_id.trim() !== activeClinicId.trim()) {
    return {
      valid: false,
      error: `تداخل امنیتی چندمستأجره: دسترسی غیرمجاز به رکورد کلینیک (${record.clinic_id}) از طریق کلینیک فعال (${activeClinicId}) مسدود شد.`,
    }
  }

  return { valid: true }
}

/**
 * Filters an array of records to ensure strict clinic isolation.
 */
export function filterByTenant<T extends TenantRecord>(records: T[], activeClinicId: string = CLINIC_ID): T[] {
  if (!activeClinicId || !Array.isArray(records)) return []
  return records.filter((r) => r && r.clinic_id === activeClinicId)
}

/**
 * Masks a patient Iranian phone number for HIPAA compliant logs and public displays:
 * e.g. "09123456789" -> "0912***6789"
 */
export function maskPhoneNumber(phone: string | null | undefined): string {
  if (!phone) return ''
  const clean = phone.trim().replace(/\s+/g, '')
  if (clean.length < 7) return '***'
  const start = clean.slice(0, 4)
  const end = clean.slice(-4)
  return `${start}***${end}`
}

/**
 * Masks an Iranian National ID (کد ملی) for privacy compliance:
 * e.g. "0012345678" -> "001****678"
 */
export function maskNationalId(nationalId: string | null | undefined): string {
  if (!nationalId) return ''
  const clean = nationalId.trim()
  if (clean.length < 6) return '******'
  const start = clean.slice(0, 3)
  const end = clean.slice(-3)
  return `${start}****${end}`
}
