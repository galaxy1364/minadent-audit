import React from 'react'
import { AlertTriangle, CheckCircle2, CreditCard, Phone, Stethoscope, User, Wallet } from 'lucide-react'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../lib/persianDate'
import { describeFinancialStanding } from '../lib/finance'

export interface MinaCardProps {
  patientName: string
  fileNumber?: string | null
  phone?: string | null
  allergies?: string | null
  medicalAlerts?: string | null
  balance: number
  lastVisitDate?: string | null
  doctorName?: string | null
  activeSummary?: string | null
  privacyMode?: boolean
  onPrimaryAction?: () => void
  primaryActionLabel?: string
}

function emptyOr(val: string | null | undefined): string {
  const s = (val ?? '').trim()
  return s.length > 0 ? s : '—'
}

/**
 * Standardized 9-slot `MinaCard` (`S0.5` / Design System Token Spec).
 * Fixed slot hierarchy: allergy bar on top, 9 labeled cells, color+icon+text standing badge, and >= 48px primary touch button.
 */
export function MinaCard({
  patientName,
  fileNumber,
  phone,
  allergies,
  medicalAlerts,
  balance,
  lastVisitDate,
  doctorName,
  activeSummary,
  privacyMode = false,
  onPrimaryAction,
  primaryActionLabel = 'ثبت دریافتی',
}: MinaCardProps) {
  const standing = describeFinancialStanding(balance)
  const alertText = [allergies, medicalAlerts]
    .map((x) => (x ?? '').trim())
    .filter((x) => x.length > 0 && !/ندارد|سابقه\s*ندارد/i.test(x))
    .join(' • ')

  const maskedPhone =
    phone && phone.trim()
      ? privacyMode
        ? `${phone.slice(0, 4)}***${phone.slice(-3)}`
        : toPersianDigits(phone)
      : '—'

  const badgeClass =
    standing.status === 'debtor'
      ? 'mina-card__badge mina-card__badge--debt'
      : standing.status === 'credit'
        ? 'mina-card__badge mina-card__badge--credit'
        : 'mina-card__badge mina-card__badge--clear'

  return (
    <section className="mina-card" data-testid="mina-card" aria-label="کارت استاندارد مینادنتال">
      {alertText ? (
        <div className="mina-card__allergy-bar" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>هشدار بالینی و آلرژی: {alertText}</span>
        </div>
      ) : null}

      <div className="mina-card__header">
        <div className="flex items-center gap-2 min-w-0">
          <User size={18} aria-hidden="true" />
          <h2 className="mina-card__title">{emptyOr(patientName)}</h2>
        </div>

        <span className={badgeClass}>
          {standing.status === 'debtor' ? (
            <AlertTriangle size={14} aria-hidden="true" />
          ) : standing.status === 'credit' ? (
            <CreditCard size={14} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={14} aria-hidden="true" />
          )}
          <span className="num">
            {standing.status === 'debtor'
              ? `بدهکار: ${formatCurrency(standing.amount)} ت`
              : standing.status === 'credit'
                ? `بستانکار: ${formatCurrency(standing.amount)} ت`
                : 'تسویه کامل'}
          </span>
        </span>
      </div>

      <div className="mina-card__grid">
        <div className="mina-card__cell">
          <span className="mina-card__label">شماره پرونده</span>
          <span className="mina-card__value num">
            <bdi dir="ltr">{fileNumber ? `#${toPersianDigits(fileNumber)}` : '—'}</bdi>
          </span>
        </div>

        <div className="mina-card__cell">
          <span className="mina-card__label">موبایل</span>
          <span className="mina-card__value num inline-flex items-center gap-1">
            <Phone size={12} aria-hidden="true" />
            <bdi dir="ltr">{maskedPhone}</bdi>
          </span>
        </div>

        <div className="mina-card__cell">
          <span className="mina-card__label">آخرین مراجعه</span>
          <span className="mina-card__value num">
            {lastVisitDate ? toJalaliStringPretty(lastVisitDate) : '—'}
          </span>
        </div>

        <div className="mina-card__cell">
          <span className="mina-card__label">پزشک معالج</span>
          <span className="mina-card__value inline-flex items-center gap-1">
            <Stethoscope size={12} aria-hidden="true" />
            <span>{emptyOr(doctorName)}</span>
          </span>
        </div>

        <div className="mina-card__cell">
          <span className="mina-card__label">وضعیت پرونده</span>
          <span className="mina-card__value">{emptyOr(activeSummary)}</span>
        </div>

        {onPrimaryAction ? (
          <div className="flex items-stretch justify-end">
            <button type="button" onClick={onPrimaryAction} className="mina-card__action w-full">
              <Wallet size={16} aria-hidden="true" />
              <span>{primaryActionLabel}</span>
            </button>
          </div>
        ) : null}
      </div>
    </section>
  )
}
