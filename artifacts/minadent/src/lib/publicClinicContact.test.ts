import { expect, it } from 'vitest'
import { publicClinicContact } from './publicClinicContact'
it('withholds contact and navigation when the clinic has not configured them', () => {
  expect(publicClinicContact({})).toEqual({ phone: null, address: null, hours: null, coordinates: null })
})
it('accepts configured contact but refuses invalid phone and coordinates', () => {
  expect(
    publicClinicContact({ VITE_CLINIC_PHONE: 'javascript:alert(1)', VITE_CLINIC_LAT: '200', VITE_CLINIC_LNG: '51' })
      .phone
  ).toBeNull()
  expect(publicClinicContact({ VITE_CLINIC_LAT: '200', VITE_CLINIC_LNG: '51' }).coordinates).toBeNull()
  expect(
    publicClinicContact({
      VITE_CLINIC_PHONE: '+982112345678',
      VITE_CLINIC_ADDRESS: 'نشانی تأییدشده',
      VITE_CLINIC_LAT: '35.7',
      VITE_CLINIC_LNG: '51.4',
    })
  ).toMatchObject({ phone: '+982112345678', address: 'نشانی تأییدشده', coordinates: { lat: 35.7, lng: 51.4 } })
})
