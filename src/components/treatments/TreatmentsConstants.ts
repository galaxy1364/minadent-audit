export const encounterStatuses: { value: string; label: string; color: string }[] = [
  { value: 'open', label: 'باز', color: 'warning' },
  { value: 'in_progress', label: 'جاری', color: 'primary' },
  { value: 'completed', label: 'تکمیل', color: 'success' },
  { value: 'cancelled', label: 'لغو', color: 'error' },
]

export const procedureCategories: Record<string, string> = {
  restorative: 'ترمیمی',
  endodontics: 'عصب‌کشی',
  surgery: 'جراحی',
  prosthetics: 'پروتز',
  orthodontics: 'ارتودنسی',
  pediatric: 'اطفال',
  preventive: 'پیشگیری',
  diagnostic: 'تشخیصی',
  cosmetic: 'زیبایی',
  implant: 'ایمپلنت',
  periodontics: 'لثه',
  other: 'سایر',
}

export const treatmentStatuses: { value: string; label: string }[] = [
  { value: 'planned', label: 'طرح' },
  { value: 'in_progress', label: 'جاری' },
  { value: 'completed', label: 'تکمیل' },
  { value: 'cancelled', label: 'لغو' },
]

export const labWorkTypes: { value: string; label: string }[] = [
  { value: 'crown', label: 'روکش' },
  { value: 'bridge', label: 'پل' },
  { value: 'post', label: 'پست' },
  { value: 'post_and_core', label: 'پست و کور' },
  { value: 'denture', label: 'دنچر' },
  { value: 'partial_denture', label: 'دنچر پارسیل' },
  { value: 'implant_crown', label: 'روکش ایمپلنت' },
  { value: 'implant_abutment', label: 'آباتمنت ایمپلنت' },
  { value: 'veneer', label: 'ونیر' },
  { value: 'inlay', label: 'اینله' },
  { value: 'onlay', label: 'اونله' },
  { value: 'night_guard', label: 'محافظ شب' },
  { value: 'orthodontic_appliance', label: 'اپلایانس ارتودنسی' },
  { value: 'flipper', label: 'فلیپر' },
  { value: 'retainer', label: 'ریتینر' },
  { value: 'other', label: 'سایر' },
]

export const labMaterials: { value: string; label: string }[] = [
  { value: 'zirconia', label: 'زیرکونیا' },
  { value: 'porcelain', label: 'پرسلن' },
  { value: 'metal_ceramic', label: 'متال سرامیک' },
  { value: 'composite', label: 'کامپوزیت' },
  { value: 'acrylic', label: 'آکریل' },
  { value: 'pmma', label: 'PMMA' },
  { value: 'emax', label: 'ایمکس (E.max)' },
  { value: 'titanium', label: 'تیتانیوم' },
  { value: 'cobalt_chrome', label: 'کبالت کروم' },
  { value: 'gold', label: 'طلایی' },
  { value: 'other', label: 'سایر' },
]

export const CHART_COLORS = [
  '#0ea5e9',
  '#8b5cf6',
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#6366f1',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#84cc16',
  '#06b6d4',
  '#a855f7',
]
