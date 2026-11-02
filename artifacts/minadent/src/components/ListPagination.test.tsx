import { afterEach, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { ListPagination, useListPagination } from './ListPagination'

afterEach(cleanup)

it('MD-UX-008 keeps the current page on background replacement when the filter key is unchanged', () => {
  const items = Array.from({ length: 120 }, (_, i) => i)
  const { result, rerender } = renderHook(({ rows, filter }) => useListPagination(rows, 50, filter), {
    initialProps: { rows: items, filter: 'all' },
  })
  act(() => result.current.goToPage(2))
  rerender({ rows: [...items], filter: 'all' })
  expect(result.current.page).toBe(2)
  expect(result.current.items).toEqual(items.slice(50, 100))
  rerender({ rows: [...items], filter: 'changed search' })
  expect(result.current.page).toBe(1)
  act(() => result.current.goToPage(3))
  rerender({ rows: [9], filter: 'changed search' })
  expect(result.current.page).toBe(1)
  expect(result.current.items).toEqual([9])
})

it('bounds visible rows while preserving the full collection and resets after filtering', () => {
  const items = Array.from({ length: 1001 }, (_, i) => i)
  const { result, rerender } = renderHook(({ rows }) => useListPagination(rows), { initialProps: { rows: items } })
  expect(result.current.items).toEqual(items.slice(0, 50))
  expect(result.current.total).toBe(1001)
  act(() => result.current.goToPage(21))
  expect(result.current.items).toEqual([1000])
  rerender({ rows: [17, 98] })
  expect(result.current.page).toBe(1)
  expect(result.current.items).toEqual([17, 98])
  expect(items).toHaveLength(1001)
})

it('exposes named navigation and prevents moving beyond either boundary', () => {
  // A stable collection is how module loaders/memoized filters supply rows.
  const items = Array.from({ length: 51 }, (_, i) => i)
  function StableExample() {
    const pagination = useListPagination(items)
    return <ListPagination pagination={pagination} label="پرداخت‌ها" />
  }
  render(<StableExample />)
  const previous = screen.getByRole('button', { name: 'صفحه قبلی پرداخت‌ها' }) as HTMLButtonElement
  const next = screen.getByRole('button', { name: 'صفحه بعدی پرداخت‌ها' }) as HTMLButtonElement
  expect(previous.disabled).toBe(true)
  fireEvent.click(next)
  expect(next.disabled).toBe(true)
  expect(screen.getByRole('status').textContent).toContain('۲')
  fireEvent.click(previous)
  expect(previous.disabled).toBe(true)
})
