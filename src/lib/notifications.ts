// notifications.ts — real OS-level notifications for due reminders.
//
// Two channels, both genuine:
// 1. Foreground/while-open Web Notifications (showReminderNotification,
//    notifyOnceForReminder below) — fires while the app is open, or
//    briefly backgrounded on Android Chrome.
// 2. Real server-delivered Web Push (subscribeToPush/unsubscribeFromPush
//    below) — a VAPID-signed subscription stored in the push_subscriptions
//    table, sent to by the send-daily-reminders/send-clinical-reminders/
//    send-push Edge Functions (see supabase/functions/_shared/webPush.ts).
//    This is the piece that used to be missing entirely: it wakes a
//    fully-closed app or a locked phone, because the browser's push
//    service (not this page) receives it and hands it to the service
//    worker (public/sw.js's 'push' handler), which is running independent
//    of any open tab.
import { supabase } from './supabase'

/** Official Minadent app logo assets shown on every OS / mobile push notification. */
export const NOTIFICATION_LOGO_ICON = '/icon-192.png'
export const NOTIFICATION_LOGO_BADGE = '/badge-96.png'

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied'
  if (Notification.permission === 'granted' || Notification.permission === 'denied') return Notification.permission
  return Notification.requestPermission()
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!('Notification' in window)) return 'unsupported'
  return Notification.permission
}

export async function showReminderNotification(
  title: string,
  body: string,
  tag: string,
  url: string = '/#/reminders'
) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    body,
    tag,
    icon: NOTIFICATION_LOGO_ICON,
    badge: NOTIFICATION_LOGO_BADGE,
    dir: 'rtl',
    lang: 'fa',
    renotify: true,
    vibrate: [180, 70, 180],
    data: { url },
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready
      await reg.showNotification(title, options)
    } else {
      new Notification(title, options)
    }
  } catch {
    /* notification failed silently — non-critical */
  }
}

/** Clears the Home Screen PWA unread badge when the user opens or returns to the app. */
export function clearAppNotificationBadge(): void {
  try {
    const nav = navigator as Navigator & { clearAppBadge?: () => Promise<void> }
    if (typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge().catch(() => {})
    }
  } catch {
    /* badge API unsupported */
  }
}

import { clinicLocalDate } from './clinicDate'

const NOTIFIED_KEY = 'minadent-notified-reminder-ids'

function getNotifiedIds(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '[]'))
  } catch {
    return new Set()
  }
}
function saveNotifiedIds(ids: Set<string>) {
  // Keep the set from growing forever — only the most recent 200 IDs matter.
  localStorage.setItem(NOTIFIED_KEY, JSON.stringify(Array.from(ids).slice(-200)))
}

/** Fires a real notification for any reminder id not already notified
 * today, then marks it notified so re-opening the app doesn't spam
 * the same alert repeatedly. */
export function notifyOnceForReminder(id: string, title: string, body: string) {
  const notified = getNotifiedIds()
  const key = `${id}:${clinicLocalDate()}`
  if (notified.has(key)) return
  showReminderNotification(title, body, id)
  notified.add(key)
  saveNotifiedIds(notified)
}

// ── Real Web Push (works while the app/browser is fully closed) ──────────

// Public by design — a VAPID public key is meant to travel with the
// client, unlike the private key (an Edge Function secret; see
// supabase/functions/_shared/webPush.ts). Overridable via env for anyone
// forking this project with their own key pair.
const VAPID_PUBLIC_KEY =
  import.meta.env.VITE_VAPID_PUBLIC_KEY ||
  'BHv6bZPB_IxaVj5ljXwcgCyWFrg8UYxTuDXZT31D9rXbnIH5jQ8kqg0r2bdopZgewaXoVomoVmxcg00YlCwy39o'

function urlBase64ToUint8Array(base64String: string): BufferSource {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i++) outputArray[i] = rawData.charCodeAt(i)
  return outputArray.buffer
}

export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** True on an iPhone/iPad, regardless of whether Push is actually usable —
 * used to decide whether to show iOS-specific guidance when isPushSupported()
 * is false, instead of just hiding the push section with no explanation. */
