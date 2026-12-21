import React, { useMemo, useState } from 'react'
import { ChevronRight, FlaskConical, Anchor } from 'lucide-react'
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

export function V2LabImplantsView({
  initialTab = 'lab',
  labOrders,
  implantCases,
  patients,
  onBack,
  onOpenPatient,
}: {
  initialTab?: OpsTab
  labOrders: LabOrder[]
  implantCases: ImplantCase[]
  patients: Patient[]
  onBack: () => void
  onOpenPatient: (patient: Patient) => void
}) {
  const [tab, setTab] = useState<OpsTab>(initialTab)
  const [selectedLab, setSelectedLab] = useState<LabOrder | null>(null)
  const [selectedImplant, setSelectedImplant] = useState<ImplantCase | null>(null)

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
      />

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-3">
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
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setSelectedLab(l)}
                      className="w-full min-h-[68px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{l.work_type || 'سفارش'}</p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {getName(l.patient_id)}
                          {l.sent_at ? ` • ${toJalaliStringPretty(l.sent_at.slice(0, 10))}` : ''}
                        </p>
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
        ) : (
          <V2Card padding="p-0 overflow-hidden">
            {implantCases.length === 0 ? (
              <V2EmptyState icon={<Anchor size={24} />} title="کیس ایمپلنتی ثبت نشده" />
            ) : (
              <div className="divide-y divide-slate-100">
                {implantCases.map((im) => (
                  <button
                    key={im.id}
                    type="button"
                    onClick={() => setSelectedImplant(im)}
                    className="w-full min-h-[68px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {im.tooth_number && <V2PalmerTooth tooth={im.tooth_number} />}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{im.brand || 'ایمپلنت'}</p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {getName(im.patient_id)}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-800">
                      {im.stage === 'completed' ? 'تکمیل' : 'جاری'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </V2Card>
        )}
      </main>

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
        {selectedLab && (
          <div className="divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">کار</span>
              <span className="font-bold text-slate-900">{selectedLab.work_type || '—'}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">بیمار</span>
              <span className="font-bold text-slate-900">{getName(selectedLab.patient_id)}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">تاریخ ارسال</span>
              <span className="font-bold text-slate-900">
                {selectedLab.sent_at ? toJalaliStringPretty(selectedLab.sent_at.slice(0, 10)) : '—'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-500">هزینه</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {formatCurrency(Number(selectedLab.cost) || 0)} تومان
              </span>
            </div>
          </div>
        )}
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
          </div>
        )}
      </V2Sheet>
    </div>
  )
}
