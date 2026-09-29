// _shared/webPush.ts
//
// Real Web Push delivery (VAPID-signed), used by the reminder cron
// functions (send-daily-reminders, send-clinical-reminders) and by
// send-push for on-demand sends. This is the piece notifications.ts on
// the client could never provide on its own: a subscription stored here
// lets a server process wake a fully-closed app / locked phone, not just
// a foreground tab.
//
// VAPID keys are Edge Function secrets (WEB_PUSH_VAPID_PUBLIC_KEY,
// WEB_PUSH_VAPID_PRIVATE_KEY, WEB_PUSH_VAPID_SUBJECT), never committed to
// source — the public key is also exposed to the client build (it is
// meant to be public; see src/lib/notifications.ts).
import webpush from 'npm:web-push@3.6.7'

export interface PushSubscriptionRow {
  id: string
  endpoint: string
  p256dh: string
  auth_key: string
}

export interface PushPayload {
  title: string
  body: string
  url?: string
  tag?: string
}

let vapidConfigured = false

function ensureVapid(): boolean {
  if (vapidConfigured) return true
  const publicKey = Deno.env.get('WEB_PUSH_VAPID_PUBLIC_KEY') ?? ''
  const privateKey = Deno.env.get('WEB_PUSH_VAPID_PRIVATE_KEY') ?? ''
  const subject = Deno.env.get('WEB_PUSH_VAPID_SUBJECT') ?? 'mailto:support@minadent.local'
  if (!publicKey || !privateKey) {
    console.error('[webPush] WEB_PUSH_VAPID_PUBLIC_KEY / WEB_PUSH_VAPID_PRIVATE_KEY not configured')
    return false
  }
  webpush.setVapidDetails(subject, publicKey, privateKey)
  vapidConfigured = true
  return true
}

/** Sends one push notification to one subscription. Returns whether it
 * succeeded, and whether the subscription is dead (410/404 — the browser
 * unsubscribed it, e.g. after uninstall) so the caller can clean it up. */
export async function sendPushToSubscription(
  sub: PushSubscriptionRow,
  payload: PushPayload,
): Promise<{ success: boolean; expired: boolean; error?: string }> {
  if (!ensureVapid()) return { success: false, expired: false, error: 'VAPID not configured' }
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth_key },
      },
      JSON.stringify(payload),
    )
    return { success: true, expired: false }
  } catch (err: any) {
    const status = err?.statusCode
    const expired = status === 404 || status === 410
    return { success: false, expired, error: err?.message ?? String(err) }
  }
}

/** Sends a push to every subscription registered for the clinic, using a
 * service-role Supabase client (bypasses RLS by design — this runs
 * server-side, never with a caller-supplied token). Prunes subscriptions
 * the push service reports as gone. */
export async function sendPushToClinic(
  supabase: { from: (table: string) => any },
  clinicId: string,
  payload: PushPayload,
  // When set, only sends to this one user's subscriptions — used by the
  // "send test push to my device" button (see send-push/index.ts) so a
  // staff member verifying delivery on their own phone doesn't also spam
  // every other registered device in the clinic.
  onlyUserId?: string,
): Promise<{ sent: number; failed: number; pruned: number }> {
  // Sent with the service role, so RLS's has_module_permission('/reminders')
  // check does not apply here — re-check it explicitly per subscription so
  // a device stays a valid recipient only while its owner is still an
  // active staff member with reminders access. Without this, a deactivated
  // account or one whose role lost reminders access would keep receiving
  // patient/clinical detail on a device it registered while still allowed.
  //
  // push_subscriptions.user_id and public.users.id both reference
  // auth.users(id) independently — there is no direct FK between them, so
  // PostgREST cannot embed `users:user_id (...)` in one request (it would
  // error, and a caller that swallows the error would silently send to
  // nobody). Fetch subscriptions and staff rows separately and join in code.
  let subsQuery = supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth_key, user_id')
    .eq('clinic_id', clinicId)
  if (onlyUserId) subsQuery = subsQuery.eq('user_id', onlyUserId)
  const { data: subs, error: subsError } = await subsQuery

  if (subsError) {
    console.error('[webPush] failed to load push_subscriptions:', subsError)
    return { sent: 0, failed: 0, pruned: 0 }
  }
  if (!subs || subs.length === 0) return { sent: 0, failed: 0, pruned: 0 }

  const userIds = Array.from(new Set((subs as any[]).map((s) => s.user_id).filter(Boolean)))
  const { data: staffUsers, error: usersError } = await supabase
    .from('users')
    .select('id, is_active, role')
    .in('id', userIds)

  if (usersError) {
    console.error('[webPush] failed to load staff users for push eligibility:', usersError)
    return { sent: 0, failed: 0, pruned: 0 }
  }

  const userById = new Map(((staffUsers as any[]) ?? []).map((u) => [u.id, u]))

  const { data: perms } = await supabase
    .from('role_permissions')
    .select('role_key, allowed')
    .eq('clinic_id', clinicId)
    .eq('module_path', '/reminders')
  const allowedRoles = new Set(
    ((perms as any[]) ?? []).filter((p) => p.allowed).map((p) => p.role_key),
  )

  const eligible = (subs as any[]).filter((s) => {
    const u = userById.get(s.user_id)
    if (!u || u.is_active === false) return false
    // Owner is never restrictable (mirrors has_module_permission's own rule).
    return u.role === 'owner' || allowedRoles.has(u.role)
  })
  if (eligible.length === 0) return { sent: 0, failed: 0, pruned: 0 }

  let sent = 0, failed = 0, pruned = 0
  const deadIds: string[] = []

  for (const sub of eligible as PushSubscriptionRow[]) {
    const result = await sendPushToSubscription(sub, payload)
    if (result.success) {
      sent++
    } else {
      failed++
      if (result.expired) deadIds.push(sub.id)
      else console.error(`[webPush] send failed for subscription ${sub.id}:`, result.error)
    }
  }

  if (deadIds.length > 0) {
    await supabase.from('push_subscriptions').delete().in('id', deadIds)
    pruned = deadIds.length
  }

  return { sent, failed, pruned }
}
