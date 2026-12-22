import React, { useMemo, useState } from 'react'
import { Calendar, CalendarDays, Plus, Clock, CheckCircle2, ArrowRight, Phone, MessageSquare, AlertTriangle, UserPlus } from 'lucide-react'
import { createAppointment, createPatient, updateAppointment } from '../../lib/api'
import { clinicLocalDate } from '../../lib/clinicDate'
import { h } from '../../lib/haptics'
import { toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import type { AppointmentWithRelations, Patient } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
} from './V2Primitives'

const STATUS_BADGE: Record<string, { label: string; cls: string; bar: string }> = {
  scheduled: { label: 'ثبت', cls: 'bg-sky-50 text-sky-700', bar: 'bg-sky-500' },
  confirmed: { label: 'تایید', cls: 'bg-emerald-50 text-emerald-700', bar: 'bg-emerald-500' },
  in_progress: { label: 'صندلی', cls: 'bg-amber-50 text-amber-800', bar: 'bg-amber-500' },
  completed: { label: 'تکمیل', cls: 'bg-emerald-50 text-emerald-800', bar: 'bg-emerald-600' },
  cancelled: { label: 'لغو', cls: 'bg-rose-50 text-rose-700', bar: 'bg-rose-500' },
  no_show: { label: 'غیبت', cls: 'bg-rose-50 text-rose-700', bar: 'bg-rose-500' },
}

const SERVICE_PRESETS: Array<{ label: string; mins: number }> = [
  { label: 'معاینه', mins: 15 },
  { label: 'جرم‌گیری', mins: 30 },
  { label: 'ترمیم', mins: 45 },
  { label: 'عصب‌کشی', mins: 45 },
  { label: 'روکش', mins: 30 },
  { label: 'ایمپلنت', mins: 60 },
  { label: 'کشیدن', mins: 30 },
]

function timeToMinutes(hhmm: string): number {
  const [hh, mm] = (hhmm || '').slice(0, 5).split(':').map((n) => Number(n) || 0)
  return hh * 60 + mm
}

