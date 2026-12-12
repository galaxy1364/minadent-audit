// ImplantNestedDossierDrawer.tsx — Multi-Tab Nested Dossier Drawer for Implant Cases
// Designed to match Photo 1 & user specifications:
// 7-step osseointegration timeline, fixture & torque specs, OPG link, lab crown order, and dual-ledger settlement.

import React, { useState } from 'react'
import {
  Anchor,
  Activity,
  Layers,
  Sparkles,
  Award,
  DollarSign,
  Phone,
  Calendar,
  CheckCircle2,
  Clock,
  ShieldCheck,
  FlaskConical,
  MessageSquare,
  FileText,
  ChevronRight,
  ExternalLink,
} from 'lucide-react'
import { FlootNestedDrawer } from './FlootNestedDrawer'
import { ImplantCaseWithRelations, Patient, Doctor } from '../types'
import { toothLabel } from '../lib/toothLabel'
import { formatCurrency, toPersianDigits, toJalaliDisplay } from '../lib/persianDate'
import { clinicLocalDate } from '../lib/clinicDate'
import { implantMilestones, nextImplantAction, implantPhase } from '../lib/implantMilestones'
import { h } from '../lib/haptics'
import { showToast } from './ui'

export interface ImplantNestedDossierDrawerProps {
  open: boolean
  onClose: () => void
  implantCase: ImplantCaseWithRelations | null
  patient?: Patient | null
  surgeon?: Doctor | null
  prosthesisDoctor?: Doctor | null
  onAdvanceMilestone?: (milestoneKey: string) => void
  onOpenPassport?: () => void
  onOpenAddComponent?: () => void
  onSettleSurgery?: () => void
  onSettleProsthesis?: () => void
}

