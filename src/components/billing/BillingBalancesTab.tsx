import { CheckCircle2, FileText, Wallet } from 'lucide-react'
import { Card, Badge, EmptyState } from '../ui'
import { PatientDebtBar } from '../PatientDebtBar'
import { tileThemes, getHashColor } from '../../lib/colors'
import { formatCurrency, toPersianDigits } from '../../lib/persianDate'

export type BillingBalanceFilter = 'all' | 'debtors' | 'creditors'

export interface BillingBalanceItem {
  patientId: string
  balance: number
}

export interface BillingPatientBalanceSummary {
  balance: number
  paid: number
  totalCost: number
}

export interface BillingBalancesTabProps {
  balanceFilter: BillingBalanceFilter
  onFilterChange: (filter: BillingBalanceFilter) => void
  patientBalanceList: BillingBalanceItem[]
  patientCreditList: BillingBalanceItem[]
  patientBalancesMap: Map<string, BillingPatientBalanceSummary>
  outstandingBalance: number
  clinicTotalCredit: number
  getPatientName: (patientId: string) => string
  getPatientFileNumber: (patientId: string) => string | undefined
  onSelectPatient: (patientId: string, isCredit: boolean) => void
  onHapticSelect?: () => void
  onHapticTap?: () => void
}

export function BillingBalancesTab({
  balanceFilter,
  onFilterChange,
  patientBalanceList,
  patientCreditList,
  patientBalancesMap,
  outstandingBalance,
  clinicTotalCredit,
  getPatientName,
  getPatientFileNumber,
  onSelectPatient,
  onHapticSelect,
  onHapticTap,
}: BillingBalancesTabProps) {
  const displayedBalances =
    balanceFilter === 'debtors'
      ? patientBalanceList
      : balanceFilter === 'creditors'
        ? patientCreditList
        : [...patientBalanceList, ...patientCreditList]

  return (
    <div className="space-y-3" data-testid="billing-balances-tab">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">
          مانده حساب بیماران (بدهکار و بستانکار)
        </h3>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge color="error">مطالبات: {formatCurrency(outstandingBalance)} ت</Badge>
          {clinicTotalCredit > 0 && (
            <Badge color="info">اعتبار بستانکاران: {formatCurrency(clinicTotalCredit)} ت</Badge>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {(
          [
            {
              key: 'all',
              label: `همه (${toPersianDigits(patientBalanceList.length + patientCreditList.length)})`,
            },
            { key: 'debtors', label: `بدهکاران (${toPersianDigits(patientBalanceList.length)})` },
            { key: 'creditors', label: `بستانکاران (${toPersianDigits(patientCreditList.length)})` },
          ] as const
        ).map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => {
              onHapticSelect?.()
              onFilterChange(f.key)
            }}
            className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold transition-all cursor-pointer ${
              balanceFilter === f.key
                ? f.key === 'creditors'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : f.key === 'debtors'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-teal-600 text-white shadow-sm'
                : 'bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-white/80 dark:border-slate-700'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {displayedBalances.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<CheckCircle2 size={56} />}
            title={balanceFilter === 'creditors' ? 'بیمار بستانکاری وجود ندارد' : 'مطالبات معوقی وجود ندارد'}
            description="همه حساب‌های این دسته تسویه هستند"
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {displayedBalances.map((b, idx) => {
            const theme = tileThemes[getHashColor(b.patientId)]
            const staggerDelay = Math.min(idx, 15) * 0.05
            const fullBal = patientBalancesMap.get(b.patientId) || { balance: b.balance, paid: 0, totalCost: 0 }
            const isCredit = fullBal.balance < 0
            const fileNumber = getPatientFileNumber(b.patientId)
            return (
              <Card
                key={b.patientId}
                className={`p-3.5 cursor-pointer relative overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5 stagger-item bg-gradient-to-br ${theme.bg} ${theme.border}`}
                style={{ animationDelay: `${staggerDelay}s` }}
              >
                <div
                  className={`absolute -right-16 -top-16 w-32 h-32 rounded-full blur-3xl opacity-20 breathe-slow ${theme.text}`}
                />
                <div
                  className="relative z-10 flex items-center justify-between gap-3 focus:outline-none focus:ring-2 focus:ring-primary-400 rounded-lg"
                  role="button"
                  tabIndex={0}
                  aria-label={`مشاهده پرونده مالی ${getPatientName(b.patientId) || ''}`.trim()}
                  onClick={() => {
                    onHapticTap?.()
                    onSelectPatient(b.patientId, isCredit)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onHapticTap?.()
                      onSelectPatient(b.patientId, isCredit)
                    }
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isCredit
                          ? 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300'
                          : 'bg-error-50 text-error-600 dark:bg-rose-950/50 dark:text-rose-300'
                      }`}
                    >
                      <Wallet size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-[13.5px] font-extrabold text-slate-800 dark:text-slate-100 truncate">
                          {getPatientName(b.patientId)}
                        </p>
                        {fileNumber && (
                          <span
                            className="patient-file-badge inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-900 dark:bg-primary-950 text-white dark:text-primary-300 text-[10px] font-mono font-bold"
                            dir="ltr"
                          >
                            <FileText size={8} className="text-primary-400" />
                            <span>{toPersianDigits(fileNumber)}</span>
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[11px] font-semibold mt-0.5 ${isCredit ? 'text-sky-700 dark:text-sky-300' : 'text-error-600'}`}
                      >
                        {isCredit
                          ? `اعتبار (پیش‌پرداخت / اضافه‌پرداخت): ${formatCurrency(Math.abs(fullBal.balance))} ت`
                          : 'کلیک برای ثبت پرداخت یا تسویه فوری'}
                      </p>
                    </div>
                  </div>
                  <PatientDebtBar patientId={b.patientId} balance={fullBal} variant="compact" />
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
