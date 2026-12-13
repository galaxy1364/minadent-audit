import React from 'react'
import { Wallet } from 'lucide-react'
import { Badge, Button, Card, Spinner, Textarea } from '../ui'
import { CurrencyInput } from '../CurrencyInput'
import { formatCurrency, toJalaliStringPretty } from '../../lib/persianDate'
import type { CashRegisterSession } from '../../types'

export interface BillingCashRegisterTabProps {
  openSession: CashRegisterSession | null
  cashSessions: CashRegisterSession[]
  expectedCashInDrawer: number
  openingBalanceInput: string
  setOpeningBalanceInput: (val: string) => void
  countedBalanceInput: string
  setCountedBalanceInput: (val: string) => void
  closingNotes: string
  setClosingNotes: (val: string) => void
  savingRegister: boolean
  onOpenRegister: () => void
  onCloseRegister: () => void
}

/** Daily cash register open/close & session audit view extracted from Billing. */
export const BillingCashRegisterTab: React.FC<BillingCashRegisterTabProps> = ({
  openSession,
  cashSessions,
  expectedCashInDrawer,
  openingBalanceInput,
  setOpeningBalanceInput,
  countedBalanceInput,
  setCountedBalanceInput,
  closingNotes,
  setClosingNotes,
  savingRegister,
  onOpenRegister,
  onCloseRegister,
}) => {
  const closedSessions = cashSessions.filter((s) => s.status === 'closed')

  return (
    <div className="space-y-4">
      {!openSession ? (
        <Card className="p-5 text-center">
          <Wallet size={32} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-bold text-slate-700 mb-1">صندوق بسته است</p>
          <p className="text-xs text-slate-500 mb-4">برای شروع کار روزانه، صندوق را با موجودی اولیه باز کنید</p>
          <div className="max-w-xs mx-auto space-y-3">
            <CurrencyInput label="موجودی اولیه (تومان)" value={openingBalanceInput} onChange={setOpeningBalanceInput} />
            <Button
              variant="primary"
              onClick={onOpenRegister}
              disabled={savingRegister}
              className="w-full justify-center"
            >
              {savingRegister ? <Spinner size={16} /> : 'باز کردن صندوق'}
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm font-bold text-slate-800">صندوق باز است</p>
              <p className="text-xs text-slate-400">از {toJalaliStringPretty(openSession.opened_at.slice(0, 10))}</p>
            </div>
            <Badge color="success">فعال</Badge>
          </div>
          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <p className="text-2xs text-slate-400">موجودی اولیه</p>
              <p className="text-sm font-extrabold text-slate-700">{formatCurrency(openSession.opening_balance)} ت</p>
            </div>
            <div className="p-3 rounded-xl bg-primary-50">
              <p className="text-2xs text-primary-500">موجودی مورد انتظار الان</p>
              <p className="text-sm font-extrabold text-primary-700">{formatCurrency(expectedCashInDrawer)} ت</p>
            </div>
          </div>
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-500">بستن صندوق (پایان روز)</p>
            <CurrencyInput
              label="موجودی شمارش‌شده (تومان)"
              value={countedBalanceInput}
              onChange={setCountedBalanceInput}
            />
            <Textarea
              label="یادداشت (اختیاری)"
              value={closingNotes}
              onChange={setClosingNotes}
              rows={2}
              placeholder="توضیح مغایرت در صورت وجود"
            />
            <Button
              variant="primary"
              onClick={onCloseRegister}
              disabled={savingRegister || !countedBalanceInput}
              className="w-full justify-center"
            >
              {savingRegister ? <Spinner size={16} /> : 'بستن صندوق'}
            </Button>
          </div>
        </Card>
      )}

      {closedSessions.length > 0 && (
        <div>
          <p className="text-xs font-bold text-slate-500 mb-2">تاریخچه‌ی صندوق</p>
          <div className="space-y-2">
            {closedSessions.slice(0, 15).map((s) => (
              <Card key={s.id} className="p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">{toJalaliStringPretty(s.opened_at.slice(0, 10))}</span>
                  {s.discrepancy === 0 ? (
                    <Badge color="success">بدون مغایرت</Badge>
                  ) : (
                    <Badge color="error">مغایرت {formatCurrency(Math.abs(s.discrepancy || 0))} ت</Badge>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 mt-2 text-2xs text-slate-500">
                  <span>اولیه: {formatCurrency(s.opening_balance)}</span>
                  <span>مورد انتظار: {formatCurrency(s.expected_closing_balance || 0)}</span>
                  <span>شمارش‌شده: {formatCurrency(s.counted_closing_balance || 0)}</span>
                </div>
                {s.notes && <p className="text-2xs text-slate-400 mt-1.5">{s.notes}</p>}
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
