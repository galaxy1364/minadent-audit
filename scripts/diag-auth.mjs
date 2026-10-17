/**
 * Diagnose why two clinic staff accounts cannot sign in.
 * Read-only: lists auth users and attempts a password grant. No writes.
 *
 * SECURITY: The service-role key must come from the SUPABASE_SERVICE_ROLE_KEY
 * environment variable. It must never be committed to the repo — it bypasses
 * RLS and can read/write every table as admin.
 */
const url = import.meta.env?.SUPABASE_URL
  ?? process?.env?.SUPABASE_URL
  ?? 'https://gkxkihdibkmpryopbkkz.supabase.co'

const key = import.meta.env?.SUPABASE_SERVICE_ROLE_KEY
  ?? process?.env?.SUPABASE_SERVICE_ROLE_KEY
  ?? ''

if (!key || key.includes('PASTE') || key.includes('placeholder')) {
  console.error('REFUSING TO RUN: Set SUPABASE_SERVICE_ROLE_KEY in your environment.')
  console.error('  $env:SUPABASE_SERVICE_ROLE_KEY = "your-service-role-key"')
  console.error('  node scripts/diag-auth.mjs')
  process.exit(1)
}

const admin = { apikey: key, Authorization: `Bearer ${key}` }

const CANDIDATES = [
  { label: 'akram (as typed by user)', email: 'galaxy.mehdi,m@gmail.com', password: 'Mehdi1364' },
  { label: 'akram (comma removed)', email: 'galaxy.mehdim@gmail.com', password: 'Mehdi1364' },
  { label: 'mina', email: 'mina.m83@gmail.com', password: 'Mina13621364' },
]

console.log('=== auth users in the project ===')
const res = await fetch(`${url}/auth/v1/admin/users?per_page=100`, { headers: admin })
if (!res.ok) {
  console.log('admin list failed:', res.status, (await res.text()).slice(0, 300))
} else {
  const body = await res.json()
  const users = body.users ?? []
  console.log(`total: ${users.length}`)
  for (const u of users) {
    console.log(
      `  ${u.email}\n     id=${u.id} confirmed=${u.confirmed_at ? 'yes' : 'NO'} ` +
        `banned=${u.banned_until ? 'yes' : 'no'} last_sign_in=${u.last_sign_in_at ?? 'never'}`,
    )
  }
}

console.log('\n=== password grant attempt (what the login form does) ===')
for (const c of CANDIDATES) {
  const r = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: c.email, password: c.password }),
  })
  const text = await r.text()
  let detail = text
  try {
    const j = JSON.parse(text)
    detail = j.error_description ?? j.msg ?? j.message ?? j.error ?? text
  } catch {}
  console.log(`  ${c.label}\n    email: ${c.email}\n    HTTP ${r.status}  ->  ${String(detail).slice(0, 220)}`)
}
