import { describe, it, expect } from 'vitest'
import { formatDoctorTitle } from './doctorName'
import { aggregateChequeReminders } from './remindersAggregator'

describe('Phase 2 Data Integrity & Single Source of Truth', () => {
  it('formatDoctorTitle avoids duplicate دکتر دکتر prefixes', () => {
    expect(formatDoctorTitle('دکتر سارا رضایی')).toBe('دکتر سارا رضایی')
    expect(formatDoctorTitle('دکتر دکتر سارا رضایی')).toBe('دکتر سارا رضایی')
    expect(formatDoctorTitle('سارا رضایی')).toBe('دکتر سارا رضایی')
    expect(formatDoctorTitle('', 'پزشک کلینیک')).toBe('پزشک کلینیک')
    expect(formatDoctorTitle(null, 'پزشک')).toBe('پزشک')
  })

  it('cheque reminder title omits empty cheque_number cleanly', () => {
    const today = new Date().toISOString().slice(0, 10)
    const items = aggregateChequeReminders(
      [
        {
          id: 'chq-blank-1',
          patient_id: 'p1',
          cheque_number: '',
          bank_name: 'ملت',
          amount: 1_000_000,
          due_date: today,
          status: 'pending',
          purpose: 'payment',
        } as any,
      ],
      [],
      [],
      [],
      () => 'علی محمدی',
      today
    )
    const chq = items.find((i) => i.id === 'cheque-chq-blank-1')
    expect(chq).toBeDefined()
    expect(chq?.title).toBe('سررسید چک دریافتی (ملت)')
    expect(chq?.title).not.toContain('شماره  ')
  })
})
