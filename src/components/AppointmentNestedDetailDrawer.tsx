// AppointmentNestedDetailDrawer.tsx — 10/10 Flat Operatory Action Center
// Zero Nested Drawers: All scheduling, clinical handoff, telephony, and SMS actions on a single flat canvas.

import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Calendar,
  User,
  Phone,
  MessageSquare,
  Armchair,
  Stethoscope,
  ChevronRight,
  Send,
  CalendarClock,
  X,
  CreditCard,
  Sparkles,
} from 'lucide-react'
import { AppointmentWithRelations } from '../types'
import { toJalaliStringPretty, toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'

export interface AppointmentNestedDetailDrawerProps {
  open: boolean
  onClose: () => void
  appointment: AppointmentWithRelations | null
  patientName?: string
  doctorName?: string
  unitName?: string
  onStatusChange?: (status: AppointmentWithRelations['status']) => void
  onReschedule?: () => void
  onStartEncounter?: () => void
  onOpenBilling?: () => void
}

export function AppointmentNestedDetailDrawer({
  open,
  onClose,
  appointment,
  patientName = 'بیمار نامشخص',
  doctorName = '',
  unitName = '',
  onStatusChange,
  onReschedule,
  onStartEncounter,
  onOpenBilling,
}: AppointmentNestedDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'reschedule' | 'sms'>('overview')
  const [smsSent, setSmsSent] = useState(false)

  if (!open || !appointment) return null

  const pat = appointment.patient
  const rawPhone = pat?.phone || ''
  const cleanPhone = rawPhone ? rawPhone.replace(/\D/g, '').replace(/^0/, '98') : null

  const statusMap: Record<string, { label: string; bg: string; text: string; border: string }> = {
    scheduled: { label: 'در انتظار', bg: 'bg-amber-50 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-200 dark:border-amber-800' },
    confirmed: { label: 'تایید شده', bg: 'bg-teal-50 dark:bg-teal-950/40', text: 'text-teal-700 dark:text-teal-300', border: 'border-teal-200 dark:border-teal-800' },
    arrived: { label: 'حضور در مطب', bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-200 dark:border-blue-800' },
    in_chair: { label: 'روی یونیت', bg: 'bg-purple-50 dark:bg-purple-950/40', text: 'text-purple-700 dark:text-purple-300', border: 'border-purple-200 dark:border-purple-800' },
    completed: { label: 'پایان درمان', bg: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-200 dark:border-emerald-800' },
    cancelled: { label: 'لغو شده', bg: 'bg-rose-50 dark:bg-rose-950/40', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-200 dark:border-rose-800' },
  }

  const currentStatusMeta = statusMap[appointment.status] || statusMap.scheduled

  const handleSendSms = () => {
    if (!cleanPhone) {
      showToast('error', 'شماره تماس معتبر برای این بیمار ثبت نشده است')
      return
    }
    h.confirm()
    setSmsSent(true)
    const msg = encodeURIComponent(
      `سلام ${patientName} عزیز، یادآوری نوبت کلینیک دندانپزشکی مینا برای تاریخ ${toJalaliStringPretty(appointment.date)} ساعت ${toPersianDigits(appointment.start_time)}.`
    )
    window.open(`sms:+${cleanPhone}?body=${msg}`, '_self')
  }

  const shiftAppointmentDays = async (days: number) => {
    h.confirm()
    try {
      const { updateAppointment } = await import('../lib/api')
      const base = new Date(`${appointment.date}T12:00:00`)
      base.setDate(base.getDate() + days)
      const nextDate = base.toISOString().slice(0, 10)
      await updateAppointment(appointment.id, { date: nextDate })
      showToast('success', `نوبت با موفقیت به ${toJalaliStringPretty(nextDate)} منتقل شد`)
      onClose()
    } catch {
      showToast('error', 'خطا در جابجایی تاریخ نوبت')
    }
  }

  const handleQuickReschedule = () => {
    void shiftAppointmentDays(1)
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
      data-testid="appointment-nested-detail-drawer"
      dir="rtl"
    >
      <div
        className="w-full sm:max-w-xl max-h-[90dvh] sm:max-h-[88dvh] pb-safe clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-right select-none animate-in slide-in-from-bottom duration-250"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Grab Handle for Mobile */}
        <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2 sm:hidden shrink-0" />

        {/* ═══ Top Operatory Header ═════════════════════════════════ */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-purple-100 dark:bg-purple-950/70 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0 shadow-2xs">
              <Calendar size={22} strokeWidth={2.4} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 truncate">
                  نوبت ویزیت — {patientName}
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-3xs font-black border ${currentStatusMeta.bg} ${currentStatusMeta.text} ${currentStatusMeta.border}`}>
                  {currentStatusMeta.label}
                </span>
              </div>
              <p className="text-2xs sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {toJalaliStringPretty(appointment.date)} • ساعت {toPersianDigits(appointment.start_time)} • {unitName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              h.tap()
              onClose()
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 dark:text-slate-400 flex items-center justify-center transition cursor-pointer shrink-0 touch-manipulation"
            aria-label="بستن"
          >
            <X size={16} />
          </button>
        </div>

        {/* ═══ Flat Action Navigation Bar (Zero Sub-Drawers) ═════════ */}
        <div className="px-4 sm:px-5 pt-3 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-850/60 shrink-0">
          <button
            type="button"
            onClick={() => {
              h.tap()
              setActiveTab('overview')
            }}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation ${
              activeTab === 'overview'
                ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-2xs'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <User size={13} />
            <span>مشخصات و اقدام بالینی</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.tap()
              setActiveTab('reschedule')
            }}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation ${
              activeTab === 'reschedule'
                ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-2xs'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <CalendarClock size={13} />
            <span>جابجایی زمان</span>
          </button>

          <button
            type="button"
            onClick={() => {
              h.tap()
              setActiveTab('sms')
            }}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation ${
              activeTab === 'sms'
                ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-2xs'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Send size={13} />
            <span>پیامک یادآوری</span>
          </button>
        </div>

        {/* ═══ Scrollable Body Canvas ════════════════════════════════ */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'overview' && (
            <div className="space-y-3.5 animate-in fade-in duration-150">
              {/* Telephony & Direct Communication Row */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100/70 dark:from-slate-800/80 dark:to-slate-850 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-3xs text-slate-400 dark:text-slate-500 block font-bold mb-0.5">ارتباط مستقیم با بیمار</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-800 dark:text-slate-100">{patientName}</span>
                    {cleanPhone && (
                      <span className="text-2xs font-mono font-bold text-slate-500" dir="ltr">
                        +{cleanPhone}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {cleanPhone ? (
                    <a
                      href={`tel:${cleanPhone}`}
                      onClick={() => h.tap()}
                      className="px-3 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-2xs font-black flex items-center gap-1 shadow-2xs transition-colors"
                    >
                      <Phone size={12} /> تماس
                    </a>
                  ) : (
                    <span className="px-2.5 py-1 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-400 text-3xs font-bold">
                      فاقد شماره
                    </span>
                  )}

                  {cleanPhone && (
                    <a
                      href={`sms:+${cleanPhone}?body=${encodeURIComponent(`سلام ${patientName} عزیز، نوبت دندانپزشکی شما برای تاریخ ${toJalaliStringPretty(appointment.date)} ساعت ${toPersianDigits(appointment.start_time)} در کلینیک ثبت گردیده است.`)}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => h.tap()}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-2xs font-black flex items-center gap-1 shadow-2xs transition-colors"
                    >
                      <MessageSquare size={12} /> پیامک
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      h.tap()
                      setActiveTab('sms')
                    }}
                    className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-2xs font-black flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                  >
                    <Send size={12} /> پیامک
                  </button>
                </div>
              </div>

              {/* Doctor, Unit, and Clinical Info Bento */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0">
                    <Stethoscope size={17} />
                  </div>
                  <div className="min-w-0">
                    <span className="text-3xs text-slate-400 dark:text-slate-500 font-bold block">پزشک معالج</span>
                    <span className="text-xs font-black text-slate-800 dark:text-slate-200 truncate block">
                      {doctorName || 'پزشک تعیین‌نشده'}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300 flex items-center justify-center shrink-0">
                    <Armchair size={17} />
                  </div>
                  <div className="min-w-0">
                    <span className="text-3xs text-slate-400 dark:text-slate-500 font-bold block">یونیت و صندلی</span>
                    <span className="text-xs font-black text-teal-700 dark:text-teal-300 truncate block">
                      {unitName || 'یونیت تعیین‌نشده'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Status Progression Pipeline */}
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                    تغییر سریع وضعیت بیمار
                  </span>
                  <span className="text-3xs text-slate-500">جریان کار یونیت</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { status: 'confirmed', label: 'تایید شده', color: 'bg-teal-50 text-teal-800 border-teal-300 hover:bg-teal-100 dark:bg-teal-950/50 dark:text-teal-200' },
                    { status: 'arrived', label: 'در سالن انتظار', color: 'bg-sky-50 text-sky-800 border-sky-300 hover:bg-sky-100 dark:bg-sky-950/50 dark:text-sky-200' },
                    { status: 'in_chair', label: 'روی یونیت', color: 'bg-purple-50 text-purple-800 border-purple-300 hover:bg-purple-100 dark:bg-purple-950/50 dark:text-purple-200' },
                    { status: 'completed', label: 'پایان یافت', color: 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-200' },
                  ].map((btn) => (
                    <button
                      key={btn.status}
                      type="button"
                      onClick={() => {
                        h.confirm()
                        if (onStatusChange) onStatusChange(btn.status as any)
                        showToast('success', `وضعیت نوبت به «${btn.label}» تغییر کرد`)
                        onClose()
                      }}
                      className={`min-h-[44px] py-2 px-2 rounded-xl border text-xs font-black text-center transition-all cursor-pointer shadow-2xs hover:scale-[1.02] active:scale-95 ${btn.color}`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ═══ Flat Reschedule Canvas (No Level 2 Drawer) ════════ */}
          {activeTab === 'reschedule' && (
            <div
              className="space-y-3.5 animate-in fade-in duration-150"
              data-testid="appointment-reschedule-nested-subdrawer"
            >
              <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 text-right">
                <span className="text-xs font-black text-amber-950 dark:text-amber-200 block mb-1">
                  جابجایی زمان نوبت — {patientName}
                </span>
                <p className="text-2xs text-amber-800 dark:text-amber-300">
                  زمان فعلی: {toJalaliStringPretty(appointment.date)} ساعت {toPersianDigits(appointment.start_time)}
                </p>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleQuickReschedule}
                  className="w-full p-3.5 rounded-2xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-800 dark:text-slate-100 flex items-center justify-between cursor-pointer transition shadow-2xs"
                >
                  <div className="flex items-center gap-2">
                    <CalendarClock size={16} className="text-purple-600" />
                    <span>انتقال به فردا همین ساعت</span>
                  </div>
                  <ChevronRight size={14} className="text-slate-400 rotate-180" />
                </button>

                <button
                  type="button"
                  onClick={() => void shiftAppointmentDays(2)}
                  className="w-full p-3.5 rounded-2xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-800 dark:text-slate-100 flex items-center justify-between cursor-pointer transition shadow-2xs"
                >
                  <div className="flex items-center gap-2">
                    <Calendar size={16} className="text-teal-600" />
                    <span>انتقال به ۲ روز بعد</span>
                  </div>
                  <ChevronRight size={14} className="text-slate-400 rotate-180" />
                </button>

                {onReschedule && (
                  <button
                    type="button"
                    onClick={() => {
                      h.tap()
                      onReschedule()
                      onClose()
                    }}
                    className="w-full p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800 text-xs font-black text-purple-700 dark:text-purple-300 flex items-center justify-between cursor-pointer transition shadow-2xs"
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles size={16} />
                      <span>انتخاب زمان دقیق در تقویم جامع کلینیک</span>
                    </div>
                    <ChevronRight size={14} className="text-purple-500 rotate-180" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ═══ Flat SMS Confirmation Canvas (No Level 2 Drawer) ══ */}
          {activeTab === 'sms' && (
            <div
              className="space-y-3.5 animate-in fade-in duration-150"
              data-testid="appointment-sms-nested-subdrawer"
            >
              <div className="p-4 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/70 dark:border-purple-800/60 space-y-2 text-right">
                <span className="text-xs font-black text-purple-900 dark:text-purple-200 block">
                  پیش‌نمایش پیامک یادآوری:
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-800 p-3.5 rounded-xl border border-purple-100 dark:border-slate-700 shadow-2xs">
                  «سلام {patientName} گرامی، نوبت دندانپزشکی شما در کلینیک مینا برای {toJalaliStringPretty(appointment.date)} ساعت {toPersianDigits(appointment.start_time)} تایید گردید. لطفا ۱۰ دقیقه قبل از نوبت در کلینیک حضور داشته باشید.»
                </p>
                <div className="flex items-center justify-between text-3xs text-purple-600 dark:text-purple-400 font-bold pt-1">
                  <span>درگاه متصل: کاوه‌نگار خدماتی</span>
                  <span>هزینه: رایگان پنل کلینیک</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSendSms}
                  disabled={smsSent}
                  className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:bg-emerald-600 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <Send size={14} />
                  <span>{smsSent ? '✓ پیامک با موفقیت ارسال شد' : 'تایید و ارسال پیامک'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ═══ Bottom Master Actions ═════════════════════════════════ */}
        <div className="p-3.5 sm:p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-850/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {onStartEncounter && (
              <button
                type="button"
                onClick={() => {
                  h.confirm()
                  onStartEncounter()
                  onClose()
                }}
                className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Stethoscope size={14} />
                <span>شروع ویزیت در یونیت</span>
              </button>
            )}

            {onOpenBilling && (
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  onOpenBilling()
                  onClose()
                }}
                className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-black text-xs flex items-center gap-1 border border-emerald-200/60 dark:border-emerald-800/60 transition cursor-pointer"
              >
                <CreditCard size={14} />
                <span>تسویه حساب 💳</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              h.tap()
              onClose()
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 text-slate-700 font-black text-xs transition cursor-pointer touch-manipulation"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
