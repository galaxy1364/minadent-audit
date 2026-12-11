/**
 * MOD-FEAT-028 | خلاصه‌ی چک‌های یک بیمار
 *
 * قانونی که مهدی تعریف کرد:
 *
 *   «کلاً چک تا پاس نشه بدهی حساب بشود… دو مدل چک داریم: یکی که بیمار
 *    ماه‌به‌ماه پرداخت می‌کنه و خودش پاس می‌شه، و یکی چک ضمانت که ما
 *    خرجش نمی‌کنیم — براش اقساط تعریف می‌شه و تا تسویه‌ی کامل بدهی
 *    محسوب می‌شه… ولی قابل مدیریت باشه.»
 *
 * **هیچ‌کدام از این‌ها ریاضی مانده را عوض نمی‌کند.** `calcPatientBalance`
 * فقط پرداخت‌های ثبت‌شده را می‌شمارد، و یک چک تنها وقتی به پرداخت تبدیل
 * می‌شود که پاس شود. آن رفتار از قبل با قانون بالا می‌خواند.
 *
 * What was missing is not the arithmetic — it is the answer to «has this
 * patient given us a cheque, and when is it due?». A balance of five
 * million means something very different when two million of it is
 * sitting in a cheque dated next month, and the screens showed no
 * difference at all.
 *
 * A guarantee cheque with no payment plan behind it is flagged, because
 * the whole point of taking one is that instalments are then defined
 * against it. A guarantee held with no schedule is collateral nobody is
 * collecting on.
 */

export interface ChequeLike {
  id: string
  patient_id: string
  amount: number
  due_date: string
  status: string
  purpose: 'payment' | 'guarantee'
  payment_plan_id: string | null
  bank_name?: string | null
  cheque_number?: string | null
  sayad_id?: string | null
  transferred_to_name?: string | null
  transferred_to_type?: string | null
  transferred_date?: string | null
  transferred_notes?: string | null
  guarantee_status?: 'held' | 'returned' | 'claimed' | null
  guarantee_returned_at?: string | null
  guarantee_return_notes?: string | null
}

/** وضعیت‌هایی که یعنی چک هنوز در جریان و نزد صندوق کلینیک است. */
const IN_FLIGHT = ['pending', 'deposited']

export interface ChequeGroup {
  count: number
  total: number
  /** نزدیک‌ترین سررسید، برای اینکه بشود گفت «کِی». */
  nextDue: string | null
}

export interface ChequeSummary {
  /** چک‌های پرداخت که هنوز پاس نشده‌اند — بخشی از بدهی، ولی در راه. */
  inFlight: ChequeGroup
  /** چک‌های خرج‌شده و واگذارشده به اشخاص یا مراکز دیگر (تامین‌کننده، لابراتوار، پزشک). */
  transferred: ChequeGroup
  /** چک‌های ضمانت فعال نزد کلینیک — خرج نمی‌شوند و هرگز پرداخت حساب نمی‌شوند. */
  guarantee: ChequeGroup
  /** چک‌های ضمانت مسترد شده به بیمار پس از تسویه حساب. */
  guaranteeReturned: ChequeGroup
  /** چک ضمانتی که هیچ طرح قسطی پشتش نیست — وثیقه‌ای که کسی وصولش نمی‌کند. */
  guaranteeWithoutPlan: number
  /** چک برگشتی — بدهی سر جایش است و نیازمند اقدام فوری. */
  bounced: ChequeGroup
  /** آیا اصلاً چکی از این بیمار هست. */
  hasAny: boolean

  // Aggregated cardex & financial metrics
  totalCount: number
  pendingCount: number
  pendingTotal: number
  depositedCount: number
  depositedTotal: number
  bouncedCount: number
  bouncedTotal: number
  transferredCount: number
  transferredTotal: number
  guaranteeCount: number
  guaranteeTotal: number
  guaranteeReturnedCount: number
  guaranteeReturnedTotal: number
}

function group(list: ChequeLike[]): ChequeGroup {
  const dues = list
    .map((c) => c.due_date)
    .filter(Boolean)
    .sort()
  return {
    count: list.length,
    total: list.reduce((sum, c) => sum + (c.amount || 0), 0),
    nextDue: dues[0] ?? null,
  }
}