function addMinutes(timeHHMM: string, mins: number): string {
  const [h, m] = timeHHMM.split(':').map((n) => Number(n) || 0)
  const total = Math.min(23 * 60 + 59, h * 60 + m + mins)
  const hh = String(Math.floor(total / 60)).padStart(2, '0')
  const mm = String(total % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

function offsetIsoDate(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return clinicLocalDate(d)
}

function getApptDate(a: AppointmentWithRelations): string {
  return (a as { appointment_date?: string }).appointment_date || a.date || ''
}

function getApptName(a: AppointmentWithRelations): string {
  return `${a.patient?.first_name || ''} ${a.patient?.last_name || ''}`.trim() || 'بیمار'
}

type ApptTab = 'all' | 'pending' | 'completed'

export function V2AppointmentsView({
  appointments,
  patients,
  onReload,
  onOpenPatient,
  onOpenCalendar,
}: {
  appointments: AppointmentWithRelations[]
  patients: Patient[]
  onReload: () => Promise<void>
  onOpenPatient: (patientId: string) => void
  onOpenCalendar?: () => void
}) {
  const todayIso = useMemo(() => clinicLocalDate(), [])
  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [doctorFilter, setDoctorFilter] = useState<string>('all')
  const [tab, setTab] = useState<ApptTab>('all')
  const [selected, setSelected] = useState<AppointmentWithRelations | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [patientId, setPatientId] = useState('')
  const [newPatientMode, setNewPatientMode] = useState(false)
  const [newPatientName, setNewPatientName] = useState('')
  const [newPatientPhone, setNewPatientPhone] = useState('')
  const [startTime, setStartTime] = useState('10:00')
  const [duration, setDuration] = useState(30)
  const [serviceType, setServiceType] = useState('معاینه')
  const [notes, setNotes] = useState('')
  const [step, setStep] = useState<'form' | 'preview' | 'done'>('form')
  const [trackingCode, setTrackingCode] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dayOptions = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const iso = offsetIsoDate(todayIso, i)
        const pretty = toJalaliStringPretty(iso)
        const count = appointments.filter((a) => getApptDate(a) === iso && a.status !== 'cancelled').length
        return {
          iso,
          label: i === 0 ? 'امروز' : pretty.split(' ')[0] || pretty,
          sub: pretty.split(' ').slice(1, 3).join(' '),
          count,
        }
      }),
    [todayIso, appointments],
  )

  const doctorOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const a of appointments) {
      if (a.doctor_id && a.doctor?.name) {
        map.set(a.doctor_id, a.doctor.name)
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [appointments])

  const dayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => getApptDate(a) === selectedDate)
        .filter((a) => doctorFilter === 'all' || a.doctor_id === doctorFilter)
        .sort((x, y) => (x.start_time || '').localeCompare(y.start_time || '')),
    [appointments, selectedDate, doctorFilter],
  )

  const filtered = useMemo(() => {
    if (tab === 'pending') {
      return dayAppointments.filter(
        (a) => a.status === 'scheduled' || a.status === 'confirmed' || a.status === 'in_progress',
      )
    }
    if (tab === 'completed') {
      return dayAppointments.filter((a) => a.status === 'completed')
    }
    return dayAppointments
  }, [dayAppointments, tab])

  const conflictingAppt = useMemo(() => {
    const startMin = timeToMinutes(startTime)
    const endMin = startMin + duration
    return dayAppointments.find((a) => {
      if (a.status === 'cancelled' || a.status === 'no_show') return false
      const aStart = timeToMinutes(a.start_time || '')
      const aDur = Number(a.duration_minutes) || 30
      const aEnd = a.end_time ? timeToMinutes(a.end_time) : aStart + aDur
      return startMin < aEnd && endMin > aStart
    }) || null
  }, [dayAppointments, startTime, duration])

  const handleStatusChange = async (id: string, status: string) => {
    setSaving(true)
    try {
      await updateAppointment(id, { status })
      h.confirm()
      await onReload()
      setSelected(null)
    } catch (err) {
      h.error()
      setError(err instanceof Error ? err.message : 'به‌روزرسانی وضعیت ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPatientMode) {
      if (!newPatientName.trim() || !newPatientPhone.trim()) {
        setError('نام و شماره موبایل بیمار جدید الزامی است.')
        h.error()
        return
      }
    } else if (!patientId) {
      setError('انتخاب بیمار الزامی است.')
      h.error()
      return
    }
    setError(null)
    h.tap()
    setStep('preview')
  }

  const handleConfirmCreate = async () => {
    setSaving(true)
    setError(null)
    try {
      let targetPatientId = patientId
      if (newPatientMode) {
        const parts = newPatientName.trim().split(/\s+/)
        const firstName = parts[0] || newPatientName.trim()
        const lastName = parts.slice(1).join(' ') || '—'
        const createdPt = await createPatient({
          first_name: firstName,
          last_name: lastName,
          phone: newPatientPhone.trim(),
          is_active: true,
        })
        targetPatientId = createdPt.id
        setPatientId(createdPt.id)
      }
      if (!targetPatientId) {
        setError('انتخاب بیمار الزامی است.')
        return
      }
      const created = await createAppointment({
        patient_id: targetPatientId,
        date: selectedDate,
        start_time: startTime,
        end_time: addMinutes(startTime, duration),
        duration_minutes: duration,
        status: 'scheduled',
        type: serviceType.trim() || null,
        notes: notes.trim() || null,
      })
      setTrackingCode(`APT-${(created.id || '').slice(0, 6).toUpperCase()}`)
      h.success()
      setStep('done')
      await onReload()
    } catch (err) {
      h.error()
      setError(err instanceof Error ? err.message : 'ثبت نوبت با خطا مواجه شد.')
    } finally {
      setSaving(false)
    }
  }

  const openCreateSheet = () => {
    setError(null)
    setStep('form')
    setNotes('')
    setNewPatientMode(false)
    setNewPatientName('')
    setNewPatientPhone('')
    setPatientId(patients[0]?.id || '')
    h.transition()
    setCreateOpen(true)
  }

  const selectedPatientObj = patients.find((p) => p.id === patientId)
  const selectedPatientName = newPatientMode
    ? newPatientName.trim() || 'بیمار جدید'
    : selectedPatientObj
      ? `${selectedPatientObj.first_name || ''} ${selectedPatientObj.last_name || ''}`.trim()
      : '—'

  return (
    <div data-testid="v2-appointments-view">
      <V2PageHeader
        title="نوبت‌ها"
        subtitle={toJalaliStringPretty(selectedDate)}
        actions={
          <div className="flex items-center gap-1.5">
            {onOpenCalendar && (
              <button
                type="button"
                aria-label="تقویم ماهانه ایرانی"
                onClick={() => {
                  h.tap()
                  onOpenCalendar()
                }}
                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-slate-200/90 text-teal-800 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
              >
                <CalendarDays size={19} />
              </button>
            )}
            <button
              type="button"
              aria-label="ثبت نوبت جدید"
              onClick={openCreateSheet}
              className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
            >
              <Plus size={18} />
              <span>جدید</span>
            </button>
          </div>
        }
      />

      <main className="max-w-4xl mx-auto px-1.5 sm:px-3 pt-2.5 space-y-2.5">
        {/* Clean 7-Day Jalali Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {dayOptions.map((d) => {
            const active = d.iso === selectedDate
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                className={`shrink-0 min-w-[74px] min-h-[64px] px-3 py-2 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer touch-manipulation ${
                  active
                    ? 'bg-teal-900 text-white border-teal-900'
                    : 'bg-white text-slate-700 border-slate-200/90 hover:border-teal-300'
                }`}
              >
                <span className="text-xs font-bold">{d.label}</span>
                <span className={`text-xs tabular-nums ${active ? 'text-teal-200' : 'text-slate-400'}`}>
                  {toPersianDigits(d.count)} نوبت
                </span>
              </button>
            )
          })}
        </div>

        {doctorOptions.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setDoctorFilter('all')}
              className={`shrink-0 min-h-[38px] px-3 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                doctorFilter === 'all'
                  ? 'bg-teal-900 text-white border-teal-900'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              همه پزشکان
            </button>
            {doctorOptions.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => setDoctorFilter(doc.id)}
                className={`shrink-0 min-h-[38px] px-3 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  doctorFilter === doc.id
                    ? 'bg-teal-900 text-white border-teal-900'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {doc.name}
              </button>
            ))}
          </div>
        )}

        <V2SegmentedTabs<ApptTab>
          ariaLabel="فیلتر نوبت‌ها"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'all', label: 'همه', count: dayAppointments.length },
            {
              id: 'pending',
              label: 'انتظار',
              count: dayAppointments.filter(
                (a) => a.status === 'scheduled' || a.status === 'confirmed' || a.status === 'in_progress',
              ).length,
            },
            {
              id: 'completed',
              label: 'تکمیل',
              count: dayAppointments.filter((a) => a.status === 'completed').length,
            },
          ]}
        />

        <V2Card padding="p-0 bg-transparent border-0">
          {filtered.length === 0 ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl">
              <V2EmptyState
                icon={<Calendar size={24} />}
                title="نوبتی در این روز ثبت نشده"
                description="برای ثبت نوبت جدید دکمه پایین را بزنید."
                actionLabel="ثبت نوبت جدید"
                onAction={openCreateSheet}
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((appt) => {
                const st = STATUS_BADGE[appt.status] || { label: 'ثبت', cls: 'bg-sky-50 text-sky-700', bar: 'bg-sky-500' }
                const phone = (appt.patient?.phone || '').replace(/\s+/g, '')
                return (
                  <div
                    key={appt.id}
                    className="w-full bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-2.5 py-2 flex items-stretch gap-2 transition-colors"
                  >
                    <span aria-hidden="true" className={`w-[3px] self-stretch rounded-full shrink-0 ${st.bar}`} />
                    <div className="flex-1 min-w-0 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          setSelected(appt)
                        }}
                        className="w-full flex items-center justify-between gap-2 text-right cursor-pointer touch-manipulation"
                      >
                        <span className="text-sm font-black text-slate-950 truncate min-w-0 flex-1">
                          {getApptName(appt)}
                        </span>
                        <div className="shrink-0 flex items-center gap-1.5">
                          <span className="text-xs font-black text-slate-800 tabular-nums">
                            {toPersianDigits((appt.start_time || '').slice(0, 5) || '--:--')}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-black ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-600 font-bold truncate flex items-center gap-1">
                          <Clock size={12} className="shrink-0" />
                          <span className="truncate">
                            {appt.type || 'ویزیت'}
                            {appt.doctor?.name ? ` • ${appt.doctor.name}` : ''}
                          </span>
                        </span>
                        {phone && (
                          <div className="flex items-center gap-4 shrink-0">
                            <a
                              href={`tel:${phone}`}
                              aria-label="تماس"
                              onClick={(e) => {
                                e.stopPropagation()
                                h.tap()
                              }}
                              className="min-w-[34px] min-h-[34px] flex items-center justify-center text-emerald-700 touch-manipulation"
                            >
                              <Phone size={15} />
                            </a>
                            <a
                              href={`sms:${phone}?body=${encodeURIComponent(
                                `یادآوری نوبت دندانپزشکی مینادنت: ${toJalaliStringPretty(getApptDate(appt))} ساعت ${(appt.start_time || '').slice(0, 5)}`,
                              )}`}
                              aria-label="پیامک"
                              onClick={(e) => {
                                e.stopPropagation()
                                h.tap()
                              }}
                              className="min-w-[34px] min-h-[34px] flex items-center justify-center text-sky-700 touch-manipulation"
                            >
                              <MessageSquare size={15} />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </V2Card>
      </main>

      {/* Appointment Detail & Quick Status Sheet */}
      <V2Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        title="مدیریت نوبت"
        footer={
          selected?.patient_id ? (
            <button
              type="button"
              onClick={() => {
                const pid = selected.patient_id
                setSelected(null)
                onOpenPatient(pid)
              }}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
            >
              باز کردن پرونده بیمار
            </button>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">بیمار</span>
                <span className="font-bold text-slate-900">{getApptName(selected)}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">ساعت</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {toPersianDigits((selected.start_time || '').slice(0, 5) || '--:--')}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">نوع ویزیت</span>
                <span className="font-bold text-slate-900">{selected.type || '—'}</span>
              </div>
              {selected.doctor?.name && (
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">پزشک</span>
                  <span className="font-bold text-slate-900">{selected.doctor.name}</span>
                </div>
              )}
            </div>

            {selected.patient?.phone && (
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`tel:${selected.patient.phone}`}
                  className="min-h-[44px] rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Phone size={16} />
                  <span>تماس</span>
                </a>
                <a
                  href={`sms:${selected.patient.phone}?body=${encodeURIComponent(
                    `یادآوری نوبت دندانپزشکی مینادنت: ${toJalaliStringPretty(getApptDate(selected))} ساعت ${(selected.start_time || '').slice(0, 5)}`,
                  )}`}
                  className="min-h-[44px] rounded-xl bg-sky-50 text-sky-800 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <MessageSquare size={16} />
                  <span>پیامک یادآوری</span>
                </a>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-500">تغییر سریع وضعیت</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'confirmed', label: 'تایید' },
                  { id: 'in_progress', label: 'صندلی' },
                  { id: 'completed', label: 'تکمیل' },
                  { id: 'cancelled', label: 'لغو' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleStatusChange(selected.id, opt.id)}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors cursor-pointer touch-manipulation ${
                      selected.status === opt.id
                        ? 'bg-teal-900 text-white border-teal-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </V2Sheet>

      {/* Create Appointment Sheet (Form -> Preview -> Confirm Iranian Flow) */}
      <V2Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={
          step === 'form'
            ? 'ثبت نوبت جدید'
            : step === 'preview'
              ? 'پیش‌نمایش و تأیید نوبت'
              : 'نوبت ثبت شد'
        }
        footer={
          step === 'form' ? (
            <button
              type="submit"
              form="v2-create-appt-form"
              className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
            >
              پیش‌نمایش نوبت
            </button>
          ) : step === 'preview' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setStep('form')}
                className="min-h-[48px] px-4 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-bold flex items-center gap-1 cursor-pointer touch-manipulation"
              >
                <ArrowRight size={16} />
                <span>ویرایش</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmCreate()}
                className="flex-1 min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
              >
                {saving ? 'در حال ثبت...' : 'تأیید و ثبت نهایی'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex-1 min-h-[48px] rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-bold cursor-pointer touch-manipulation"
              >
                بستن
              </button>
              {patientId && (
                <button
                  type="button"
                  onClick={() => {
                    setCreateOpen(false)
                    onOpenPatient(patientId)
                  }}
                  className="flex-1 min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold cursor-pointer touch-manipulation"
                >
                  مشاهده پرونده
                </button>
              )}
            </div>
          )
        }
      >
        {step === 'preview' ? (
          <div className="space-y-4">
            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {error}
              </div>
            )}
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 divide-y divide-slate-200/70 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">بیمار</span>
                <span className="font-extrabold text-slate-900">{selectedPatientName}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">تاریخ</span>
                <span className="font-bold text-slate-900">{toJalaliStringPretty(selectedDate)}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">ساعت</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {toPersianDigits(startTime)} تا {toPersianDigits(addMinutes(startTime, duration))}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">مدت</span>
                <span className="font-bold text-slate-900 tabular-nums">{toPersianDigits(duration)} دقیقه</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">نوع ویزیت</span>
                <span className="font-bold text-slate-900">{serviceType || '—'}</span>
              </div>
              {notes.trim() && (
                <div className="pt-2.5">
                  <span className="text-xs text-slate-500 block mb-1">یادداشت</span>
                  <p className="text-slate-800">{notes.trim()}</p>
                </div>
              )}
            </div>
            <p className="text-xs text-slate-500 text-center">
              پس از تأیید نهایی، کد پیگیری نوبت صادر می‌شود.
            </p>
          </div>
        ) : step === 'done' ? (
          <div className="py-8 flex flex-col items-center text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center">
              <CheckCircle2 size={36} />
            </div>
            <div className="space-y-1">
              <p className="text-lg font-extrabold text-slate-900">ثبت موفق</p>
              <p className="text-xs text-slate-500">
                نوبت {selectedPatientName} برای {toJalaliStringPretty(selectedDate)} ساعت {toPersianDigits(startTime)} ثبت شد.
              </p>
            </div>
            <div className="w-full max-w-xs bg-teal-50 border border-teal-200 rounded-2xl py-3 px-4">
              <p className="text-xs text-teal-700 font-semibold">کد پیگیری نوبت</p>
              <p dir="ltr" className="text-base font-black text-teal-900 tracking-wider mt-1 font-mono">
                {trackingCode}
              </p>
            </div>
          </div>
        ) : (
        <form id="v2-create-appt-form" onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}
          {conflictingAppt && (
            <div role="alert" data-testid="v2-appt-conflict-warning" className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-extrabold text-amber-900 flex items-center gap-2">
              <AlertTriangle size={16} className="shrink-0 text-amber-600" />
              <span>
                تداخل ساعت با نوبت {getApptName(conflictingAppt)} ({toPersianDigits((conflictingAppt.start_time || '').slice(0, 5))})
              </span>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">بیمار *</span>
              <button
                type="button"
                onClick={() => {
                  h.toggle()
                  setNewPatientMode((v) => !v)
                }}
                className="text-xs font-extrabold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 cursor-pointer touch-manipulation"
              >
                <UserPlus size={14} />
                <span>{newPatientMode ? 'انتخاب از لیست' : 'ثبت بیمار جدید'}</span>
              </button>
            </div>
            {newPatientMode ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newPatientName}
                  onChange={(e) => setNewPatientName(e.target.value)}
                  placeholder="نام و نام خانوادگی"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white focus:border-teal-600 focus:outline-none text-base sm:text-sm"
                />
                <input
                  type="tel"
                  dir="ltr"
                  value={newPatientPhone}
                  onChange={(e) => setNewPatientPhone(e.target.value)}
                  placeholder="0912..."
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white focus:border-teal-600 focus:outline-none text-base sm:text-sm tabular-nums"
                />
              </div>
            ) : (
              <select
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white focus:border-teal-600 focus:outline-none text-base sm:text-sm"
              >
                <option value="">انتخاب بیمار...</option>
                {patients
                  .filter((p) => p.is_active !== false)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {`${p.first_name || ''} ${p.last_name || ''}`.trim()}
                    </option>
                  ))}
              </select>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-bold text-slate-700 block">خدمت و مدت هوشمند</span>
            <div className="flex flex-wrap gap-1.5">
              {SERVICE_PRESETS.map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  onClick={() => {
                    h.select()
                    setServiceType(sp.label)
                    setDuration(sp.mins)
                  }}
                  className={`min-h-[36px] px-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer touch-manipulation ${
                    serviceType === sp.label
                      ? 'bg-teal-900 text-white border-teal-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {sp.label} ({toPersianDigits(sp.mins)}د)
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700">ساعت شروع</span>
              <input
                type="time"
                dir="ltr"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700">مدت (دقیقه)</span>
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white focus:border-teal-600 focus:outline-none text-base sm:text-sm"
              >
                {[15, 30, 45, 60, 90].map((m) => (
                  <option key={m} value={m}>
                    {toPersianDigits(m)} دقیقه
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">نوع ویزیت</span>
            <input
              type="text"
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm"
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">یادداشت</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm"
            />
          </label>
        </form>
        )}
      </V2Sheet>
    </div>
  )
}
