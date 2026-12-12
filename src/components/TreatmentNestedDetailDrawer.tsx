// TreatmentNestedDetailDrawer.tsx — Multi-Level Nested Detail Drawer for Dental Treatments
// Designed to match Photo 1 of latest turn & user specifications:
// Clinical encounter breakdown, procedures, consumed materials, and dual-ledger settlement.

import React, { useState } from 'react'
import {
  Stethoscope,
  CheckCircle2,
  Calendar,
  Layers,
  DollarSign,
  Package,
  FileText,
  User,
  CreditCard,
  ChevronRight,
  Sparkles,
} from 'lucide-react'
import { FlootNestedDrawer } from './FlootNestedDrawer'
import { EncounterWithRelations, Treatment, Patient, Doctor } from '../types'
import { toothLabel } from '../lib/toothLabel'
import { formatCurrency, toPersianDigits, toJalaliDisplay } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'

export interface TreatmentNestedDetailDrawerProps {
  open: boolean
  onClose: () => void
  patientName?: string
  encounterDate?: string
  doctorName?: string
  diagnosis?: string
  status?: string
  totalCost?: number
  paidAmount?: number
  treatments?: Treatment[]
  onOpenQuickPayment?: () => void
}

export function TreatmentNestedDetailDrawer({
  open,
  onClose,
  patientName = 'بیمار نامشخص',
  encounterDate = '۱۴۰۵/۰۷/۱۷',
  doctorName = 'پزشک معالج',
  diagnosis = 'جرم‌گیری دوره‌ای و معاینه عمومی',
  status = 'completed',
  totalCost = 500000,
  paidAmount = 500000,
  treatments = [],
  onOpenQuickPayment,
}: TreatmentNestedDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<'procedures' | 'materials' | 'finance'>('procedures')
  const [nestedSubDrawer, setNestedSubDrawer] = useState<'none' | 'ledger_detail'>('none')

  if (!open) return null

  const remaining = Math.max(0, totalCost - paidAmount)

  return (
    <>
      <FlootNestedDrawer
        open={open && nestedSubDrawer === 'none'}
        onClose={onClose}
        title={`پرونده درمان — ${patientName}`}
        subtitle={`${diagnosis} • ${doctorName}`}
        icon={<Stethoscope size={20} strokeWidth={2.4} />}
        badge={{
          label: status === 'completed' ? 'تکمیل‌شده' : status === 'in_progress' ? 'در حال انجام' : 'برنامه‌ریزی',
          variant: status === 'completed' ? 'success' : status === 'in_progress' ? 'info' : 'warning',
        }}
        data-testid="treatment-nested-detail-drawer"
        footerActions={
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              {remaining > 0 && onOpenQuickPayment && (
                <button
                  type="button"
                  onClick={() => {
                    h.confirm()
                    onOpenQuickPayment()
                    onClose()
                  }}
                  className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <DollarSign size={14} /> تسویه صورت‌حساب
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
            >
              بستن
            </button>
          </div>
        }
      >
        {/* Tab Rail */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 overflow-x-auto no-scrollbar">
          {[
            { id: 'procedures', label: 'خدمات ارائه‌شده', icon: <Layers size={14} /> },
            { id: 'materials', label: 'مواد و کامپوزیت مصرفی', icon: <Package size={14} /> },
            { id: 'finance', label: 'صورت‌حساب و سهم پزشک', icon: <DollarSign size={14} /> },
          ].map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  h.tap()
                  setActiveTab(tab.id as any)
                }}
                className={`flex-1 min-w-[110px] py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-slate-700 text-purple-700 dark:text-purple-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        {/* Tab 1: Procedures */}
        {activeTab === 'procedures' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-900/60 flex items-center justify-between">
              <div>
                <span className="text-3xs text-purple-600 block mb-0.5">تشخیص بالینی پزشک</span>
                <span className="text-xs font-black text-slate-800 dark:text-slate-100">{diagnosis}</span>
              </div>
              <span className="text-2xs text-slate-400 font-mono">{encounterDate}</span>
            </div>

            <div className="space-y-2">
              {treatments.length === 0 ? (
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-center text-xs text-slate-500">
                  {diagnosis} (ثبت استاندارد)
                </div>
              ) : (
                treatments.map((t, idx) => (
                  <div
                    key={t.id || idx}
                    className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-black text-slate-800 dark:text-slate-100 block">{t.notes || 'خدمت درمانی'}</span>
                      {t.tooth_number && (
                        <span className="text-3xs text-slate-400">دندان: {toothLabel(t.tooth_number)}</span>
                      )}
                    </div>
                    <span className="font-bold text-purple-700 dark:text-purple-300">
                      {toPersianDigits(formatCurrency(t.total_price || t.unit_price || 0))} ت
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Consumed Materials */}
        {activeTab === 'materials' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-orange-50/60 dark:bg-orange-950/30 border border-orange-200/80 dark:border-orange-900/60 space-y-1">
              <span className="text-xs font-extrabold text-orange-900 dark:text-orange-200 flex items-center gap-1.5">
                <Package size={15} /> مواد مصرفی و کسر خودکار از انبار مطب
              </span>
              <p className="text-3xs text-orange-700 dark:text-orange-300">
                اقلام مصرفی این خدمت به طور خودکار از موجودی انبار کسر و در بهای تمام‌شده ثبت شده است.
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
              {(() => {
                const mats = treatments.flatMap((t) => t.materials_used || [])
                if (mats.length === 0) {
                  return (
                    <p className="text-center text-slate-400 py-2">
                      هیچ قلم مصرفی برای این ویزیت ثبت نشده است
                    </p>
                  )
                }
                return mats.map((m, idx) => {
                  const mat = m as { item_id?: string; item_name?: string; name?: string; quantity?: number }
                  return (
                    <div key={`${mat.item_id || idx}-${idx}`} className="flex justify-between">
                      <span>{mat.item_name || mat.name || mat.item_id || 'قلم مصرفی'}</span>
                      <span className="font-bold">{toPersianDigits(String(mat.quantity ?? 1))}</span>
                    </div>
                  )
                })
              })()}
            </div>
          </div>
        )}

        {/* Tab 3: Finance & Doctor Share */}
        {activeTab === 'finance' && (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-blue-900 dark:text-blue-200">
                  دفتر مطالبات بیمار (صندوق کلینیک)
                </span>
                <span className="text-2xs font-bold text-blue-600">تسویه مالی</span>
              </div>
              <div className="flex justify-between text-xs pt-1 border-t border-blue-100 dark:border-blue-900/40">
                <span className="text-slate-500">مبلغ کل خدمت:</span>
                <span className="font-black text-slate-800 dark:text-slate-100">{toPersianDigits(formatCurrency(totalCost))} ت</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">پرداختی بیمار:</span>
                <span className="font-black text-emerald-600">{toPersianDigits(formatCurrency(paidAmount))} ت</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">باقی‌مانده:</span>
                <span className={`font-black ${remaining > 0 ? 'text-rose-600' : remaining < 0 ? 'text-sky-600' : 'text-emerald-600'}`}>
                  {remaining > 0
                    ? `${toPersianDigits(formatCurrency(remaining))} ت بدهی`
                    : remaining < 0
                      ? `${toPersianDigits(formatCurrency(Math.abs(remaining)))} ت بستانکار`
                      : 'تسویه کامل'}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-violet-50/60 dark:bg-violet-950/30 border border-violet-200/80 dark:border-violet-900/60 space-y-1.5">
              <span className="text-xs font-extrabold text-violet-900 dark:text-violet-200 block">
                دستمزد و کارکرد {doctorName}
              </span>
              <p className="text-3xs text-slate-500">
                مستقل از شیوه پرداخت بیمار (نقد، چک یا قسط)، سهم توافقی پزشک از کارکرد محاسبه و در حسابداری ثبت شده است.
              </p>
            </div>
          </div>
        )}
      </FlootNestedDrawer>
    </>
  )
}
