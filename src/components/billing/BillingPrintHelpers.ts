import { formatDoctorTitle } from '../../lib/doctorName'
import { resolveAttribution } from '../../lib/paymentAttribution'
import { formatCurrency, toJalaliStringPretty } from '../../lib/persianDate'
import { escapeHtml, type PrintDocumentOptions } from '../../lib/printDocument'
import { toothCode } from '../../lib/toothLabel'
import type { Doctor, ImplantCase, Payment, Treatment } from '../../types'

export interface BuildBillingReceiptOptions {
  payment: Payment
  patientName: string
  methodLabel: string
  treatments: Partial<Treatment>[]
  doctors: Array<{ id: string; name: string | null } & Partial<Doctor>>
  implantCases: Partial<ImplantCase>[]
}

/** Builds structured print options for a clinic payment receipt. */
export function buildBillingPaymentReceiptPrintOptions({
  payment,
  patientName,
  methodLabel,
  treatments,
  doctors,
  implantCases,
}: BuildBillingReceiptOptions): PrintDocumentOptions {
  const receiptStyles = `
    body { font-family: Tahoma, Arial, sans-serif; padding: 32px; color: #1e293b; }
    .header { text-align: center; border-bottom: 2px solid #0d9488; padding-bottom: 16px; margin-bottom: 24px; }
    .header h1 { color: #0d9488; margin: 0 0 4px; font-size: 22px; }
    .header p { margin: 0; color: #64748b; font-size: 13px; }
    .amount { text-align: center; font-size: 32px; font-weight: 800; color: #0d9488; margin: 24px 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    td { padding: 10px; font-size: 14px; border-bottom: 1px solid #f1f5f9; }
    td:first-child { color: #64748b; font-weight: bold; width: 40%; }
    .footer { margin-top: 40px; display: flex; justify-content: space-between; font-size: 12px; color: #94a3b8; }
    @media print { body { padding: 12px; } }
  `

  const attr = resolveAttribution(payment, treatments as never, doctors as never, implantCases as never)
  const attrRows: string[] = []
  if (attr.procedureName || attr.toothNumber) {
    attrRows.push(
      `<tr><td>بابت</td><td>${escapeHtml(attr.procedureName || 'درمان')}${
        attr.toothNumber ? ` — دندان ${escapeHtml(toothCode(attr.toothNumber))}` : ''
      }</td></tr>`
    )
  }
  if (attr.doctorName) {
    attrRows.push(`<tr><td>پزشک</td><td>${escapeHtml(formatDoctorTitle(attr.doctorName))}</td></tr>`)
  }

  const receiptBody = `
    <div class="header"><h1>کلینیک دندانپزشکی مینا</h1><p>رسید پرداخت</p></div>
    <div class="amount">${formatCurrency(payment.amount)} تومان</div>
    <table>
      <tr><td>بیمار</td><td>${escapeHtml(patientName)}</td></tr>
      ${attrRows.join('')}
      <tr><td>روش پرداخت</td><td>${escapeHtml(methodLabel)}</td></tr>
      <tr><td>تاریخ</td><td>${escapeHtml(toJalaliStringPretty(payment.payment_date))}</td></tr>
      ${payment.reference ? `<tr><td>شماره مرجع</td><td dir="ltr">${escapeHtml(payment.reference)}</td></tr>` : ''}
    </table>
    <div class="footer"><span>مینادنت — سیستم مدیریت کلینیک</span><span>مهر و امضا</span></div>
  `

  return {
    title: 'رسید پرداخت',
    styles: receiptStyles,
    bodyHtml: receiptBody,
    shareText: `رسید پرداخت — مینادنت\nبیمار: ${patientName}\nمبلغ: ${formatCurrency(
      payment.amount
    )} ت\nتاریخ: ${toJalaliStringPretty(payment.payment_date)}`,
  }
}
