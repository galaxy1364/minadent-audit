import React, { useMemo, useState } from 'react'
import { Calendar, Plus, Clock, CheckCircle2, ArrowRight, Phone, MessageSquare } from 'lucide-react'
import { createAppointment, updateAppointment } from '../../lib/api'
import { clinicLocalDate } from '../../lib/clinicDate'
import { toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import type { AppointmentWithRelations, Patient } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
} from './V2Primitives'

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  scheduled: { label: 'ثبت', cls: 'bg-sky-50 text-sky-700' },
  confirmed: { label: 'تایید', cls: 'bg-emerald-50 text-emerald-700' },
  in_progress: { label: 'صندلی', cls: 'bg-indigo-50 text-indigo-700' },
  completed: { label: 'تکمیل', cls: 'bg-teal-50 text-teal-800' },
  cancelled: { label: 'لغو', cls: 'bg-rose-50 text-rose-700' },
  no_show: { label: 'غیبت', cls: 'bg-amber-50 text-amber-700' },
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
}: {
  appointments: AppointmentWithRelations[]
  patients: Patient[]
  onReload: () => Promise<void>
  onOpenPatient: (patientId: string) => void
}) {
  const todayIso = useMemo(() => clinicLocalDate(), [])
  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [doctorFilter, setDoctorFilter] = useState<string>('all')
  const [tab, setTab] = useState<ApptTab>('all')
  const [selected, setSelected] = useState<AppointmentWithRelations | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [patientId, setPatientId] = useState('')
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

  const handleStatusChange = async (id: string, status: string) => {
    setSaving(true)
    try {
      await updateAppointment(id, { status })
      await onReload()
      setSelected(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'به‌روزرسانی وضعیت ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!patientId) {
      setError('انتخاب بیمار الزامی است.')
      return
    }
    setError(null)
    setStep('preview')
  }

  const handleConfirmCreate = async () => {
    if (!patientId) return
    setSaving(true)
    setError(null)
    try {
      const created = await createAppointment({
        patient_id: patientId,
        date: selectedDate,
        start_time: startTime,
        end_time: addMinutes(startTime, duration),
        duration_minutes: duration,
        status: 'scheduled',
        type: serviceType.trim() || null,
        notes: notes.trim() || null,
      })
      setTrackingCode(`APT-${(created.id || '').slice(0, 6).toUpperCase()}`)
      setStep('done')
      await onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت نوبت با خطا مواجه شد.')
    } finally {
      setSaving(false)
    }
  }

  const openCreateSheet = () => {
    setError(null)
    setStep('form')
    setNotes('')
    setPatientId(patients[0]?.id || '')
    setCreateOpen(true)
  }

  const selectedPatientObj = patients.find((p) => p.id === patientId)
  const selectedPatientName = selectedPatientObj
    ? `${selectedPatientObj.first_name || ''} ${selectedPatientObj.last_name || ''}`.trim()
    : '—'

  return (
    <div data-testid="v2-appointments-view">
      <V2PageHeader
        title="نوبت‌ها"
        subtitle={toJalaliStringPretty(selectedDate)}
        actions={
          <button
            type="button"
            aria-label="ثبت نوبت جدید"
            onClick={openCreateSheet}
            className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
          >
            <Plus size={18} />
            <span>جدید</span>
          </button>
        }
      />

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-3">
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

        <V2Card padding="p-0 overflow-hidden">
          {filtered.length === 0 ? (
            <V2EmptyState
              icon={<Calendar size={24} />}
              title="نوبتی در این روز ثبت نشده"
              description="برای ثبت نوبت جدید دکمه پایین را بزنید."
              actionLabel="ثبت نوبت جدید"
              onAction={openCreateSheet}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((appt) => {
                const st = STATUS_BADGE[appt.status] || { label: 'ثبت', cls: 'bg-slate-100 text-slate-700' }
                return (
                  <button
                    key={appt.id}
                    type="button"
                    onClick={() => setSelected(appt)}
                    className="w-full min-h-[68px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="shrink-0 w-14 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-extrabold text-center tabular-nums">
                        {toPersianDigits((appt.start_time || '').slice(0, 5) || '--:--')}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{getApptName(appt)}</p>
                        <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <Clock size={12} />
                          <span>{appt.type || 'ویزیت'}</span>
                        </p>
                      </div>
                    </div>
                    <span className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}`}>
                      {st.label}
                    </span>
                  </button>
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
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">بیمار *</span>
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
          </label>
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
