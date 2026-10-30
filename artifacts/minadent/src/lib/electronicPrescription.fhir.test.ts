import { describe, expect, it } from 'vitest'
import { exportElectronicPrescriptionPayload } from './electronicPrescription'
import type { Patient, Prescription } from '../types'

describe('FHIR R4 prescription interoperability', () => {
  const patient = { id: 'patient-test', first_name: 'بیمار', last_name: 'آزمایشی' } as Patient
  const rx = {
    id: 'rx-test',
    clinic_id: 'clinic-test',
    patient_id: 'patient-test',
    doctor_id: null,
    encounter_id: null,
    notes: null,
    updated_at: '2026-10-30T10:00:00Z',
    status: 'active',
    created_at: '2026-10-30T10:00:00Z',
    medications: { text: 'داروی اول | ۵۰۰ میلی‌گرم | هر هشت ساعت\nداروی دوم | ۲۰۰ میلی‌گرم | هنگام درد' },
  } as Prescription
  it('exports a collection with one complete MedicationRequest per medication', () => {
    const bundle = exportElectronicPrescriptionPayload(rx, patient) as unknown as {
      resourceType: string
      type: string
      entry: { resource: Record<string, unknown> }[]
    }
    expect(bundle.resourceType).toBe('Bundle')
    expect(bundle.type).toBe('collection')
    expect(bundle.entry).toHaveLength(2)
    for (const { resource } of bundle.entry) {
      expect(resource.resourceType).toBe('MedicationRequest')
      expect(resource.intent).toBe('order')
      expect(resource.status).toBe('active')
      expect(resource.medicationCodeableConcept).toEqual({ text: expect.any(String) })
      expect(resource.subject).toEqual({ reference: '#patient' })
      expect(resource.contained).toEqual(
        expect.arrayContaining([expect.objectContaining({ resourceType: 'Patient', id: 'patient' })])
      )
      expect(resource).not.toHaveProperty('medications')
    }
  })
  it('does not invent a drug or dosage for an empty prescription', () => {
    expect(exportElectronicPrescriptionPayload({ ...rx, medications: { text: '' } }, patient)).toMatchObject({
      resourceType: 'Bundle',
      entry: [],
    })
  })
})
