import React, { useMemo, useState } from 'react'
import { Plus, Stethoscope, ChevronRight, CalendarClock, MessageSquare } from 'lucide-react'
import { createTreatment, updateTreatment } from '../../lib/api'
import { clinicLocalDate } from '../../lib/clinicDate'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import type { Doctor, Patient, Treatment } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
} from './V2Primitives'
import { V2PalmerTooth } from './V2PalmerTooth'

const TRT_BADGE: Record<string, { label: string; cls: string }> = {
  planned: { label: 'طرح', cls: 'bg-sky-50 text-sky-700' },
  in_progress: { label: 'جاری', cls: 'bg-amber-50 text-amber-700' },
  completed: { label: 'تکمیل', cls: 'bg-teal-50 text-teal-800' },
  cancelled: { label: 'لغو', cls: 'bg-rose-50 text-rose-700' },
}

type TrtTab = 'all' | 'planned' | 'in_progress' | 'completed'

function parseMultiTeeth(raw: string): string[] {
  return raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .split(/[\s,،؛;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
}

const QUICK_PROCEDURES = [
  'عصب‌کشی',
  'ترمیم کامپوزیت',
  'روکش زیرکونیا',
  'کشیدن دندان',
  'جرم‌گیری',
]

function suggestFollowupRecall(name: string, baseIso: string): { days: number; label: string; dateIso: string } | null {
  const lower = name.toLowerCase()
  let days = 0
  let label = ''
  if (/عصب|اندو|rct|روت.?کانال/.test(lower)) {
    days = 7
    label = 'جلسه بعدی عصب‌کشی / ترمیم (۷ روز بعد)'
  } else if (/ایمپلنت/.test(lower)) {
    days = 14
    label = 'کنترل بخیه و جراحی ایمپلنت (۱۴ روز بعد)'
  } else if (/روکش|بریج|پروتز/.test(lower)) {
    days = 10
    label = 'پرو و تحویل روکش (۱۰ روز بعد)'
  } else {
    return null
  }
  const d = new Date(`${baseIso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return { days, label, dateIso: clinicLocalDate(d) }
}

export function V2TreatmentsView({
  treatments,
  patients,
  doctors = [],
  onBack,
  onReload,
  onOpenPatient,
}: {
  treatments: Treatment[]
  patients: Patient[]
  doctors?: Doctor[]
  onBack: () => void
  onReload: () => Promise<void>
  onOpenPatient: (patient: Patient) => void
}) {
  const todayIso = useMemo(() => clinicLocalDate(), [])
  const [tab, setTab] = useState<TrtTab>('all')
  const [selected, setSelected] = useState<Treatment | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [patientId, setPatientId] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [procedureName, setProcedureName] = useState('')
  const [toothNumber, setToothNumber] = useState('')
  const [price, setPrice] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const doctorMap = useMemo(() => {
    const map = new Map<string, Doctor>()
    for (const d of doctors) map.set(d.id, d)
    return map
  }, [doctors])

  const patientMap = useMemo(() => {
    const map = new Map<string, Patient>()
    for (const p of patients) map.set(p.id, p)
    return map
  }, [patients])

  const filtered = useMemo(() => {
    const sorted = [...treatments].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    if (tab === 'all') return sorted
    return sorted.filter((t) => t.status === tab)
  }, [treatments, tab])

  const handleStatusChange = async (id: string, status: string) => {
    setSaving(true)
    try {
      await updateTreatment(id, { status })
      await onReload()
      setSelected(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'به‌روزرسانی وضعیت ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  const parsedTeeth = useMemo(() => parseMultiTeeth(toothNumber), [toothNumber])
  const unitPriceNum = useMemo(() => Number(price.replace(/[^\d]/g, '')) || 0, [price])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!patientId) {
      setError('انتخاب بیمار الزامی است.')
      return
    }
    if (!procedureName.trim()) {
      setError('نام درمان الزامی است.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const teethToCreate = parsedTeeth.length > 0 ? parsedTeeth : [null]
      await Promise.all(
        teethToCreate.map((tooth) =>
          createTreatment({
            patient_id: patientId,
            doctor_id: doctorId || null,
            procedure_name: procedureName.trim(),
            tooth_number: tooth,
            quantity: 1,
            unit_price: unitPriceNum,
            discount: 0,
            total_price: unitPriceNum,
            status: 'planned',
          }),
        ),
      )
      setProcedureName('')
      setToothNumber('')
      setPrice('')
      setCreateOpen(false)
      await onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت درمان با خطا مواجه شد.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div data-testid="v2-treatments-view">
      <V2PageHeader
        title="درمان‌ها"
        subtitle={`${toPersianDigits(treatments.length)} مورد ثبت‌شده`}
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
        actions={
          <button
            type="button"
            aria-label="ثبت درمان جدید"
            onClick={() => {
              setError(null)
              setPatientId(patients[0]?.id || '')
              setCreateOpen(true)
            }}
            className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
          >
            <Plus size={18} />
            <span>جدید</span>
          </button>
        }
      />

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-3">
        <V2SegmentedTabs<TrtTab>
          ariaLabel="فیلتر درمان‌ها"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'all', label: 'همه', count: treatments.length },
            { id: 'planned', label: 'طرح', count: treatments.filter((t) => t.status === 'planned').length },
            { id: 'in_progress', label: 'جاری', count: treatments.filter((t) => t.status === 'in_progress').length },
            { id: 'completed', label: 'تکمیل', count: treatments.filter((t) => t.status === 'completed').length },
          ]}
        />

        <V2Card padding="p-0 overflow-hidden">
          {filtered.length === 0 ? (
            <V2EmptyState
              icon={<Stethoscope size={24} />}
              title="درمانی در این بخش نیست"
              actionLabel="ثبت درمان جدید"
              onAction={() => {
                setError(null)
                setPatientId(patients[0]?.id || '')
                setCreateOpen(true)
              }}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.slice(0, 60).map((t) => {
                const st = TRT_BADGE[t.status] || { label: 'طرح', cls: 'bg-slate-100 text-slate-700' }
                const pt = patientMap.get(t.patient_id)
                const ptName = pt ? `${pt.first_name || ''} ${pt.last_name || ''}`.trim() : 'بیمار'
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelected(t)}
                    className="w-full min-h-[68px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {t.tooth_number && <V2PalmerTooth tooth={t.tooth_number} />}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {t.procedure_name || t.description || 'درمان'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
                          {ptName}
                          {t.doctor_id && doctorMap.get(t.doctor_id)?.name
                            ? ` • ${doctorMap.get(t.doctor_id)?.name}`
                            : ''}
                          {` • ${formatCurrency(Number(t.total_price) || 0)} ت`}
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

      <V2Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        title="مدیریت درمان"
        footer={
          selected?.patient_id && patientMap.get(selected.patient_id) ? (
            <button
              type="button"
              onClick={() => {
                const pt = patientMap.get(selected.patient_id)
                setSelected(null)
                if (pt) onOpenPatient(pt)
              }}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
            >
              باز کردن پرونده بیمار
            </button>
          ) : undefined
        }
      >
        {selected && (() => {
          const selPt = patientMap.get(selected.patient_id)
          const selDoc = selected.doctor_id ? doctorMap.get(selected.doctor_id)?.name : undefined
          const recall = suggestFollowupRecall(
            selected.procedure_name || selected.description || '',
            (selected.created_at || '').slice(0, 10) || todayIso,
          )
          const recallDateText = recall ? toJalaliStringPretty(recall.dateIso) : ''
          const selName = selPt ? `${selPt.first_name || ''} ${selPt.last_name || ''}`.trim() : 'بیمار'
          const recallSms = recall
            ? `سلام ${selName} عزیز، یادآوری ${recall.label} پیشنهادی حدود تاریخ ${recallDateText}. مطب دندانپزشکی مینادنت`
            : ''
          return (
            <div className="space-y-4">
              <div className="divide-y divide-slate-100 text-sm">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">درمان</span>
                  <span className="font-bold text-slate-900">{selected.procedure_name || '—'}</span>
                </div>
                {selDoc && (
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-slate-500">پزشک معالج</span>
                    <span className="font-bold text-slate-900">{selDoc}</span>
                  </div>
                )}
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">دندان</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {selected.tooth_number ? toPersianDigits(selected.tooth_number) : '—'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">مبلغ</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatCurrency(Number(selected.total_price) || 0)} تومان
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">تاریخ</span>
                  <span className="font-bold text-slate-900">
                    {selected.created_at ? toJalaliStringPretty(selected.created_at.slice(0, 10)) : '—'}
                  </span>
                </div>
              </div>

              {recall && (
                <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2 text-sky-900">
                    <CalendarClock size={18} className="shrink-0 mt-0.5 text-sky-700" />
                    <div className="text-xs font-bold space-y-0.5">
                      <p>پیشنهاد نوبت پیگیری</p>
                      <p className="font-semibold text-sky-800">
                        {recall.label} — حدود {recallDateText}
                      </p>
                    </div>
                  </div>
                  {selPt?.phone && (
                    <a
                      href={`sms:${selPt.phone}?body=${encodeURIComponent(recallSms)}`}
                      className="w-full min-h-[44px] rounded-xl bg-white border border-sky-200 text-sky-800 text-xs font-bold flex items-center justify-center gap-1.5 touch-manipulation"
                    >
                      <MessageSquare size={16} />
                      <span>پیامک یادآوری جلسه بعدی</span>
                    </a>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500">تغییر سریع وضعیت</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'planned', label: 'طرح' },
                    { id: 'in_progress', label: 'جاری' },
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
          )
        })()}
      </V2Sheet>

      <V2Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ثبت درمان جدید"
        footer={
          <button
            type="submit"
            form="v2-create-trt-form"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
          >
            {saving ? 'در حال ثبت...' : 'ذخیره درمان'}
          </button>
        }
      >
        <form id="v2-create-trt-form" onSubmit={handleCreate} className="space-y-4">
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
          {doctors.length > 0 && (
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700">پزشک معالج</span>
              <select
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white focus:border-teal-600 focus:outline-none text-base sm:text-sm"
              >
                <option value="">انتخاب پزشک...</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="space-y-1.5">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700">نام خدمت / درمان *</span>
              <input
                type="text"
                required
                value={procedureName}
                onChange={(e) => setProcedureName(e.target.value)}
                placeholder="مثلاً ترمیم کامپوزیت"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm"
              />
            </label>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {QUICK_PROCEDURES.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setProcedureName(chip)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 hover:text-teal-800 text-xs font-bold text-slate-700 transition-colors cursor-pointer touch-manipulation"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700">شماره دندان (چندتایی مجاز)</span>
              <input
                type="text"
                dir="ltr"
                value={toothNumber}
                onChange={(e) => setToothNumber(e.target.value)}
                placeholder="16, 17, 26"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm text-left tabular-nums"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700">تعرفه هر دندان (تومان)</span>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="2500000"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm text-left tabular-nums"
              />
            </label>
          </div>
          {parsedTeeth.length > 0 && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2">
              <div className="flex items-center flex-wrap gap-2">
                {parsedTeeth.map((tooth, idx) => (
                  <V2PalmerTooth key={`${tooth}-${idx}`} tooth={tooth} />
                ))}
              </div>
              {unitPriceNum > 0 && (
                <p className="text-xs font-bold text-teal-800 tabular-nums">
                  جمع کل ({toPersianDigits(parsedTeeth.length)} دندان):{' '}
                  {formatCurrency(unitPriceNum * parsedTeeth.length)} تومان
                </p>
              )}
            </div>
          )}
        </form>
      </V2Sheet>
    </div>
  )
}
