import { useEffect, useRef } from 'react'
import { supabase, CLINIC_ID, hasSupabaseCredentials } from './supabase'
import { getActivePrincipal } from './tenantSession'
import { isDemoMode } from './demoMode'
import { TABLE_NAMES, type TableName } from './db'
import { syncNow } from './sync'

export type RealtimeAction = 'insert' | 'update' | 'delete'
export interface DataChangePayload {
  table: TableName | string
  action: RealtimeAction
  recordId?: string
  data?: unknown
  senderId?: string
  timestamp: number
  clinicId?: string
}

export const DEVICE_SESSION_ID = crypto.randomUUID()
export const CLINICAL_REALTIME_TABLES: TableName[] = [
  'patients',
  'appointments',
  'treatments',
  'payments',
  'encounters',
  'doctors',
  'units',
  'lab_orders',
  'prescriptions',
  'staff',
  'implant_cases',
  'implant_components',
  'implant_cost_items',
  'waiting_list',
  'tooth_records',
  'doctor_schedules',
  'cash_register_sessions',
  'payment_plans',
  'installments',
  'cheques',
  'perio_exams',
  'ortho_exams',
  'manual_reminders',
  'patient_policies',
  'consent_forms',
  'treatment_phases',
  'radiology_images',
  'smile_design_cases',
  'perio_plastic_cases',
  'tscan_recordings',
  'inventory_items',
  'expenses',
  'personal_finance_items',
]

let channel: ReturnType<typeof supabase.channel> | null = null
let isSubscribed = false
let localBus: BroadcastChannel | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let refreshTimer: ReturnType<typeof setTimeout> | null = null
let generation = 0
let activeClinic = ''
let activeUser = ''
let removeListeners: (() => void) | null = null

function dispatchLocalEvent(payload: DataChangePayload): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('minadent:data_changed', { detail: payload }))
}

/** Broadcast is an invalidation signal, never a second patient-data API. */
function metadata(payload: DataChangePayload): DataChangePayload {
  return {
    table: payload.table,
    action: payload.action,
    recordId: payload.recordId,
    senderId: payload.senderId,
    timestamp: payload.timestamp,
    clinicId: payload.clinicId,
  }
}

function scheduleAuthorizedPull(): void {
  if (refreshTimer) return
  refreshTimer = setTimeout(() => {
    refreshTimer = null
    void syncNow().catch((error) => console.warn('[realtime] authorized refresh failed:', error))
  }, 250)
}

function handleIncomingChange(payload: DataChangePayload): void {
  const principal = getActivePrincipal()
  if (!principal || !payload || payload.clinicId !== principal.clinic_id || payload.clinicId !== CLINIC_ID) return
  if (payload.senderId === DEVICE_SESSION_ID || !TABLE_NAMES.includes(payload.table as TableName)) return
  // Even a private-channel member cannot write arbitrary rows into this device's cache.
  // The authenticated API and its RLS policies decide what may actually be read.
  scheduleAuthorizedPull()
}

export function broadcastMeshSyncRequest(): void {
  // Catch-up always comes from the authenticated server; peers never return clinical snapshots.
  scheduleAuthorizedPull()
}

export function broadcastDataChange(
  table: TableName | string,
  action: RealtimeAction,
  recordId?: string,
  _data?: unknown
): void {
  const principal = getActivePrincipal()
  const payload = metadata({
    table,
    action,
    recordId,
    senderId: DEVICE_SESSION_ID,
    timestamp: Date.now(),
    clinicId: principal?.clinic_id || CLINIC_ID,
  })
  dispatchLocalEvent(payload)
  if (!principal || !CLINIC_ID || isDemoMode()) return
  localBus?.postMessage(payload)
  if (channel && isSubscribed && activeClinic === CLINIC_ID && activeUser === principal.id) {
    void channel
      .send({ type: 'broadcast', event: 'data_changed', payload })
      .catch((error) => console.warn('[realtime] invalidation send failed:', error))
  }
  // A missed invalidation loses no data: periodic authorized sync remains the recovery path.
}

// A pulled row only needs to refresh this window. Rebroadcasting every pull
// would make two peers repeatedly trigger each other while re-reading cursor boundaries.
export function notifyDataChanged(
  table: TableName | string,
  action: RealtimeAction,
  recordId?: string,
  data?: unknown
): void {
  if (recordId) broadcastDataChange(table, action, recordId, data)
  else dispatchLocalEvent({ table, action, timestamp: Date.now(), clinicId: CLINIC_ID })
}

