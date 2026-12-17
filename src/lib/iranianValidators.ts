/**
 * iranianValidators.ts — Comprehensive Iranian Identity, Banking & Localization Validators
 *
 * Covers:
 * - Persian/Arabic letter & digit normalization (۰-۹, ٠-٩, ي/ی, ك/ک)
 * - Iranian 10-digit National ID (کد ملی) official mod-11 check digit
 * - 16-digit Iranian Bank Card (شماره کارت) Luhn validation + automatic BIN bank detection
 * - 26-character Iranian IBAN / Sheba (شماره شبا IR...) ISO-7064 mod-97 check digit + bank lookup
 * - Iranian mobile phone (09xx) & 10-digit postal code (کد پستی) validation
 */

const PERSIAN_TO_EN: Record<string, string> = {
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
}

export function normalizeDigitsAndPersianChars(value: string | null | undefined): string {
  if (!value) return ''
  return String(value)
    .replace(/[۰-۹٠-٩]/g, (ch) => PERSIAN_TO_EN[ch] ?? ch)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .trim()
}

export interface NationalIdValidationResult {
  isValid: boolean
  normalized: string
  reasonFa?: string
}

export function validateIranianNationalId(raw: string | null | undefined): NationalIdValidationResult {
  const digits = normalizeDigitsAndPersianChars(raw).replace(/\D/g, '')
  if (digits.length !== 10) {
    return { isValid: false, normalized: digits, reasonFa: 'کد ملی باید دقیقاً ۱۰ رقم باشد.' }
  }
  if (/^(\d)\1{9}$/.test(digits)) {
    return { isValid: false, normalized: digits, reasonFa: 'کد ملی با ارقام تکراری معتبر نیست.' }
  }

  let sum = 0
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * (10 - i)
  }
  const remainder = sum % 11
  const expected = remainder < 2 ? remainder : 11 - remainder
  const actual = Number(digits[9])

  if (actual !== expected) {
    return { isValid: false, normalized: digits, reasonFa: 'رقم کنترلی کد ملی نامعتبر است.' }
  }
  return { isValid: true, normalized: digits }
}

const IRANIAN_BANK_BINS: Record<string, string> = {
  '603799': 'بانک ملی ایران',
  '589210': 'بانک سپه',
  '627648': 'بانک توسعه صادرات',
  '627961': 'بانک صنعت و معدن',
  '603770': 'بانک کشاورزی',
  '628023': 'بانک مسکن',
  '627760': 'پست بانک ایران',
  '502908': 'بانک توسعه تعاون',
  '627412': 'بانک اقتصاد نوین',
  '622106': 'بانک پارسیان',
  '502229': 'بانک پاسارگاد',
  '639347': 'بانک پاسارگاد',
  '627488': 'بانک کارآفرین',
  '621986': 'بانک سامان',
  '639346': 'بانک سینا',
  '639607': 'بانک سرمایه',
  '636214': 'بانک آینده',
  '502806': 'بانک شهر',
  '504706': 'بانک شهر',
  '502938': 'بانک دی',
  '603769': 'بانک صادرات ایران',
  '610433': 'بانک ملت',
  '991975': 'بانک ملت',
  '627353': 'بانک تجارت',
  '585983': 'بانک تجارت',
  '589463': 'بانک رفاه کارگران',
  '639599': 'بانک قوامین',
  '606373': 'بانک قرض‌الحسنه مهر ایران',
  '504172': 'بانک قرض‌الحسنه رسالت',
  '505416': 'بانک گردشگری',
  '505785': 'بانک ایران‌زمین',
  '585947': 'بانک خاورمیانه',
  '62198619': 'بلوبانک (سامان)',
}

export function detectIranianBankByCard(raw: string | null | undefined): string | null {
  const digits = normalizeDigitsAndPersianChars(raw).replace(/\D/g, '')
  if (digits.length < 6) return null
  if (digits.length >= 8 && IRANIAN_BANK_BINS[digits.slice(0, 8)]) {
    return IRANIAN_BANK_BINS[digits.slice(0, 8)]
  }
  return IRANIAN_BANK_BINS[digits.slice(0, 6)] ?? null
}

export interface BankCardValidationResult {
  isValid: boolean
  normalized: string
  formatted: string
  bankName: string | null
  reasonFa?: string
}

export function validateBankCardNumber(raw: string | null | undefined): BankCardValidationResult {
  const digits = normalizeDigitsAndPersianChars(raw).replace(/\D/g, '')
  const formatted = digits.replace(/(\d{4})(?=\d)/g, '$1-')
  const bankName = detectIranianBankByCard(digits)

  if (digits.length !== 16) {
    return {
      isValid: false,
      normalized: digits,
      formatted,
      bankName,
      reasonFa: 'شماره کارت بانکی باید ۱۶ رقم باشد.',
    }
  }

  // Standard 16-digit Luhn checksum used by Iranian Shetab cards
  let sum = 0
  for (let i = 0; i < 16; i++) {
    let d = Number(digits[i])
    if (i % 2 === 0) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
  }

  if (sum % 10 !== 0) {
    return {
      isValid: false,
      normalized: digits,
      formatted,
      bankName,
      reasonFa: 'شماره کارت واردشده دارای رقم کنترلی نامعتبر است.',
    }
  }

  return { isValid: true, normalized: digits, formatted, bankName }
}

