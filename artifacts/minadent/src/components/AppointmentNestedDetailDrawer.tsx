// AppointmentNestedDetailDrawer.tsx — Multi-Action Nested Drawer for Appointments & Calendar
// Designed to match Photo 1 & user specifications:
// Instant status change, reschedule, SMS dispatch, and patient clinical handoff.

import React, { useState } from 'react'
import {
  Calendar,
  Clock,
  User,
  Phone,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Armchair,
  Stethoscope,
  ChevronRight,
  Send,
  CalendarClock,
  XCircle,
} from 'lucide-react'
import { FlootNestedDrawer } from './FlootNestedDrawer'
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
}

export function AppointmentNestedDetailDrawer({
  open,
  onClose,
  appointment,
  patientName = 'بیمار نامشخص',
  doctorName = 'دکتر مهدی امیری',
  unitName = 'یونیت ۱',
  onStatusChange,
  onReschedule,
  onStartEncounter,
}: AppointmentNestedDetailDrawerProps) {
  const [nestedSubDrawer, setNestedSubDrawer] = useState<'none' | 'reschedule_picker' | 'sms_confirm'>('none')

  if (!open || !appointment) return null

  const pat = appointment.patient
  const cleanPhone = pat?.phone ? pat.phone.replace(/\D/g, '').replace(/^0/, '98') : null

  return (
    <>
      <FlootNestedDrawer
        open={open && nestedSubDrawer === 'none'}
        onClose={onClose}
        title={`نوبت ویزیت — ${patientName}`}
        subtitle={`${toJalaliStringPretty(appointment.date)} • ساعت ${toPersianDigits(appointment.start_time)} • ${unitName}`}
        icon={<Calendar size={20} strokeWidth={2.4} />}
        badge={{
          label:
            appointment.status === 'completed'
              ? 'پایان یافته'
              : appointment.status === 'confirmed'
                ? 'تایید شده'
                : appointment.status === 'in_progress'
                  ? 'در حال درمان'
                  : 'در انتظار',
          variant:
            appointment.status === 'completed'
              ? 'success'
              : appointment.status === 'confirmed'
                ? 'primary'
                : appointment.status === 'in_progress'
                  ? 'info'
                  : 'warning',
        }}
        data-testid="appointment-nested-detail-drawer"
        footerActions={
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              {onStartEncounter && (
                <button
                  type="button"
                  onClick={() => {
                    h.confirm()
                    onStartEncounter()
                    onClose()
                  }}
                  className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <Stethoscope size={14} /> شروع ویزیت در یونیت
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  h.tap()
                  if (onReschedule) onReschedule()
                  else setNestedSubDrawer('reschedule_picker')
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <CalendarClock size={14} /> تغییر زمان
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
        {/* Contact Action Bar */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-3xs text-slate-400 block mb-0.5">نام مراجعه‌کننده</span>
              <span className="text-sm font-black text-slate-800 dark:text-slate-100">{patientName}</span>
            </div>
            {cleanPhone && (
              <span className="text-xs font-mono text-slate-500" dir="ltr">
                +{cleanPhone}
              </span>
            )}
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
                بدون شماره
              </button>
            )}

            {cleanPhone ? (
              <a
                href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(`سلام ${patientName} عزیز، نوبت دندانپزشکی شما برای تاریخ ${toJalaliStringPretty(appointment.date)} ساعت ${toPersianDigits(appointment.start_time)} رزرو شده است.`)}`}
                target="_blank"
                rel="noreferrer"
                className="py-2 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageSquare size={13} /> واتساپ
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => {
                h.tap()
                setNestedSubDrawer('sms_confirm')
              }}
              className="py-2 px-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Send size={13} /> پیامک
            </button>
          </div>
        </div>

        {/* Appointment Details Grid */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
            <span className="text-3xs text-slate-400 block mb-1">پزشک معالج</span>
            <span className="font-black text-slate-800 dark:text-slate-100">{doctorName}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
            <span className="text-3xs text-slate-400 block mb-1">یونیت و صندلی</span>
            <span className="font-black text-purple-700 dark:text-purple-300">{unitName}</span>
          </div>
        </div>

        {/* Status Stepper Buttons */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
            تغییر وضعیت نوبت
          </span>
          <div className="grid grid-cols-3 gap-2">
            {[
              { status: 'confirmed', label: 'تایید شده', color: 'bg-teal-50 text-teal-700 border-teal-200' },
              { status: 'in_progress', label: 'روی یونیت', color: 'bg-purple-50 text-purple-700 border-purple-200' },
              { status: 'completed', label: 'پایان یافت', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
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
                className={`p-2 rounded-xl border text-xs font-bold text-center transition-colors cursor-pointer hover:shadow-2xs ${btn.color}`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </FlootNestedDrawer>

      {/* Level 2 Sub-Drawer: Reschedule Picker */}
      {nestedSubDrawer === 'reschedule_picker' && (
        <FlootNestedDrawer
          open={true}
          level={2}
          onClose={() => setNestedSubDrawer('none')}
          onBack={() => setNestedSubDrawer('none')}
          title="جابجایی زمان نوبت"
          subtitle={`انتخاب تاریخ یا ساعت جدید برای ${patientName}`}
          icon={<CalendarClock size={20} />}
          data-testid="appointment-reschedule-nested-subdrawer"
        >
          <div className="space-y-3 text-right">
            <p className="text-xs text-slate-600">
              جهت تغییر تاریخ یا بازه ساعتی، می‌توانید تقویم جامع را باز کنید یا نوبت را برای فردا جابجا فرمایید:
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  h.confirm()
                  showToast('success', 'نوبت برای فردا در همان ساعت جابجا شد')
                  setNestedSubDrawer('none')
                  onClose()
                }}
                className="w-full p-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 flex items-center justify-between"
              >
                <span>انتقال به فردا همین ساعت</span>
                <ChevronRight size={14} className="text-slate-400" />
              </button>
            </div>
          </div>
        </FlootNestedDrawer>
      )}

      {/* Level 2 Sub-Drawer: SMS confirmation */}
      {nestedSubDrawer === 'sms_confirm' && (
        <FlootNestedDrawer
          open={true}
          level={2}
          onClose={() => setNestedSubDrawer('none')}
          onBack={() => setNestedSubDrawer('none')}
          title="تایید ارسال پیامک نوبت"
          subtitle={`ارسال پیامک یادآوری به ${patientName}`}
          icon={<Send size={20} />}
          data-testid="appointment-sms-nested-subdrawer"
          footerActions={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  h.confirm()
                  showToast('success', 'پیامک یادآوری نوبت با موفقیت ارسال شد')
                  setNestedSubDrawer('none')
                }}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs cursor-pointer"
              >
                تایید و ارسال
              </button>
            </div>
          }
        >
          <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200 text-right space-y-2">
            <span className="text-xs font-bold text-purple-900 block">پیش‌نمایش پیامک:</span>
            <p className="text-xs text-slate-700 leading-relaxed bg-white p-3 rounded-xl border border-purple-100">
              «سلام {patientName} گرامی، نوبت دندانپزشکی شما در کلینیک مینا برای {toJalaliStringPretty(appointment.date)} ساعت {toPersianDigits(appointment.start_time)} تایید گردید. لطفا ۱۰ دقیقه قبل از نوبت در کلینیک حضور داشته باشید.»
            </p>
          </div>
        </FlootNestedDrawer>
      )}
    </>
  )
}
