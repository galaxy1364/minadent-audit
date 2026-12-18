export interface BillingOptionMeta {
  value: string
  label: string
  color: string
}

export const paymentMethods: BillingOptionMeta[] = [
  { value: 'cash', label: 'نقدی', color: 'success' },
  { value: 'card', label: 'کارت', color: 'primary' },
  { value: 'transfer', label: 'انتقال بانکی', color: 'accent' },
  { value: 'installment', label: 'اقساط', color: 'warning' },
  { value: 'cheque', label: 'چک', color: 'warning' },
  { value: 'cheque_endorsement', label: 'واگذاری چک (خرج شده)', color: 'info' },
  { value: 'insurance', label: 'بیمه', color: 'secondary' },
]

export const paymentStatuses: BillingOptionMeta[] = [
  { value: 'completed', label: 'تکمیل شده', color: 'success' },
  { value: 'pending', label: 'در انتظار', color: 'warning' },
  { value: 'failed', label: 'ناموفق', color: 'error' },
  { value: 'cancelled', label: 'لغو شده', color: 'error' },
  { value: 'voided', label: 'باطل شده', color: 'error' },
]

export const chequeStatuses: BillingOptionMeta[] = [
  { value: 'pending', label: 'در انتظار (نزد صندوق)', color: 'warning' },
  { value: 'deposited', label: 'واگذار به بانک (در جریان وصول)', color: 'primary' },
  { value: 'cleared', label: 'پاس شد', color: 'success' },
  { value: 'transferred', label: 'خرج شده (واگذار به غیر)', color: 'info' },
  { value: 'bounced', label: 'برگشت خورده', color: 'error' },
  { value: 'cancelled', label: 'لغو شده', color: 'error' },
]

export const planStatuses: BillingOptionMeta[] = [
  { value: 'active', label: 'فعال', color: 'success' },
  { value: 'completed', label: 'تکمیل شده', color: 'primary' },
  { value: 'defaulted', label: 'نکول', color: 'error' },
  { value: 'cancelled', label: 'لغو شده', color: 'error' },
]

export const pieColors = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

export const persianMonthNames = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
]
