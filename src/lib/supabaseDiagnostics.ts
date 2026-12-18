import rlsPoliciesSql from '../../supabase/migrations/202612130001_clinic_rls_policies.sql?raw'
import atomicRpcsSql from '../../supabase/migrations/202612130002_atomic_financial_rpcs.sql?raw'
import { supabase, SUPABASE_URL, hasSupabaseCredentials, getActivePrincipal } from './supabase'

export const BUNDLED_SUPABASE_MIGRATIONS = [
  {
    id: 'rls',
    filename: '202612130001_clinic_rls_policies.sql',
    title: 'مایگریشن ۱: قوانین ایزوله‌سازی RLS و Audit Log تغییرناپذیر',
    sql: rlsPoliciesSql,
  },
  {
    id: 'rpcs',
    filename: '202612130002_atomic_financial_rpcs.sql',
    title: 'مایگریشن ۲: توابع اتمیک مالی (ACID RPC با قفل سطری)',
    sql: atomicRpcsSql,
  },
] as const

export const RLS_SMOKE_VERIFICATION_SQL = `BEGIN;
SET LOCAL role = authenticated;
SELECT set_config('request.jwt.claims', json_build_object(
  'sub', gen_random_uuid()::text,
  'app_metadata', json_build_object('clinic_id', 'clinic-a', 'role', 'secretary')
)::text, true);

-- باید با RLS مسدود یا صفر ردیف برگرداند:
SELECT count(*) AS secretary_expenses_rows FROM public.expenses;
ROLLBACK;`

export interface SupabaseHealthReport {
  checkedAt: string
  credentialsPresent: boolean
  hostLabel: string
  sessionAuthenticated: boolean
  activeRole: string | null
  restReachable: boolean
  atomicRpcStatus: 'installed' | 'missing' | 'auth_required' | 'offline' | 'unknown'
  details: string
}

function extractSafeHost(url: string): string {
  try {
    if (!url) return 'تنظیم‌نشده (حالت محلی)'
    return new URL(url).host
  } catch {
    return 'نامعتبر'
  }
}

/**
 * Runs a non-mutating health check against the connected Supabase instance:
 * verifies credentials, auth session, REST reachability, and whether the
 * atomic financial RPC migration has been registered on the backend.
 */
export async function probeLiveSupabaseHealth(): Promise<SupabaseHealthReport> {
  const checkedAt = new Date().toISOString()
  const hostLabel = extractSafeHost(SUPABASE_URL)
  const principal = getActivePrincipal()

  if (!hasSupabaseCredentials) {
    return {
      checkedAt,
      credentialsPresent: false,
      hostLabel,
      sessionAuthenticated: false,
      activeRole: principal?.role || null,
      restReachable: false,
      atomicRpcStatus: 'offline',
      details: 'کلیدهای ابری در بیلد تنظیم نشده‌اند؛ سامانه روی پایگاه‌داده آفلاین IndexedDB کار می‌کند.',
    }
  }

  let sessionAuthenticated = Boolean(principal?.id)
  try {
    const { data } = await supabase.auth.getSession()
    sessionAuthenticated = Boolean(data.session?.user?.id || principal?.id)
  } catch {
    // keep principal fallback
  }

  let restReachable = false
  let restDetail = ''
  try {
    const { error } = await supabase.from('patients').select('id', { head: true, count: 'exact' })
    if (!error) {
      restReachable = true
      restDetail = 'اتصال REST و واکشی جدول بیماران برقرار است.'
    } else if (/jwt|auth|permission|rls|row-level|401|403/i.test(error.message || '')) {
      restReachable = true
      restDetail = sessionAuthenticated
        ? 'پاسخ REST دریافت شد و خط‌مشی دسترسی RLS فعال است.'
        : 'سرور در دسترس است؛ خط‌مشی RLS دسترسی بدون ورود کاربر را به‌درستی مسدود کرد.'
    } else {
      restDetail = error.message || 'خطا در برقراری ارتباط با جدول بیماران'
    }
  } catch (e) {
    restDetail = e instanceof Error ? e.message : 'خطای شبکه هنگام اتصال به Supabase'
  }

  let atomicRpcStatus: SupabaseHealthReport['atomicRpcStatus'] = 'unknown'
  if (restReachable) {
    try {
      // Probe RPC existence cleanly without inserting any valid record
      const { error: rpcError } = await supabase.rpc('update_cheque_status_atomic', {
        p_cheque_id: '00000000-0000-0000-0000-000000000000',
        p_target_status: 'pending',
      })
      const code = String((rpcError as { code?: string } | null)?.code || '')
      const msg = String(rpcError?.message || '')
      if (code === 'PGRST202' || /could not find the function/i.test(msg)) {
        atomicRpcStatus = 'missing'
      } else if (/permission|jwt|unauthorized|auth|401|403/i.test(msg)) {
        atomicRpcStatus = sessionAuthenticated ? 'installed' : 'auth_required'
      } else {
        atomicRpcStatus = 'installed'
      }
    } catch {
      atomicRpcStatus = 'unknown'
    }
  } else {
    atomicRpcStatus = 'offline'
  }

  return {
    checkedAt,
    credentialsPresent: true,
    hostLabel,
    sessionAuthenticated,
    activeRole: principal?.role || null,
    restReachable,
    atomicRpcStatus,
    details: restDetail,
  }
}
