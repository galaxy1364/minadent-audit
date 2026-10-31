import { afterEach, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { Input, Select, Textarea } from './ui'

afterEach(cleanup)

it('gives shared form controls unique persistent label associations', () => {
  const { rerender } = render(
    <>
      <Input label="نام کلینیک" value="مینا" onChange={() => {}} />
      <Input label="نام کلینیک دوم" value="" onChange={() => {}} />
      <Select label="وضعیت" value="pending" options={[{ value: 'pending', label: 'منتظر' }]} onChange={() => {}} />
      <Textarea label="نشانی" value="تهران" onChange={() => {}} />
    </>
  )
  const first = screen.getByRole('textbox', { name: 'نام کلینیک' })
  const initialId = first.id
  expect(initialId).toBeTruthy()
  expect(screen.getByLabelText('نام کلینیک')).toBe(first)
  expect(screen.getByRole('textbox', { name: 'نام کلینیک دوم' }).id).not.toBe(initialId)
  expect(screen.getByRole('combobox', { name: 'وضعیت' })).toBe(screen.getByLabelText('وضعیت'))
  expect(screen.getByRole('textbox', { name: 'نشانی' })).toBe(screen.getByLabelText('نشانی'))
  rerender(
    <>
      <Input label="نام کلینیک" value="نام اصلاح‌شده" onChange={() => {}} />
    </>
  )
  expect(screen.getByLabelText('نام کلینیک').id).toBe(initialId)
})

it('announces input validation errors and associates guidance with the field', () => {
  const { rerender } = render(<Input label="شماره تلفن" value="" onChange={() => {}} hint="با صفر شروع کنید" />)
  const field = screen.getByLabelText('شماره تلفن')
  expect(document.getElementById(field.getAttribute('aria-describedby') || '')?.textContent).toBe('با صفر شروع کنید')
  rerender(
    <Input label="شماره تلفن" value="bad" onChange={() => {}} hint="با صفر شروع کنید" error="شماره معتبر نیست" />
  )
  const invalid = screen.getByLabelText('شماره تلفن')
  expect(invalid.getAttribute('aria-invalid')).toBe('true')
  expect(document.getElementById(invalid.getAttribute('aria-describedby') || '')?.textContent).toBe('شماره معتبر نیست')
  expect(screen.getByRole('alert').textContent).toBe('شماره معتبر نیست')
})
