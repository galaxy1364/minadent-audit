import type { Dispatch, SetStateAction } from 'react'
import { Wizard, Input, Select, Textarea } from '../ui'
import { CurrencyInput } from '../CurrencyInput'
import { PersianDateInput } from '../PersianDateInput'

export interface BillingExpenseFormState {
  category: string
  amount: string
  date: string
  payment_method: string
  description: string
}

export interface BillingExpenseModalProps {
  open: boolean
  onClose: () => void
  editing: boolean
  step: number
  onStepChange: (step: number) => void
  onFinish: () => void
  saving: boolean
  expenseForm: BillingExpenseFormState
  setExpenseForm: Dispatch<SetStateAction<BillingExpenseFormState>>
  paymentMethodOptions: { value: string; label: string }[]
}

export function BillingExpenseModal({
  open,
  onClose,
  editing,
  step,
  onStepChange,
  onFinish,
  saving,
  expenseForm,
  setExpenseForm,
  paymentMethodOptions,
}: BillingExpenseModalProps) {
  return (
    <Wizard
      open={open}
      onClose={onClose}
      title={editing ? 'ویرایش هزینه' : 'ثبت هزینه'}
      step={step}
      onStepChange={onStepChange}
      onFinish={onFinish}
      finishLabel={editing ? 'ذخیره' : 'ثبت هزینه'}
      saving={saving}
      steps={[
        {
          label: 'مبلغ و دسته',
          validate: () =>
            !expenseForm.category.trim()
              ? 'دسته‌بندی الزامی است'
              : !expenseForm.amount || Number(expenseForm.amount) <= 0
                ? 'مبلغ الزامی است'
                : null,
          content: (
            <>
              <Input
                label="دسته‌بندی *"
                value={expenseForm.category}
                onChange={(v) => setExpenseForm((p) => ({ ...p, category: v }))}
                placeholder="مثال: اجاره، حقوق، تجهیزات..."
              />
              <CurrencyInput
                label="مبلغ (تومان) *"
                value={expenseForm.amount}
                onChange={(v) => setExpenseForm((p) => ({ ...p, amount: v }))}
              />
              <PersianDateInput
                label="تاریخ"
                value={expenseForm.date}
                onChange={(v) => setExpenseForm((p) => ({ ...p, date: v }))}
              />
            </>
          ),
        },
        {
          label: 'پرداخت و توضیحات',
          content: (
            <>
              <Select
                label="روش پرداخت"
                value={expenseForm.payment_method}
                onChange={(v) => setExpenseForm((p) => ({ ...p, payment_method: v }))}
                options={paymentMethodOptions}
              />
              <Textarea
                label="توضیحات"
                value={expenseForm.description}
                onChange={(v) => setExpenseForm((p) => ({ ...p, description: v }))}
                placeholder="توضیحات..."
                rows={3}
              />
            </>
          ),
        },
      ]}
    />
  )
}
