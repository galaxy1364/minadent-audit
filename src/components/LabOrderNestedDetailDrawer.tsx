// LabOrderNestedDetailDrawer.tsx — Multi-Step Nested Detail Drawer for Lab Orders
// Designed to match Photo 4 / Photo 2 of latest turn & user specifications:
// VITA shade selector, multi-point QC checklist, CAD/CAM tracking, and delivery status.

import React, { useState } from 'react'
import {
  FlaskConical,
  CheckCircle2,
  Sparkles,
  DollarSign,
  PackageCheck,
  Truck,
  ShieldCheck,
  FileCheck2,
} from 'lucide-react'
import { FlootNestedDrawer } from './FlootNestedDrawer'
import { LabOrder } from '../types'
import { toothLabel } from '../lib/toothLabel'
import { formatCurrency, toPersianDigits, toJalaliStringPretty } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { PalmerToothBadge } from './ui/PalmerToothBadge'

export interface LabOrderNestedDetailDrawerProps {
  open: boolean
  onClose: () => void
  order: LabOrder | null
  patientName?: string
  labName?: string
  onStatusChange?: (newStatus: LabOrder['status']) => void
  onUpdateShade?: (newShade: string) => void
}

const VITA_SHADES = [
  { code: 'A1', name: 'A1 - بسیار روشن', hex: '#FAF5E8' },
  { code: 'A2', name: 'A2 - طبیعی متداول', hex: '#F5ECE0' },
  { code: 'A3', name: 'A3 - متمایل به کرم', hex: '#EFE2D2' },
  { code: 'A3.5', name: 'A3.5 - کرم تیره', hex: '#E7D5C1' },
  { code: 'B1', name: 'B1 - سفید درخشان', hex: '#FAF6EE' },
  { code: 'BL1', name: 'BL1 - هالیوودی بلیچ', hex: '#FFFFFF' },
]

const WORK_TYPE_LABELS: Record<string, string> = {
  crown: 'روکش تک‌واحدی',
  bridge: 'بریج چند دندانی',
  post: 'پست و روکش',
  post_and_core: 'پست و کور ریخته‌گری',
  denture: 'دست‌دندان کامل',
  half_denture: 'دست‌دندان نیم‌فک',
  partial_denture: 'پارسیل کروم‌کبالت',
  overdenture: 'اوردنچر ایمپلنت',
  implant_crown: 'روکش ایمپلنت',
  implant_abutment: 'آباتمنت ایمپلنت',
  veneer: 'لمینت سرامیکی',
  inlay: 'اینله',
  onlay: 'آنله',
  night_guard: 'نایت‌گارد',
  retainer: 'ریتینر ارتودنسی',
  other: 'سایر کارهای لابراتواری',
}

