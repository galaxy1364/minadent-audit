/**
 * deviceSessions.ts — Active Clinic Device Session Registry & Remote Revocation
 *
 * Tracks active devices/browsers signed into a clinic tenant so administrators can
 * inspect active terminals (reception desk, doctors' phones, tablet) and revoke
 * lost or compromised terminals.
 */
import { securePrefixedId, secureUuid } from './secureId'

export interface DeviceSessionRecord {
  deviceId: string
  clinicId: string
  userId: string
  userName: string
  role: string
  deviceLabel: string
  lastSeenAt: string
  revoked: boolean
  revokedAt?: string | null
}

const DEVICE_ID_KEY = 'minadent-device-id'
const SESSIONS_STORAGE_PREFIX = 'minadent-device-sessions:'
export const DEVICE_SESSION_REVOKED_EVENT = 'minadent-device-session-revoked'

export function inferDeviceLabel(ua: string): string {
  const s = (ua || '').toLowerCase()
  if (/iphone|ipad/.test(s)) return /ipad/.test(s) ? 'آیپد کلینیک (iPad)' : 'آیفون (iOS Safari)'
  if (/android/.test(s)) return /mobile/.test(s) ? 'گوشی اندروید' : 'تبلت اندروید'
  if (/windows/.test(s)) return 'کامپیوتر پذیرش / ویندوز'
  if (/macintosh|mac os/.test(s)) return 'مک‌بوک / macOS'
  return 'مرورگر وب کلینیک'
}

export function getCurrentDeviceId(): string {
  try {
    if (typeof localStorage === 'undefined') return 'server-device'
    let existing = localStorage.getItem(DEVICE_ID_KEY)
    if (!existing) {
      existing =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? secureUuid()
          : securePrefixedId('dev')
      localStorage.setItem(DEVICE_ID_KEY, existing)
    }
    return existing
  } catch {
    return 'fallback-device'
  }
}

function readSessionsRaw(clinicId: string): DeviceSessionRecord[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(`${SESSIONS_STORAGE_PREFIX}${clinicId}`)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeSessionsRaw(clinicId: string, sessions: DeviceSessionRecord[]): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(`${SESSIONS_STORAGE_PREFIX}${clinicId}`, JSON.stringify(sessions.slice(0, 25)))
  } catch {
    // ignore storage errors
  }
}

export function registerCurrentDeviceSession(params: {
  clinicId: string
  userId: string
  userName: string
  role: string
}): DeviceSessionRecord {
  const deviceId = getCurrentDeviceId()
  const sessions = readSessionsRaw(params.clinicId)
  const existing = sessions.find((s) => s.deviceId === deviceId)
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''

  const record: DeviceSessionRecord = {
    deviceId,
    clinicId: params.clinicId,
    userId: params.userId,
    userName: params.userName,
    role: params.role,
    deviceLabel: existing?.deviceLabel || inferDeviceLabel(ua),
    lastSeenAt: new Date().toISOString(),
    revoked: existing?.revoked ?? false,
    revokedAt: existing?.revokedAt ?? null,
  }

  const next = [record, ...sessions.filter((s) => s.deviceId !== deviceId)]
  writeSessionsRaw(params.clinicId, next)
  return record
}

export function listDeviceSessions(clinicId: string): DeviceSessionRecord[] {
  return readSessionsRaw(clinicId).sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
}

export function revokeDeviceSession(clinicId: string, deviceId: string): DeviceSessionRecord[] {
  const sessions = readSessionsRaw(clinicId)
  const now = new Date().toISOString()
  const updated = sessions.map((s) =>
    s.deviceId === deviceId ? { ...s, revoked: true, revokedAt: now } : s
  )
  writeSessionsRaw(clinicId, updated)
  if (typeof window !== 'undefined' && deviceId === getCurrentDeviceId()) {
    window.dispatchEvent(new CustomEvent(DEVICE_SESSION_REVOKED_EVENT))
  }
  return updated
}

export function restoreDeviceSession(clinicId: string, deviceId: string): DeviceSessionRecord[] {
  const sessions = readSessionsRaw(clinicId)
  const updated = sessions.map((s) =>
    s.deviceId === deviceId ? { ...s, revoked: false, revokedAt: null } : s
  )
  writeSessionsRaw(clinicId, updated)
  return updated
}

export function isCurrentDeviceRevoked(clinicId: string): boolean {
  const deviceId = getCurrentDeviceId()
  const found = readSessionsRaw(clinicId).find((s) => s.deviceId === deviceId)
  return Boolean(found?.revoked)
}
