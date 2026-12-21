import React, { useMemo, useState } from 'react'
import { ChevronRight, Shield } from 'lucide-react'
import { formatCurrency, toPersianDigits } from '../../lib/persianDate'
import type { Patient } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2StatCard,
} from './V2Primitives'

const IRANIAN_INSURERS = [
  'تأمین اجتماعی',
  'سلامت',
  'نیروهای مسلح',
  'ایران',
  'آسیا',
  'دانا',
  'البرز',
  'سامان',
  'آتیه‌سازان حافظ',
]

export function V2InsuranceView({
  patients,
  onBack,
  onOpenPatient,
}: {
  patients: Patient[]
  onBack: () => void
  onOpenPatient: (patient: Patient) => void
}) {
  const [selectedInsurer, setSelectedInsurer] = useState(IRANIAN_INSURERS[0])
  const [totalCost, setTotalCost] = useState('5000000')
  const [coveragePercent, setCoveragePercent] = useState(70)

  const numericTotal = Number(totalCost.replace(/[^\d]/g, '')) || 0
  const insurerShare = Math.round((numericTotal * coveragePercent) / 100)
  const patientShare = Math.max(0, numericTotal - insurerShare)

  const insuredPatients = useMemo(
    () =>
      patients.filter(
        (p) =>
          p.is_active !== false &&
          (Boolean(p.insurance_info?.trim()) || Boolean(p.insurance_number?.trim())),
      ),
    [patients],
  )

  return (
    <div data-testid="v2-insurance-view">
      <V2PageHeader
        title="بیمه‌ها"
        subtitle="پایه و تکمیلی — تفکیک سهم بیمار و بیمه"
        leading={
          <button
            type="button"
            aria-label="بازگشت"
            onClick={onBack}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronRight size={20} />
          </button>
        }
      />

      <main className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3">
        <V2Card className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {IRANIAN_INSURERS.map((ins) => (
              <button
                key={ins}
                type="button"
                onClick={() => setSelectedInsurer(ins)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  selectedInsurer === ins
                    ? 'bg-teal-900 text-white border-teal-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {ins}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">مبلغ کل درمان (تومان)</span>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={totalCost}
                onChange={(e) => setTotalCost(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm text-left tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">
                پوشش {selectedInsurer} ({toPersianDigits(coveragePercent)}٪)
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                aria-label="درصد پوشش بیمه"
                value={coveragePercent}
                onChange={(e) => setCoveragePercent(Number(e.target.value))}
                className="w-full mt-3 accent-teal-700 cursor-pointer"
              />
            </label>
          </div>
        </V2Card>

        <div className="grid grid-cols-2 gap-3">
          <V2StatCard
            label="سهم بیمه"
            value={formatCurrency(insurerShare)}
            hint="تومان"
            icon={<Shield size={18} />}
            tone="teal"
          />
          <V2StatCard
            label="سهم بیمار"
            value={formatCurrency(patientShare)}
            hint="تومان"
            icon={<Shield size={18} />}
            tone="rose"
          />
        </div>

        <V2Card padding="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">بیماران بیمه‌دار</h2>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              {toPersianDigits(insuredPatients.length)} نفر
            </span>
          </div>
          {insuredPatients.length === 0 ? (
            <V2EmptyState
              icon={<Shield size={24} />}
              title="بیماری با اطلاعات بیمه ثبت نشده"
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {insuredPatients.map((p) => {
                const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'بیمار'
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenPatient(p)}
                    className="w-full px-4 py-3 min-h-[60px] flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{name}</p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {p.insurance_info || 'بیمه'}
                        {p.insurance_number ? ` • ${toPersianDigits(p.insurance_number)}` : ''}
                      </p>
                    </div>
                    <Shield size={18} className="text-teal-700 shrink-0" />
                  </button>
                )
              })}
            </div>
          )}
        </V2Card>
      </main>
    </div>
  )
}
