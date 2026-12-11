/**
 * toothSurfaceAria.ts — ARIA Live Regions & Accessible Dental Surface Announcer
 *
 * Implements WCAG 2.2 AA accessibility standards for dental charting:
 * 1. Announces tooth selection and anatomical surface toggling (M, D, O/I, B/L, L/P).
 * 2. Provides bilingual (Persian & English) clinical terminology.
 * 3. Formats accessibility attributes (role="status", aria-live="polite", aria-atomic="true").
 */

function toPersianDigits(num: number | string): string {
  return String(num).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
}

export type DentalSurfaceCode = 'M' | 'D' | 'O' | 'I' | 'B' | 'L' | 'P'

export interface ToothSurfaceInfo {
  code: DentalSurfaceCode
  faName: string
  enName: string
  descriptionFa: string
}

export const TOOTH_SURFACES: Record<DentalSurfaceCode, ToothSurfaceInfo> = {
  M: {
    code: 'M',
    faName: 'مزیال (Mesial)',
    enName: 'Mesial',
    descriptionFa: 'سطح قدامی/رو به خط وسط دندان',
  },
  D: {
    code: 'D',
    faName: 'دیستال (Distal)',
    enName: 'Distal',
    descriptionFa: 'سطح خلفی/دور از خط وسط دندان',
  },
  O: {
    code: 'O',
    faName: 'اکلوزال (Occlusal)',
    enName: 'Occlusal',
    descriptionFa: 'سطح جونده دندان‌های خلفی',
  },
  I: {
    code: 'I',
    faName: 'اینسیزال (Incisal)',
    enName: 'Incisal',
    descriptionFa: 'لبه برنده دندان‌های قدامی',
  },
  B: {
    code: 'B',
    faName: 'باکال (Buccal)',
    enName: 'Buccal',
    descriptionFa: 'سطح رو به گونه دندان‌های خلفی',
  },
  L: {
    code: 'L',
    faName: 'لینگوال (Lingual)',
    enName: 'Lingual',
    descriptionFa: 'سطح رو به زبان دندان‌های فک پایین',
  },
  P: {
    code: 'P',
    faName: 'پالاتال (Palatal)',
    enName: 'Palatal',
    descriptionFa: 'سطح رو به کام دندان‌های فک بالا',
  },
}

export interface ToothAriaAnnouncement {
  text: string
  toothNumber: number
  surface?: DentalSurfaceCode
  action: 'selected' | 'deselected' | 'inspected'
  ariaAttributes: {
    role: 'status'
    'aria-live': 'polite' | 'assertive'
    'aria-atomic': 'true'
  }
}

/**
 * Generates an accessible screen-reader announcement when a tooth or its surfaces are clicked.
 */
export function createToothSurfaceAnnouncement(
  toothNumber: number,
  surface?: DentalSurfaceCode,
  isSelected: boolean = true
): ToothAriaAnnouncement {
  const toothFa = toPersianDigits(toothNumber)

  if (!surface) {
    return {
      text: `دندان شماره ${toothFa} انتخاب شد.`,
      toothNumber,
      action: isSelected ? 'selected' : 'deselected',
      ariaAttributes: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
      },
    }
  }

  const surfaceInfo = TOOTH_SURFACES[surface] || { faName: surface }
  const actionText = isSelected ? 'انتخاب شد' : 'حذف شد'

  return {
    text: `دندان شماره ${toothFa}، سطح ${surfaceInfo.faName} ${actionText}.`,
    toothNumber,
    surface,
    action: isSelected ? 'selected' : 'deselected',
    ariaAttributes: {
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true',
    },
  }
}
