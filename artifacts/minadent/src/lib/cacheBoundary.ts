import { db, TABLE_NAMES } from './db'
import { type ActivePrincipal, isPrincipal } from './tenantSession'
import { isDemoMode } from './demoMode'
import { withSyncPaused } from './sync'

export const CACHE_OWNER_KEY = 'minadent_cache_owner'

export function readCacheOwner(): ActivePrincipal | null {
  try {
    const raw = localStorage.getItem(CACHE_OWNER_KEY)
    const value: unknown = raw ? JSON.parse(raw) : null
    return isPrincipal(value) ? value : null
  } catch {
    return null
  }
}

function samePrincipal(a: ActivePrincipal | null, b: ActivePrincipal): boolean {
  return a?.id === b.id && a.clinic_id === b.clinic_id && a.role === b.role
}

/** Retain unsent work for its original identity; never expose it to another login. */
export async function preparePrincipalCache(
  principal: ActivePrincipal,
  previous?: ActivePrincipal | null
): Promise<void> {
  if (!isPrincipal(principal)) throw new Error('پروفایل معتبر کلینیک دریافت نشد')
  if (isDemoMode()) return // The demo uses a separate database and auth storage namespace.
  // Read ownership and publish the committed owner in the same serialized
  // maintenance section. Concurrent profile loads must not both clear a cache.
  await withSyncPaused(async () => {
    const owner = readCacheOwner() ?? previous ?? null
    if (samePrincipal(owner, principal)) {
      // Old update/delete entries carried only changed fields, without a tenant.
      // Attribute them only when both the original cache identity and its row
      // prove ownership. Missing/deleted rows remain explicitly parked for review.
      await db.transaction('rw', db.tables, async () => {
        for (const entry of await db.sync_queue.toArray()) {
          if (entry.clinic_id || entry.data?.clinic_id || !entry.id) continue
          const row = (TABLE_NAMES as readonly string[]).includes(entry.table_name)
            ? await db.table(entry.table_name).get(entry.record_id)
            : undefined
          if (row?.clinic_id === principal.clinic_id) {
            await db.sync_queue.update(entry.id, { clinic_id: principal.clinic_id })
          } else {
            await db.sync_queue.update(entry.id, {
              failed: true,
              last_error:
                'مالک کلینیک این عملیات قدیمی قابل تأیید نیست؛ برای بررسی روی همین دستگاه نگه داشته شد و ارسال نمی‌شود.',
            })
          }
        }
      })
      localStorage.setItem(CACHE_OWNER_KEY, JSON.stringify(principal))
      return
    }
    await db.transaction('rw', db.tables, async () => {
      if ((await db.sync_queue.count()) > 0) {
        throw new Error(
          'این دستگاه داده همگام‌نشده متعلق به حساب قبلی دارد؛ ابتدا با همان حساب وارد شوید و همگام‌سازی را کامل کنید'
        )
      }
      for (const table of db.tables) await table.clear()
    })
    // Persist only after the transaction succeeds. Failure leaves the old boundary intact.
    localStorage.setItem(CACHE_OWNER_KEY, JSON.stringify(principal))
  })
}

export function canResumeCachedPrincipal(principal: ActivePrincipal): boolean {
  const owner = readCacheOwner()
  // Legacy devices migrate the cached profile on their next successful online login.
  return !owner || samePrincipal(owner, principal)
}
