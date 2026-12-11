import { useEffect, useMemo, useState } from 'react'
import { toPersianDigits } from '../lib/persianDate'

export function useListPagination<T>(rows: T[], pageSize = 50, resetKey: unknown = rows) {
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new Error('Invalid page size')
  const [page, setPage] = useState(1)
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const visiblePage = Math.min(page, pageCount)
  // Existing consumers reset on replacement rows. A stable filter key lets
  // live lists preserve navigation during background data refreshes.
  useEffect(() => setPage(1), [resetKey])
  const items = useMemo(
    () => rows.slice((visiblePage - 1) * pageSize, visiblePage * pageSize),
    [rows, visiblePage, pageSize]
  )
  return {
    items,
    total: rows.length,
    page: visiblePage,
    pageCount,
    goToPage: (next: number) => setPage(Math.max(1, Math.min(pageCount, next))),
  }
}

export function ListPagination({
  pagination,
  label,
}: {
  pagination: { total: number; page: number; pageCount: number; goToPage: (page: number) => void }
  label: string
}) {
  if (pagination.pageCount <= 1) return null
  return (
    <nav aria-label={`صفحه‌بندی ${label}`} className="flex flex-wrap items-center justify-center gap-3 py-3">
      <button
        type="button"
        aria-label={`صفحه قبلی ${label}`}
        disabled={pagination.page === 1}
        onClick={() => pagination.goToPage(pagination.page - 1)}
        className="min-h-[44px] px-4 rounded-button border border-slate-300 dark:border-slate-600 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        قبلی
      </button>
      <span role="status" aria-live="polite" className="text-xs text-slate-700 dark:text-slate-200">
        صفحه {toPersianDigits(pagination.page)} از {toPersianDigits(pagination.pageCount)} —{' '}
        {toPersianDigits(pagination.total)} مورد
      </span>
      <button
        type="button"
        aria-label={`صفحه بعدی ${label}`}
        disabled={pagination.page === pagination.pageCount}
        onClick={() => pagination.goToPage(pagination.page + 1)}
        className="min-h-[44px] px-4 rounded-button border border-slate-300 dark:border-slate-600 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        بعدی
      </button>
    </nav>
  )
}
