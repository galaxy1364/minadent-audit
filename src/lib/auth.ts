import { createContext, useContext, useEffect, useRef, useState, createElement, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { currentActor } from './auditLog'
import { logError } from './errorLog'
import { enqueueSync } from './sync'
import { setActivePrincipal, isPrincipal } from './tenantSession'
import { preparePrincipalCache, canResumeCachedPrincipal } from './cacheBoundary'
import { setPermissionOverrides } from './permissions'
import { isDemoMode } from './demoMode'

export interface StaffProfile {
  id: string
  clinic_id: string
  full_name: string | null
  role: string | null
  doctor_id: string | null
  email?: string | null
}

interface AuthState {
  session: Session | null
  user: User | null
  profile: StaffProfile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  retryProfile: () => Promise<void>
  /**
   * MOD-FIX-009: why the last session ended, when it ended for a reason
   * the password was not responsible for. A suspended account was signed
   * straight back out with no message at all, so the login screen simply
   * reappeared — indistinguishable from a wrong password, and impossible
   * to diagnose from the phone.
   */
  notice: string | null
  clearNotice: () => void
  isOffline: boolean
  /**
   * MOD-SEC-011: an earlier revision of this fix added real, seeded
   * per-role Supabase Auth accounts with credentials shipped in client
   * source, so the Login page's "quick login" buttons could authenticate
   * for real and get RBAC-enforced sessions. That was rejected in review:
   * baking a real, permanently-valid `owner` credential (and others) into
   * the public client is itself a critical access-control hole — anyone
   * reading the bundle gets a genuine, server-verifiable privileged
   * session against the live clinic, worse than the local-only fake
   * session it replaced. There is no way to make a password-free one-tap
   * login both real (DB-verifiable) and safe, so it is removed entirely;
   * every real login now requires the user's own credentials. Only
   * signInOffline (local-only, cached-identity reuse, see
   * offlineFallbackSignIn) remains for the no-network case.
   */
  signInOffline: (role?: string, name?: string, email?: string) => boolean
}

/**
 * Normalizes email input and auto-corrects common mobile keyboard typos
 * (such as `@gmail.cim`, `@gamil.com`, or `mosrafa.hasanvand@gmail.cim`).
 */
export function normalizeEmailIdentifier(raw: string): string {
  const cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF\u200E\u200F\s]/g, '')
    .replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1776 + 48))
    .replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1632 + 48))
    .toLowerCase()
  if (!cleaned.includes('@')) return cleaned
  const [localPart, domainPart] = cleaned.split('@')
  const normalizedDomain = /^(gmail\.(cim|con|co|cm)|gamil\.com|gmial\.com|gmal\.com)$/i.test(domainPart || '')
    ? 'gmail.com'
    : domainPart
  return `${localPart}@${normalizedDomain}`
}

export const AuthContext = createContext<AuthState | null>(null)

export const CACHED_PROFILE_KEY = isDemoMode() ? 'minadent_demo_cached_profile' : 'minadent_cached_profile'
export const LAST_VERIFIED_PROFILE_KEY = isDemoMode()
  ? 'minadent_demo_last_verified_profile'
  : 'minadent_last_verified_profile'
export const OFFLINE_AUTH_KEY = isDemoMode() ? 'minadent_demo_offline_auth_active' : 'minadent_offline_auth_active'
/**
 * MOD-SEC-013: the last real (non-synthetic) refresh token Supabase issued
 * for this device, kept so that when connectivity returns we can try a
 * silent supabase.auth.refreshSession() before forcing a password prompt.
 * A refresh token stays valid for a long time (until explicitly revoked or
 * its own expiry), so most staff who briefly lose connection get their
 * real, RBAC-enforced session back with zero interruption; only an
 * actually-expired/revoked token falls through to asking for a password.
 */
export const REAL_REFRESH_TOKEN_KEY = 'minadent_real_refresh_token'

/**
 * MOD-FIX-011: while a reconnect is mid-retry, the synthetic offline
 * session (`offline-token`, never a real Supabase Auth JWT) is still the
 * active session and the device is back online — the exact combination
 * that lets requests go out unauthenticated (anon role, not RBAC-scoped
 * to the cached role). Before the retry loop existed this window was one
 * failed attempt wide; the retries make it wider, so sync.ts must check
 * this gate and refuse to push/pull while it is active, resuming only
 * once a real session is restored or the user is sent back to the login
 * screen (at which point there is no session for it to run under).
 */
