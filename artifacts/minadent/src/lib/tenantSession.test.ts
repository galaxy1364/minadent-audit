import { afterEach, describe, expect, it } from 'vitest'
import { CLINIC_ID, getActivePrincipal, hasActiveTenant, setActivePrincipal } from './tenantSession'

afterEach(() => setActivePrincipal(null))
describe('active tenant', () => {
  it('does not select the real clinic for an unauthenticated browser', () => {
    setActivePrincipal(null)
    expect(CLINIC_ID).toBe('')
    expect(hasActiveTenant()).toBe(false)
  })
  it('follows the authenticated profile tenant and resets on logout', () => {
    setActivePrincipal({ id: 'user-A', clinic_id: 'clinic-B', role: 'doctor' })
    expect(CLINIC_ID).toBe('clinic-B')
    expect(getActivePrincipal()?.role).toBe('doctor')
    expect(hasActiveTenant()).toBe(true)
    setActivePrincipal(null)
    expect(CLINIC_ID).toBe('')
    expect(hasActiveTenant()).toBe(false)
  })
})
