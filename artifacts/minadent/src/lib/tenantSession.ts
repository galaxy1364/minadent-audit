import { isDemoMode } from './demoMode'

export interface ActivePrincipal {
  id: string
  clinic_id: string
  role: string | null
}

const DEMO_CLINIC = '00000000-0000-4000-a000-000000000000'
// Empty means no authorized tenant. Never silently fall back to the real clinic.
export let CLINIC_ID = isDemoMode() ? DEMO_CLINIC : ''
let activePrincipal: ActivePrincipal | null = null

export function setActiveClinicId(clinicId: string | null): void {
  CLINIC_ID = clinicId?.trim() || ''
}

export function setActivePrincipal(principal: ActivePrincipal | null): void {
  activePrincipal = principal ? { id: principal.id, clinic_id: principal.clinic_id, role: principal.role } : null
  setActiveClinicId(principal?.clinic_id ?? (isDemoMode() ? DEMO_CLINIC : null))
}

export function getActivePrincipal(): ActivePrincipal | null {
  return activePrincipal
}

export function hasActiveTenant(): boolean {
  return Boolean(activePrincipal && CLINIC_ID && activePrincipal.clinic_id === CLINIC_ID)
}

export function isPrincipal(value: unknown): value is ActivePrincipal {
  if (!value || typeof value !== 'object') return false
  const p = value as Record<string, unknown>
  return (
    typeof p.id === 'string' &&
    Boolean(p.id.trim()) &&
    typeof p.clinic_id === 'string' &&
    Boolean(p.clinic_id.trim()) &&
    typeof p.role === 'string' &&
    Boolean(p.role.trim())
  )
}
