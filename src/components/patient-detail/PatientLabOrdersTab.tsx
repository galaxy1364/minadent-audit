import { ChevronRight, Edit2, FlaskConical, Plus } from 'lucide-react'
import type { LabOrder, Patient } from '../../types'
import { Button } from '../ui'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'

export interface LabOrderStatusMeta {
  badgeText: string
  badgeColor: string
  canMarkDelivered: boolean
}

export function getLabOrderStatusMeta(status: string): LabOrderStatusMeta {
  if (status === 'delivered') {
    return {
      badgeText: 'تحویل بیمار',
      badgeColor: 'bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300',
      canMarkDelivered: false,
    }
  }
  if (status === 'arrived' || status === 'ready') {
    return {
      badgeText: 'دریافت‌شده',
      badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
      canMarkDelivered: true,
    }
  }
  if (status === 'cancelled') {
    return {
      badgeText: 'لغو شده',
      badgeColor: 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
      canMarkDelivered: false,
    }
  }
  if (status === 'sent_to_lab' || status === 'sent') {
    return {
      badgeText: 'ارسال‌شده',
      badgeColor: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
      canMarkDelivered: false,
    }
  }
  if (status === 'in_try_in') {
    return {
      badgeText: 'پرو بالینی',
      badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
      canMarkDelivered: false,
    }
  }
  if (status === 'pending') {
    return {
      badgeText: 'در انتظار ارسال',
      badgeColor: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
      canMarkDelivered: false,
    }
  }
  return {
    badgeText: 'در حال ساخت',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
    canMarkDelivered: false,
  }
}

export interface PatientLabOrdersTabProps {
  patient: Pick<Patient, 'id' | 'first_name' | 'last_name'> | null
  labOrders: LabOrder[]
  canManagerEdit: boolean
  toothLabel: (value: string | null | undefined) => string
  getDoctorName: (doctorId: string | null | undefined) => string
  onBack: () => void
  onStartNewLabOrder: () => void
  onEditLabOrder: (order: LabOrder) => void
  onMarkDelivered: (order: LabOrder) => Promise<void>
}

export function PatientLabOrdersTab({
  patient,
  labOrders,
  canManagerEdit,
  toothLabel,
  getDoctorName,
  onBack,
  onStartNewLabOrder,
  onEditLabOrder,
  onMarkDelivered,
}: PatientLabOrdersTabProps) {
  const openCount = labOrders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length
  const deliveredCount = labOrders.filter((o) => o.status === 'delivered').length

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors min-w-[48px] min-h-[48px]"
          aria-label="بازگشت"
        >
          <ChevronRight size={20} />
        </button>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-100">لابراتوار</h3>
            <p className="text-2xs text-slate-500 font-medium">
              پرونده #{patient?.id.slice(0, 4).toUpperCase()} - {patient?.first_name} {patient?.last_name}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600">
            <FlaskConical size={20} />
          </div>
        </div>
      </div>

      <Button
        variant="secondary"
        className="w-full min-h-[48px] rounded-2xl border border-blue-200 dark:border-blue-800/50 text-blue-700 dark:text-blue-300 font-bold text-sm bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-all shadow-sm flex items-center justify-center gap-2"
        onClick={onStartNewLabOrder}
      >
        <Plus size={18} /> سفارش لابراتوار جدید
      </Button>

      {labOrders.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col items-center justify-center min-h-[80px]">
            <span className="text-2xs font-bold text-slate-500 mb-1">سفارش‌های باز</span>
            <span className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
              {toPersianDigits(openCount)}
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col items-center justify-center min-h-[80px]">
            <span className="text-2xs font-bold text-slate-500 mb-1">تحویل‌شده</span>
            <span className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
              {toPersianDigits(deliveredCount)}
            </span>
          </div>
        </div>
      )}

      {labOrders.length === 0 ? (
        <div className="py-8 text-center text-slate-400 text-sm">سفارشی یافت نشد</div>
      ) : (
        <div className="space-y-3">
          {[...labOrders]
            .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
            .map((o) => {
              const { badgeText, badgeColor, canMarkDelivered } = getLabOrderStatusMeta(o.status)

              return (
                <div
                  key={o.id}
                  data-testid="patient-lab-order-card"
                  className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-sm space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 text-right">
                      <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mb-1 truncate">
                        {o.work_type || 'سفارش لابراتوار'}
                      </h4>
                      <div className="flex items-center gap-2.5 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                        {o.tooth_number && <span>دندان: {toothLabel(o.tooth_number)}</span>}
                        {o.shade && <span>رنگ: {o.shade}</span>}
                        {o.doctor_id && <span>{getDoctorName(o.doctor_id)}</span>}
                      </div>
                    </div>
                    <span
                      data-testid="patient-lab-status-badge"
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold ${badgeColor}`}
                    >
                      {badgeText}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800/80">
                    <div className="flex items-center gap-3 flex-wrap text-slate-500 dark:text-slate-400">
                      <span>ارسال: {toJalaliStringPretty(o.sent_at || o.created_at)}</span>
                      {o.deadline && (
                        <span className="font-bold text-amber-700 dark:text-amber-300">
                          موعد: {toJalaliStringPretty(o.deadline)}
                        </span>
                      )}
                    </div>
                    {o.cost != null && (
                      <span className="text-xs font-black text-rose-700 dark:text-rose-300 tabular-nums whitespace-nowrap">
                        {formatCurrency(o.cost)} ت
                      </span>
                    )}
                  </div>

                  {(canMarkDelivered || canManagerEdit) && (
                    <div className="flex items-center gap-2 pt-1">
                      {canMarkDelivered && (
                        <button
                          type="button"
                          data-testid="patient-lab-deliver-btn"
                          onClick={() => void onMarkDelivered(o)}
                          className="flex-1 min-h-[42px] px-3 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/50 border border-purple-200/80 dark:border-purple-800/60 text-purple-700 dark:text-purple-200 text-xs font-black transition-colors cursor-pointer touch-manipulation"
                        >
                          تحویل به بیمار
                        </button>
                      )}
                      {canManagerEdit && (
                        <button
                          type="button"
                          onClick={() => onEditLabOrder(o)}
                          aria-label={`ویرایش سفارش لابراتوار ${o.work_type || ''}`}
                          className="min-h-[42px] px-3 rounded-xl bg-primary-50/75 dark:bg-primary-950/50 border-0 text-primary-700 dark:text-teal-300 hover:bg-primary-100 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer touch-manipulation"
                        >
                          <Edit2 size={13} />
                          ویرایش
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
        </div>
      )}
    </div>
  )
}
