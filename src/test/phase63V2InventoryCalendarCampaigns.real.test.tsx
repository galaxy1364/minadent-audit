import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { V2InventoryView } from '../v2/components/V2InventoryView'
import { V2JalaliCalendarView } from '../v2/components/V2JalaliCalendarView'
import { V2SmsHubView } from '../v2/components/V2SmsHubView'
import { V2ModulesHub } from '../v2/components/V2ModulesHub'
import { clinicLocalDate } from '../lib/clinicDate'
import type { AppointmentWithRelations, InventoryItem, Patient } from '../types'

const downloadMock = vi.fn()
vi.mock('../lib/csvExport', () => ({
  downloadUtf8BomCsv: (...args: unknown[]) => downloadMock(...args),
}))

describe('Phase 63 — Native V2 inventory, Iranian Jalali calendar, SMS campaigns & modules hub', () => {
  beforeEach(() => {
    downloadMock.mockClear()
  })

  it('V2InventoryView shows low-stock badge (کسری) and exports UTF-8 BOM CSV', () => {
    const items = [
      {
        id: 'inv-1',
        name: 'کامپوزیت A2',
        brand: '3M',
        unit: 'سرنگ',
        quantity: 1,
        min_quantity: 3,
        unit_cost: 900000,
        supplier: 'دنتال‌شاپ',
        is_active: true,
      },
      {
        id: 'inv-2',
        name: 'دستکش نیتریل',
        brand: 'Med',
        unit: 'بسته',
        quantity: 10,
        min_quantity: 2,
        unit_cost: 200000,
        is_active: true,
      },
    ] as InventoryItem[]

    render(
      <V2InventoryView
        items={items}
        onBack={() => {}}
        onReload={async () => {}}
      />,
    )

    expect(screen.getByText('کامپوزیت A2')).toBeTruthy()
    expect(screen.getAllByText('کسری').length).toBeGreaterThanOrEqual(1)

    const exportBtn = screen.getByRole('button', { name: /خروجی اکسل/i })
    fireEvent.click(exportBtn)
    expect(downloadMock).toHaveBeenCalledTimes(1)
  })

  it('V2JalaliCalendarView renders Iranian weekday headers (ش..ج) and today appointment', () => {
    const today = clinicLocalDate()
    const patient = {
      id: 'pt-1',
      first_name: 'سارا',
      last_name: 'کریمی',
      phone: '09121112233',
      is_active: true,
    } as Patient
    const appointments = [
      {
        id: 'apt-1',
        patient_id: 'pt-1',
        patient,
        date: today,
        start_time: '10:30',
        status: 'confirmed',
        type: 'معاینه',
      },
    ] as AppointmentWithRelations[]

    render(
      <V2JalaliCalendarView
        appointments={appointments}
        patients={[patient]}
        onBack={() => {}}
        onOpenPatient={() => {}}
      />,
    )

    expect(screen.getByText('ش')).toBeTruthy()
    expect(screen.getByText('ج')).toBeTruthy()
    expect(screen.getByText('سارا کریمی')).toBeTruthy()
  })

  it('V2SmsHubView switches to تبلیغات و کمپین tab and renders campaign templates & bulk SMS link', () => {
    const patients = [
      {
        id: 'pt-1',
        first_name: 'رضا',
        last_name: 'محمدی',
        phone: '09120001111',
        is_active: true,
      },
    ] as Patient[]

    render(
      <V2SmsHubView
        patients={patients}
        payments={[]}
        treatments={[]}
        implantCases={[]}
        onBack={() => {}}
      />,
    )

    fireEvent.click(screen.getByRole('tab', { name: /تبلیغات و کمپین/i }))
    expect(screen.getByText('چکاپ ۶ ماهه')).toBeTruthy()
    expect(screen.getByText('تبریک تولد')).toBeTruthy()
    expect(screen.getByText('کمپین ایمپلنت و زیبایی')).toBeTruthy()
    expect(screen.getByText('دعوت بیماران قبلی')).toBeTruthy()
    const smsLink = screen.getByRole('link', { name: /ارسال گروهی کمپین/i })
    expect(smsLink.getAttribute('href') || '').toContain('sms:09120001111')
  })

  it('V2ModulesHub renders all requested module tiles including انبار, تقویم ایرانی, پیام و تبلیغات, پرسنل, and تنظیمات', () => {
    const onOpenV2SubView = vi.fn()
    render(
      <V2ModulesHub
        pendingLabs={1}
        pendingCheques={2}
        lowStockCount={3}
        onBack={() => {}}
        onOpenV2SubView={onOpenV2SubView}
      />,
    )

    for (const label of ['انبار', 'تقویم ایرانی', 'پیام و تبلیغات', 'پرسنل', 'تنظیمات']) {
      expect(screen.getByRole('button', { name: new RegExp(label) })).toBeTruthy()
    }

    fireEvent.click(screen.getByRole('button', { name: /انبار/ }))
    expect(onOpenV2SubView).toHaveBeenCalledWith('inventory')
    fireEvent.click(screen.getByRole('button', { name: /تقویم ایرانی/ }))
    expect(onOpenV2SubView).toHaveBeenCalledWith('jalali-calendar')
    fireEvent.click(screen.getByRole('button', { name: /تنظیمات/ }))
    expect(onOpenV2SubView).toHaveBeenCalledWith('settings')
  })
})