export function isIOSDevice(): boolean {
  const ua = navigator.userAgent || ''
  const isAppleTouch =
    /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS 13+ reports as "MacIntel" in the UA but has touch support,
    // unlike a real Mac.
    (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
  return isAppleTouch
}

/** True when the app is running installed (added to Home Screen), as
 * opposed to a normal browser tab — Web Push on iOS Safari only works from
 * the installed, standalone PWA. */
export function isStandalonePWA(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // iOS Safari's legacy standalone flag (not covered by the media query
    // on older iOS versions).
    navigator.standalone === true
  )
}

/** Why isPushSupported() is false on this iOS device, so the UI can explain
 * it instead of silently hiding the toggle (see docs/PUSH-NOTIFICATIONS.md).
 * Returns null when push is supported or the device isn't iOS. */
export function getIOSPushUnavailableReason(): 'needs_home_screen' | 'needs_ios_update' | null {
  if (!isIOSDevice() || isPushSupported()) return null
  // On iOS 16.4+, PushManager only exists inside the installed standalone
  // PWA — a plain Safari tab lacks it even though the OS supports it.
  if (!isStandalonePWA()) return 'needs_home_screen'
  // Standalone already, but still unsupported — the OS itself predates
  // 16.4's Web Push API.
  return 'needs_ios_update'
}

/** Current subscription for this device, or null if not subscribed. */
export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null
  try {
    const reg = await navigator.serviceWorker.ready
    return await reg.pushManager.getSubscription()
  } catch {
    return null
  }
}

/**
 * Registers Android/Chrome Background Sync & Periodic Background Sync tags
 * when supported by the browser so the Service Worker stays alive in the
 * background. On iOS Safari PWA, server-delivered VAPID Web Push handles
 * closed-app wakeups instead.
 */
export async function registerBackgroundSyncCapabilities(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  try {
    const reg = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> }
      periodicSync?: { register: (tag: string, options: { minInterval: number }) => Promise<void> }
    }
    if (reg.sync && typeof reg.sync.register === 'function') {
      await reg.sync.register('minadent-sync').catch(() => {})
    }
    if (reg.periodicSync && typeof reg.periodicSync.register === 'function') {
      await reg.periodicSync
        .register('minadent-reminders-sync', { minInterval: 15 * 60 * 1000 })
        .catch(() => {})
    }
  } catch {
    /* unsupported in this browser — Web Push remains active */
  }
}

/** Opts this device in to real push: requests notification permission,
 * subscribes via the browser's push service, and stores the subscription
 * server-side so send-daily-reminders/send-clinical-reminders/send-push
 * can deliver to it even when this app is closed. Requires a signed-in
 * user — subscriptions are owned per-user (see migration 047). */
export async function subscribeToPush(): Promise<{ ok: boolean; error?: string }> {
  if (!isPushSupported()) return { ok: false, error: 'مرورگر شما از اعلان‌های Push پشتیبانی نمی‌کند' }

  const permission = await requestNotificationPermission()
  if (permission !== 'granted') return { ok: false, error: 'اجازه‌ی نمایش اعلان داده نشد' }

  try {
    const { data: userData } = await supabase.auth.getUser()
    const userId = userData?.user?.id
    if (!userId) return { ok: false, error: 'برای فعال‌سازی اعلان‌ها ابتدا وارد شوید' }

    const reg = await navigator.serviceWorker.ready
    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      })
    }

    const json = sub.toJSON()
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId,
        endpoint: sub.endpoint,
        p256dh: json.keys?.p256dh ?? '',
        auth_key: json.keys?.auth ?? '',
        user_agent: navigator.userAgent,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    )
    if (error) throw error

    void registerBackgroundSyncCapabilities()
    return { ok: true }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'ثبت اعلان‌های Push ناموفق بود' }
  }
}

/**
 * Silent keep-alive for phones/browsers where the user has ALREADY granted
 * notification permission: renews any rotated/expired PushSubscription and
 * refreshes `last_seen_at` in Supabase so live notifications never silently die.
 * Never prompts for permission if the user has not opted in.
 */