export function initRealtimeSync(): () => void {
  stopRealtimeSync()
  const token = generation
  const principal = getActivePrincipal()
  if (isDemoMode() || !principal || !hasSupabaseCredentials || !CLINIC_ID) return () => {}
  activeClinic = principal.clinic_id
  activeUser = principal.id

  const stillCurrent = () =>
    token === generation && CLINIC_ID === activeClinic && getActivePrincipal()?.id === activeUser
  const connect = async () => {
    if (!stillCurrent()) return
    const { data, error } = await supabase.auth.getSession()
    if (
      !stillCurrent() ||
      error ||
      !data.session ||
      data.session.user.id !== activeUser ||
      data.session.access_token === 'offline-token'
    )
      return
    if (channel) {
      await supabase.removeChannel(channel)
      channel = null
    }
    if (!stillCurrent()) return
    channel = supabase.channel(`clinic:${activeClinic}:changes`, {
      config: { private: true, broadcast: { self: false } },
    })
    channel.on('broadcast', { event: 'data_changed' }, ({ payload }) =>
      handleIncomingChange(payload as DataChangePayload)
    )
    for (const table of CLINICAL_REALTIME_TABLES) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `clinic_id=eq.${activeClinic}` },
        () => {
          if (stillCurrent()) scheduleAuthorizedPull()
        }
      )
    }
    channel.subscribe((status) => {
      if (!stillCurrent()) return
      isSubscribed = status === 'SUBSCRIBED'
      if (isSubscribed) scheduleAuthorizedPull()
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        if (reconnectTimer) clearTimeout(reconnectTimer)
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null
          void connect().catch((e) => console.warn('[realtime] reconnect failed:', e))
        }, 3000)
      }
    })
  }

  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    localBus = new BroadcastChannel(`minadent:${activeClinic}:${activeUser}:invalidations`)
    localBus.onmessage = (event) => {
      const payload = event.data as DataChangePayload
      if (
        !stillCurrent() ||
        !payload ||
        payload.clinicId !== activeClinic ||
        payload.senderId === DEVICE_SESSION_ID ||
        !TABLE_NAMES.includes(payload.table as TableName)
      )
        return
      // Same-principal tabs share IndexedDB. Refresh their authorized reads even
      // when the server pull is empty or offline; never apply a peer's row data.
      dispatchLocalEvent(metadata(payload))
      handleIncomingChange(payload)
    }
  }
  const onWake = () => {
    if (!stillCurrent()) {
      stopRealtimeSync()
      return
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) return
    if (!channel || !isSubscribed) void connect().catch((e) => console.warn('[realtime] connection failed:', e))
    else scheduleAuthorizedPull()
  }
  const onVisible = () => {
    if (document.visibilityState === 'visible') onWake()
  }
  window.addEventListener('focus', onWake)
  window.addEventListener('online', onWake)
  document.addEventListener('visibilitychange', onVisible)
  removeListeners = () => {
    window.removeEventListener('focus', onWake)
    window.removeEventListener('online', onWake)
    document.removeEventListener('visibilitychange', onVisible)
  }
  void connect().catch((e) => console.warn('[realtime] connection failed:', e))
  return () => {
    if (token === generation) stopRealtimeSync()
  }
}

export function stopRealtimeSync(): void {
  generation++
  isSubscribed = false
  activeClinic = ''
  activeUser = ''
  removeListeners?.()
  removeListeners = null
  if (reconnectTimer) clearTimeout(reconnectTimer)
  if (refreshTimer) clearTimeout(refreshTimer)
  reconnectTimer = null
  refreshTimer = null
  if (channel) void supabase.removeChannel(channel).catch((e) => console.warn('[realtime] teardown failed:', e))
  channel = null
  localBus?.close()
  localBus = null
}

export function isRealtimeActive(): boolean {
  return !!channel && isSubscribed
}

export function useDataRefresh(tables: (TableName | string)[], onRefresh: () => void | Promise<void>): void {
  const refreshRef = useRef(onRefresh)
  refreshRef.current = onRefresh
  const tableKey = JSON.stringify(tables)
  useEffect(() => {
    const watchedTables: string[] = JSON.parse(tableKey)
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<DataChangePayload>).detail
      if (!detail || !detail.table || watchedTables.includes(detail.table)) void refreshRef.current()
    }
    window.addEventListener('minadent:data_changed', handler)
    return () => window.removeEventListener('minadent:data_changed', handler)
  }, [tableKey])
}

export async function pingRealtime(): Promise<{ ok: boolean; status: string; latencyMs?: number }> {
  if (!channel || !isSubscribed) return { ok: false, status: 'کانال خصوصی متصل نیست' }
  const start = Date.now()
  try {
    const result = await channel.send({ type: 'broadcast', event: 'heartbeat', payload: { timestamp: start } })
    return { ok: result === 'ok', status: result === 'ok' ? 'متصل' : String(result), latencyMs: Date.now() - start }
  } catch (error) {
    return { ok: false, status: error instanceof Error ? error.message : 'خطا در اتصال' }
  }
}
