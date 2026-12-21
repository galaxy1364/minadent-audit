import React, { useMemo, useState } from 'react'
import { ChevronRight, Stethoscope, Wallet, Download } from 'lucide-react'
import { downloadUtf8BomCsv } from '../../lib/csvExport'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import type { Doctor, ImplantCase, Patient, Treatment } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2Sheet,
  V2StatCard,
} from './V2Primitives'

interface ProductionItem {
  id: string
  patientName: string
  title: string
  tooth: string | null
  dateIso: string
  amount: number
}

interface DoctorRow {
  doctor: Doctor
  items: ProductionItem[]
  gross: number
}

export function V2DoctorSharesView({
  doctors,
  treatments,
  implantCases,
  patients,
  onBack,
}: {
  doctors: Doctor[]
  treatments: Treatment[]
  implantCases: ImplantCase[]
  patients: Patient[]
  onBack: () => void
}) {
  const [sharePercent, setSharePercent] = useState(40)
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null)

  const patientMap = useMemo(() => {
    const map = new Map<string, Patient>()
    for (const p of patients) map.set(p.id, p)
    return map
  }, [patients])

  // Strictly calculated from production (treatments + implants) — NEVER from cheques/debt!
  const rows = useMemo<DoctorRow[]>(() => {
    const getPatientName = (pid: string | null | undefined) => {
      if (!pid) return 'بیمار'
      const p = patientMap.get(pid)
      return p ? `${p.first_name || ''} ${p.last_name || ''}`.trim() : 'بیمار'
    }
    const byDoctor = new Map<string, ProductionItem[]>()
    for (const d of doctors) byDoctor.set(d.id, [])

    for (const t of treatments) {
      if (t.status === 'cancelled' || !t.doctor_id) continue
      const amount = Number(t.total_price) || 0
      if (amount <= 0) continue
      const list = byDoctor.get(t.doctor_id) || []
      list.push({
        id: `t-${t.id}`,
        patientName: getPatientName(t.patient_id),
        title: t.procedure_name || t.description || 'درمان',
        tooth: t.tooth_number || null,
        dateIso: (t.completed_at || t.created_at || '').slice(0, 10),
        amount,
      })
      byDoctor.set(t.doctor_id, list)
    }

    for (const im of implantCases) {
      if (im.stage === 'cancelled' || !im.doctor_id) continue
      const amount = Number(im.total_cost) || 0
      if (amount <= 0) continue
      const list = byDoctor.get(im.doctor_id) || []
      list.push({
        id: `im-${im.id}`,
        patientName: getPatientName(im.patient_id),
        title: im.brand ? `ایمپلنت ${im.brand}` : 'ایمپلنت',
        tooth: im.tooth_number || null,
        dateIso: (im.created_at || '').slice(0, 10),
        amount,
      })
      byDoctor.set(im.doctor_id, list)
    }

    return doctors
      .map((doctor) => {
        const items = (byDoctor.get(doctor.id) || []).sort((a, b) => b.dateIso.localeCompare(a.dateIso))
        const gross = items.reduce((s, it) => s + it.amount, 0)
        return { doctor, items, gross }
      })
      .sort((a, b) => b.gross - a.gross)
  }, [doctors, treatments, implantCases, patientMap])

  const totalGross = useMemo(() => rows.reduce((s, r) => s + r.gross, 0), [rows])
  const totalShare = Math.round((totalGross * sharePercent) / 100)
  const selectedRow = useMemo(
    () => rows.find((r) => r.doctor.id === selectedDocId) || null,
    [rows, selectedDocId],
  )

  return (
    <div data-testid="v2-doctor-shares-view">
      <V2PageHeader
        title="سهم پزشکان"
        subtitle="محاسبه از کارکرد (مستقل از چک و بدهی)"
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
            aria-label="خروجی اکسل سهم پزشکان"
            onClick={() =>
              downloadUtf8BomCsv(
                'minadent-doctor-shares',
                ['پزشک', 'تعداد مورد', 'درصد سهم', 'جمع کارکرد (تومان)', 'سهم پزشک (تومان)'],
                rows.map((r) => [
                  r.doctor.name || 'پزشک',
                  r.items.length,
                  `${sharePercent}%`,
                  r.gross,
                  Math.round((r.gross * sharePercent) / 100),
                ]),
              )
            }
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-slate-200/90 text-teal-800 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
          >
            <Download size={18} />
          </button>
        }
      />

      <main className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <V2StatCard
            label="جمع کارکرد"
            value={formatCurrency(totalGross)}
            hint="تومان"
            icon={<Stethoscope size={18} />}
            tone="teal"
          />
          <V2StatCard
            label={`سهم کل (${toPersianDigits(sharePercent)}٪)`}
            value={formatCurrency(totalShare)}
            hint="تومان"
            icon={<Wallet size={18} />}
            tone="teal"
          />
        </div>

        <V2Card className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span>درصد سهم محاسبه</span>
            <span className="text-teal-800 tabular-nums">{toPersianDigits(sharePercent)}٪</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            aria-label="درصد سهم پزشک"
            value={sharePercent}
            onChange={(e) => setSharePercent(Number(e.target.value))}
            className="w-full accent-teal-700 cursor-pointer"
          />
        </V2Card>

        <V2Card padding="p-0 overflow-hidden">
          {rows.length === 0 ? (
            <V2EmptyState icon={<Stethoscope size={24} />} title="پزشکی ثبت نشده است" />
          ) : (
            <div className="divide-y divide-slate-100">
              {rows.map((row) => {
                const docShare = Math.round((row.gross * sharePercent) / 100)
                return (
                  <button
                    key={row.doctor.id}
                    type="button"
                    onClick={() => setSelectedDocId(row.doctor.id)}
                    className="w-full px-4 py-3 min-h-[72px] flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {row.doctor.name || 'پزشک'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {toPersianDigits(row.items.length)} مورد • کارکرد {formatCurrency(row.gross)} ت
                      </p>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-black bg-teal-50 text-teal-800 tabular-nums">
                      {formatCurrency(docShare)} ت
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </V2Card>
      </main>

      <V2Sheet
        open={Boolean(selectedRow)}
        onClose={() => setSelectedDocId(null)}
        title={selectedRow ? `ریز کارکرد — ${selectedRow.doctor.name || 'پزشک'}` : ''}
      >
        {selectedRow && (
          <div className="space-y-3">
            <div className="rounded-xl bg-teal-50 border border-teal-100 p-3 flex items-center justify-between text-sm">
              <span className="font-bold text-teal-900">سهم ({toPersianDigits(sharePercent)}٪)</span>
              <span className="font-black text-teal-950 tabular-nums">
                {formatCurrency(Math.round((selectedRow.gross * sharePercent) / 100))} تومان
              </span>
            </div>
            {selectedRow.items.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">کارکردی ثبت نشده است</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {selectedRow.items.map((it) => (
                  <div key={it.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{it.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {it.patientName}
                        {it.tooth ? ` • دندان ${toPersianDigits(it.tooth)}` : ''}
                        {it.dateIso ? ` • ${toJalaliStringPretty(it.dateIso)}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-slate-900 tabular-nums">
                      {formatCurrency(it.amount)} ت
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </V2Sheet>
    </div>
  )
}
