import React, { useMemo, useState } from 'react'
import { ChevronRight, FlaskConical, Anchor, Plus, MessageSquare, Download } from 'lucide-react'
import { createImplantCase, updateLabOrder } from '../../lib/api'
import { clinicLocalDate } from '../../lib/clinicDate'
import { downloadUtf8BomCsv } from '../../lib/csvExport'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import type { ImplantCase, LabOrder, Patient } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
} from './V2Primitives'
import { V2PalmerTooth } from './V2PalmerTooth'

const LAB_BADGE: Record<string, { label: string; cls: string }> = {
  ordered: { label: 'ثبت', cls: 'bg-slate-100 text-slate-700' },
  sent: { label: 'ارسال', cls: 'bg-sky-50 text-sky-700' },
  in_progress: { label: 'جاری', cls: 'bg-amber-50 text-amber-700' },
  received: { label: 'آماده', cls: 'bg-emerald-50 text-emerald-700' },
  delivered: { label: 'تحویل', cls: 'bg-teal-50 text-teal-800' },
  cancelled: { label: 'لغو', cls: 'bg-rose-50 text-rose-700' },
}

type OpsTab = 'lab' | 'implants'

function parseImplantTeeth(raw: string): string[] {
  return raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .split(/[\s,،؛;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
}

function addMonthsIso(baseIso: string, months: number): string {
  const d = new Date(`${baseIso}T12:00:00`)
  d.setMonth(d.getMonth() + months)
  return clinicLocalDate(d)
}

export function V2LabImplantsView({
  initialTab = 'lab',
  labOrders,
  implantCases,
  patients,
  onBack,
  onReload,
  onOpenPatient,
}: {
  initialTab?: OpsTab
  labOrders: LabOrder[]
  implantCases: ImplantCase[]
  patients: Patient[]
  onBack: () => void
  onReload?: () => Promise<void>
  onOpenPatient: (patient: Patient) => void
}) {
  const todayIso = useMemo(() => clinicLocalDate(), [])
  const [tab, setTab] = useState<OpsTab>(initialTab)
  const [selectedLab, setSelectedLab] = useState<LabOrder | null>(null)
  const [selectedImplant, setSelectedImplant] = useState<ImplantCase | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [patientId, setPatientId] = useState('')
  const [brand, setBrand] = useState('')
  const [diameter, setDiameter] = useState('')
  const [length, setLength] = useState('')
  const [lotNumber, setLotNumber] = useState('')
  const [warrantyYears, setWarrantyYears] = useState('')
  const [teethInput, setTeethInput] = useState('')
  const [costEach, setCostEach] = useState('')
  const [surgeryDate, setSurgeryDate] = useState(todayIso)
  const [boneGraft, setBoneGraft] = useState(false)
  const [sinusLift, setSinusLift] = useState(false)
  const [membraneUsed, setMembraneUsed] = useState(false)
  const [ridgeSplit, setRidgeSplit] = useState(false)
  const [extractionNeeded, setExtractionNeeded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleLabStatus = async (order: LabOrder, status: string) => {
    setSaving(true)
    setError(null)
    try {
      const updated = await updateLabOrder(order.id, { status })
      setSelectedLab(updated)
      if (onReload) await onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'به‌روزرسانی وضعیت سفارش ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  const parsedTeeth = useMemo(() => parseImplantTeeth(teethInput), [teethInput])
  const recommendedMonths = boneGraft || sinusLift ? 5 : 3
  const autoReminderDate = useMemo(
    () => addMonthsIso(surgeryDate || todayIso, recommendedMonths),
    [surgeryDate, todayIso, recommendedMonths],
  )

  const handleCreateImplant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!patientId) {
      setError('انتخاب بیمار الزامی است.')
      return
    }
    const costNum = Number(costEach.replace(/[^\d]/g, '')) || 0
    const teethToSave = parsedTeeth.length > 0 ? parsedTeeth : [null]
    const extraNotes = ridgeSplit ? 'ریج اسپلیت' : null
    setSaving(true)
    setError(null)
    try {
      await Promise.all(
        teethToSave.map((tooth) =>
          createImplantCase({
            patient_id: patientId,
            brand: brand.trim() || null,
            diameter: diameter.trim() || null,
            length: length.trim() || null,
            lot_number: lotNumber.trim() || null,
            warranty_years: warrantyYears ? Number(warrantyYears) || null : null,
            tooth_number: tooth,
            surgery_date: surgeryDate || todayIso,
            healing_months: recommendedMonths,
            opg_reminder_date: autoReminderDate,
            stage: 'planned',
            extraction_needed: extractionNeeded,
            bone_graft: boneGraft,
            sinus_lift: sinusLift,
            membrane_used: membraneUsed,
            total_cost: costNum,
            paid_amount: 0,
            notes: extraNotes,
          }),
        ),
      )
      setBrand('')
      setDiameter('')
      setLength('')
      setLotNumber('')
      setWarrantyYears('')
      setTeethInput('')
      setCostEach('')
      setExtractionNeeded(false)
      setBoneGraft(false)
      setSinusLift(false)
      setMembraneUsed(false)
      setRidgeSplit(false)
      setCreateOpen(false)
      if (onReload) await onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت کیس ایمپلنت ناموفق بود.')
    } finally {
      setSaving(false)
    }
  }

  const patientMap = useMemo(() => {
    const map = new Map<string, Patient>()
    for (const p of patients) map.set(p.id, p)
    return map
  }, [patients])

  const getName = (pid: string | null | undefined) => {
    if (!pid) return 'بیمار'
    const p = patientMap.get(pid)
    return p ? `${p.first_name || ''} ${p.last_name || ''}`.trim() : 'بیمار'
  }

  return (
    <div data-testid="v2-lab-implants-view">
      <V2PageHeader
        title="لابراتوار و ایمپلنت"
        subtitle="پیگیری سفارش‌ها و کیس‌های جراحی"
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
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label={tab === 'lab' ? 'خروجی اکسل لابراتوار' : 'خروجی اکسل ایمپلنت'}
              onClick={() => {
                if (tab === 'lab') {
                  downloadUtf8BomCsv(
                    `minadent-lab-${todayIso}`,
                    ['بیمار', 'نوع کار', 'دندان', 'رنگ', 'متریال', 'موعد تحویل', 'هزینه (تومان)', 'وضعیت'],
                    labOrders.map((l) => [
                      getName(l.patient_id),
                      l.work_type || '',
                      l.tooth_number || '',
                      l.shade || '',
                      l.material || '',
                      (l.deadline || '').slice(0, 10),
                      Number(l.cost) || 0,
                      LAB_BADGE[l.status]?.label || l.status,
                    ]),
                  )
                } else {
                  downloadUtf8BomCsv(
                    `minadent-implants-${todayIso}`,
                    ['بیمار', 'برند', 'دندان', 'قطر', 'طول', 'LOT', 'گارانتی (سال)', 'یادآوری OPG', 'هزینه کل (تومان)'],
                    implantCases.map((im) => [
                      getName(im.patient_id),
                      im.brand || '',
                      im.tooth_number || '',
                      im.diameter || '',
                      im.length || '',
                      im.lot_number || '',
                      im.warranty_years ?? '',
                      (im.opg_reminder_date || '').slice(0, 10),
                      Number(im.total_cost) || 0,
                    ]),
                  )
                }
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-slate-200/90 text-teal-800 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
            >
              <Download size={18} />
            </button>
            {tab === 'implants' && (
              <button
                type="button"
                aria-label="ثبت ایمپلنت"
                onClick={() => {
                  setError(null)
                  setPatientId(patients[0]?.id || '')
                  setCreateOpen(true)
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
              >
                <Plus size={18} />
                <span>ایمپلنت</span>
              </button>
            )}
          </div>
        }
      />

      <main className="max-w-4xl mx-auto px-1.5 sm:px-3 pt-2.5 space-y-2.5">
        <V2SegmentedTabs<OpsTab>
          ariaLabel="لابراتوار و ایمپلنت"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'lab', label: 'لابراتوار', count: labOrders.length },
            { id: 'implants', label: 'ایمپلنت', count: implantCases.length },
          ]}
        />

        {tab === 'lab' ? (
          <V2Card padding="p-0 overflow-hidden">
            {labOrders.length === 0 ? (
              <V2EmptyState icon={<FlaskConical size={24} />} title="سفارش لابراتواری ثبت نشده" />
            ) : (
              <div className="divide-y divide-slate-100">
                {labOrders.map((l) => {
                  const st = LAB_BADGE[l.status] || { label: 'ثبت', cls: 'bg-slate-100 text-slate-700' }
                  const barCls =
                    l.status === 'delivered' || l.status === 'received'
                      ? 'border-r-[5px] border-r-emerald-500'
                      : l.status === 'ready'
                        ? 'border-r-[5px] border-r-sky-500'
                        : l.status === 'cancelled'
                          ? 'border-r-[5px] border-r-rose-500'
                          : 'border-r-[5px] border-r-amber-500'
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setError(null)
                        setSelectedLab(l)
                      }}
                      className={`w-full min-h-[72px] px-3 py-3 ${barCls} flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {l.tooth_number && <V2PalmerTooth tooth={l.tooth_number} />}
                        <div className="min-w-0">
                          <p className="text-[15px] font-black text-slate-950 truncate">{l.work_type || 'سفارش'}</p>
                          <p className="text-xs font-bold text-slate-600 mt-0.5 truncate">
                            {getName(l.patient_id)}
                            {l.shade ? ` • رنگ ${l.shade}` : ''}
                            {l.deadline
                              ? ` • تحویل ${toJalaliStringPretty(l.deadline.slice(0, 10))}`
                              : l.sent_at
                                ? ` • ${toJalaliStringPretty(l.sent_at.slice(0, 10))}`
                                : ''}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 flex flex-col items-end gap-1">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${st.cls}`}>
                          {st.label}
                        </span>
                        {Number(l.cost) > 0 && (
                          <span className="text-xs font-black text-slate-900 tabular-nums">
                            {formatCurrency(Number(l.cost))}
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </V2Card>
        ) : (
          <V2Card padding="p-0 overflow-hidden">
            {implantCases.length === 0 ? (
              <V2EmptyState icon={<Anchor size={24} />} title="کیس ایمپلنتی ثبت نشده" />
            ) : (
              <div className="divide-y divide-slate-100">
                {implantCases.map((im) => {
                  const rem = Math.max(0, (Number(im.total_cost) || 0) - (Number(im.paid_amount) || 0))
                  const barCls =
                    im.stage === 'cancelled'
                      ? 'border-r-[5px] border-r-rose-500'
                      : rem > 0
                        ? 'border-r-[5px] border-r-rose-500'
                        : im.stage === 'completed'
                          ? 'border-r-[5px] border-r-emerald-500'
                          : 'border-r-[5px] border-r-amber-500'
                  return (
                  <button
                    key={im.id}
                    type="button"
                    onClick={() => setSelectedImplant(im)}
                    className={`w-full min-h-[72px] px-3 py-3 ${barCls} flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {im.tooth_number && <V2PalmerTooth tooth={im.tooth_number} />}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{im.brand || 'ایمپلنت'}</p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {getName(im.patient_id)}
                        </p>
                        {(im.extraction_needed || im.bone_graft || im.sinus_lift || im.membrane_used || (im.notes || '').includes('ریج')) && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {im.extraction_needed && <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-xs font-semibold">کشیدن</span>}
                            {im.bone_graft && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-xs font-semibold">پودر استخوان</span>}
                            {im.sinus_lift && <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 text-xs font-semibold">سینوس لیفت</span>}
                            {im.membrane_used && <span className="px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 text-xs font-semibold">ممبرین</span>}
                            {(im.notes || '').includes('ریج') && <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 text-xs font-semibold">ریج اسپلیت</span>}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-black text-white ${
                          im.stage === 'completed'
                            ? 'bg-emerald-600'
                            : rem > 0
                              ? 'bg-rose-600'
                              : 'bg-amber-500'
                        }`}
                      >
                        {im.stage === 'completed' ? 'انجام‌شده' : rem > 0 ? 'بدهکار' : 'در حال انجام'}
                      </span>
                      {rem > 0 && (
                        <span className="text-xs font-black text-rose-600 tabular-nums">
                          {formatCurrency(rem)}
                        </span>
                      )}
                    </div>
                  </button>
                )
                })}
              </div>
            )}
          </V2Card>
        )}
      </main>

      <V2Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ثبت ایمپلنت (چندتایی و جراحی)"
        footer={
          <button
            type="submit"
            form="v2-create-implant-form"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-bold cursor-pointer touch-manipulation"
          >
            {saving ? 'در حال ثبت...' : 'ذخیره و تنظیم یادآوری'}
          </button>
        }
      >
        <form id="v2-create-implant-form" onSubmit={handleCreateImplant} className="space-y-3.5">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}
          <label className="space-y-1 block">
            <span className="text-xs font-bold text-slate-700">بیمار *</span>
            <select
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm"
            >
              <option value="">انتخاب بیمار...</option>
              {patients.filter((p) => p.is_active !== false).map((p) => (
                <option key={p.id} value={p.id}>
                  {`${p.first_name || ''} ${p.last_name || ''}`.trim()}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">برند ایمپلنت</span>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="مثلاً Osstem / Straumann"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">تاریخ جراحی</span>
              <input
                type="date"
                dir="ltr"
                value={surgeryDate}
                onChange={(e) => setSurgeryDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">دندان‌ها (چندتایی مجاز)</span>
              <input
                type="text"
                dir="ltr"
                value={teethInput}
                onChange={(e) => setTeethInput(e.target.value)}
                placeholder="16, 26, 36"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm text-left tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">هزینه هر پایه (تومان)</span>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={costEach}
                onChange={(e) => setCostEach(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-base sm:text-sm text-left tabular-nums"
              />
            </label>
          </div>
          {parsedTeeth.length > 0 && (
            <div className="flex items-center flex-wrap gap-2 bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
              {parsedTeeth.map((tooth, idx) => (
                <V2PalmerTooth key={`${tooth}-${idx}`} tooth={tooth} />
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">قطر × طول (شناسنامه)</span>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  dir="ltr"
                  value={diameter}
                  onChange={(e) => setDiameter(e.target.value)}
                  placeholder="4.0"
                  className="w-full min-h-[44px] px-2 rounded-xl border border-slate-200 text-base sm:text-sm text-center tabular-nums"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                  placeholder="10"
                  className="w-full min-h-[44px] px-2 rounded-xl border border-slate-200 text-base sm:text-sm text-center tabular-nums"
                />
              </div>
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-bold text-slate-700">شماره LOT / گارانتی</span>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  dir="ltr"
                  value={lotNumber}
                  onChange={(e) => setLotNumber(e.target.value)}
                  placeholder="LOT"
                  className="w-full min-h-[44px] px-2 rounded-xl border border-slate-200 text-base sm:text-sm text-center font-mono"
                />
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  value={warrantyYears}
                  onChange={(e) => setWarrantyYears(e.target.value)}
                  placeholder="سال"
                  className="w-full min-h-[44px] px-2 rounded-xl border border-slate-200 text-base sm:text-sm text-center tabular-nums"
                />
              </div>
            </label>
          </div>

          <div className="space-y-2 pt-1">
            <span className="text-xs font-bold text-slate-700 block">اقدامات جراحی هم‌زمان</span>
            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              {[
                { label: 'کشیدن هم‌زمان', checked: extractionNeeded, set: setExtractionNeeded },
                { label: 'پودر استخوان', checked: boneGraft, set: setBoneGraft },
                { label: 'سینوس لیفت', checked: sinusLift, set: setSinusLift },
                { label: 'ممبرین', checked: membraneUsed, set: setMembraneUsed },
                { label: 'ریج اسپلیت', checked: ridgeSplit, set: setRidgeSplit },
              ].map((opt) => (
                <label
                  key={opt.label}
                  className={`min-h-[44px] px-3 rounded-xl border flex items-center gap-2 cursor-pointer transition-colors ${
                    opt.checked
                      ? 'bg-teal-50 border-teal-600 text-teal-900'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="w-4 h-4 accent-teal-700"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 text-xs font-bold text-teal-900">
            یادآوری خودکار پیگیری ({toPersianDigits(recommendedMonths)} ماه بعد):{' '}
            {toJalaliStringPretty(autoReminderDate)}
          </div>
        </form>
      </V2Sheet>

      <V2Sheet
        open={!!selectedLab}
        onClose={() => setSelectedLab(null)}
        title="جزئیات سفارش لابراتوار"
        footer={
          selectedLab?.patient_id && patientMap.get(selectedLab.patient_id) ? (
            <button
              type="button"
              onClick={() => {
                const pt = patientMap.get(selectedLab.patient_id)
                setSelectedLab(null)
                if (pt) onOpenPatient(pt)
              }}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
            >
              باز کردن پرونده بیمار
            </button>
          ) : undefined
        }
      >
        {selectedLab && (() => {
          const labPt = patientMap.get(selectedLab.patient_id)
          const labName = getName(selectedLab.patient_id)
          const labSmsBody = `سلام ${labName} عزیز، سفارش لابراتوار (${selectedLab.work_type || 'پروتز'}) شما آماده تحویل است. لطفاً برای تعیین وقت مراجعه با مطب دندانپزشکی مینادنت تماس بگیرید.`
          return (
            <div className="space-y-4">
              {error && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                  {error}
                </div>
              )}
              <div className="divide-y divide-slate-100 text-sm">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">کار</span>
                  <span className="font-bold text-slate-900">{selectedLab.work_type || '—'}</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">بیمار</span>
                  <span className="font-bold text-slate-900">{labName}</span>
                </div>
                {selectedLab.tooth_number && (
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-slate-500">دندان</span>
                    <V2PalmerTooth tooth={selectedLab.tooth_number} />
                  </div>
                )}
                {selectedLab.shade && (
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-slate-500">رنگ دندان (Shade)</span>
                    <span dir="ltr" className="font-bold text-slate-900 font-mono">{selectedLab.shade}</span>
                  </div>
                )}
                {selectedLab.material && (
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-slate-500">متریال</span>
                    <span className="font-bold text-slate-900">{selectedLab.material}</span>
                  </div>
                )}
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">تاریخ ارسال</span>
                  <span className="font-bold text-slate-900">
                    {selectedLab.sent_at ? toJalaliStringPretty(selectedLab.sent_at.slice(0, 10)) : '—'}
                  </span>
                </div>
                {selectedLab.deadline && (
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-slate-500">موعد تحویل</span>
                    <span className="font-bold text-teal-800">
                      {toJalaliStringPretty(selectedLab.deadline.slice(0, 10))}
                    </span>
                  </div>
                )}
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-500">هزینه</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatCurrency(Number(selectedLab.cost) || 0)} تومان
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-bold text-slate-500">تغییر سریع وضعیت</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { id: 'sent', label: 'ارسال' },
                    { id: 'in_progress', label: 'جاری' },
                    { id: 'received', label: 'آماده' },
                    { id: 'delivered', label: 'تحویل' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      disabled={saving}
                      onClick={() => void handleLabStatus(selectedLab, s.id)}
                      className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors cursor-pointer touch-manipulation ${
                        selectedLab.status === s.id
                          ? 'bg-teal-900 text-white border-teal-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                {labPt?.phone && (
                  <a
                    href={`sms:${labPt.phone}?body=${encodeURIComponent(labSmsBody)}`}
                    className="w-full min-h-[44px] rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-sm font-bold flex items-center justify-center gap-2 touch-manipulation"
                  >
                    <MessageSquare size={17} />
                    <span>پیامک آماده شدن پروتز</span>
                  </a>
                )}
              </div>
            </div>
          )
        })()}
      </V2Sheet>

      <V2Sheet
        open={!!selectedImplant}
        onClose={() => setSelectedImplant(null)}
        title="جزئیات کیس ایمپلنت"
        footer={
          selectedImplant?.patient_id && patientMap.get(selectedImplant.patient_id) ? (
            <button
              type="button"
              onClick={() => {
                const pt = patientMap.get(selectedImplant.patient_id)
                setSelectedImplant(null)
                if (pt) onOpenPatient(pt)
              }}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
            >
              باز کردن پرونده بیمار
            </button>
          ) : undefined
        }
      >
        {selectedImplant && (
          <div className="divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">برند</span>
              <span className="font-bold text-slate-900">{selectedImplant.brand || '—'}</span>
            </div>
            {(selectedImplant.diameter || selectedImplant.length) && (
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">ابعاد (قطر × طول)</span>
                <span dir="ltr" className="font-bold text-slate-900 font-mono">
                  {selectedImplant.diameter || '—'} × {selectedImplant.length || '—'} mm
                </span>
              </div>
            )}
            {selectedImplant.lot_number && (
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">شماره LOT</span>
                <span dir="ltr" className="font-bold text-slate-900 font-mono">{selectedImplant.lot_number}</span>
              </div>
            )}
            {selectedImplant.warranty_years != null && (
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">گارانتی</span>
                <span className="font-bold text-teal-800 tabular-nums">
                  {toPersianDigits(selectedImplant.warranty_years)} سال
                </span>
              </div>
            )}
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">بیمار</span>
              <span className="font-bold text-slate-900">{getName(selectedImplant.patient_id)}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">دندان</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {selectedImplant.tooth_number ? toPersianDigits(selectedImplant.tooth_number) : '—'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">هزینه کل</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {formatCurrency(Number(selectedImplant.total_cost) || 0)} تومان
              </span>
            </div>
            {selectedImplant.opg_reminder_date && (
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">یادآوری کنترل و OPG</span>
                <span className="font-bold text-teal-800">
                  {toJalaliStringPretty(selectedImplant.opg_reminder_date.slice(0, 10))}
                </span>
              </div>
            )}
            {(() => {
              const implPt = patientMap.get(selectedImplant.patient_id)
              if (!implPt?.phone || !selectedImplant.opg_reminder_date) return null
              const implName = getName(selectedImplant.patient_id)
              const remDate = toJalaliStringPretty(selectedImplant.opg_reminder_date.slice(0, 10))
              const implBody = `سلام ${implName} عزیز، یادآوری نوبت کنترل و عکس OPG ایمپلنت در تاریخ ${remDate}. مطب دندانپزشکی مینادنت`
              return (
                <div className="pt-3">
                  <a
                    href={`sms:${implPt.phone}?body=${encodeURIComponent(implBody)}`}
                    className="w-full min-h-[44px] rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-sm font-bold flex items-center justify-center gap-2 touch-manipulation"
                  >
                    <MessageSquare size={17} />
                    <span>پیامک یادآوری کنترل ایمپلنت</span>
                  </a>
                </div>
              )
            })()}
          </div>
        )}
      </V2Sheet>
    </div>
  )
}
