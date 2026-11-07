// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import {
  DentifyProTariffBookletModal,
  DENTAL_NATIONAL_TARIFF_CODES,
} from '../components/DentifyProTariffBookletModal'
import {
  DentifyProDisketteExportModal,
  formatClaimAsDisketteLine,
} from '../components/DentifyProDisketteExportModal'
import {
  APP_VERSION,
  AUDIT_RELEASE_ID,
  AUDIT_EXTENDED_LOOP_PHASES,
} from './appVersion'

afterEach(() => {
  cleanup()
})

describe('Phase 31 Contract — Insurance & National Tariff Booklet & Diskette Export', () => {
  it('verifies app version 3.8.36+ and audit release ID MD-AUDIT-20261106-28+', () => {
    expect(APP_VERSION >= '3.8.36').toBe(true)
    expect(AUDIT_RELEASE_ID.startsWith('MD-AUDIT-20261106-')).toBe(true)
    expect(
      AUDIT_EXTENDED_LOOP_PHASES.includes('MD-UIUX-GLOBAL-FULL-TRANSFORMATION-LOOP-31')
    ).toBe(true)
  })

  it('renders DentifyProTariffBookletModal with national RVU codes and categories', () => {
    render(<DentifyProTariffBookletModal open={true} onClose={vi.fn()} />)

    // Modal dialog container
    const modal = screen.getByTestId('dentify-pro-tariff-booklet-modal')
    expect(modal).toBeDefined()

    // Title and badge
    expect(screen.getByText('کتابچه کدهای تعرفه ملی ارزش نسبی سلامت')).toBeDefined()
    expect(screen.getByText('RVU Dental Codes')).toBeDefined()

    // RVU Dental Codes from National Booklet
    expect(screen.getByText(/ترمیم کامپوزیت سه سطحی MOD/)).toBeDefined()
    expect(screen.getByText(/درمان ریشه دندان سه کانال و بیشتر/)).toBeDefined()
    expect(screen.getByText(/جراحی کاشت فیکسچر ایمپلنت/)).toBeDefined()
    expect(screen.getByText(/جرم‌گیری کامل دو فک/)).toBeDefined()

    // Verify filter categories
    expect(screen.getByText('همه کدها')).toBeDefined()
    expect(screen.getByText('ترمیمی و کامپوزیت')).toBeDefined()
    expect(screen.getByText('درمان ریشه (اندو)')).toBeDefined()
    expect(screen.getByText('جراحی و ایمپلنت')).toBeDefined()
  })

  it('filters tariff codes by category and search term', () => {
    render(<DentifyProTariffBookletModal open={true} onClose={vi.fn()} />)

    // Click on 'ترمیمی و کامپوزیت' category
    const restorativePill = screen.getByText('ترمیمی و کامپوزیت')
    fireEvent.click(restorativePill)

    expect(screen.getByText(/ترمیم کامپوزیت سه سطحی MOD/)).toBeDefined()
    expect(screen.queryByText(/درمان ریشه دندان سه کانال و بیشتر/)).toBeNull()

    // Search for a specific code
    const searchInput = screen.getByPlaceholderText(/جستجو با عنوان خدمت یا کد/)
    fireEvent.change(searchInput, { target: { value: '901215' } })

    expect(screen.getByText(/ترمیم کامپوزیت سه سطحی MOD/)).toBeDefined()
  })

  it('renders DentifyProDisketteExportModal with diskette and CSV options', () => {
    const mockClaims = [
      {
        id: 'claim-1',
        patient_id: 'p1',
        amount: 3250000,
        approved_amount: 2925000,
        status: 'approved',
        service_date: '1403/08/10',
        claim_number: 'CLM-1403-8821',
        patient: {
          first_name: 'علی',
          last_name: 'مرادی',
          national_id: '0012847591',
        },
        company: {
          name: 'بیمه دانا',
          code: 'DANA-01',
        },
      },
    ]

    render(
      <DentifyProDisketteExportModal
        open={true}
        onClose={vi.fn()}
        claims={mockClaims as any}
        companyName="بیمه دانا"
      />
    )

    const modal = screen.getByTestId('dentify-pro-diskette-export-modal')
    expect(modal).toBeDefined()

    // Titles
    expect(screen.getByText(/خروجی دیسکت و اکسل مطالبات بیمه/)).toBeDefined()
    expect(screen.getByText(/بیمه دانا/)).toBeDefined()

    // Export formats
    expect(screen.getByText(/اکسل و CSV/)).toBeDefined()
    expect(screen.getByText(/دیسکت شفا \/ نسخ/)).toBeDefined()
    expect(screen.getByText(/JSON API/)).toBeDefined()

    // Test diskette formatter directly
    const line = formatClaimAsDisketteLine(mockClaims[0] as any, 1)
    expect(line.includes('0012847591')).toBe(true)
    expect(line.includes('علی')).toBe(true)
    expect(line.includes('مرادی')).toBe(true)
    expect(line.includes('2925000')).toBe(true)
  })
})
