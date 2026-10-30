import { describe, expect, it } from 'vitest'
import { validateConsentModification } from './consentValidation'

const signed = {
  id: 'consent-1',
  clinic_id: 'clinic-A',
  patient_id: 'patient-1',
  treatment_description: 'رضایت بیمار',
  signed_by_patient: true,
  signature_data: 'data:image/png;base64,AAAA',
}

describe('signed consent image retention', () => {
  it('rejects replacing or removing a recorded signature image', () => {
    expect(validateConsentModification(signed, { signature_data: 'data:image/png;base64,BBBB' }).valid).toBe(false)
    expect(validateConsentModification(signed, { signature_data: null }).valid).toBe(false)
    expect(validateConsentModification(signed, { signed_by_patient: false }).valid).toBe(false)
  })
  it('allows the first recorded image on a consent that was previously confirmed without an image', () => {
    expect(
      validateConsentModification({ ...signed, signature_data: null }, { signature_data: 'data:image/png;base64,AAAA' })
        .valid
    ).toBe(true)
  })
})