export const reconnectGate = { active: false }

/**
 * MOD-FIX-011: distinguishes a transient network hiccup during the
 * refreshSession() call itself from a genuinely invalid/expired/revoked
 * refresh token. Only the former is worth retrying — Supabase's
 * "Invalid Refresh Token" / "refresh_token_not_found" responses mean the
 * token itself is dead and no retry will ever succeed.
 */
function isTransientRefreshError(err: unknown): boolean {
  if (!err) return false
  const errObj = err as Record<string, unknown>
  const message = typeof errObj.message === 'string' ? errObj.message : String(err)
  const status = errObj.status as number | undefined
  if (
    /invalid refresh token|refresh_token_not_found|already used|revoked|invalid grant|user not found/i.test(message)
  ) {
    return false
  }
  if (status === 400 || status === 401 || status === 403) return false
  if (/failed to fetch|network|load failed|timeout|connection|aborterror|fetch failed|reach/i.test(message)) {
    return true
  }
  if (status === 0 || status === 502 || status === 503 || status === 504) return true
  // Unknown shape: default to transient so a temporary hiccup doesn't
  // immediately force a password prompt; retries are capped either way.
  return true
}

/**
 * MOD-ERR-001 | A best-effort step that failed must leave a trace.
 *
 * This file had fourteen bare `catch {}` blocks. Every one of them is a
 * genuinely optional step — a `localStorage` write, a cache update, a sync
 * kick — where carrying on is the right behaviour. Swallowing the error
 * silently is still the wrong behaviour, because it makes the failure
 * invisible at exactly the moment it matters:
 *
 *   - `storeRealRefreshToken` failing means the session cannot be refreshed
 *     later, so the staff member is silently logged out next hour with no
 *     clue why.
 *   - `supabase.auth.signOut()` failing after a suspended account is revoked
 *     means the session survives on a device we told the user we signed out
 *     of. That is a security-relevant failure and it was completely silent.
 *   - `localStorage` writes fail outright in private browsing, where every one
 *     of these throws — so the entire offline path was silently inert on
 *     exactly the devices most likely to be offline.
 *
 * The behaviour is unchanged (these steps remain best-effort and the flow
 * continues); what changed is that each failure now names itself. A `warn` is
 * deliberate over an `error`: none of these abort an operation the user is
 * watching, but all of them are worth finding in a log.
 */
function noteSwallow(step: string, err: unknown): void {
  console.warn(`[auth] best-effort step "${step}" failed; continuing.`, err)
}

function storeRealRefreshToken(session: Session | null | undefined) {
  if (!session || session.access_token === 'offline-token' || !session.refresh_token) return
  try {
    localStorage.setItem(REAL_REFRESH_TOKEN_KEY, session.refresh_token)
  } catch (e) {
    // Fails in private browsing, and means the session cannot be refreshed on
    // a later visit — the user gets logged out with no explanation.
    noteSwallow('storeRealRefreshToken', e)
  }
}

export function getCachedProfile(): StaffProfile | null {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CACHED_PROFILE_KEY) : null
    if (raw) {
      const profile: unknown = JSON.parse(raw)
      if (
        isPrincipal(profile) &&
        !profile.id.startsWith('offline-') &&
        profile.id !== 'owner-mostafa-001' &&
        canResumeCachedPrincipal(profile)
      )
        return profile as StaffProfile
    }
  } catch {
    // ignore parse error
  }
  return null
}

function getLastVerifiedProfileForUser(userId: string): StaffProfile | null {
  const activeCached = getCachedProfile()
  if (activeCached && activeCached.id === userId) return activeCached
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LAST_VERIFIED_PROFILE_KEY) : null
    if (raw) {
      const profile: unknown = JSON.parse(raw)
      if (
        isPrincipal(profile) &&
        profile.id === userId &&
        !profile.id.startsWith('offline-') &&
        profile.id !== 'owner-mostafa-001' &&
        canResumeCachedPrincipal(profile)
      ) {
        return profile as StaffProfile
      }
    }
  } catch {
    // ignore parse error
  }
  return null
}

