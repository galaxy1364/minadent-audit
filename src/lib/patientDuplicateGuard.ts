import type { Patient } from '../types'
import { toEnglishDigits, toPersianDigits } from './persianDate'

export type DuplicatePatientReason =
  | 'national_id'
  | 'file_number'
  | 'name_and_phone'
  | 'phone'
  | 'full_name'

export interface DuplicatePatientMatch {
  duplicate: Patient
  reason: DuplicatePatientReason
  isArchived: boolean
  message: string
}

export interface DuplicateCandidate {
  first_name?: string | null
  last_name?: string | null
  national_id?: string | null
  phone?: string | null
  file_number?: string | null
  family_head_id?: string | null
}

/** Normalizes Persian/Arabic characters and digits for reliable comparison. */
export function normalizePersianText(value: string | null | undefined): string {
  return toEnglishDigits(value || '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** Normalizes an Iranian or international phone string into comparable digits. */
export function normalizePhoneKey(phone: string | null | undefined): string {
  const digits = toEnglishDigits(phone || '').replace(/\D+/g, '')
  if (!digits) return ''
  if (digits.startsWith('0098') && digits.length >= 14) return `0${digits.slice(4)}`
  if (digits.startsWith('98') && digits.length >= 12) return `0${digits.slice(2)}`
  if (digits.startsWith('9') && digits.length === 10) return `0${digits}`
  return digits
}

/** Normalizes a national ID into English digits only. */
export function normalizeNationalIdKey(nid: string | null | undefined): string {
  return toEnglishDigits(nid || '').replace(/\D+/g, '')
}

/** Normalizes a file number for case-insensitive and numeral-safe comparison. */
export function normalizeFileNumberKey(fileNum: string | null | undefined): string {
  return toEnglishDigits(fileNum || '').replace(/\s+/g, '').trim().toUpperCase()
}

function formatExistingLabel(p: Patient): string {
  const full = `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'بیمار ثبت‌شده'
  const filePart = p.file_number ? ` (پرونده #${toPersianDigits(p.file_number)})` : ''
  const archivedPart = p.is_active === false ? ' [بایگانی‌شده]' : ''
  return `«${full}»${filePart}${archivedPart}`
}

/**
 * Checks whether creating or updating a patient would duplicate an existing
 * clinic file (including archived records so archived patients are restored
 * instead of duplicated).
 */
export function findDuplicatePatient(
  candidate: DuplicateCandidate,
  existingPatients: Patient[],
  options: { excludeId?: string; allowSharedFamilyPhone?: boolean } = {}
): DuplicatePatientMatch | null {
  const cleanNid = normalizeNationalIdKey(candidate.national_id)
  const cleanPhone = normalizePhoneKey(candidate.phone)
  const cleanFile = normalizeFileNumberKey(candidate.file_number)
  const cleanName = normalizePersianText(`${candidate.first_name || ''} ${candidate.last_name || ''}`)

  for (const existing of existingPatients) {
    if (options.excludeId && existing.id === options.excludeId) continue
    const isArchived = existing.is_active === false
    const label = formatExistingLabel(existing)

    const existingNid = normalizeNationalIdKey(existing.national_id)
    if (cleanNid.length >= 6 && existingNid && existingNid === cleanNid) {
      return {
        duplicate: existing,
        reason: 'national_id',
        isArchived,
        message: isArchived
          ? `پرونده تکراری: این کد ملی قبلاً برای ${label} ثبت شده است — به‌جای ثبت مجدد، از بخش بایگانی بازیابی کنید.`
          : `پرونده تکراری: این کد ملی قبلاً برای ${label} ثبت شده است و امکان تشکیل پرونده مجدد وجود ندارد.`,
      }
    }

    const existingFile = normalizeFileNumberKey(existing.file_number)
    if (cleanFile && existingFile && existingFile === cleanFile) {
      return {
        duplicate: existing,
        reason: 'file_number',
        isArchived,
        message: isArchived
          ? `شماره پرونده تکراری: ${label} با این شماره پرونده در بایگانی وجود دارد.`
          : `شماره پرونده تکراری: این شماره پرونده قبلاً به ${label} اختصاص داده شده است.`,
      }
    }

    const existingPhone = normalizePhoneKey(existing.phone)
    const existingName = normalizePersianText(`${existing.first_name || ''} ${existing.last_name || ''}`)

    if (cleanName && existingName && cleanName === existingName) {
      if (cleanPhone && existingPhone && cleanPhone === existingPhone) {
        return {
          duplicate: existing,
          reason: 'name_and_phone',
          isArchived,
          message: isArchived
            ? `پرونده تکراری: بیمار ${label} قبلاً با همین نام و شماره تماس ثبت و بایگانی شده است — از بخش بایگانی بازیابی کنید.`
            : `پرونده تکراری: بیمار ${label} قبلاً با همین نام و شماره تماس ثبت شده است و امکان تشکیل دو پرونده وجود ندارد.`,
        }
      }
      if ((!cleanPhone || !existingPhone) && (!cleanNid || !existingNid || cleanNid === existingNid)) {
        return {
          duplicate: existing,
          reason: 'full_name',
          isArchived,
          message: isArchived
            ? `پرونده تکراری: بیمار ${label} با همین نام در بایگانی موجود است — از بخش بایگانی بازیابی کنید.`
            : `پرونده تکراری: بیمار ${label} قبلاً در سیستم ثبت شده است.`,
        }
      }
    }

    if (
      !options.allowSharedFamilyPhone &&
      !candidate.family_head_id &&
      cleanPhone.length >= 7 &&
      existingPhone &&
      existingPhone === cleanPhone
    ) {
      return {
        duplicate: existing,
        reason: 'phone',
        isArchived,
        message: isArchived
          ? `شماره تماس تکراری: این شماره متعلق به ${label} در بایگانی است — پرونده را بازیابی کنید یا عضو خانوار را مشخص نمایید.`
          : `شماره تماس تکراری: این شماره قبلاً برای ${label} ثبت شده است — اگر عضو دیگری از خانواده است، از فرم کامل «سرپرست خانوار» را انتخاب کنید.`,
      }
    }
  }

  return null
}
