// ReminderNestedDetailDrawer.tsx — Multi-Action Nested Drawer for Reminders
// Designed to match Photo 2 & user specifications:
// Instant completion, postponement (snooze), WhatsApp/SMS templates, and dual-ledger clarity.

import React, { useState } from 'react'
import {
  Bell,
  CheckCircle2,
  CalendarClock,
  Phone,
  MessageSquare,
  AlertTriangle,
  ChevronRight,
  Send,
  CreditCard,
  Users,
} from 'lucide-react'
import { FlootNestedDrawer } from './FlootNestedDrawer'
import { AggregatedReminder } from '../lib/remindersAggregator'
import { toJalaliStringPretty } from '../lib/persianDate'
import { PriceDisplay } from './UnifiedCardSlots'
import { h } from '../lib/haptics'
import { showToast } from './ui'

export interface ReminderNestedDetailDrawerProps {
  open: boolean
  onClose: () => void
  reminder: (AggregatedReminder & { manualSource?: any; route?: string }) | null
  patientPhone?: string | null
  onResolve?: () => void
  onPostpone?: (days: number) => void
  onOpenModule?: () => void
  onSendSms?: () => void
}

export function ReminderNestedDetailDrawer({
  open,
  onClose,
  reminder,
  patientPhone,
  onResolve,
  onPostpone,
  onOpenModule,
  onSendSms,
}: ReminderNestedDetailDrawerProps) {
  const [nestedSubDrawer, setNestedSubDrawer] = useState<'none' | 'snooze_picker' | 'sms_template'>('none')

  if (!open || !reminder) return null

  const cleanPhone = patientPhone ? patientPhone.replace(/\D/g, '').replace(/^0/, '98') : null
  const isUrgent = reminder.daysLeft <= 0

  return (
    <>
      <FlootNestedDrawer
        open={open && nestedSubDrawer === 'none'}
        onClose={onClose}
        title={reminder.title}
        subtitle={`${reminder.patientName} • سررسید: ${toJalaliStringPretty(reminder.dueDate)}`}
        icon={<Bell size={20} strokeWidth={2.4} />}
        badge={{
          label: reminder.manualSource?.status === 'completed' ? 'انجام‌شده' : reminder.reminderSentAt ? 'ارسال‌شده' : 'در انتظار',
          variant: reminder.manualSource?.status === 'completed' ? 'success' : isUrgent ? 'danger' : 'warning',
        }}
        data-testid="reminder-nested-detail-drawer"
        footerActions={
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              {onResolve ? (
                <button
                  type="button"
                  onClick={() => {
                    h.confirm()
                    onResolve()
                    onClose()
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <CheckCircle2 size={14} /> ثبت انجام شد
                </button>
              ) : onOpenModule ? (
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    onOpenModule()
                    onClose()
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  پیگیری در بخش مربوطه
                </button>
              ) : null}

              {onPostpone && (
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    setNestedSubDrawer('snooze_picker')
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 font-bold text-xs flex items-center gap-1.5 border border-amber-200 transition-colors cursor-pointer"
                >
                  <CalendarClock size={14} /> تعویق سررسید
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
        {/* Urgent Warning Banner */}
        {isUrgent && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle size={16} />
            </div>
            <div>
              <p className="text-xs font-black text-rose-800 dark:text-rose-200">یادآوری فوری / گذشته از موعد</p>
              <p className="text-3xs text-rose-600 dark:text-rose-400 mt-0.5">
                موعد مقرر این پیگیری سپری شده است؛ لطفاً فوراً با بیمار تماس بگیرید.
              </p>
            </div>
          </div>
        )}

        {/* Patient Contact Bar */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <span className="text-3xs text-slate-400 block mb-0.5">طرف پیگیری</span>
              <span className="text-sm font-black text-slate-800 dark:text-slate-100">{reminder.patientName}</span>
            </div>
            <div className="flex items-center gap-2">
              {reminder.amount != null && reminder.amount > 0 && (
                <PriceDisplay amount={reminder.amount} unit="ت" size="sm" tone="danger" />
              )}
              {cleanPhone && (
                <span className="text-xs font-mono text-slate-500" dir="ltr">
                  +{cleanPhone}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/80">
            {cleanPhone ? (
              <a
                href={`tel:${cleanPhone}`}
                className="py-2 px-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Phone size={13} /> تماس
              </a>
            ) : (
              <button disabled className="py-2 px-2.5 rounded-xl bg-slate-100 text-slate-400 text-xs opacity-50">
                بدون تلفن
              </button>
            )}

            {cleanPhone ? (
              <a
                href={`sms:+${cleanPhone}?body=${encodeURIComponent(`سلام ${reminder.patientName} عزیز،\nیادآوری کلینیک دندانپزشکی مینا:\n${reminder.title}`)}`}
                className="min-h-[44px] py-2 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors touch-manipulation"
              >
                <MessageSquare size={13} /> پیامک گوشی
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => {
                h.tap()
                setNestedSubDrawer('sms_template')
              }}
              className="min-h-[44px] py-2 px-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
            >
              <Send size={13} /> قالب پیامک
            </button>
          </div>
        </div>

        {/* Dual-Ledger Status */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-1.5">
          <div className="flex items-center gap-2">
            {reminder.ledgerScope === 'clinic_receivables' ? (
              <CreditCard size={15} className="text-blue-600" />
            ) : (
              <Users size={15} className="text-violet-600" />
            )}
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
              {reminder.ledgerScope === 'clinic_receivables'
                ? 'دفتر مطالبات مطب (مستقل از سهم پزشک)'
                : 'دفتر مستقل کارکرد و تسویه پزشکان'}
            </span>
          </div>
          <p className="text-3xs text-slate-500">
            {reminder.ledgerScope === 'clinic_receivables'
              ? 'مربوط به وصول چک، قسط یا شهریه بیمار؛ وصول این مبلغ مستقیماً به صندوق کلینیک واریز می‌شود.'
              : 'مربوط به کارکرد و تسویه حق‌الزحمه پزشک با مدیریت مطب.'}
          </p>
        </div>
      </FlootNestedDrawer>

      {/* Level 2 Sub-Drawer: Snooze Picker */}
      {nestedSubDrawer === 'snooze_picker' && (
        <FlootNestedDrawer
          open={true}
          level={2}
          onClose={() => setNestedSubDrawer('none')}
          onBack={() => setNestedSubDrawer('none')}
          title="تعویق زمان سررسید"
          subtitle="انتخاب زمان جدید برای بازپخش هشدار یادآوری"
          icon={<CalendarClock size={20} />}
          data-testid="reminder-snooze-nested-subdrawer"
        >
          <div className="space-y-2.5">
            {[
              { label: '۱ روز بعد (فردا)', days: 1 },
              { label: '۳ روز بعد', days: 3 },
              { label: '۱ هفته بعد', days: 7 },
              { label: '۲ هفته بعد', days: 14 },
              { label: '۱ ماه بعد', days: 30 },
            ].map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => {
                  h.confirm()
                  if (onPostpone) {
                    onPostpone(opt.days)
                    showToast('success', `یادآوری برای ${opt.label} به تعویق افتاد`)
                  } else {
                    showToast('info', 'تعویق خودکار برای این نوع یادآوری سیستمی فعال نیست')
                  }
                  setNestedSubDrawer('none')
                  onClose()
                }}
                className="w-full p-3.5 rounded-2xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
              >
                <span>{opt.label}</span>
                <ChevronRight size={14} className="text-slate-400" />
              </button>
            ))}
          </div>
        </FlootNestedDrawer>
      )}

      {/* Level 2 Sub-Drawer: SMS Dispatch Template */}
      {nestedSubDrawer === 'sms_template' && (
        <FlootNestedDrawer
          open={true}
          level={2}
          onClose={() => setNestedSubDrawer('none')}
          onBack={() => setNestedSubDrawer('none')}
          title="ارسال پیامک یادآوری"
          subtitle={`متن پیش‌فرض برای ${reminder.patientName}`}
          icon={<Send size={20} />}
          data-testid="reminder-sms-nested-subdrawer"
          footerActions={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  h.confirm()
                  if (onSendSms) {
                    onSendSms()
                  } else {
                    showToast('info', 'ارسال پیامک از بخش پیامک‌ها یا پرونده بیمار در دسترس است')
                  }
                  setNestedSubDrawer('none')
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer"
              >
                ارسال پیامک
              </button>
            </div>
          }
        >
          <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-200 text-right space-y-2">
            <span className="text-xs font-bold text-blue-900 block">متن ارسالی به بیمار:</span>
            <p className="text-xs text-slate-700 leading-relaxed bg-white p-3 rounded-xl border border-blue-100">
              «سلام {reminder.patientName} عزیز، پیرو پرونده درمانی شما در کلینیک دندانپزشکی مینا، یادآوری می‌گردد موعد پیگیری شما تاریخ {toJalaliStringPretty(reminder.dueDate)} می‌باشد. سپاس از همراهی شما.»
            </p>
          </div>
        </FlootNestedDrawer>
      )}
    </>
  )
}