export function summariseCheques(cheques: ChequeLike[], patientId?: string): ChequeSummary {
  const mine = patientId ? cheques.filter((c) => c.patient_id === patientId) : cheques

  const pendingList = mine.filter((c) => c.status === 'pending' && c.purpose !== 'guarantee')
  const depositedList = mine.filter((c) => c.status === 'deposited')
  const inFlight = mine.filter(
    (c) => (c.purpose === 'payment' || (c as any).purpose === 'treatment') && IN_FLIGHT.includes(c.status)
  )
  const transferred = mine.filter((c) => c.status === 'transferred')
  // Active guarantee held by the clinic (not returned or cancelled)
  const guarantee = mine.filter(
    (c) => c.purpose === 'guarantee' && c.status !== 'cancelled' && c.guarantee_status !== 'returned'
  )
  const guaranteeReturned = mine.filter((c) => c.purpose === 'guarantee' && c.guarantee_status === 'returned')
  const bounced = mine.filter((c) => c.status === 'bounced')

  const totalCount = mine.length
  const pendingCount = pendingList.length
  const pendingTotal = pendingList.reduce((sum, c) => sum + (c.amount || 0), 0)
  const depositedCount = depositedList.length
  const depositedTotal = depositedList.reduce((sum, c) => sum + (c.amount || 0), 0)
  const bouncedCount = bounced.length
  const bouncedTotal = bounced.reduce((sum, c) => sum + (c.amount || 0), 0)
  const transferredCount = transferred.length
  const transferredTotal = transferred.reduce((sum, c) => sum + (c.amount || 0), 0)
  const guaranteeCount = guarantee.length
  const guaranteeTotal = guarantee.reduce((sum, c) => sum + (c.amount || 0), 0)
  const guaranteeReturnedCount = guaranteeReturned.length
  const guaranteeReturnedTotal = guaranteeReturned.reduce((sum, c) => sum + (c.amount || 0), 0)

  return {
    inFlight: group(inFlight),
    transferred: group(transferred),
    guarantee: group(guarantee),
    guaranteeReturned: group(guaranteeReturned),
    guaranteeWithoutPlan: guarantee.filter((c) => !c.payment_plan_id).length,
    bounced: group(bounced),
    hasAny: mine.length > 0,
    totalCount,
    pendingCount,
    pendingTotal,
    depositedCount,
    depositedTotal,
    bouncedCount,
    bouncedTotal,
    transferredCount,
    transferredTotal,
    guaranteeCount,
    guaranteeTotal,
    guaranteeReturnedCount,
    guaranteeReturnedTotal,
  }
}

/**
 * A one-line answer to «does this patient owe us anything on paper?».
 * Returns null when there is nothing worth saying, so a caller can drop
 * the row entirely rather than render an empty label.
 */
export function chequeHeadline(summary: ChequeSummary, options?: { detailed?: boolean } | boolean): string | null {
  const isDetailed = typeof options === 'boolean' ? options : !!options?.detailed
  if (isDetailed) {
    const parts: string[] = []
    if (summary.bounced.count > 0) parts.push('چک برگشتی دارد')
    if (summary.inFlight.count > 0 || (summary.pendingCount ?? 0) > 0)
      parts.push(`${summary.inFlight.count || summary.pendingCount} فقره نزد صندوق`)
    if (summary.transferred.count > 0) parts.push(`${summary.transferred.count} فقره واگذار به غیر`)
    if (summary.guarantee.count > 0) parts.push(`${summary.guarantee.count} فقره امانی ضمانت`)
    if (summary.guaranteeReturned.count > 0) parts.push('چک ضمانت مسترد شده')
    return parts.length > 0 ? parts.join(' · ') : null
  }

  if (summary.bounced.count > 0) return 'چک برگشتی دارد'
  if (summary.inFlight.count > 0) return 'چک در جریان دارد'
  if (summary.transferred.count > 0) return 'چک واگذارشده/خرج‌شده دارد'
  if (summary.guarantee.count > 0) return 'چک ضمانت سپرده'
  if (summary.guaranteeReturned.count > 0) return 'چک ضمانت مسترد شده'
  return null
}
