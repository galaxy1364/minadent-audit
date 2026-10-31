import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ConfirmAction } from './ConfirmAction'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('announces the confirmation as a dialog and keeps keyboard focus inside it', () => {
  render(
    <>
      <button>خارج پنجره</button>
      <ConfirmAction
        config={{ type: 'create', title: 'ثبت آزمایشی', fields: [], onConfirm: vi.fn(async () => {}) }}
        onClose={vi.fn()}
      />
    </>
  )
  const dialog = screen.getByRole('dialog', { name: 'تأیید ثبت آزمایشی' })
  expect(document.activeElement).toBe(dialog)
  fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })
  expect(dialog.contains(document.activeElement)).toBe(true)
  fireEvent.keyDown(document.activeElement!, { key: 'Tab' })
  expect(dialog.contains(document.activeElement)).toBe(true)
  expect(document.activeElement).not.toBe(screen.getByText('خارج پنجره'))
})

it('supports a deliberate keyboard hold exactly once and cancels an early release', async () => {
  vi.useFakeTimers()
  const onConfirm = vi.fn(async () => {})
  render(<ConfirmAction config={{ type: 'create', title: 'ثبت آزمایشی', fields: [], onConfirm }} onClose={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'ادامه و تایید' }))
  const commit = screen.getByRole('button', { name: /نگه دارید/ })
  fireEvent.keyDown(commit, { key: 'Enter' })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(200)
  })
  fireEvent.keyUp(commit, { key: 'Enter' })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500)
  })
  expect(onConfirm).not.toHaveBeenCalled()
  fireEvent.keyDown(commit, { key: ' ' })
  fireEvent.keyDown(commit, { key: ' ', repeat: true })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(650)
  })
  fireEvent.keyUp(commit, { key: ' ' })
  expect(onConfirm).toHaveBeenCalledTimes(1)
  expect(screen.getByText('با موفقیت انجام شد')).toBeTruthy()
})
