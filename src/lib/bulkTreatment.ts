/**
 * MOD-FEAT-002 | ورود دسته‌ای طرح درمان
 *
 * ### مشکل (نیمه‌ی دوم درخواست AUD-010)
 * نمای پیشرفت ساخته شد (MOD-FEAT-001)، ولی ثبت اولیه‌ی ۴۰ کار
 * همچنان یعنی ۴۰ بار باز کردن ویزارد ۴ مرحله‌ای. یعنی دقیقاً همان
 * مرحله‌ای که کاربر گفت «بیمار یک بار می‌آید» عملاً غیرعملی بود.
 *
 * ### راه‌حل: سبد
 * دندانپزشک به‌ترتیب «دندان، بعد کار» فکر می‌کند. این ماژول همان
 * را مدل می‌کند: اقلام در یک سبد جمع می‌شوند، جمع کل زنده محاسبه
 * می‌شود، و در پایان **یک‌جا** ذخیره می‌شوند.
 *
 * منطق جدا از UI است تا قابل تست باشد — به‌ویژه محاسبه‌ی مالی که
 * طبق استاندارد پروژه باید دقیق باشد.
 */
import { securePrefixedId } from './secureId'

export interface BasketItem {
  /** شناسه‌ی موقت فقط برای React key و حذف — به دیتابیس نمی‌رود */
  tempId: string
  toothNumber: string
  procedureCode: string
  procedureName: string
  unitPrice: number
  quantity: number
  discount: number
  /** وضعیت درمان در ثبت دسته‌ای (برنامه‌ریزی، در حال انجام یا تکمیل‌شده) */
  status?: 'planned' | 'in_progress' | 'completed'
}

/** جمع یک قلم پس از تخفیف — هرگز منفی نمی‌شود */
export function itemTotal(item: BasketItem): number {
  const rawPrice = Number(item.unitPrice)
  const rawQty = Number(item.quantity)
  const rawDisc = Number(item.discount)
  const price = Number.isFinite(rawPrice) ? Math.max(0, rawPrice) : 0
  const qty = Number.isFinite(rawQty) ? Math.max(0, rawQty) : 0
  const gross = price * qty
  const discount = Number.isFinite(rawDisc) ? Math.max(0, rawDisc) : 0
  return Math.max(0, gross - discount)
}

/** جمع کل سبد */
export function basketTotal(items: BasketItem[]): number {
  return items.reduce((sum, i) => sum + itemTotal(i), 0)
}

/** تعداد دندان‌های درگیر — برای نمایش خلاصه */
export function distinctTeeth(items: BasketItem[]): number {
  return new Set(items.filter((i) => i.toothNumber.trim()).map((i) => i.toothNumber.trim())).size
}

/**
 * آیا این قلم دقیقاً تکراری است؟
 *
 * چرا فقط هشدار و نه مسدودسازی: دو ترمیم روی یک دندان در دو سطح
 * مختلف کاملاً واقعی است (مثلاً مزیال و دیستال). ولی دو بار ثبت
 * اتفاقی همان رویه روی همان دندان هم رایج است. پس تشخیص می‌دهیم
 * و به کاربر می‌گوییم، ولی تصمیم با اوست.
 */
export function findDuplicate(items: BasketItem[], candidate: Omit<BasketItem, 'tempId'>): BasketItem | null {
  const cTooth = candidate.toothNumber.trim()
  const cCode = candidate.procedureCode.trim()
  const cName = candidate.procedureName.trim()
  return (
    items.find((i) => {
      if (i.toothNumber.trim() !== cTooth) return false
      if (cCode) return i.procedureCode.trim() === cCode
      return i.procedureCode.trim() === '' && i.procedureName.trim() === cName
    }) ?? null
  )
}

/**
 * افزودن یک رویه روی چندین دندان (یا به صورت عمومی بدون شماره دندان) به سبد درمان.
 * هر دندان انتخاب‌شده به یک ردیف مجزای استاندارد با وضعیت انتخابی تبدیل می‌شود تا
 * پزشک بتواند چند دندان و چند کار متفاوت را یک‌جا در یک ویزیت ثبت کند.
 */
export function buildMultiToothBasketItems(
  teeth: string[],
  proc: { code: string; name: string; defaultPrice?: number | null },
  status: 'planned' | 'in_progress' | 'completed' = 'planned',
  existing: BasketItem[] = []
): { added: BasketItem[]; skippedDuplicates: string[] } {
  const normalizedTeeth = Array.from(
    new Set(teeth.map((t) => String(t || '').trim()).filter(Boolean))
  )
  const targetTeeth = normalizedTeeth.length > 0 ? normalizedTeeth : ['']
  const added: BasketItem[] = []
  const skippedDuplicates: string[] = []
  const running = [...existing]

  for (const toothNumber of targetTeeth) {
    const candidate: Omit<BasketItem, 'tempId'> = {
      toothNumber,
      procedureCode: proc.code,
      procedureName: proc.name,
      unitPrice: Number(proc.defaultPrice) || 0,
      quantity: 1,
      discount: 0,
      status,
    }
    if (findDuplicate(running, candidate)) {
      skippedDuplicates.push(toothNumber || 'عمومی')
      continue
    }
    const created: BasketItem = { ...candidate, tempId: makeTempId() }
    added.push(created)
    running.push(created)
  }

  return { added, skippedDuplicates }
}

/**
 * اعتبارسنجی قبل از ذخیره.
 * طبق ممنوعیت‌های پروژه: فیلد اجباری باید واقعاً جلوی ادامه را
 * بگیرد، نه فقط هشدار بدهد.
 */
export function validateBasket(items: BasketItem[]): string | null {
  if (items.length === 0) return 'حداقل یک درمان به سبد اضافه کنید'
  for (const i of items) {
    if (!i.procedureName.trim()) return 'یکی از اقلام رویه‌ی درمانی ندارد'
    const price = Number(i.unitPrice)
    const qty = Number(i.quantity)
    const disc = Number(i.discount)
    if (!Number.isFinite(price) || price <= 0) return `قیمت «${i.procedureName}» وارد نشده است`
    if (!Number.isFinite(qty) || qty <= 0) return `تعداد «${i.procedureName}» نامعتبر است`
    if (!Number.isFinite(disc) || disc < 0) return `تخفیف «${i.procedureName}» نمی‌تواند منفی یا نامعتبر باشد`
    if (disc > price * qty) {
      return `تخفیف «${i.procedureName}» از مبلغ کل بیشتر است`
    }
  }
  return null
}

/** شناسه‌ی موقت یکتا برای اقلام سبد */
export function makeTempId(): string {
  return securePrefixedId('tmp')
}