export async function ensureLivePushSubscription(): Promise<{ active: boolean }> {
  if (!isPushSupported() || Notification.permission !== 'granted') {
    return { active: false }
  }
  try {
    const { data: userData } = await supabase.auth.getUser()
    const userId = userData?.user?.id
    if (!userId) return { active: false }

    const reg = await navigator.serviceWorker.ready
    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      })
    }
    const json = sub.toJSON()
    if (!sub.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return { active: false }
    }
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId,
        endpoint: sub.endpoint,
        p256dh: json.keys.p256dh,
        auth_key: json.keys.auth,
        user_agent: navigator.userAgent,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    )
    if (!error) void registerBackgroundSyncCapabilities()
    return { active: !error }
  } catch {
    return { active: false }
  }
}

/** Listens for service-worker PUSH_SUBSCRIPTION_CHANGED broadcasts and re-syncs
 * the rotated endpoint to Supabase immediately. Returns an unsubscribe cleanup. */
export function attachPushSubscriptionChangeListener(): () => void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return () => {}
  }
  const onMessage = (event: MessageEvent) => {
    if (event.data?.type === 'PUSH_SUBSCRIPTION_CHANGED') {
      void ensureLivePushSubscription()
    }
  }
  navigator.serviceWorker.addEventListener('message', onMessage)
  return () => navigator.serviceWorker.removeEventListener('message', onMessage)
}

/** Opts this device out: unsubscribes from the browser's push service and
 * removes the stored subscription so the server stops sending to it. */
export async function unsubscribeFromPush(): Promise<{ ok: boolean; error?: string }> {
  if (!isPushSupported()) return { ok: true }
  try {
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    if (sub) {
      const endpoint = sub.endpoint
      await sub.unsubscribe()
      await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
    }
    return { ok: true }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'خطا در غیرفعال‌سازی اعلان‌ها' }
  }
}

// ── Admin device management (owner/manager only, see migration 049) ──────

export interface ClinicPushSubscription {
  id: string
  user_id: string
  owner_name: string | null
  endpoint: string
  user_agent: string | null
  created_at: string
  last_seen_at: string
  /** Set when this row's endpoint matches the current device's own push
   * subscription, so the UI can flag "این دستگاه". */
  is_current_device?: boolean
}

/** Every push subscription registered for this clinic — used by the
 * owner/manager device-management screen (RLS migration 049 restricts the
 * underlying admin SELECT policy to those two roles; any other caller
 * simply gets their own row back, matching the owner policy from 047). */
export async function listClinicPushSubscriptions(): Promise<ClinicPushSubscription[]> {
  const { data: subs, error } = await supabase
    .from('push_subscriptions')
    .select('id, user_id, endpoint, user_agent, created_at, last_seen_at')
    .order('last_seen_at', { ascending: false })
  if (error) throw error
  if (!subs || subs.length === 0) return []

  const userIds = Array.from(new Set(subs.map((s) => s.user_id)))
  const { data: users } = await supabase.from('users').select('id, full_name').in('id', userIds)
  const nameById = new Map((users || []).map((u: any) => [u.id, u.full_name as string | null]))

  const currentEndpoint = (await getExistingPushSubscription())?.endpoint

  return subs.map((s) => ({
    ...s,
    owner_name: nameById.get(s.user_id) ?? null,
    is_current_device: !!currentEndpoint && currentEndpoint === s.endpoint,
  }))
}

/** Revokes any listed device's push subscription remotely — used when
 * staff lost a phone, left the clinic, or an admin is auditing which
 * devices receive clinic push alerts. Unlike unsubscribeFromPush (which
 * only ever touches the calling browser's own subscription), this can
 * remove someone else's row; RLS migration 049 is what actually enforces
 * that only owner/manager may do so. There is no way to unsubscribe the
 * *other* device's service worker remotely — deleting the row is what
 * stops server-side delivery, which is the whole effect that matters. */
export async function adminRevokePushSubscription(id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const { error } = await supabase.from('push_subscriptions').delete().eq('id', id)
    if (error) throw error
    return { ok: true }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'حذف دستگاه ناموفق بود' }
  }
}
