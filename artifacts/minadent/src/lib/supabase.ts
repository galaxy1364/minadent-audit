import { createClient } from '@supabase/supabase-js'
import { isDemoMode, DEMO_SUPABASE_URL, DEMO_AUTH_STORAGE_KEY } from './demoMode'

export const DEMO_CLINIC_ID = '00000000-0000-4000-a000-000000000000'
export const PROD_CLINIC_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
export const CLINIC_ID = isDemoMode() ? DEMO_CLINIC_ID : PROD_CLINIC_ID

/**
 * Supabase project URL. MUST be provided via the VITE_SUPABASE_URL env var
 * at build time. No hardcoded production URL is committed to the repo.
 *
 * In test mode (vitest), the env var is injected from vitest.config.ts so
 * the client has a deterministic, non-production URL to test against.
 */
export const DEFAULT_SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || ''

/**
 * Supabase anon key. MUST be provided via VITE_SUPABASE_ANON_KEY at build time.
 * The anon key is public by design (role: anon) — it is safe in the client
 * bundle — but the actual production key must not be committed to source.
 */
export const DEFAULT_SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

// Demo mode (`?demo=1`) points the client at a host that cannot resolve, so
// the real clinic database is unreachable by construction rather than by
// convention. This is the guarantee that lets demo data be explored on a
// personal phone without any risk of touching patient records — see demoMode.ts.
const demo = isDemoMode()

const supabaseUrl = demo ? DEMO_SUPABASE_URL : DEFAULT_SUPABASE_URL
const supabaseAnonKey = demo ? 'demo-anon-key' : DEFAULT_SUPABASE_ANON_KEY

// Exported so the URL the client was actually built with can be asserted in a
// test. `supabase.supabaseUrl` is protected on SupabaseClient, and "which
// server is this app pointed at" is exactly the thing demoMode must prove.
export const SUPABASE_URL = supabaseUrl

// Keep demo bearer tokens away from the real clinic's persistent auth key.
export const SUPABASE_AUTH_STORAGE_KEY = demo ? DEMO_AUTH_STORAGE_KEY : 'minadent-auth'

export const hasSupabaseCredentials = Boolean(
  supabaseAnonKey &&
  !supabaseAnonKey.includes('missing-key') &&
  supabaseAnonKey !== 'placeholder' &&
  supabaseAnonKey !== ''
)

if (!hasSupabaseCredentials && !demo) {
  console.warn(
    '[minadent] Running in local offline mode without Supabase connection. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env.local file.'
  )
}

export const supabase = createClient(supabaseUrl || 'http://localhost:54321', supabaseAnonKey || 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: SUPABASE_AUTH_STORAGE_KEY },
})
