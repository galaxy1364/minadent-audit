import React from 'react'
import { Shield } from 'lucide-react'
import { Card, EmptyState } from '../ui'
import { toPersianDigits } from '../../lib/persianDate'
import type { Patient } from '../../types'

export interface PatientInsuranceTabProps {
  patient: Patient | null
}

function InsuranceRow({ label, value, dir }: { label: string; value: string; dir?: 'ltr' | 'rtl' }) {
  const isDash = !value || value === '-'
  return (
    <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100/60 dark:border-slate-800/40 last:border-0">
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex-shrink-0">{label}</span>
      {isDash ? (
        <span className="text-2xs font-medium px-2 py-0.5 rounded-lg bg-slate-100/80 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500">
          ثبت نشده
        </span>
      ) : (
        <span
          className="text-xs font-semibold text-slate-800 dark:text-slate-200 text-left truncate max-w-[240px] sm:max-w-[320px]"
          dir={dir}
        >
          {value}
        </span>
      )}
    </div>
  )
}

/** Patient insurance info card extracted from PatientDetail. */
export const PatientInsuranceTab: React.FC<PatientInsuranceTabProps> = ({ patient }) => {
  if (!patient) return null
  const hasInsurance = patient.insurance_info || patient.insurance_number
  if (!hasInsurance) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={<Shield size={56} />}
          title="اطلاعات بیمه ثبت نشده"
          description="برای این بیمار اطلاعات بیمه‌ای ثبت نشده است"
        />
      </Card>
    )
  }

  return (
    <Card className="p-4">
      <h3 className="text-sm font-bold text-slate-700 dark:text-slate-100 mb-3 flex items-center gap-2">
        <Shield size={16} /> اطلاعات بیمه
      </h3>
      <div className="space-y-2">
        <InsuranceRow label="نام بیمه" value={patient.insurance_info || '-'} />
        <InsuranceRow
          label="شماره بیمه"
          value={patient.insurance_number ? toPersianDigits(patient.insurance_number) : '-'}
          dir="ltr"
        />
        <InsuranceRow label="اعتبار بیمه" value={patient.insurance_info || '-'} />
      </div>
    </Card>
  )
}