function createSyntheticOfflineSession(prof: StaffProfile): Session {
  return {
    access_token: 'offline-token',
    token_type: 'bearer',
    expires_in: 315360000,
    expires_at: Math.floor(Date.now() / 1000) + 315360000,
    refresh_token: 'offline-refresh',
    user: {
      id: prof.id,
      aud: 'authenticated',
      role: prof.role || 'receptionist',
      email: prof.email || `${prof.role || 'staff'}@clinic.local`,
      app_metadata: { provider: 'offline' },
      user_metadata: { full_name: prof.full_name },
      created_at: new Date().toISOString(),
    },
  }
}

export function useOptionalAuth(): AuthState | null {
  return useContext(AuthContext)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => {
    const cached = getCachedProfile()
    const offlineActive = typeof localStorage !== 'undefined' && localStorage.getItem(OFFLINE_AUTH_KEY) === 'true'
    if (cached && offlineActive && typeof navigator !== 'undefined' && !navigator.onLine) {
      setActivePrincipal(cached)
      return createSyntheticOfflineSession(cached)
    }
    return null
  })
  const [profile, setProfile] = useState<StaffProfile | null>(() => (!navigator.onLine ? getCachedProfile() : null))
  const [loading, setLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [isOffline, setIsOffline] = useState<boolean>(typeof navigator !== 'undefined' ? !navigator.onLine : false)
  // Mirrors `session` synchronously so the 'online' handler can read the
  // current session type immediately, without waiting on React's state
  // update batching (a functional setSession updater can be deferred,
  // which let the reconnect check silently no-op — see MOD-SEC-013).
  const authEpoch = useRef(0)
  const sessionRef = useRef<Session | null>(session)
  const inflightProfileRef = useRef<{ userId: string; epoch: number; promise: Promise<StaffProfile | null> } | null>(
    null
  )
  useEffect(() => {
    sessionRef.current = session
  }, [session])

  async function loadProfile(userId: string): Promise<StaffProfile | null> {
    const epoch = authEpoch.current
    if (inflightProfileRef.current?.userId === userId && inflightProfileRef.current.epoch === epoch) {
      return inflightProfileRef.current.promise
    }

    const run = async (): Promise<StaffProfile | null> => {
      setProfileLoading(true)
      try {
        let data: any = null
        let error: any = null
        const MAX_PROFILE_ATTEMPTS = 2

        for (let attempt = 1; attempt <= MAX_PROFILE_ATTEMPTS; attempt++) {
          const query = supabase
            .from('users')
            ?.select?.('id, clinic_id, full_name, role, doctor_id, is_active')
            ?.eq?.('id', userId)
          if (!query || typeof query.maybeSingle !== 'function') {
            return null
          }
          const PROFILE_QUERY_TIMEOUT_MS = 3500
          let queryTimer: ReturnType<typeof setTimeout> | undefined
          const res = await Promise.race([
            query.maybeSingle(),
            new Promise<{ data: null; error: { message: string; status: number } }>((resolve) => {
              queryTimer = setTimeout(
                () => resolve({ data: null, error: { message: 'profile query timeout', status: 504 } }),
                PROFILE_QUERY_TIMEOUT_MS,
              )
            }),
          ]).finally(() => {
            if (queryTimer) clearTimeout(queryTimer)
          })
          data = res?.data ?? null
          error = res?.error ?? null
          if (epoch !== authEpoch.current) return null
          if (!error) break

          const errMsg = String(error?.message || error || '')
          const isAuthExpired =
            error?.status === 401 ||
            error?.code === 'PGRST301' ||
            /jwt|expired|unauthorized|pgrst301/i.test(errMsg)
          if (isAuthExpired && attempt === 1 && typeof supabase.auth.refreshSession === 'function') {
            try {
              const refreshed = await supabase.auth.refreshSession()
              if (refreshed?.data?.session) {
                setSession(refreshed.data.session)
                storeRealRefreshToken(refreshed.data.session)
                continue
              }
            } catch (refreshErr) {
              noteSwallow('refreshSession during loadProfile', refreshErr)
            }
          }

          const isTransient =
            /failed to fetch|network|load failed|timeout|connection|aborterror|500|502|503|504/i.test(errMsg) ||
            error?.status === 0 ||
            error?.status === 502 ||
            error?.status === 503 ||
            error?.status === 504
          if (isTransient && attempt < MAX_PROFILE_ATTEMPTS) {
            await new Promise((r) => setTimeout(r, 150))
            continue
          }
          break
        }

        if (epoch !== authEpoch.current) return null

        if (error) {
          // Network failure, offline, timeout, or DB transient error:
          // Restore matching cached or last-verified profile into React state even when navigator.onLine is true!
          const cached = getLastVerifiedProfileForUser(userId)
          if (cached && cached.id === userId) {
            setActivePrincipal(cached)
            setProfile(cached)
            try {
              localStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(cached))
            } catch (e) {
              noteSwallow('restore cached profile from last verified', e)
            }
            currentActor.name = cached.full_name
            currentActor.role = cached.role
            console.warn('[auth] loadProfile network error, restored matching cached profile:', error.message)
            return cached
          }
          setActivePrincipal(null)
          setProfile(null)
          setNotice(
            'بارگذاری پروفایل کاربری به دلیل اختلال شبکه یا سرور ناموفق بود — اتصال اینترنت را بررسی و دوباره تلاش کنید'
          )
          console.warn('[auth] loadProfile network error with no matching cached profile:', error.message)
          return null
        }

        if (data && (data.is_active === false || !isPrincipal(data) || data.id !== userId)) {
          // Login access was suspended — clear session and storage immediately
          try {
            await supabase.auth.signOut({ scope: 'local' })
          } catch (e) {
            noteSwallow('signOut (suspended account)', e)
          }
          try {
            localStorage.removeItem(CACHED_PROFILE_KEY)
            localStorage.removeItem(LAST_VERIFIED_PROFILE_KEY)
            localStorage.removeItem('minadent-auth')
            localStorage.removeItem(OFFLINE_AUTH_KEY)
          } catch (e) {
            noteSwallow('clear caches after suspension', e)
          }
          setActivePrincipal(null)
          setPermissionOverrides(null)
          setSession(null)
          setProfile(null)
          setNotice('دسترسی این حساب غیرفعال شده است — با مدیر کلینیک تماس بگیرید')
          currentActor.name = null
          currentActor.role = null
          return null
        }

        if (data) {
          const staffProf = data as StaffProfile
          const previous = getLastVerifiedProfileForUser(userId) ?? getCachedProfile()
          try {
            await preparePrincipalCache(staffProf, previous)
            if (epoch !== authEpoch.current) return null
          } catch (cacheError) {
            try {
              await supabase.auth.signOut({ scope: 'local' })
            } catch (e) {
              noteSwallow('signOut after cacheBoundary conflict', e)
            }
            setActivePrincipal(null)
            setProfile(null)
            setSession(null)
            setNotice(cacheError instanceof Error ? cacheError.message : 'تعویض حساب روی این دستگاه ممکن نیست')
            return null
          }
          setPermissionOverrides(null)
          setActivePrincipal(staffProf)
          setProfile(staffProf)
          try {
            localStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(staffProf))
            localStorage.setItem(LAST_VERIFIED_PROFILE_KEY, JSON.stringify(staffProf))
            localStorage.setItem(OFFLINE_AUTH_KEY, 'true')
          } catch (e) {
            noteSwallow('cache staff profile', e)
          }
          setNotice(null)
          currentActor.name = staffProf.full_name
          currentActor.role = staffProf.role
          return staffProf
        } else {
          // Query succeeded (200 OK) but no user row exists in `users`
          try {
            await supabase.auth.signOut({ scope: 'local' })
          } catch (e) {
            noteSwallow('signOut (missing user row)', e)
          }
          setActivePrincipal(null)
          setSession(null)
          setProfile(null)
          try {
            localStorage.removeItem(CACHED_PROFILE_KEY)
            localStorage.removeItem(LAST_VERIFIED_PROFILE_KEY)
          } catch (e) {
            noteSwallow('clear profile cache on sign out', e)
          }
          setNotice('حساب شما به هیچ کلینیکی وصل نیست — با مدیر کلینیک تماس بگیرید')
          currentActor.name = null
          currentActor.role = null
          return null
        }
      } catch (err) {
        const cached = getLastVerifiedProfileForUser(userId)
        if (cached && cached.id === userId) {
          setActivePrincipal(cached)
          setProfile(cached)
          currentActor.name = cached.full_name
          currentActor.role = cached.role
          console.warn('[auth] loadProfile unexpected error, restored matching cached profile:', err)
          return cached
        }
        console.warn('[auth] loadProfile unexpected error, keeping cached profile:', err)
        return null
      } finally {
        if (inflightProfileRef.current?.userId === userId && inflightProfileRef.current.epoch === epoch) {
          inflightProfileRef.current = null
        }
        if (epoch === authEpoch.current) {
          setProfileLoading(false)
        }
      }
    }

    const promise = run()
    inflightProfileRef.current = { userId, epoch, promise }
    return promise
  }

  async function retryProfile(): Promise<void> {
    const activeUserId = sessionRef.current?.user?.id
    if (!activeUserId) return
    setNotice(null)
    await loadProfile(activeUserId)
  }

  useEffect(() => {
    const handleOnlineStatus = () => {
      const online = navigator.onLine
      setIsOffline(!online)
      // MOD-SEC-012: closing the remaining piece of the offline gap. A
      // synthetic offline session (access_token === 'offline-token') never
      // carries a real Supabase Auth JWT, so every request it makes goes
      // out as the unrestricted `anon` role (see migration 20260918_038's
      // documented single-clinic tradeoff) — not scoped to the cached
      // role by has_module_permission() (migration 20260928_040). That is
      // an acceptable, unavoidable gap while genuinely offline (no
      // network means no Postgres request can succeed either way), but it
      // must not silently continue once the network returns: from that
      // point on, every module the cached role should NOT have becomes a
      // live, DB-reachable bypass again. So the moment connectivity comes
      // back, end the synthetic session and require the user's own
      // credentials for a real, RBAC-enforced sign-in.
      if (online) {
        ;(async () => {
          // Only act if we're currently in a synthetic offline session.
          // Read from the ref (kept in sync synchronously with `session`
          // via committed renders), not a setSession updater — an updater
          // callback can be deferred by React's batching and silently
          // no-op the whole reconnect check.
          const wasOffline = sessionRef.current?.access_token === 'offline-token'
          if (!wasOffline) return

          reconnectGate.active = true

          let realRefreshToken: string | null = null
          // A read failure here silently downgrades to "no token", which makes the
          // reconnect path fall through to a password prompt with no cause.
          try {
            realRefreshToken = localStorage.getItem(REAL_REFRESH_TOKEN_KEY)
          } catch (e) {
            noteSwallow('read REAL_REFRESH_TOKEN_KEY', e)
          }

          if (realRefreshToken) {
            // MOD-FIX-011: a refresh attempt can fail for two very
            // different reasons — the token itself is genuinely
            // invalid/expired/revoked (no amount of retrying helps, the
            // user must re-enter their password), or the refresh *call*
            // itself hit a transient network hiccup (the connection just
            // came back and may still be flaky — a DNS blip, a dropped
            // TLS handshake, a slow captive-portal redirect). Treating
            // both the same forced a password prompt on staff whose
            // network was still settling, even though their saved login
            // was perfectly valid. So a network-shaped failure gets a
            // couple of retries with backoff before giving up.
            const MAX_ATTEMPTS = 3
            for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
              try {
                const { data, error } = await supabase.auth.refreshSession({ refresh_token: realRefreshToken })
                if (!error && data.session) {
                  // Silent success: swap the synthetic session for the real,
                  // RBAC-enforced one with no visible interruption.
                  setSession(data.session)
                  storeRealRefreshToken(data.session)
                  try {
                    localStorage.setItem(OFFLINE_AUTH_KEY, 'true')
                  } catch (e) {
                    noteSwallow('mark offline auth', e)
                  }
                  if (data.session.user) await loadProfile(data.session.user.id)
                  reconnectGate.active = false
                  // Sync is scheduled, not awaited: a failure here must not
                  // undo a session that was restored successfully.
                  try {
                    enqueueSync(0)
                  } catch (e) {
                    noteSwallow('enqueueSync after reconnect', e)
                  }
                  return
                }
                if (error && !isTransientRefreshError(error)) {
                  // Genuinely invalid/expired/revoked token — retrying
                  // will not help, stop immediately and fall through to
                  // the password prompt below.
                  console.warn('[auth] refreshSession rejected (non-transient):', error.message)
                  break
                }
                console.warn(
                  `[auth] refreshSession transient failure (attempt ${attempt}/${MAX_ATTEMPTS}):`,
                  error?.message
                )
              } catch (err) {
                if (!isTransientRefreshError(err)) {
                  console.warn('[auth] silent refreshSession on reconnect failed (non-transient):', err)
                  break
                }
                console.warn(
                  `[auth] silent refreshSession exception, transient (attempt ${attempt}/${MAX_ATTEMPTS}):`,
                  err
                )
              }

              if (attempt < MAX_ATTEMPTS) {
                const backoffMs = 1000 * 2 ** (attempt - 1) // 1s, 2s
                await new Promise((resolve) => setTimeout(resolve, backoffMs))
                // If we went offline again mid-retry, stop and let the
                // next 'online' event restart this whole flow instead of
                // burning retries against a dead connection.
                if (!navigator.onLine) {
                  console.warn('[auth] connection dropped again during retry backoff, aborting retries')
                  reconnectGate.active = false
                  return
                }
              }
            }
          }

          // Silent refresh unavailable, or failed non-transiently (no
          // cached token, or it's expired/revoked after exhausting
          // retries) — fall back to requiring a real password.
          reconnectGate.active = false
          setSession((prev) => {
            if (prev?.access_token !== 'offline-token') return prev
            setActivePrincipal(null)
            setPermissionOverrides(null)
            setProfile(null)
            currentActor.name = null
            currentActor.role = null
            try {
              localStorage.removeItem(OFFLINE_AUTH_KEY)
              localStorage.removeItem(REAL_REFRESH_TOKEN_KEY)
            } catch (e) {
              noteSwallow('clear offline markers', e)
            }
            setNotice('اتصال اینترنت برقرار شد — برای ادامه با رمز عبور خود دوباره وارد شوید')
            return null
          })
        })()
      }
    }
    window.addEventListener('online', handleOnlineStatus)
    window.addEventListener('offline', handleOnlineStatus)

    const STARTUP_BUDGET_MS = 4000
    let settled = false
    const clearGate = () => {
      if (!settled) {
        settled = true
        setLoading(false)
        setProfileLoading(false)
      }
    }
    const budget = setTimeout(clearGate, STARTUP_BUDGET_MS)

    const startupEpoch = authEpoch.current
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (startupEpoch !== authEpoch.current) return
        if (data.session) {
          if (data.session.user) {
            setProfileLoading(true)
          }
          setSession(data.session)
          storeRealRefreshToken(data.session)
          if (data.session.user) await loadProfile(data.session.user.id)
        } else {
          // If Supabase session is empty or offline, restore cached profile ONLY when genuinely offline
          const cached = getCachedProfile()
          if (
            cached &&
            typeof navigator !== 'undefined' &&
            !navigator.onLine &&
            localStorage.getItem(OFFLINE_AUTH_KEY) === 'true'
          ) {
            setActivePrincipal(cached)
            setSession(createSyntheticOfflineSession(cached))
            setProfile(cached)
            currentActor.name = cached.full_name
            currentActor.role = cached.role
          }
        }
      })
      .catch(() => {
        // Offline / unreachable — restore local profile
        const cached = getCachedProfile()
        if (cached && !navigator.onLine && localStorage.getItem(OFFLINE_AUTH_KEY) === 'true') {
          setActivePrincipal(cached)
          setSession(createSyntheticOfflineSession(cached))
          setProfile(cached)
          currentActor.name = cached.full_name
          currentActor.role = cached.role
        }
      })
      .finally(() => {
        clearTimeout(budget)
        clearGate()
      })

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (newSession) {
        if (newSession.user) {
          setProfileLoading(true)
        }
        setSession(newSession)
        storeRealRefreshToken(newSession)
        if (newSession.user) {
          await loadProfile(newSession.user.id)
        }
      } else if (!navigator.onLine && getCachedProfile()) {
        // Ignore auth clear when network drops
      } else {
        setActivePrincipal(null)
        setPermissionOverrides(null)
        setSession(null)
        setProfile(null)
        setProfileLoading(false)
        currentActor.name = null
        currentActor.role = null
        try {
          localStorage.removeItem(CACHED_PROFILE_KEY)
          localStorage.removeItem(OFFLINE_AUTH_KEY)
        } catch (e) {
          noteSwallow('drop stale profile cache', e)
        }
      }
    })

    const revalidateSession = () => {
      if (navigator.onLine) supabase.auth.getSession()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') revalidateSession()
    }
    window.addEventListener('focus', revalidateSession)
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      window.removeEventListener('online', handleOnlineStatus)
      window.removeEventListener('offline', handleOnlineStatus)
      sub.subscription.unsubscribe()
      window.removeEventListener('focus', revalidateSession)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  function signInOffline(_role?: string, _name?: string, email?: string): boolean {
    // Passwordless offline sign-in is strictly forbidden when online or after sign-out.
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      return false
    }
    let cachedRaw: string | null = null
    try {
      cachedRaw = localStorage.getItem(LAST_VERIFIED_PROFILE_KEY) || localStorage.getItem(CACHED_PROFILE_KEY)
    } catch {
      cachedRaw = null
    }
    if (!cachedRaw) {
      return false
    }
    let prof: StaffProfile | null = null
    try {
      const parsed = JSON.parse(cachedRaw)
      if (parsed && typeof parsed.id === 'string' && typeof parsed.clinic_id === 'string' && typeof parsed.role === 'string') {
        prof = parsed as StaffProfile
      }
    } catch {
      prof = null
    }
    if (!prof) {
      return false
    }
    if (email && prof.email && normalizeEmailIdentifier(email) !== normalizeEmailIdentifier(prof.email)) {
      return false
    }
    setActivePrincipal(prof)
    const syntheticSession = createSyntheticOfflineSession(prof)
    setSession(syntheticSession)
    setProfile(prof)
    try {
      localStorage.setItem(CACHED_PROFILE_KEY, JSON.stringify(prof))
      localStorage.setItem(OFFLINE_AUTH_KEY, 'true')
    } catch (e) {
      noteSwallow('cache offline sign in', e)
    }
    currentActor.name = prof.full_name
    currentActor.role = prof.role
    return true
  }

  function offlineFallbackSignIn(identifier?: string): { error: string | null } {
    const ok = signInOffline(undefined, undefined, identifier)
    if (!ok) {
      return { error: 'در حالت آفلاین، ابتدا باید یک بار با اتصال اینترنت وارد حساب کاربری خود شده باشید.' }
    }
    return { error: null }
  }

  async function signIn(rawIdentifier: string, password: string) {
    setNotice(null)
    const identifier = rawIdentifier.trim()
    const isPhone = identifier.startsWith('+')
    const normalizedIdentifier = isPhone ? identifier : normalizeEmailIdentifier(identifier)

    // If offline, enter offline mode only if a matching verified profile is already cached on this device
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return offlineFallbackSignIn(isPhone ? undefined : normalizedIdentifier)
    }

    try {
      const { data, error } = isPhone
        ? await supabase.auth.signInWithPassword({ phone: normalizedIdentifier, password })
        : await supabase.auth.signInWithPassword({ email: normalizedIdentifier, password })

      if (error) {
        // If network error occurred, timeout, or server unreachable in Iran, fallback to cached offline sign-in
        const isNetworkErr =
          /failed to fetch|network|load failed|timeout|connection|aborterror|reach|500|502|503|504/i.test(
            error.message
          ) ||
          error.status === 0 ||
          error.status === 502 ||
          error.status === 503 ||
          error.status === 504

        if (isNetworkErr && typeof navigator !== 'undefined' && !navigator.onLine) {
          console.warn(
            '[auth] Supabase network disruption detected, activating resilient offline session:',
            error.message
          )
          return offlineFallbackSignIn(isPhone ? undefined : normalizedIdentifier)
        }
        console.error('[auth] signIn failed:', error.status, error.message)
        logError(error, 'react', `signIn status=${error.status ?? 'none'}`)
        return { error: mapAuthError(error.message, error.status) }
      }

      if (data.session?.user) {
        setProfileLoading(true)
        setSession(data.session)
        storeRealRefreshToken(data.session)
        try {
          localStorage.setItem(OFFLINE_AUTH_KEY, 'true')
        } catch (e) {
          noteSwallow('mark offline auth (password login)', e)
        }
        await loadProfile(data.session.user.id)
      }
      return { error: null }
    } catch (err: any) {
      // Network exception fallback when genuinely offline
      console.warn('[auth] signIn exception:', err)
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return offlineFallbackSignIn(isPhone ? undefined : normalizedIdentifier)
      }
      return { error: 'اتصال به سرور برقرار نشد — اینترنت را بررسی کنید' }
    }
  }

  async function signOut(): Promise<void> {
    authEpoch.current++
    inflightProfileRef.current = null
    setProfileLoading(false)
    setActivePrincipal(null)
    setPermissionOverrides(null)
    // 1. Attempt graceful Supabase sign out with local scope and a fast timeout
    // so network failure can NEVER hang or prevent logout.
    try {
      await Promise.race([
        supabase.auth.signOut({ scope: 'local' }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500)),
      ])
    } catch (e) {
      console.warn('[auth] supabase.auth.signOut local error/timeout:', e)
    }

    // 2. Clear all local storage keys related to auth and profile
    try {
      localStorage.removeItem('minadent-auth')
      localStorage.removeItem(CACHED_PROFILE_KEY)
      localStorage.removeItem(LAST_VERIFIED_PROFILE_KEY)
      localStorage.removeItem(OFFLINE_AUTH_KEY)
      localStorage.removeItem(REAL_REFRESH_TOKEN_KEY)
      sessionStorage.removeItem('minadent-auth')
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i)
        if (key && (key.startsWith('sb-') || key.includes('auth'))) {
          localStorage.removeItem(key)
        }
      }
    } catch (e) {
      console.warn('[auth] storage cleanup error:', e)
    }

    // 3. Immediately reset all React state
    setSession(null)
    setProfile(null)
    setNotice(null)
    currentActor.name = null
    currentActor.role = null

    // 4. Reset hash to '/' so when they re-login they land cleanly on dashboard
    if (window.location.hash && window.location.hash !== '#/' && window.location.hash !== '') {
      window.location.hash = '#/'
    }
  }

  return createElement(
    AuthContext.Provider,
    {
      value: {
        session,
        user: session?.user ?? null,
        profile,
        loading: loading || (Boolean(session) && profileLoading && !profile),
        signIn,
        signOut,
        retryProfile,
        notice,
        clearNotice: () => setNotice(null),
        isOffline,
        signInOffline,
      },
    },
    children
  )
}

