import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CurrencyInput } from './CurrencyInput'

afterEach(cleanup)

it('MD-UX-005 money fields have distinct native label associations', () => {
  render(
    <>
      <CurrencyInput label="قیمت فیکسچر" value="" onChange={vi.fn()} />
      <CurrencyInput label="پرداختی" value="" onChange={vi.fn()} />
    </>
  )
  const price = screen.getByRole('textbox', { name: 'قیمت فیکسچر' }) as HTMLInputElement
  const paid = screen.getByRole('textbox', { name: 'پرداختی' }) as HTMLInputElement
  expect(price.labels?.length).toBe(1)
  expect(paid.labels?.length).toBe(1)
  expect(price.id).not.toBe(paid.id)
  expect((price.labels![0] as HTMLLabelElement).control).toBe(price)
})

it('MD-UX-006 Persian money input preserves numeric output and external formatting', () => {
  const changed = vi.fn()
  const view = render(<CurrencyInput label="مبلغ" value="" onChange={changed} />)
  const field = screen.getByRole('textbox') as HTMLInputElement
  fireEvent.change(field, { target: { value: '۱۲۳٬۴۵۶' } })
  expect(changed).toHaveBeenLastCalledWith('123456')
  expect(field.value).toBe('123,456')
  view.rerender(<CurrencyInput label="مبلغ" value="2500" onChange={changed} />)
  expect(field.value).toBe('2,500')
})
