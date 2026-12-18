export type StorageHealthStatus = 'ok' | 'warning' | 'critical' | 'unknown'

export interface StorageHealthReport {
  supported: boolean
  usageBytes: number
  quotaBytes: number
  usagePercent: number
  status: StorageHealthStatus
  message: string
}

/**
 * Evaluates browser IndexedDB/Cache quota usage via navigator.storage.estimate()
 * so clinics are warned proactively before QuotaExceededError can occur.
 */
export function classifyStorageUsage(usageBytes: number, quotaBytes: number): StorageHealthReport {
  const safeUsage = Number.isFinite(usageBytes) && usageBytes > 0 ? Math.round(usageBytes) : 0
  const safeQuota = Number.isFinite(quotaBytes) && quotaBytes > 0 ? Math.round(quotaBytes) : 0
  if (safeQuota <= 0) {
    return {
      supported: false,
      usageBytes: safeUsage,
      quotaBytes: 0,
      usagePercent: 0,
      status: 'unknown',
      message: 'سهمیه حافظه مرورگر در دسترس نیست.',
    }
  }
  const usagePercent = Math.min(100, Math.round((safeUsage / safeQuota) * 1000) / 10)
  if (usagePercent >= 90) {
    return {
      supported: true,
      usageBytes: safeUsage,
      quotaBytes: safeQuota,
      usagePercent,
      status: 'critical',
      message: 'حافظه دستگاه در آستانه پر شدن است؛ فوراً پشتیبان رمزشده بگیرید.',
    }
  }
  if (usagePercent >= 75) {
    return {
      supported: true,
      usageBytes: safeUsage,
      quotaBytes: safeQuota,
      usagePercent,
      status: 'warning',
      message: 'مصرف حافظه بالاست؛ گرفتن پشتیبان رمزشده توصیه می‌شود.',
    }
  }
  return {
    supported: true,
    usageBytes: safeUsage,
    quotaBytes: safeQuota,
    usagePercent,
    status: 'ok',
    message: 'فضای حافظه در وضعیت مناسب است.',
  }
}

export async function checkBrowserStorageHealth(): Promise<StorageHealthReport> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return classifyStorageUsage(0, 0)
  }
  try {
    const estimate = await navigator.storage.estimate()
    return classifyStorageUsage(estimate.usage ?? 0, estimate.quota ?? 0)
  } catch {
    return classifyStorageUsage(0, 0)
  }
}
