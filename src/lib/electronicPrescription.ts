/**
 * electronicPrescription.ts — Electronic Dental Prescription Standard (E-Rx)
 *
 * Local prescription formatting and FHIR R4 export. Insurance portal acceptance
 * requires an independently verified provider integration.
 *
 * Features:
 * - Tracking code validation (کد رهگیری سامانه نسخه الکترونیک)
 * - FHIR R4 collection export with one MedicationRequest per medication
 * - Formatted text token generation for direct portal clipboard insertion
 * - Patient SMS notification generation with tracking code
 */

import { Prescription, Patient, Doctor } from '../types'
import { toPersianDigits, toJalaliStringPretty } from './persianDate'
import { escapeHtml } from './printDocument'

export type InsuranceSystemType = 'tamin' | 'salamat' | 'armed_forces' | 'other'

export interface InsuranceSystemMeta {
  key: InsuranceSystemType
  label: string
  portalUrl: string
  codePrefix: string
}

export const INSURANCE_SYSTEMS: Record<InsuranceSystemType, InsuranceSystemMeta> = {
  tamin: {
    key: 'tamin',
    label: 'تأمین اجتماعی (ep.tamin.ir)',
    portalUrl: 'https://ep.tamin.ir',
    codePrefix: 'TMN',
  },
  salamat: {
    key: 'salamat',
    label: 'بیمه سلامت ایران (IHIO)',
    portalUrl: 'https://eservices.ihio.gov.ir',
    codePrefix: 'SLM',
  },
  armed_forces: {
    key: 'armed_forces',
    label: 'نیروهای مسلح (ساتا)',
    portalUrl: 'https://esata.ir',
    codePrefix: 'SAT',
  },
  other: {
    key: 'other',
    label: 'سایر / نسخه آزاد',
    portalUrl: '',
    codePrefix: 'RX',
  },
}

export const INSURANCE_SYSTEM_OPTIONS: { value: InsuranceSystemType; label: string }[] = Object.values(
  INSURANCE_SYSTEMS
).map((s) => ({
  value: s.key,
  label: s.label,
}))

export interface ParsedMedicationItem {
  drugName: string
  dosage: string
  frequency: string
  instructions: string
  quantity?: number
  durationDays?: number
  form?: string
}

export function extractMedicationsText(meds: Prescription['medications']): string {
  if (!meds) return ''
  if (typeof meds === 'string') return meds
  if (typeof meds === 'object' && 'text' in meds && typeof meds.text === 'string') return meds.text
  if (typeof meds === 'object' && 'items' in meds && Array.isArray((meds as any).items)) {
    return (meds as any).items
      .map((it: any) => `${it.name || it.drug_name || ''} | ${it.dose || it.dosage || ''} | ${it.frequency || ''}`)
      .join('\n')
  }
  if (Array.isArray(meds)) {
    return meds
      .map((it: any) => `${it.name || it.drug_name || ''} | ${it.dose || it.dosage || ''} | ${it.frequency || ''}`)
      .join('\n')
  }
  return ''
}

/**
 * Parses raw newline-delimited prescription text into structured items.
 * Lines can be in format: "نام دارو | دوز | تکرار و دستور"
 */
export function parseMedicationsText(text: string): ParsedMedicationItem[] {
  if (!text || !text.trim()) return []

  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim())
      if (parts.length >= 3) {
        return {
          drugName: parts[0],
          dosage: parts[1],
          frequency: parts[2],
          instructions: parts.slice(3).join(' - ') || parts[2],
        }
      }
      if (parts.length === 2) {
        return {
          drugName: parts[0],
          dosage: parts[1],
          frequency: 'طبق دستور پزشک',
          instructions: 'طبق دستور',
        }
      }
      return {
        drugName: line,
        dosage: '-',
        frequency: 'طبق دستور پزشک',
        instructions: 'طبق دستور',
      }
    })
}

/**
 * Validates electronic prescription tracking code.
 * Standard Iranian E-Rx tracking code is 4 to 16 alphanumeric digits.
 */
export function validateElectronicTrackingCode(code: string | null | undefined): {
  isValid: boolean
  error: string | null
} {
  if (!code || !code.trim()) {
    return { isValid: false, error: 'کد رهگیری نمی‌تواند خالی باشد.' }
  }

  const clean = code.trim().toUpperCase()
  if (clean.length < 4 || clean.length > 16) {
    return { isValid: false, error: 'کد رهگیری باید بین ۴ تا ۱۶ کاراکتر باشد.' }
  }

  // Alphanumeric with optional dashes
  if (!/^[A-Z0-9-]+$/i.test(clean)) {
    return { isValid: false, error: 'کد رهگیری فقط شامل حروف انگلیسی، اعداد و خط تیره می‌باشد.' }
  }

  return { isValid: true, error: null }
}

export interface FhirMedicationRequest {
  resourceType: 'MedicationRequest'
  id: string
  status: string
  intent: 'order'
  contained: Array<{ resourceType: 'Patient' | 'Practitioner'; id: string; name: { text: string }[] }>
  subject: { reference: string }
  requester?: { reference: string }
  medicationCodeableConcept: { text: string }
  dosageInstruction: { text: string }[]
  authoredOn: string
  identifier?: { value: string }[]
  note?: { text: string }[]
}

export interface ElectronicPrescriptionExportPayload {
  resourceType: 'Bundle'
  type: 'collection'
  entry: { resource: FhirMedicationRequest }[]
}