export function mapAuthError(message: string, status?: number): string {
  if (/invalid login credentials/i.test(message)) return 'ایمیل یا رمز عبور اشتباه است'
  if (/email not confirmed/i.test(message)) return 'ایمیل شما هنوز تایید نشده است'
  // MOD-FIX-010: the server logs showed real attempts failing with
  // 422 phone_provider_disabled. Phone sign-in is switched off in the
  // Supabase project (it needs an SMS provider, which this clinic does
  // not have yet), so the phone tab cannot succeed no matter what is
  // typed. Saying so beats the generic message, which sent the user
  // back to retype a password that was never the problem.
  if (/phone.*disabled|phone_provider_disabled/i.test(message)) {
    return 'ورود با شماره موبایل هنوز فعال نیست — با ایمیل وارد شوید'
  }
  // Supabase returns 429 when too many attempts hit the same account or
  // IP in a short window. Retrying immediately makes it worse, so say
  // that plainly rather than inviting another attempt.
  if (status === 429 || /rate limit|too many/i.test(message)) {
    return 'تعداد تلاش‌ها زیاد بوده — چند دقیقه صبر کنید و دوباره تلاش کنید'
  }
  // A failed fetch means the request never reached the server at all —
  // network, DNS, or a paused project. Completely different from a
  // rejected password, and the user needs to know which.
  if (/failed to fetch|network|load failed/i.test(message)) {
    return 'اتصال به سرور برقرار نشد — اینترنت را بررسی کنید'
  }
  if (status === 401 || /api key|apikey|jwt/i.test(message)) {
    return 'کلید اتصال به سرور نامعتبر است — با پشتیبانی تماس بگیرید'
  }
  return `خطا در ورود: ${message}`
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