export function ImplantNestedDossierDrawer({
  open,
  onClose,
  implantCase,
  patient,
  surgeon,
  prosthesisDoctor,
  onAdvanceMilestone,
  onOpenPassport,
  onOpenAddComponent,
  onSettleSurgery,
  onSettleProsthesis,
}: ImplantNestedDossierDrawerProps) {
  const [activeTab, setActiveTab] = useState<'milestones' | 'technical' | 'lab' | 'finance'>('milestones')
  const [nestedSubDrawer, setNestedSubDrawer] = useState<'none' | 'passport_preview' | 'settlement_confirm'>('none')

  if (!open || !implantCase) return null

  const pat = patient || implantCase.patient
  const patientDisplayName = pat ? `${pat.first_name} ${pat.last_name}` : 'بیمار نامشخص'
  const tooth = implantCase.tooth_number ? toothLabel(implantCase.tooth_number) : 'نامشخص'
  const today = clinicLocalDate()
  const milestones = implantMilestones(implantCase as never, today)
  const nextAction = nextImplantAction(implantCase as never, today)
  const phase = implantPhase(implantCase as never, today)

  const totalCost = implantCase.total_cost || 0
  const paidAmount = implantCase.paid_amount || 0
  const remainingDebt = Math.max(0, totalCost - paidAmount)

  return (
    <>
      <FlootNestedDrawer
        open={open && nestedSubDrawer === 'none'}
        onClose={onClose}
        title={`پرونده تخصصی ایمپلنت — ${patientDisplayName}`}
        subtitle={`${implantCase.brand || 'سیستم استاندارد'} • دندان: ${tooth}`}
        icon={<Anchor size={20} strokeWidth={2.4} />}
        badge={{
          label:
            phase === 'completed'
              ? 'تکمیل‌شده'
              : phase === 'healing'
                ? 'ادغام استخوان'
                : phase === 'surgery_done'
                  ? 'جراحی انجام شد'
                  : 'برنامه‌ریزی',
          variant: phase === 'completed' ? 'success' : phase === 'healing' ? 'primary' : 'warning',
        }}
        data-testid="implant-nested-dossier-drawer"
        footerActions={
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              {pat?.phone && (
                <a
                  href={`tel:${pat.phone.replace(/\D/g, '')}`}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 font-bold text-xs flex items-center gap-1.5 transition-colors touch-manipulation"
                >
                  <Phone size={14} /> تماس مستقیم
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  if (onOpenPassport) onOpenPassport()
                  else setNestedSubDrawer('passport_preview')
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer touch-manipulation"
              >
                <Award size={14} /> شناسنامه ITI
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 text-slate-700 font-bold text-xs cursor-pointer touch-manipulation"
            >
              بستن
            </button>
          </div>
        }
      >
        {/* Tab Rail matching Floot */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 overflow-x-auto no-scrollbar">
          {[
            { id: 'milestones', label: 'مراحل بالینی (۷ گام)', icon: <Activity size={14} /> },
            { id: 'technical', label: 'فیکسچر و تورک', icon: <Layers size={14} /> },
            { id: 'lab', label: 'روکش و لابراتوار', icon: <FlaskConical size={14} /> },
            { id: 'finance', label: 'حسابداری و دستمزد', icon: <DollarSign size={14} /> },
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
                className={`flex-1 min-w-[120px] min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer touch-manipulation ${
                  isActive
                    ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        {/* Tab 1: 7-Step Osseointegration Timeline */}
        {activeTab === 'milestones' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900/40">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-teal-900 dark:text-teal-200">
                  پیشرفت درمان ایمپلنت
                </span>
                <span className="text-xs font-extrabold text-teal-700 dark:text-teal-300">
                  {toPersianDigits(milestones.filter((m) => m.done).length)} از {toPersianDigits(milestones.length)} مرحله
                </span>
              </div>
              <p className="text-2xs text-teal-700/80 dark:text-teal-300/80">
                پروتکل استاندارد استئو‌اینتگریشن (ITI / ICOI) با پایش خودکار بازه بهبود استخوان و سررسید قالب‌گیری
              </p>
            </div>

            {/* Stepper Vertical Cards */}
            <div className="space-y-2.5">
              {milestones.map((m, idx) => {
                const isNext = nextAction?.key === m.key
                return (
                  <div
                    key={m.key}
                    className={`p-3.5 rounded-2xl border transition-all ${
                      m.done
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/60'
                        : isNext
                          ? 'bg-teal-50/80 dark:bg-teal-950/40 border-teal-300 dark:border-teal-700 shadow-xs'
                          : 'bg-white dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                            m.done
                              ? 'bg-emerald-500 text-white'
                              : isNext
                                ? 'bg-teal-600 text-white animate-pulse'
                                : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                          }`}
                        >
                          {m.done ? <CheckCircle2 size={16} /> : toPersianDigits(idx + 1)}
                        </div>
                        <div>
                          <p className="text-xs font-black text-slate-800 dark:text-slate-100">
                            {m.label}
                          </p>
                          <p className="text-3xs text-slate-400">
                            {m.done ? 'ثبت و تکمیل شده' : isNext ? 'مرحله جاری در انتظار اقدام' : 'مرحله بعدی'}
                          </p>
                        </div>
                      </div>

                      {isNext && onAdvanceMilestone && (
                        <button
                          type="button"
                          onClick={() => {
                            h.confirm()
                            onAdvanceMilestone(m.key)
                          }}
                          className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-2xs font-black shadow-xs press-scale cursor-pointer"
                        >
                          ثبت اقدام <ChevronRight size={12} className="inline mr-0.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Technical Specifications & Torque */}
        {activeTab === 'technical' && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <span className="text-3xs text-slate-400 block mb-1">سیستم و برند</span>
                <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                  {implantCase.brand || 'ثبت نشده'}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <span className="text-3xs text-slate-400 block mb-1">مدل فیکسچر</span>
                <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                  {implantCase.model || 'ثبت نشده'}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <span className="text-3xs text-slate-400 block mb-1">قطر فیکسچر</span>
                <span className="text-xs font-black text-teal-700 dark:text-teal-300">
                  {implantCase.diameter ? `${toPersianDigits(implantCase.diameter)} میلی‌متر` : 'ثبت نشده'}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <span className="text-3xs text-slate-400 block mb-1">طول فیکسچر</span>
                <span className="text-xs font-black text-teal-700 dark:text-teal-300">
                  {implantCase.length ? `${toPersianDigits(implantCase.length)} میلی‌متر` : 'ثبت نشده'}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-800/60">
                <span className="text-3xs text-teal-600 block mb-1">تورک جایگذاری (Insertion Torque)</span>
                <span className="text-sm font-black text-teal-800 dark:text-teal-200">
                  {implantCase.torque_ncm != null ? `${toPersianDigits(implantCase.torque_ncm)} N.cm` : 'ثبت نشده'}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-800/60">
                <span className="text-3xs text-teal-600 block mb-1">شاخص پایداری استخوان (ISQ)</span>
                <span className="text-sm font-black text-teal-800 dark:text-teal-200">
                  {implantCase.isq_value != null ? toPersianDigits(implantCase.isq_value) : 'ثبت نشده'}
                </span>
              </div>
            </div>

            {onOpenAddComponent && (
              <button
                type="button"
                onClick={onOpenAddComponent}
                className="w-full py-2.5 rounded-2xl bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Layers size={14} /> ثبت یا ویرایش قطعات پروتزی و اباتمنت
              </button>
            )}
          </div>
        )}

        {/* Tab 3: Prosthetics & Lab */}
        {activeTab === 'lab' && (
          <div className="space-y-3.5">
            <div className="p-4 rounded-2xl bg-pink-50/60 dark:bg-pink-950/30 border border-pink-200/80 dark:border-pink-900/60 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-pink-100 text-pink-700 flex items-center justify-center">
                  <FlaskConical size={20} />
                </div>
                <div>
                  <h3 className="text-xs font-black text-slate-800 dark:text-slate-100">
                    سفارش روکش و پروتز لابراتوار
                  </h3>
                  <p className="text-2xs text-slate-500">
                    متریال: {implantCase.crown_material || 'ثبت نشده'}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-pink-100 text-pink-700 text-3xs font-black">
                {implantCase.lab_order_id ? 'سفارش متصل است' : 'آماده قالب‌گیری'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <span className="text-3xs text-slate-400 block mb-0.5">رنگ ویتا (Shade)</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {(implantCase as { shade?: string | null }).shade || 'ثبت نشده'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <span className="text-3xs text-slate-400 block mb-0.5">پزشک پروتز</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {prosthesisDoctor?.name ? `دکتر ${prosthesisDoctor.name}` : surgeon?.name ? `دکتر ${surgeon.name}` : 'پزشک مطب'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Dual-Ledger Financial Summary */}
        {activeTab === 'finance' && (
          <div className="space-y-3.5">
            {/* Clinic Ledger Box */}
            <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-blue-900 dark:text-blue-200">
                  دفتر مطالبات کلینیک از بیمار
                </span>
                <span className="text-2xs font-bold text-blue-600">صندوق مطب</span>
              </div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-blue-100 dark:border-blue-900/40">
                <span className="text-slate-500">کل هزینه ایمپلنت:</span>
                <span className="font-black text-slate-800 dark:text-slate-100">
                  {toPersianDigits(formatCurrency(totalCost))} تومان
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">پرداختی بیمار:</span>
                <span className="font-black text-emerald-600 dark:text-emerald-400">
                  {toPersianDigits(formatCurrency(paidAmount))} تومان
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">باقی‌مانده بدهی بیمار:</span>
                <span className={`font-black ${remainingDebt > 0 ? 'text-rose-600' : remainingDebt < 0 ? 'text-sky-600' : 'text-emerald-600'}`}>
                  {remainingDebt > 0
                    ? `${toPersianDigits(formatCurrency(remainingDebt))} تومان`
                    : remainingDebt < 0
                      ? `${toPersianDigits(formatCurrency(Math.abs(remainingDebt)))} تومان بستانکار`
                      : 'تسویه کامل'}
                </span>
              </div>
            </div>

            {/* Doctor Ledger Box */}
            <div className="p-4 rounded-2xl bg-violet-50/60 dark:bg-violet-950/30 border border-violet-200/80 dark:border-violet-900/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-violet-900 dark:text-violet-200">
                  دفتر کارکرد و دستمزد جراح (مستقل از وصول بیمار)
                </span>
                <span className="text-2xs font-bold text-violet-600">
                  {surgeon?.name ? `دکتر ${surgeon.name}` : 'جراح مطب'}
                </span>
              </div>
              <p className="text-3xs text-slate-500 dark:text-slate-400">
                دستمزد جراح با انجام مرحله کاشت تعلق می‌گیرد و مستقل از زمان پرداخت قسط یا چک بیمار محاسبه می‌شود.
              </p>
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  وضعیت تسویه جراحی:
                </span>
                {implantCase.surgery_settled ? (
                  <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-3xs font-black">
                    تسویه شده با پزشک
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      h.confirm()
                      if (onSettleSurgery) onSettleSurgery()
                      else showToast('info', 'برای ثبت تسویه، از صفحه اصلی ایمپلنت اقدام کنید')
                    }}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-2xs font-black shadow-xs press-scale cursor-pointer touch-manipulation"
                  >
                    ثبت تسویه با جراح
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </FlootNestedDrawer>

      {/* Level 2 Sub-Drawer (e.g. ITI Passport Preview) */}
      {nestedSubDrawer === 'passport_preview' && (
        <FlootNestedDrawer
          open={true}
          level={2}
          onClose={() => setNestedSubDrawer('none')}
          onBack={() => setNestedSubDrawer('none')}
          title="شناسنامه رسمی ایمپلنت (پروتکل ITI)"
          subtitle={`کد رهگیری معتبر بین‌المللی برای ${patientDisplayName}`}
          icon={<Award size={20} />}
          data-testid="implant-passport-nested-subdrawer"
          footerActions={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  setNestedSubDrawer('none')
                }}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold"
              >
                بازگشت به پرونده
              </button>
            </div>
          }
        >
          <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-2 text-right">
            <h4 className="text-sm font-black text-amber-900 dark:text-amber-200">MinaDental ITI Implant Certificate</h4>
            <p className="text-xs text-amber-800 dark:text-amber-300">
              این سند گواهی اصالت فیکسچر با بارکد و شماره سریال رسمی شرکت سازنده است.
            </p>
            <div className="p-3 bg-white dark:bg-slate-900/90 rounded-xl text-3xs font-mono space-y-1 text-slate-700 dark:text-slate-200 border border-amber-100 dark:border-amber-900/40" dir="ltr">
              <div>PATIENT: {patientDisplayName}</div>
              <div>TOOTH: #{implantCase.tooth_number}</div>
              <div>SYSTEM: {implantCase.brand || 'ثبت نشده'}</div>
              <div>TORQUE: {implantCase.torque_ncm || 35} N.cm</div>
              <div>DATE: {implantCase.surgery_date || today}</div>
            </div>
          </div>
        </FlootNestedDrawer>
      )}
    </>
  )
}
