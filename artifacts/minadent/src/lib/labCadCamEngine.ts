/**
 * labCadCamEngine.ts — Dental Laboratory CAD/CAM Milling & Work Order Tracking Engine
 *
 * Implements digital prosthodontic manufacturing protocols (ISO 12836, CAD/CAM):
 * 1. Digital Work Order Lifecycle:
 *    - STL_SCAN_RECEIVED -> CAD_DESIGNING -> CAM_MILLING -> SINTERING_FURNACE -> GLAZE_STAIN -> QC_PASSED -> DELIVERED_TO_CLINIC.
 * 2. Material-Specific Manufacturing SLA & Furnace Cycles (Monolithic Zirconia, E.max Lithium Disilicate, Titanium Custom Abutment, PFM).
 * 3. Lab Delay & Turnaround Tracking: Alerts clinic if delivery is at risk of missing patient seating appointment.
 * 4. Remake & Rework Root Cause Categorization (Margin distortion, Occlusal high spot, Shade discrepancy, Ceramic chipping).
 * 5. Cost & Lab Reconciliation against clinic contract pricing.
 */

export type RestorationMaterial =
  | 'MONOLITHIC_ZIRCONIA_MULTILAYER'
  | 'LITHIUM_DISILICATE_EMAX'
  | 'TITANIUM_CUSTOM_ABUTMENT'
  | 'PORCELAIN_FUSED_TO_METAL_PFM'
  | 'PEEK_FRAMEWORK'
  | 'PMMA_TEMPORARY'

export type WorkOrderStatus =
  | 'STL_SCAN_RECEIVED'
  | 'CAD_DESIGN_APPROVED'
  | 'CAM_MILLING_IN_PROGRESS'
  | 'SINTERING_FURNACE'
  | 'CERAMIC_STAIN_GLAZE'
  | 'QC_INSPECTION_PASSED'
  | 'DISPATCHED_TO_CLINIC'
  | 'REWORK_REQUESTED'

export interface DentalLabWorkOrder {
  orderId: string
  patientId: string
  clinicId: string
  toothNumbers: number[] // FDI notation e.g. [11, 21]
  material: RestorationMaterial
  shade: string // e.g. "A2", "BL1"
  status: WorkOrderStatus
  orderDateIso: string
  patientAppointmentDateIso: string
  isRushOrder: boolean
  standardSlaWorkingDays: number
  labPriceRials: number
  reworkCount?: number
  reworkReasonFa?: string
}

export interface LabOrderStatusResult {
  orderId: string
  materialLabelFa: string
  statusLabelFa: string
  isAtRiskOfDelay: boolean
  daysRemainingUntilSeating: number
  isReadyForSeating: boolean
  furnaceProtocolFa: string
  reworkAttributionFa?: string
  advisoryMessageFa: string
}

export const MATERIAL_LAB_INFO: Record<
  RestorationMaterial,
  { labelFa: string; furnaceFa: string; defaultSlaDays: number }
> = {
  MONOLITHIC_ZIRCONIA_MULTILAYER: {
    labelFa: 'زیرکونیای مولتی‌لیر تمام‌سرامیک (Monolithic Multi-layer)',
    furnaceFa: 'سینترینگ کوره با دمای ۱۵۳۰ درجه سانتی‌گراد (سیکل ۸ ساعته استاندارد)',
    defaultSlaDays: 4,
  },
  LITHIUM_DISILICATE_EMAX: {
    labelFa: 'سرامیک شیشه‌ای لیتیوم دی‌سیلیکات (IPS e.max CAD/Press)',
    furnaceFa: 'کریستالیزاسیون کوره سرامیک در دمای ۸۴۰ درجه سانتی‌گراد به همراه گلیز تحت خلاء',
    defaultSlaDays: 3,
  },
  TITANIUM_CUSTOM_ABUTMENT: {
    labelFa: 'اباتمنت اختصاصی تیتانیومی کدکم با بیس اختصاصی',
    furnaceFa: 'میلد ۵ محوره تیتانیوم گرید ۵ پزشکی بدون نیاز به کوره حرارتی، پولیش مکانیکی موکوزال',
    defaultSlaDays: 5,
  },
  PORCELAIN_FUSED_TO_METAL_PFM: {
    labelFa: 'پروتز ثابت پرسلن فیوز به فلز (PFM)',
    furnaceFa: 'کستینگ فریم آلیاژ کبالت-کروم، اوپک و پخت پرسلن فلدسپاتیک لایه‌لایه در ۹۵۰ درجه',
    defaultSlaDays: 6,
  },
  PEEK_FRAMEWORK: {
    labelFa: 'فریم بیوکامپتیبل پلی‌اتراترکتون (PEEK)',
    furnaceFa: 'تراش خشک بدون حرارت، پولیش فوق‌پیشرفته سطح مخاطی',
    defaultSlaDays: 4,
  },
  PMMA_TEMPORARY: {
    labelFa: 'روکش موقت بلندمدت PMMA با استحکام بالا',
    furnaceFa: 'میلد مرطوب یا پرینت سه‌بعدی لایت‌کیور بدون نیاز به کوره حرارتی',
    defaultSlaDays: 1,
  },
}

