import React from 'react'
import { Bone, Edit2, Plus } from 'lucide-react'
import type { ImplantCase } from '../../types'
import { Badge, Button, Card, EmptyState } from '../ui'
import { PalmerToothBadge } from '../ui/PalmerToothBadge'
import { formatCurrency, toJalaliStringPretty } from '../../lib/persianDate'

export const IMPLANT_STAGE_LABELS: Record<string, string> = {
  planned: 'برنامه‌ریزی',
  surgery_scheduled: 'زمان جراحی',
  surgery_done: 'جراحی انجام شد',
  surgery_completed: 'جراحی انجام‌شده',
  fixture_placed: 'کاشت فیکسچر',
  lab: 'در لابراتوار',
  healing: 'در حال بهبود',
  osseointegration: 'ادغام استخوانی',
  healing_abutment: 'هیلینگ اباتمنت',
  impression: 'قالب‌گیری',
  crown_delivery: 'تحویل روکش',
  prosthesis_delivered: 'تحویل پروتز',
  completed: 'تکمیل‌شده',
  failed: 'ناموفق',
}

export const IMPLANT_STAGE_INDEX_MAP: Record<string, number> = {
  planned: 0,
  surgery_scheduled: 1,
  surgery_done: 2,
  surgery_completed: 2,
  fixture_placed: 2,
  lab: 3,
  healing: 3,
  osseointegration: 3,
  healing_abutment: 4,
  impression: 5,
  crown_delivery: 6,
  prosthesis_delivered: 6,
  completed: 6,
  failed: 0,
}

export interface PatientImplantsTabProps {
  implantCases: ImplantCase[]
  canManagerEdit: boolean
  getDoctorName: (doctorId: string | null | undefined) => string
  onStartNewImplant: () => void
  onEditImplant: (implantCase: ImplantCase) => void
}

export function PatientImplantsTab({
  implantCases,
  canManagerEdit,
  getDoctorName,
  onStartNewImplant,
  onEditImplant,
}: PatientImplantsTabProps) {
  if (implantCases.length === 0) {
    return (
      <Card className="p-6">
        <EmptyState
          icon={<Bone size={56} />}
          title="موردی ثبت نشده"
          description="هنوز پرونده‌ی ایمپلنتی برای این بیمار ثبت نشده است"
          action={
            <Button size="sm" onClick={onStartNewImplant} className="flex items-center gap-1">
              <Plus size={14} /> تشکیل پرونده ایمپلنت جدید
            </Button>
          }
        />
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">پرونده‌های ایمپلنت</h3>
        <Button size="sm" onClick={onStartNewImplant} className="flex items-center gap-1 text-xs">
          <Plus size={14} /> پرونده ایمپلنت جدید
        </Button>
      </div>
      {[...implantCases]
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
        .map((c) => {
          const stageLabel = IMPLANT_STAGE_LABELS[c.stage || 'planned'] || 'برنامه‌ریزی'
          const currentIdx = IMPLANT_STAGE_INDEX_MAP[c.stage || 'planned'] ?? 0
          const totalCost = Math.max(0, Number(c.total_cost) || 0)
          const paidAmt = Math.max(0, Number(c.paid_amount) || 0)
          const remainingAmt = Math.max(0, totalCost - paidAmt)
          const specParts = [
            c.brand || 'برند نامشخص',
            c.diameter && c.length ? `${c.diameter}×${c.length}` : c.diameter || c.length || '',
          ].filter(Boolean)

          return (
            <Card key={c.id} className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
                      <span>ایمپلنت</span>
                      <PalmerToothBadge value={c.tooth_number} prefix="دندان" />
                    </h4>
                    <span
                      data-testid="patient-implant-stage-badge"
                      className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-200/80 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/60"
                    >
                      {stageLabel}
                    </span>
                    {!c.is_active && <Badge color="slate">بایگانی‌شده</Badge>}
                  </div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400" dir="ltr" style={{ textAlign: 'right' }}>
                    {specParts.join(' • ')}
                  </p>
                  <div className="flex items-center gap-3 flex-wrap text-xs text-slate-500 dark:text-slate-400 mt-1">
                    <span>جراح: {getDoctorName(c.doctor_id)}</span>
                    {c.prosthesis_doctor_id && c.prosthesis_doctor_id !== c.doctor_id && (
                      <span>پروتز: {getDoctorName(c.prosthesis_doctor_id)}</span>
                    )}
                    {c.surgery_date && <span>تاریخ جراحی: {toJalaliStringPretty(c.surgery_date)}</span>}
                  </div>
                  {(c.bone_graft || c.sinus_lift) && (
                    <div className="flex gap-1.5 mt-1.5">
                      {c.bone_graft && <Badge color="warning">پودر استخوانی</Badge>}
                      {c.sinus_lift && <Badge color="accent">سینوس لیفت</Badge>}
                    </div>
                  )}
                  <div
                    className="flex items-center gap-0 w-full max-w-[260px] mt-3"
                    aria-label="پیشرفت ۷ مرحله ایمپلنت"
                    data-testid="patient-implant-7stepper"
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((idx) => {
                      const done = idx <= currentIdx
                      const active = idx === currentIdx
                      return (
                        <React.Fragment key={idx}>
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 transition-all ${
                              done ? 'bg-cyan-500' : 'bg-slate-200 dark:bg-slate-700'
                            } ${active ? 'ring-4 ring-cyan-500/25 scale-110' : ''}`}
                          />
                          {idx < 6 && (
                            <span
                              className={`h-[2px] flex-1 transition-colors ${
                                idx < currentIdx ? 'bg-cyan-400' : 'bg-slate-200 dark:bg-slate-700'
                              }`}
                            />
                          )}
                        </React.Fragment>
                      )
                    })}
                  </div>
                </div>
                <div className="text-left flex flex-col items-end gap-1 shrink-0">
                  {c.total_cost != null && (
                    <p className="text-sm font-black text-cyan-700 dark:text-cyan-300 tabular-nums">
                      {formatCurrency(totalCost)} ت
                    </p>
                  )}
                  {c.total_cost != null && remainingAmt > 0 && (
                    <p
                      data-testid="patient-implant-remaining"
                      className="text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums"
                    >
                      باقی: {formatCurrency(remainingAmt)} ت
                    </p>
                  )}
                  {c.total_cost != null && remainingAmt === 0 && totalCost > 0 && (
                    <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">تسویه‌شده</p>
                  )}
                  {canManagerEdit && (
                    <button
                      type="button"
                      onClick={() => onEditImplant(c)}
                      aria-label={`ویرایش ایمپلنت دندان ${c.tooth_number || ''}`}
                      className="min-h-[40px] px-2.5 mt-1 rounded-xl bg-cyan-50/70 hover:bg-cyan-100 dark:bg-cyan-950/40 dark:hover:bg-cyan-900/50 border border-cyan-200/70 dark:border-cyan-800/60 text-cyan-800 dark:text-cyan-200 text-xs font-bold flex items-center gap-1.5 transition-colors touch-manipulation"
                    >
                      <Edit2 size={13} />
                      ویرایش مبلغ و جزئیات
                    </button>
                  )}
                </div>
              </div>
            </Card>
          )
        })}
    </div>
  )
}
