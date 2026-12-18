import { Archive, Edit2, Plus, Receipt } from 'lucide-react'
import type { Expense } from '../../types'
import { formatCurrency, toJalaliDisplay } from '../../lib/persianDate'
import { Button, Card, EmptyState } from '../ui'
import { ModuleStatCard } from '../ModuleHeader'

export interface BillingExpensesTabProps {
  expenses: Expense[]
  totalExpenses: number
  onCreateExpense: () => void
  onEditExpense: (expense: Expense) => void
  onDeleteExpense: (expense: Expense) => void
}

export function BillingExpensesTab({
  expenses,
  totalExpenses,
  onCreateExpense,
  onEditExpense,
  onDeleteExpense,
}: BillingExpensesTabProps) {
  // Immutable copy before sorting so caller React state is never mutated in-place.
  const sortedExpenses = [...expenses].sort((a, b) => (b.date || '').localeCompare(a.date || ''))

  return (
    <div className="space-y-4" data-testid="billing-expenses-tab">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ModuleStatCard
            moduleKey="billing"
            icon={<Receipt size={20} />}
            label="کل هزینه‌ها"
            value={`${formatCurrency(totalExpenses)} ت`}
          />
        </div>
        <Button variant="primary" size="sm" onClick={onCreateExpense}>
          <Plus size={16} className="inline ml-1" /> هزینه جدید
        </Button>
      </div>

      {sortedExpenses.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon={<Receipt size={56} />}
            title="هزینه‌ای ثبت نشده است"
            description="برای ثبت هزینه جدید کلیک کنید"
            action={
              <Button size="sm" onClick={onCreateExpense}>
                <Plus size={16} /> افزودن
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/70">
            {sortedExpenses.map((e) => (
              <div
                key={e.id}
                data-testid="floot-expense-mobile-card"
                className="p-3 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                      {e.category}
                    </span>
                    <span className="text-2xs text-slate-400 shrink-0">
                      {e.date ? toJalaliDisplay(e.date) : '-'}
                    </span>
                  </div>
                  <p className="text-xs font-black text-error-600 dark:text-rose-400 font-mono">
                    {formatCurrency(e.amount)} ت
                  </p>
                  {e.description && (
                    <p className="text-2xs text-slate-500 dark:text-slate-400 truncate">{e.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditExpense(e)}
                    aria-label={`ویرایش هزینه ${e.category}`}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-slate-800 rounded-xl transition-colors touch-manipulation"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteExpense(e)}
                    aria-label={`غیرفعال کردن هزینه ${e.category}`}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-error-600 hover:bg-error-50 dark:hover:bg-rose-950/50 rounded-xl transition-colors touch-manipulation"
                  >
                    <Archive size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto no-scrollbar">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">دسته‌بندی</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">مبلغ</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">تاریخ</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">توضیحات</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400"></th>
                </tr>
              </thead>
              <tbody>
                {sortedExpenses.map((e) => (
                  <tr
                    key={e.id}
                    className="border-b border-slate-50 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-all-smooth"
                  >
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-100">{e.category}</td>
                    <td className="px-4 py-3 text-error-600 dark:text-rose-400 font-bold">{formatCurrency(e.amount)} ت</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {e.date ? toJalaliDisplay(e.date) : '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                      {e.description || '-'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => onEditExpense(e)}
                        aria-label={`ویرایش هزینه ${e.category} به مبلغ ${formatCurrency(e.amount)} مورخ ${toJalaliDisplay(e.date)}`}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => onDeleteExpense(e)}
                        aria-label={`غیرفعال کردن هزینه ${e.category} به مبلغ ${formatCurrency(e.amount)} مورخ ${toJalaliDisplay(e.date)}`}
                        title="غیرفعال کردن"
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 hover:text-error-600 hover:bg-error-50 rounded-lg transition-colors"
                      >
                        <Archive size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