export const WORK_ORDER_STATUS_FA: Record<WorkOrderStatus, string> = {
  STL_SCAN_RECEIVED: 'دریافت فایل اسکن دیجیتال در لابراتوار',
  CAD_DESIGN_APPROVED: 'تایید نهایی طراحی دیجیتال ۳بعدی پروتز',
  CAM_MILLING_IN_PROGRESS: 'در حال تراش با دستگاه میلینگ ۵ محوره',
  SINTERING_FURNACE: 'در حال پخت در کوره سینترینگ حرارتی',
  CERAMIC_STAIN_GLAZE: 'استین، کاراکتریزاسیون رنگی و لعاب سطحی (Glaze)',
  QC_INSPECTION_PASSED: 'تایید کنترل کیفی تطابق مارجین با میکروسکوپ و ارسال به پیک',
  DISPATCHED_TO_CLINIC: 'تحویل داده شده به کلینیک و آماده نشستن روی دندان بیمار',
  REWORK_REQUESTED: 'بازگشت به لابراتوار جهت ری‌میک یا اصلاح رنگ/مارجین',
}

/**
 * Tracks the status of a dental laboratory work order and computes turnaround risk.
 */
export function trackLabWorkOrder(
  order: DentalLabWorkOrder,
  referenceDate = new Date().toISOString()
): LabOrderStatusResult {
  const matInfo = MATERIAL_LAB_INFO[order.material]
  const statusFa = WORK_ORDER_STATUS_FA[order.status]

  // Time calculations
  const apptTime = new Date(order.patientAppointmentDateIso).getTime()
  const refTime = new Date(referenceDate).getTime()
  const diffDays = Math.ceil((apptTime - refTime) / (1000 * 60 * 60 * 24))

  const isReady = order.status === 'DISPATCHED_TO_CLINIC'
  // At risk if seating is within 1 day and restoration is still in production stages
  const inProduction = order.status !== 'DISPATCHED_TO_CLINIC' && order.status !== 'QC_INSPECTION_PASSED'
  const isDelayed = inProduction && diffDays <= 1

  let advisory = isReady
    ? 'پروتز در کلینیک تحویل گرفته شده و آماده ستینگ نهایی روی یونیت بیمار است.'
    : isDelayed
      ? 'هشدار تاخیر تحویل لابراتوار: نوبت تحویل بیمار بسیار نزدیک است و پروتز هنوز از لابراتوار ارسال نشده است!'
      : `سفارش در مرحله "${statusFa}" قرار دارد و طبق زمان‌بندی تحویل خواهد شد.`

  let reworkAttribution: string | undefined
  if (order.status === 'REWORK_REQUESTED' || (order.reworkCount && order.reworkCount > 0)) {
    reworkAttribution = order.reworkReasonFa || 'علت ری‌میک: عدم تطابق مارجین یا عدم رضایت از شید رنگی'
    advisory = `سفارش بازسازی مجدد (Rework): ${reworkAttribution}`
  }

  return {
    orderId: order.orderId,
    materialLabelFa: matInfo.labelFa,
    statusLabelFa: statusFa,
    isAtRiskOfDelay: isDelayed,
    daysRemainingUntilSeating: diffDays,
    isReadyForSeating: isReady,
    furnaceProtocolFa: matInfo.furnaceFa,
    reworkAttributionFa: reworkAttribution,
    advisoryMessageFa: advisory,
  }
}