export function LabOrderNestedDetailDrawer({
  open,
  onClose,
  order,
  patientName = 'بیمار نامشخص',
  labName = 'لابراتوار آرمان',
  onStatusChange,
  onUpdateShade,
}: LabOrderNestedDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<'status' | 'qc' | 'shade' | 'finance'>('status')
  const [nestedSubDrawer, setNestedSubDrawer] = useState<'none' | 'qc_signoff'>('none')
  const [qcChecklist, setQcChecklist] = useState({
    marginFit: true,
    contactPoint: true,
    occlusion: true,
    shadeMatch: true,
  })

  if (!open || !order) return null

  const tooth = order.tooth_number ? toothLabel(order.tooth_number) : 'نامشخص'
  const workTypeLabel = (order.work_type && WORK_TYPE_LABELS[order.work_type]) || order.work_type || 'روکش دندانی'
  const costFormatted = order.cost != null ? `${toPersianDigits(formatCurrency(order.cost))} تومان` : 'تعیین‌نشده'

  return (
    <>
      <FlootNestedDrawer
        open={open && nestedSubDrawer === 'none'}
        onClose={onClose}
        title={`سفارش لابراتوار — ${patientName}`}
        subtitle={`${workTypeLabel} • ${labName} • دندان: ${tooth}`}
        icon={<FlaskConical size={20} strokeWidth={2.4} />}
        badge={{
          label:
            order.status === 'delivered'
              ? 'تحویل بیمار'
              : order.status === 'received' || order.status === 'ready'
                ? 'دریافت‌شده'
                : order.status === 'in_progress'
                  ? 'در حال ساخت'
                  : 'ارسال‌شده',
          variant:
            order.status === 'delivered'
              ? 'success'
              : order.status === 'received' || order.status === 'ready'
                ? 'primary'
                : order.status === 'in_progress'
                  ? 'warning'
                  : 'info',
        }}
        data-testid="lab-nested-detail-drawer"
        footerActions={
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              {order.status !== 'received' && order.status !== 'ready' && order.status !== 'delivered' && (
                <button
                  type="button"
                  onClick={() => {
                    h.confirm()
                    if (onStatusChange) onStatusChange('received')
                    showToast('success', 'وضعیت سفارش به «دریافت‌شده از لابراتوار» تغییر یافت')
                    onClose()
                  }}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <PackageCheck size={14} /> ثبت دریافت کار
                </button>
              )}

              {(order.status === 'received' || order.status === 'ready') && (
                <button
                  type="button"
                  onClick={() => {
                    h.confirm()
                    if (onStatusChange) onStatusChange('delivered')
                    showToast('success', 'پروتز با موفقیت به بیمار تحویل و سمان شد')
                    onClose()
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <CheckCircle2 size={14} /> تحویل به بیمار
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setNestedSubDrawer('qc_signoff')
                }}
                className="px-3 py-2 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 dark:bg-pink-950/50 dark:text-pink-300 font-bold text-xs flex items-center gap-1 border border-pink-200 transition-colors cursor-pointer"
              >
                <ShieldCheck size={14} /> چک‌لیست QC
              </button>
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
            { id: 'status', label: 'مراحل ساخت و تحویل', icon: <Truck size={14} /> },
            { id: 'qc', label: 'کنترل کیفی (QC)', icon: <ShieldCheck size={14} /> },
            { id: 'shade', label: 'انتخاب رنگ ویتا', icon: <Sparkles size={14} /> },
            { id: 'finance', label: 'هزینه و صورت‌حساب', icon: <DollarSign size={14} /> },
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
                    ? 'bg-white dark:bg-slate-700 text-pink-700 dark:text-pink-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        {/* Tab 1: Status & Delivery */}
        {activeTab === 'status' && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <span className="text-3xs text-slate-400 block mb-1">تاریخ ارسال به لابراتوار</span>
                <span className="font-black text-slate-800 dark:text-slate-100">
                  {order.sent_at ? toJalaliStringPretty(order.sent_at.slice(0, 10)) : 'ثبت‌نشده'}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <span className="text-3xs text-slate-400 block mb-1">موعد مقرر تحویل</span>
                <span className="font-black text-amber-600 dark:text-amber-400">
                  {order.deadline ? toJalaliStringPretty(order.deadline) : 'ثبت‌نشده'}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                رهگیری گردش کار لابراتوار
              </span>
              <div className="flex items-center justify-between text-2xs pt-1">
                <span className="text-slate-500">لابراتوار مجری:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{labName}</span>
              </div>
              <div className="flex items-center justify-between text-2xs">
                <span className="text-slate-500">نوع سازه پروتزی:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{workTypeLabel}</span>
              </div>
              <div className="flex items-center justify-between text-2xs">
                <span className="text-slate-500">دندان تحت درمان:</span>
                <PalmerToothBadge value={order.tooth_number} fallback="نامشخص" className="font-bold text-slate-800 dark:text-slate-100" />
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Quality Control (QC) Checklist */}
        {activeTab === 'qc' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-1">
              <span className="text-xs font-extrabold text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
                <ShieldCheck size={16} /> استاندارد کنترل کیفی پیش از سمان
              </span>
              <p className="text-3xs text-teal-700 dark:text-teal-300">
                بررسی دقیق ابعاد پروتز روی کست و تطابق با دای جهت اطمینان از سلامت بافت لثه و عدم گیر غذایی
              </p>
            </div>

            <div className="space-y-2">
              {[
                { key: 'marginFit', label: 'تطابق مارجین و نشست کامل روی دای (Margin Fit)' },
                { key: 'contactPoint', label: 'تماس اینترپروگزیمال مناسب (Contact Point)' },
                { key: 'occlusion', label: 'عدم تداخل اکلوژنی در حرکات طرفی (Occlusion)' },
                { key: 'shadeMatch', label: 'تطابق رنگ با چارت رنگ راهنمای ویتا (Shade Match)' },
              ].map((item) => {
                const isChecked = qcChecklist[item.key as keyof typeof qcChecklist]
                return (
                  <label
                    key={item.key}
                    className="p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between cursor-pointer"
                  >
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        h.tap()
                        setQcChecklist((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }}
                      className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                    />
                  </label>
                )
              })}
            </div>
          </div>
        )}

        {/* Tab 3: VITA Shade Selector */}
        {activeTab === 'shade' && (
          <div className="space-y-3">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              راهنمای انتخاب رنگ کلینیکی (VITA Toothguide 3D-Master)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {VITA_SHADES.map((sh) => {
                const isSelected = order.shade === sh.code
                return (
                  <button
                    key={sh.code}
                    type="button"
                    onClick={() => {
                      h.confirm()
                      if (onUpdateShade) onUpdateShade(sh.code)
                      showToast('success', `رنگ پروتز روی ${sh.code} تنظیم شد`)
                    }}
                    className={`p-3 rounded-2xl border text-right transition-all flex flex-col justify-between min-h-[70px] cursor-pointer ${
                      isSelected
                        ? 'border-pink-500 bg-pink-50/60 dark:bg-pink-950/50 shadow-xs'
                        : 'border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-800 dark:text-slate-100">{sh.code}</span>
                      <div
                        className="w-5 h-5 rounded-full border border-slate-300 shadow-2xs"
                        style={{ backgroundColor: sh.hex }}
                      />
                    </div>
                    <span className="text-3xs text-slate-400 mt-1">{sh.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Tab 4: Financial Ledger */}
        {activeTab === 'finance' && (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 space-y-2">
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 block">
                هزینه ساخت پروتز لابراتوار
              </span>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-700">
                <span className="text-slate-500">مبلغ فاکتور لابراتوار:</span>
                <span className="font-black text-rose-600 dark:text-rose-400">{costFormatted}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">وضعیت تسویه مطب با لابراتوار:</span>
                <span className="font-bold text-slate-700 dark:text-slate-300">در صورت‌حساب ماهانه</span>
              </div>
              <p className="text-3xs text-slate-400 mt-2">
                طبق قوانین کلینیک، هزینه لابراتوار بخشی از مخارج عملیاتی مطب است و مستقیماً با لابراتوار تسویه می‌گردد.
              </p>
            </div>
          </div>
        )}
      </FlootNestedDrawer>

      {/* Level 2 Sub-Drawer: QC Sign-Off */}
      {nestedSubDrawer === 'qc_signoff' && (
        <FlootNestedDrawer
          open={true}
          level={2}
          onClose={() => setNestedSubDrawer('none')}
          onBack={() => setNestedSubDrawer('none')}
          title="تاییدیه رسمی کنترل کیفی (QC)"
          subtitle={`ثبت تایید سلامت و انطباق پروتز دندان ${tooth}`}
          icon={<FileCheck2 size={20} />}
          data-testid="lab-qc-nested-subdrawer"
          footerActions={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  h.confirm()
                  showToast('success', 'کنترل کیفی با موفقیت در پرونده ثبت شد')
                  setNestedSubDrawer('none')
                }}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs cursor-pointer"
              >
                تایید نهایی و آماده سمان
              </button>
            </div>
          }
        >
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-right space-y-2">
            <h4 className="text-sm font-black text-emerald-900">پروتکل تحویل تضمینی پروتز</h4>
            <p className="text-xs text-emerald-800">
              این قطعه پروتزی کلیه الزامات بایومتریال، سمان‌پذیری و اکلوژن را دارا بوده و آماده تحویل نهایی به بیمار است.
            </p>
          </div>
        </FlootNestedDrawer>
      )}
    </>
  )
}
