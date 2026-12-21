import React, { useMemo, useState } from 'react'
import { ChevronRight, Phone, ShieldCheck, Users } from 'lucide-react'
import { roleLabel, canEditAnyFinancialOrDuplicateRecord } from '../../lib/permissions'
import { toPersianDigits } from '../../lib/persianDate'
import type { Doctor, Staff } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
} from './V2Primitives'

type StaffTab = 'staff' | 'doctors'

export function V2StaffView({
  staff,
  doctors,
  onBack,
}: {
  staff: Staff[]
  doctors: Doctor[]
  onBack: () => void
}) {
  const [tab, setTab] = useState<StaffTab>('staff')
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null)

  const activeStaff = useMemo(
    () => staff.filter((s) => s.is_active !== false),
    [staff],
  )
  const activeDoctors = useMemo(
    () => doctors.filter((d) => d.is_active !== false),
    [doctors],
  )

  return (
    <div data-testid="v2-staff-view">
      <V2PageHeader
        title="پرسنل و دسترسی"
        subtitle="اعضای تیم کلینیک و سطح دسترسی"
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
        <V2SegmentedTabs<StaffTab>
          ariaLabel="اعضای کلینیک"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'staff', label: 'پرسنل', count: activeStaff.length },
            { id: 'doctors', label: 'پزشکان', count: activeDoctors.length },
          ]}
        />

        {tab === 'staff' ? (
          <V2Card padding="p-0 overflow-hidden">
            {activeStaff.length === 0 ? (
              <V2EmptyState icon={<Users size={24} />} title="عضوی در لیست پرسنل ثبت نشده" />
            ) : (
              <div className="divide-y divide-slate-100">
                {activeStaff.map((member) => {
                  const isManager = canEditAnyFinancialOrDuplicateRecord(member.role)
                  return (
                    <div
                      key={member.id}
                      className="px-4 py-3 min-h-[68px] flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedStaff(member)}
                        className="min-w-0 flex-1 text-right cursor-pointer touch-manipulation"
                      >
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {member.full_name || 'عضو تیم'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {roleLabel(member.role)}
                          {member.phone ? ` • ${toPersianDigits(member.phone)}` : ''}
                        </p>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            isManager ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isManager ? 'ویرایش کامل' : 'محدود'}
                        </span>
                        {member.phone && (
                          <a
                            href={`tel:${member.phone}`}
                            aria-label={`تماس با ${member.full_name || 'عضو تیم'}`}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl text-emerald-600 hover:bg-emerald-50 flex items-center justify-center touch-manipulation"
                          >
                            <Phone size={18} />
                          </a>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </V2Card>
        ) : (
          <V2Card padding="p-0 overflow-hidden">
            {activeDoctors.length === 0 ? (
              <V2EmptyState icon={<Users size={24} />} title="پزشکی ثبت نشده است" />
            ) : (
              <div className="divide-y divide-slate-100">
                {activeDoctors.map((doc) => (
                  <div
                    key={doc.id}
                    className="px-4 py-3 min-h-[64px] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{doc.name || 'پزشک'}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {doc.specialty || 'دندانپزشک'}
                        {doc.medical_council_number ? ` • نظام‌پزشکی ${toPersianDigits(doc.medical_council_number)}` : ''}
                      </p>
                    </div>
                    <ShieldCheck size={18} className="text-teal-700 shrink-0" />
                  </div>
                ))}
              </div>
            )}
          </V2Card>
        )}
      </main>

      <V2Sheet
        open={Boolean(selectedStaff)}
        onClose={() => setSelectedStaff(null)}
        title={selectedStaff ? `دسترسی — ${selectedStaff.full_name || 'عضو تیم'}` : ''}
      >
        {selectedStaff && (
          <div className="divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">نقش</span>
              <span className="font-bold text-slate-900">{roleLabel(selectedStaff.role)}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">ویرایش مبالغ و اسناد تکراری</span>
              <span
                className={`font-bold ${
                  canEditAnyFinancialOrDuplicateRecord(selectedStaff.role)
                    ? 'text-teal-800'
                    : 'text-rose-600'
                }`}
              >
                {canEditAnyFinancialOrDuplicateRecord(selectedStaff.role) ? 'مجاز (مدیر)' : 'فقط مدیر'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">حذف مطلق اطلاعات</span>
              <span className="font-bold text-slate-700">مسدود (فقط بایگانی)</span>
            </div>
          </div>
        )}
      </V2Sheet>
    </div>
  )
}
