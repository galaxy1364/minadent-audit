import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { V2PatientsView } from '../v2/components/V2PatientsView'
import { V2PatientProfile } from '../v2/components/V2PatientProfile'
import type { Patient } from '../types'

const readSrc = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

const samplePatient = {
  id: 'pat-v2-1',
  clinic_id: 'clinic-1',
  first_name: 'مهدی',
  last_name: 'رضایی',
  phone: '09121234567',
  file_number: 'MN-1041',
  national_id: '0012345678',
  is_active: true,
} as Patient

describe('Phase 31 — v2 Patients List & Calm Profile (Manus Menu + Bidi Safety)', () => {
  it('renders V2PatientsView with bidi-isolated file number & phone and visible filter bar', () => {
    const html = renderToStaticMarkup(
      React.createElement(V2PatientsView, {
        patients: [samplePatient],
        treatments: [],
        payments: [],
        implantCases: [],
        onSelectPatient: () => {},
        onPatientCreated: () => {},
      }),
    )

    expect(html).toContain('مهدی رضایی')
    expect(html).toContain('dir="ltr"')
    expect(html).toContain('MN-1041')
    expect(html).toContain('جدید')
    expect(html).toContain('همه')
    expect(html).toContain('بدهکار')
  })

  it('renders V2PatientProfile with calm Manus action menu and 3 unified tabs', () => {
    const html = renderToStaticMarkup(
      React.createElement(V2PatientProfile, {
        patient: samplePatient,
        treatments: [],
        payments: [],
        cheques: [],
        labOrders: [],
        implantCases: [],
        onBack: () => {},
        onOpenLegacyRoute: () => {},
      }),
    )

    expect(html).toContain('مهدی رضایی')
    expect(html).toContain('data-testid="v2-patient-menu"')
    expect(html).toContain('جمع کارکرد:')
    expect(html).toContain('پرداخت‌شده:')
    expect(html).toContain('تسویه:')
    expect(html).toContain('دریافت وجه')
    expect(html).toContain('پرونده')
    expect(html).toContain('تاریخچه')
    expect(html).toContain('مالی')
    expect(html).toContain('لابراتوار')
  })

  it('keeps Phase 31 v2 files free of sub-12px fonts and specificity overrides', () => {
    for (const rel of ['src/v2/components/V2PatientsView.tsx', 'src/v2/components/V2PatientProfile.tsx']) {
      const src = readSrc(rel)
      expect(src).not.toContain('text-[10px]')
      expect(src).not.toContain('text-[11px]')
      expect(src).not.toContain('text-2xs')
      expect(src).not.toContain('text-3xs')
      expect(src).not.toContain('!important')
    }
  })
})
