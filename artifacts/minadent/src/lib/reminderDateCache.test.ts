import { afterEach, expect, it, vi } from 'vitest'
import { toJalaliString } from './remindersAggregator'

const originalZone = process.env.TZ
afterEach(() => {
  vi.restoreAllMocks()
  if (originalZone === undefined) delete process.env.TZ
  else process.env.TZ = originalZone
})

it('reuses date formatting work for repeated due dates instead of rebuilding Intl thousands of times', () => {
  const formatter = vi.spyOn(Intl, 'DateTimeFormat')
  const results = Array.from({ length: 1000 }, () => toJalaliString('2041-03-19T12:13:14Z'))
  expect(new Set(results).size).toBe(1)
  expect(results[0]).not.toBe('2041-03-19T12:13:14Z')
  expect(formatter).toHaveBeenCalledTimes(1)
})

it('preserves formatting when the browser time zone changes and handles invalid dates', () => {
  const instant = '2031-03-21T00:30:00Z'
  for (const zone of ['UTC', 'America/Los_Angeles', 'Asia/Tehran']) {
    process.env.TZ = zone
    const expected = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(instant))
    expect(toJalaliString(instant)).toBe(expected)
  }
  expect(toJalaliString(null)).toBe('')
  expect(toJalaliString('not-a-date')).toBe('not-a-date')
})