/**
 * FHIR R4 collection: one MedicationRequest per drug, with local contained
 * references. Free-text instructions are preserved without guessing dose codes.
 * Export alone does not submit to, or certify acceptance by, an insurer.
 */
export function exportElectronicPrescriptionPayload(
  rx: Prescription,
  patient: Patient,
  doctor?: Doctor | null
): ElectronicPrescriptionExportPayload {
  const statuses = new Set([
    'active',
    'on-hold',
    'cancelled',
    'completed',
    'entered-in-error',
    'stopped',
    'draft',
    'unknown',
  ])
  const status = statuses.has(rx.status || '') ? rx.status : 'unknown'
  const id = (rx.id || 'prescription').replace(/[^A-Za-z0-9.-]/g, '-').slice(0, 54)
  return {
    resourceType: 'Bundle',
    type: 'collection',
    entry: parseMedicationsText(extractMedicationsText(rx.medications)).map((med, index) => ({
      resource: {
        resourceType: 'MedicationRequest',
        id: id + '-' + (index + 1),
        status,
        intent: 'order',
        contained: [
          {
            resourceType: 'Patient',
            id: 'patient',
            name: [{ text: [patient.first_name, patient.last_name].filter(Boolean).join(' ') || 'نامشخص' }],
          },
          ...(doctor
            ? [{ resourceType: 'Practitioner' as const, id: 'prescriber', name: [{ text: doctor.name || 'نامشخص' }] }]
            : []),
        ],
        subject: { reference: '#patient' },
        ...(doctor ? { requester: { reference: '#prescriber' } } : {}),
        medicationCodeableConcept: { text: med.drugName },
        dosageInstruction: [{ text: [med.dosage, med.frequency, med.instructions].filter(Boolean).join(' | ') }],
        authoredOn: rx.created_at,
        ...(rx.electronic_tracking_code ? { identifier: [{ value: rx.electronic_tracking_code }] } : {}),
        ...(rx.notes ? { note: [{ text: rx.notes }] } : {}),
      },
    })),
  }
}

/** Alias for FHIR R4 standard collection export */
export const exportPrescriptionToFhirCollection = exportElectronicPrescriptionPayload

/**
 * Formats a clipboard text summary for quick copy-pasting into insurer web portals (Tamin / Salamat).
 */
export function formatPrescriptionForInsurancePortal(
  rx: Prescription,
  patient: Patient,
  doctor?: Doctor | null
): string {
  const medsText = extractMedicationsText(rx.medications)
  const parsedMeds = parseMedicationsText(medsText)
  const patientName = `${patient.first_name || ''} ${patient.last_name || ''}`.trim()
  const systemMeta = INSURANCE_SYSTEMS[(rx.insurance_system as InsuranceSystemType) || 'tamin']

  const lines: string[] = [
    `=== نسخه الکترونیک دندانپزشکی (${systemMeta.label}) ===`,
    `کد رهگیری: ${rx.electronic_tracking_code || 'ثبت‌نشده'}`,
    `نام بیمار: ${patientName} | کد ملی: ${patient.national_id || '-'}`,
    `شماره بیمه: ${patient.insurance_number || '-'}`,
    `پزشک معالج: ${doctor?.name ? `دکتر ${doctor.name}` : '-'} | نظام‌پزشکی: ${doctor?.medical_council_number || doctor?.license_number || '-'}`,
    `تاریخ: ${toJalaliStringPretty(rx.created_at)}`,
    '--- اقلام دارویی ---',
  ]

  parsedMeds.forEach((m, idx) => {
    lines.push(`${idx + 1}. ${m.drugName} | ${m.dosage} | ${m.frequency}`)
  })

  if (rx.notes) {
    lines.push(`توضیحات: ${rx.notes}`)
  }

  return lines.join('\n')
}

/**
 * Formats an official SMS text message with tracking code to send to the patient.
 */
export function formatPrescriptionPatientSms(
  rx: Prescription,
  patient: Patient,
  clinicName = 'کلینیک دندانپزشکی مینا'
): string {
  const patientName = `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || 'مراجع گرامی'
  const trackingCode = rx.electronic_tracking_code ? toPersianDigits(rx.electronic_tracking_code) : '-'
  const systemMeta = INSURANCE_SYSTEMS[(rx.insurance_system as InsuranceSystemType) || 'tamin']

  return `${patientName} عزیز،
نسخه دارویی شما در سامانه ${systemMeta.label} با موفقیت ثبت شد.
کد رهگیری نسخه: ${trackingCode}
با ارائه این کد رهگیری و کارت ملی به کلیه داروخانه‌ها، می‌توانید داروی خود را دریافت نمایید.
${clinicName}`
}

/**
 * Generates an HTML badge string representing electronic tracking status.
 */
export function renderElectronicTrackingBadgeHtml(rx: Prescription): string {
  if (!rx.electronic_tracking_code) {
    return ''
  }

  const systemMeta = INSURANCE_SYSTEMS[(rx.insurance_system as InsuranceSystemType) || 'tamin']
  const code = escapeHtml(toPersianDigits(rx.electronic_tracking_code))

  return `
    <div style="display: inline-flex; align-items: center; gap: 6px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; padding: 4px 10px; font-size: 11px; color: #065f46; font-weight: bold;">
      <span>کد رهگیری نسخه الکترونیک (${escapeHtml(systemMeta.label)}):</span>
      <span style="font-family: monospace; font-size: 13px; letter-spacing: 1px; color: #047857;">${code}</span>
    </div>
  `
}
