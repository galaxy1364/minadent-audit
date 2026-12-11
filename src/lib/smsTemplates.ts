import { formatCurrency, toPersianDigits } from './persianDate'

export type SmsScenarioId =
  | 'appointment_reminder'
  | 'cheque_debt'
  | 'treatment_followup'
  | 'lab_ready'
  | 'implant_postop'
  | 'birthday_crm'

export interface SmsTemplatePreset {
  id: SmsScenarioId
  title: string
  category: string
  body: string
}

export interface SmsTemplateContext {
  patientName?: string
  date?: string
  time?: string
  doctorName?: string
  amount?: number
  chequeNumber?: string
  tooth?: string
  workType?: string
  clinicName?: string
}

export const PERSIAN_CLINIC_SMS_PRESETS: SmsTemplatePreset[] = [
  {
    id: 'appointment_reminder',
    title: 'یادآوری نوبت با نام بیمار',
    category: 'نوبت‌دهی',
    body: 'سلام {نام_بیمار} عزیز؛ نوبت شما در کلینیک {نام_کلینیک} برای تاریخ {تاریخ} ساعت {ساعت} نزد {نام_پزشک} ثبت شده است. لطفاً ۱۰ دقیقه پیش از موعد حضور یابید.',
  },
  {
    id: 'cheque_debt',
    title: 'یادآوری سررسید چک / مانده حساب',
    category: 'مالی و چک',
    body: 'سلام {نام_بیمار} گرامی؛ یادآوری می‌شود مبلغ {مبلغ} تومان بابت {شماره_چک} در تاریخ {تاریخ} سررسید دارد. با سپاس — کلینیک {نام_کلینیک}',
  },
  {
    id: 'treatment_followup',
    title: 'ادامه درمان و چکاپ چندماهه',
    category: 'پیگیری درمان',
    body: 'سلام {نام_بیمار} عزیز؛ جهت بررسی روند بهبود و تکمیل ادامه درمان ({نوع_کار} دندان {دندان}) لطفاً برای ویزیت چکاپ در کلینیک {نام_کلینیک} نوبت خود را هماهنگ فرمایید.',
  },
  {
    id: 'lab_ready',
    title: 'آماده شدن و تحویل کار لابراتوار',
    category: 'لابراتوار و پروتز',
    body: 'سلام {نام_بیمار} گرامی؛ سازه پروتزی شما ({نوع_کار} — دندان {دندان}) از لابراتوار تحویل گرفته شده و آماده نصب است. لطفاً جهت تعیین زمان سمان با کلینیک {نام_کلینیک} تماس بگیرید.',
  },
  {
    id: 'implant_postop',
    title: 'مراقبت پساویزیت ایمپلنت و جراحی',
    category: 'ایمپلنت و جراحی',
    body: 'سلام {نام_بیمار} عزیز؛ امیدواریم پس از جراحی دندان {دندان} در وضعیت مطلوبی باشید. مصرف به‌موقع داروها و شست‌وشوی ملایم دهان فراموش نشود. در صورت هرگونه سوال با {نام_کلینیک} در ارتباط باشید.',
  },
  {
    id: 'birthday_crm',
    title: 'تبریک تولد و دعوت به چکاپ (CRM)',
    category: 'باشگاه بیماران',
    body: 'زادروزتان مبارک {نام_بیمار} عزیز! هدیه کلینیک {نام_کلینیک} به شما: چکاپ تخصصی رایگان و ۲۰٪ تخفیف جرم‌گیری و زیبایی تا پایان این ماه.',
  },
]

/**
 * Replaces template placeholders with formatted Persian clinic values.
 */
export function renderSmsTemplate(template: string, ctx: SmsTemplateContext): string {
  const clinic = ctx.clinicName?.trim() || 'مینادنتال'
  const patient = ctx.patientName?.trim() || 'بیمار گرامی'
  const date = ctx.date?.trim() || 'مقرر'
  const time = ctx.time?.trim() || 'مقرر'
  const doctor = ctx.doctorName?.trim() || 'پزشک معالج'
  const amount =
    typeof ctx.amount === 'number' && ctx.amount > 0
      ? toPersianDigits(formatCurrency(ctx.amount))
      : 'مربوطه'
  const cheque = ctx.chequeNumber?.trim() || 'پرونده مالی'
  const tooth = ctx.tooth?.trim() || 'مربوطه'
  const workType = ctx.workType?.trim() || 'درمان تخصصی'

  return template
    .replaceAll('{نام_کلینیک}', clinic)
    .replaceAll('{نام_بیمار}', patient)
    .replaceAll('{تاریخ}', date)
    .replaceAll('{ساعت}', time)
    .replaceAll('{نام_پزشک}', doctor)
    .replaceAll('{مبلغ}', amount)
    .replaceAll('{شماره_چک}', cheque)
    .replaceAll('{دندان}', tooth)
    .replaceAll('{نوع_کار}', workType)
}
