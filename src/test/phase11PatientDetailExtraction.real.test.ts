import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import {
  getLabOrderStatusMeta,
  PatientLabOrdersTab,
} from '../components/patient-detail/PatientLabOrdersTab'
import {
  IMPLANT_STAGE_INDEX_MAP,
  IMPLANT_STAGE_LABELS,
  PatientImplantsTab,
} from '../components/patient-detail/PatientImplantsTab'
import { demoData } from '../lib/demoData'

describe('Phase 11 — DEF-007 Modular Extraction (Lab & Implants Tabs)', () => {
  it('MD-TST-G17-0001: getLabOrderStatusMeta maps all clinical statuses accurately', () => {
    expect(getLabOrderStatusMeta('sent')).toMatchObject({ badgeText: 'ارسال‌شده', canMarkDelivered: false })
    expect(getLabOrderStatusMeta('sent_to_lab')).toMatchObject({ badgeText: 'ارسال‌شده', canMarkDelivered: false })
    expect(getLabOrderStatusMeta('arrived')).toMatchObject({ badgeText: 'دریافت‌شده', canMarkDelivered: true })
    expect(getLabOrderStatusMeta('ready')).toMatchObject({ badgeText: 'دریافت‌شده', canMarkDelivered: true })
    expect(getLabOrderStatusMeta('in_try_in')).toMatchObject({ badgeText: 'پرو بالینی', canMarkDelivered: false })
    expect(getLabOrderStatusMeta('pending')).toMatchObject({ badgeText: 'در انتظار ارسال', canMarkDelivered: false })
    expect(getLabOrderStatusMeta('delivered')).toMatchObject({ badgeText: 'تحویل بیمار', canMarkDelivered: false })
    expect(getLabOrderStatusMeta('cancelled')).toMatchObject({ badgeText: 'لغو شده', canMarkDelivered: false })
  })

  it('MD-TST-G17-0002: IMPLANT_STAGE_LABELS & INDEX_MAP cover legacy and canonical stage keys', () => {
    expect(IMPLANT_STAGE_LABELS.surgery_completed).toBe('جراحی انجام‌شده')
    expect(IMPLANT_STAGE_LABELS.surgery_done).toBe('جراحی انجام شد')
    expect(IMPLANT_STAGE_LABELS.healing_abutment).toBe('هیلینگ اباتمنت')
    expect(IMPLANT_STAGE_INDEX_MAP.surgery_completed).toBe(2)
    expect(IMPLANT_STAGE_INDEX_MAP.healing_abutment).toBe(4)
    expect(IMPLANT_STAGE_INDEX_MAP.completed).toBe(6)
  })

  it('MD-TST-G17-0003: PatientLabOrdersTab renders real demo lab orders with deliver button for arrived order', () => {
    const seed = demoData()
    const html = renderToStaticMarkup(
      React.createElement(PatientLabOrdersTab, {
        patient: seed.rows.patients[0],
        labOrders: seed.rows.lab_orders,
        canManagerEdit: true,
        toothLabel: (v) => String(v || ''),
        getDoctorName: () => 'دکتر مینا',
        onBack: vi.fn(),
        onStartNewLabOrder: vi.fn(),
        onEditLabOrder: vi.fn(),
        onMarkDelivered: vi.fn(async () => {}),
      })
    )
    expect(html).toContain('ارسال‌شده')
    expect(html).toContain('دریافت‌شده')
    expect(html).toContain('رنگ: A1')
    expect(html).toContain('patient-lab-deliver-btn')
    expect(html).toContain('تحویل به بیمار')
  })

  it('MD-TST-G17-0004: PatientImplantsTab renders real demo implant cases with Persian stage badges and stepper', () => {
    const seed = demoData()
    const html = renderToStaticMarkup(
      React.createElement(PatientImplantsTab, {
        implantCases: seed.rows.implant_cases,
        canManagerEdit: true,
        getDoctorName: () => 'دکتر مهدی',
        onStartNewImplant: vi.fn(),
        onEditImplant: vi.fn(),
      })
    )
    expect(html).toContain('جراحی انجام‌شده')
    expect(html).toContain('هیلینگ اباتمنت')
    expect(html).toContain('patient-implant-7stepper')
    expect(html).toContain('patient-implant-remaining')
    expect(html).not.toContain('surgery_completed')
  })
})