const IRANIAN_SHEBA_BANKS: Record<string, string> = {
  '010': 'بانک مرکزی',
  '011': 'بانک صنعت و معدن',
  '012': 'بانک ملت',
  '013': 'بانک رفاه کارگران',
  '014': 'بانک مسکن',
  '015': 'بانک سپه',
  '016': 'بانک کشاورزی',
  '017': 'بانک ملی ایران',
  '018': 'بانک تجارت',
  '019': 'بانک صادرات ایران',
  '020': 'بانک توسعه صادرات',
  '021': 'پست بانک ایران',
  '022': 'بانک توسعه تعاون',
  '053': 'بانک کارآفرین',
  '054': 'بانک پارسیان',
  '055': 'بانک اقتصاد نوین',
  '056': 'بانک سامان',
  '057': 'بانک پاسارگاد',
  '058': 'بانک سرمایه',
  '059': 'بانک سینا',
  '060': 'بانک قرض‌الحسنه مهر ایران',
  '061': 'بانک شهر',
  '062': 'بانک آینده',
  '064': 'بانک گردشگری',
  '066': 'بانک دی',
  '069': 'بانک ایران‌زمین',
  '070': 'بانک قرض‌الحسنه رسالت',
  '078': 'بانک خاورمیانه',
}

export interface ShebaValidationResult {
  isValid: boolean
  normalized: string
  formatted: string
  bankCode: string
  bankName: string | null
  reasonFa?: string
}

/** Validates an Iranian 26-character IBAN / Sheba (IR + 24 digits) via ISO-7064 mod-97. */
export function validateIranianSheba(raw: string | null | undefined): ShebaValidationResult {
  const cleaned = normalizeDigitsAndPersianChars(raw).toUpperCase().replace(/[^A-Z0-9]/g, '')
  const normalized = cleaned.startsWith('IR') ? cleaned : /^\d{24}$/.test(cleaned) ? `IR${cleaned}` : cleaned
  const bankCode = normalized.length >= 7 ? normalized.slice(4, 7) : ''
  const bankName = IRANIAN_SHEBA_BANKS[bankCode] ?? null
  const formatted = normalized.replace(/^IR(\d{2})(\d{4})(\d{4})(\d{4})(\d{4})(\d{4})(\d{2})$/, 'IR$1 $2 $3 $4 $5 $6 $7')

  if (!/^IR\d{24}$/.test(normalized)) {
    return {
      isValid: false,
      normalized,
      formatted: normalized,
      bankCode,
      bankName,
      reasonFa: 'شماره شبا باید با IR شروع شده و مجموعاً ۲۶ کاراکتر (IR + ۲۴ رقم) باشد.',
    }
  }

  // Move "IR" + check digits to the end ("I"=18, "R"=27 -> "1827") and compute mod 97 incrementally
  const rearranged = `${normalized.slice(4)}1827${normalized.slice(2, 4)}`
  let remainder = 0
  for (let i = 0; i < rearranged.length; i++) {
    remainder = (remainder * 10 + Number(rearranged[i])) % 97
  }

  if (remainder !== 1) {
    return {
      isValid: false,
      normalized,
      formatted,
      bankCode,
      bankName,
      reasonFa: 'شماره شبا با استاندارد کنترلی ISO-7064 مطابقت ندارد.',
    }
  }

  return { isValid: true, normalized, formatted, bankCode, bankName }
}

export function validateIranianMobile(raw: string | null | undefined): {
  isValid: boolean
  normalized: string
  reasonFa?: string
} {
  let digits = normalizeDigitsAndPersianChars(raw).replace(/\D/g, '')
  if (digits.startsWith('98') && digits.length === 12) {
    digits = `0${digits.slice(2)}`
  }
  const ok = /^09\d{9}$/.test(digits)
  return ok
    ? { isValid: true, normalized: digits }
    : { isValid: false, normalized: digits, reasonFa: 'شماره موبایل معتبر ایران باید ۱۱ رقم و با ۰۹ شروع شود.' }
}

export function validateIranianPostalCode(raw: string | null | undefined): {
  isValid: boolean
  normalized: string
  reasonFa?: string
} {
  const digits = normalizeDigitsAndPersianChars(raw).replace(/\D/g, '')
  const ok = /^[13456789]\d{9}$/.test(digits) && !digits.slice(0, 5).includes('0') && !digits.slice(0, 5).includes('2')
  return ok
    ? { isValid: true, normalized: digits }
    : { isValid: false, normalized: digits, reasonFa: 'کد پستی معتبر باید ۱۰ رقم بدون ۰ یا ۲ در ۵ رقم اول باشد.' }
}
