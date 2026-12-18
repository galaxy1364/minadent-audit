import React from 'react'
import { formatCurrency } from '../lib/persianDate'
import { describeFinancialStanding } from '../lib/finance'
import { PalmerToothBadge } from './ui/PalmerToothBadge'

export interface PriceDisplayProps {
  amount: number
  unit?: 'تومان' | 'ت'
  label?: string
  prefix?: string
  tone?: 'neutral' | 'success' | 'danger' | 'credit' | 'warning'
  className?: string
  size?: 'xs' | 'sm' | 'md'
}

const TONE_CLASS: Record<NonNullable<PriceDisplayProps['tone']>, string> = {
  neutral: 'text-slate-900 dark:text-slate-100',
  success: 'text-emerald-700 dark:text-emerald-400',
  danger: 'text-rose-700 dark:text-rose-400',
  credit: 'text-sky-700 dark:text-sky-400',
  warning: 'text-amber-700 dark:text-amber-400',
}

const SIZE_CLASS: Record<NonNullable<PriceDisplayProps['size']>, string> = {
  xs: 'text-[11px]',
  sm: 'text-xs',
  md: 'text-sm',
}

/**
 * BiDi-safe Persian currency display: keeps formatted numerals inside `<bdi dir="ltr">`
 * and keeps the Persian unit (`ت` / `تومان`) outside `<bdi>` so RTL direction never flips it.
 */
export const PriceDisplay: React.FC<PriceDisplayProps> = ({
  amount,
  unit = 'ت',
  label,
  prefix = '',
  tone = 'neutral',
  className = '',
  size = 'sm',
}) => {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  return (
    <span
      data-slot="price"
      className={`inline-flex items-baseline gap-1 font-extrabold tabular-nums whitespace-nowrap ${SIZE_CLASS[size]} ${TONE_CLASS[tone]} ${className}`}
    >
      {label && <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}:</span>}
      <bdi dir="ltr">
        {prefix}
        {formatCurrency(safe)}
      </bdi>
      <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">{unit}</span>
    </span>
  )
}

export interface CardToothAndProcedureProps {
  toothNumber?: string | number | null
  procedureName: string
  className?: string
}

/** Standardized Tooth + Procedure slot aligned consistently across all clinical modules. */
export const CardToothAndProcedure: React.FC<CardToothAndProcedureProps> = ({
  toothNumber,
  procedureName,
  className = '',
}) => (
  <div data-slot="tooth-procedure" className={`flex items-center gap-1.5 flex-wrap min-w-0 ${className}`}>
    {toothNumber != null && String(toothNumber).trim() !== '' && (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/70 text-[11px] font-black shrink-0">
        <PalmerToothBadge value={toothNumber} prefix="دندان" />
      </span>
    )}
    <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 break-words">
      {procedureName}
    </span>
  </div>
)

export interface CardFinanceBarProps {
  totalCost: number
  paid: number
  balance: number
  insuranceShare?: number
  unit?: 'تومان' | 'ت'
  className?: string
}

/** Standardized Total / Paid / Remaining Balance bar for all patient, treatment, implant, and billing cards. */
export const CardFinanceBar: React.FC<CardFinanceBarProps> = ({
  totalCost,
  paid,
  balance,
  insuranceShare = 0,
  unit = 'ت',
  className = '',
}) => {
  const standing = describeFinancialStanding(balance)
  const balanceLabel =
    standing.status === 'debtor'
      ? 'بدهکار'
      : standing.status === 'credit'
        ? 'بستانکار'
        : 'تسویه'
  const balanceTone =
    standing.status === 'debtor' ? 'danger' : standing.status === 'credit' ? 'credit' : 'success'

  return (
    <div
      data-slot="finance-bar"
      className={`grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 ${className}`}
    >
      <div className="min-w-0 flex flex-col gap-0.5">
        <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">
          {insuranceShare > 0 ? 'سهم کل/بیمار' : 'مبلغ کل'}
        </span>
        <PriceDisplay amount={totalCost} unit={unit} size="xs" />
      </div>
      <div className="min-w-0 flex flex-col gap-0.5">
        <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">پرداختی</span>
        <PriceDisplay amount={paid} unit={unit} tone="success" size="xs" />
      </div>
      <div className="min-w-0 flex flex-col gap-0.5">
        <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">{balanceLabel}</span>
        {standing.status === 'settled' ? (
          <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">تسویه کامل</span>
        ) : (
          <PriceDisplay amount={standing.amount} unit={unit} tone={balanceTone} size="xs" />
        )}
      </div>
    </div>
  )
}
