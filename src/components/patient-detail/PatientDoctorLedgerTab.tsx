import React from 'react'
import { Stethoscope, AlertTriangle } from 'lucide-react'
import { Card } from '../ui'
import { formatCurrency } from '../../lib/persianDate'
import type { buildDoctorLedger } from '../../lib/doctorLedger'

export type PatientDoctorLedgerData = ReturnType<typeof buildDoctorLedger>

export interface PatientDoctorLedgerTabProps {
  doctorLedger: PatientDoctorLedgerData
  getDoctorName: (doctorId: string) => string
}

/**
 * Per-doctor account inside a single patient file. Only rendered when
 * multiple providers / attribution rows exist.
 */
export const PatientDoctorLedgerTab: React.FC<PatientDoctorLedgerTabProps> = ({
  doctorLedger,
  getDoctorName,
}) => {
  if (doctorLedger.rows.length < 2) return null
  const fmt = (n: number) => `${formatCurrency(n)} ت`

  return (
    <Card className="p-4">
      <h3 className="text-sm font-bold text-slate-700 dark:text-slate-100 mb-2 flex items-center gap-2">
        <Stethoscope size={16} /> حساب بیمار با مطب به تفکیک درمانگر
      </h3>
      <p className="text-xs text-slate-600 dark:text-slate-300 mb-3">
        این جدول وصول و مطالبات مطب است؛ ماندهٔ آن طلب پزشک از مدیر نیست.
      </p>

      {/* Mobile Card View (< md) */}
      <div className="md:hidden space-y-2">
        {doctorLedger.rows.map((row) => (
          <div
            key={row.doctorId ?? 'unattributed'}
            className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-1.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-slate-900 dark:text-white">
                {row.doctorId === null ? (
                  <span className="text-slate-500 dark:text-slate-400">نامشخص</span>
                ) : (
                  getDoctorName(row.doctorId)
                )}
              </span>
              <span
                className={`font-black tabular-nums ${
                  row.balance > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                }`}
                dir="ltr"
              >
                مانده: {fmt(row.balance)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
              <span>
                هزینه:{' '}
                <strong dir="ltr" className="tabular-nums">
                  {fmt(row.cost)}
                </strong>
              </span>
              <span>
                دریافتی:{' '}
                <strong dir="ltr" className="tabular-nums">
                  {fmt(row.paid)}
                </strong>
              </span>
            </div>
          </div>
        ))}
        <div className="rounded-xl p-3 bg-teal-50/80 dark:bg-teal-950/50 border border-teal-200/80 dark:border-teal-800/60 flex items-center justify-between text-xs font-black text-slate-900 dark:text-white">
          <span>مجموع کل</span>
          <span dir="ltr" className="tabular-nums">
            مانده: {fmt(doctorLedger.totals.balance)}
          </span>
        </div>
      </div>

      {/* Desktop Table View (md+) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-slate-500 dark:text-slate-400 text-xs">
              <th className="text-right font-medium pb-2">پزشک</th>
              <th className="text-left font-medium pb-2">هزینه</th>
              <th className="text-left font-medium pb-2">دریافتی مطب</th>
              <th className="text-left font-medium pb-2">ماندهٔ بیمار</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
            {doctorLedger.rows.map((row) => (
              <tr key={row.doctorId ?? 'unattributed'}>
                <td className="py-2 text-right">
                  {row.doctorId === null ? (
                    <span className="text-slate-500 dark:text-slate-400">نامشخص</span>
                  ) : (
                    getDoctorName(row.doctorId)
                  )}
                </td>
                <td className="py-2 text-left tabular-nums" dir="ltr">
                  {fmt(row.cost)}
                </td>
                <td className="py-2 text-left tabular-nums" dir="ltr">
                  {fmt(row.paid)}
                </td>
                <td
                  className={`py-2 text-left font-bold tabular-nums ${
                    row.balance > 0 ? 'text-error-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-200'
                  }`}
                  dir="ltr"
                >
                  {fmt(row.balance)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-white">
              <td className="pt-2 text-right">مجموع</td>
              <td className="pt-2 text-left tabular-nums" dir="ltr">
                {fmt(doctorLedger.totals.cost)}
              </td>
              <td className="pt-2 text-left tabular-nums" dir="ltr">
                {fmt(doctorLedger.totals.paid)}
              </td>
              <td className="pt-2 text-left tabular-nums" dir="ltr">
                {fmt(doctorLedger.totals.balance)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {doctorLedger.hasUnattributed && (
        <p className="mt-3 text-xs text-amber-700">
          <AlertTriangle size={14} className="inline-block ml-1" /> بخشی از پرداخت‌ها به هیچ ویزیتی وصل نیست، پس قابل
          انتساب به پزشک نبود و در ردیف «نامشخص» آمده.
        </p>
      )}
    </Card>
  )
}
