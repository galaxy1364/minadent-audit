/**
 * featureFlags.ts — Clinic Remote Config & Runtime Feature Flags
 *
 * Allows clinic owners and release managers to safely toggle capabilities
 * (without pushing a risky code deploy) and honors server-provided defaults
 * from /version.json while keeping local owner overrides explicit.
 */

export interface ClinicFeatureFlags {
  twoPanePatients: boolean
  privacyScreenBlur: boolean
  aiAssistant: boolean
  chequeSayadCheck: boolean
  strictInventoryLock: boolean
  forceUpdateGate: boolean
}

export const DEFAULT_FEATURE_FLAGS: ClinicFeatureFlags = {
  twoPanePatients: true,
  privacyScreenBlur: true,
  aiAssistant: true,
  chequeSayadCheck: true,
  strictInventoryLock: false,
  forceUpdateGate: true,
}

export const FEATURE_FLAG_LABELS: Record<keyof ClinicFeatureFlags, { title: string; description: string }> = {
  twoPanePatients: {
    title: 'نمای دوقسمتی تبلت و دسکتاپ بیماران',
    description: 'نمایش لیست پرونده‌ها کنار پیش‌نمایش آنی اطلاعات بیمار و مالی در نمایشگرهای عریض',
  },
  privacyScreenBlur: {
    title: 'محافظ حریم خصوصی هنگام خروج موقت از تب',
    description: 'محوشدن صفحه در هنگام جابه‌جایی به برنامه‌های دیگر برای جلوگیری از دیده شدن اطلاعات بیمار',
  },
  aiAssistant: {
    title: 'دستیار هوشمند بالینی مینادنت',
    description: 'ثبت و جستجوی سریع دستورات صوتی/متنی بالینی و یادآوری‌ها',
  },
  chequeSayadCheck: {
    title: 'کنترل سخت‌گیرانه شناسه صیادی و کارت/شبا',
    description: 'بررسی خودکار رقم کنترلی صیاد، کارت‌های بانکی و شبا در ثبت چک و واریز',
  },
  strictInventoryLock: {
    title: 'کسر الزامی موجودی مصرفی از انبار',
    description: 'جلوگیری از اتمام درمان‌هایی که مواد مصرفی مرتبط در انبار موجودی کافی ندارند',
  },
  forceUpdateGate: {
    title: 'هشدار نسخه حداقل اجباری (Force Update)',
    description: 'مقایسه نسخه فعلی با minSupportedVersion در سرور و درخواست به‌روزرسانی هنگام باگ‌های بحرانی',
  },
}

const LOCAL_OVERRIDES_KEY = 'minadent-feature-flags-local'
const REMOTE_FLAGS_KEY = 'minadent-feature-flags-remote'
export const FEATURE_FLAGS_CHANGED_EVENT = 'minadent-feature-flags-changed'

function readFlagRecord(storageKey: string): Partial<ClinicFeatureFlags> {
  try {
    if (typeof localStorage === 'undefined') return {}
    const raw = localStorage.getItem(storageKey)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function getFeatureFlags(): ClinicFeatureFlags {
  const remote = readFlagRecord(REMOTE_FLAGS_KEY)
  const local = readFlagRecord(LOCAL_OVERRIDES_KEY)
  const merged = { ...DEFAULT_FEATURE_FLAGS }
  for (const key of Object.keys(DEFAULT_FEATURE_FLAGS) as Array<keyof ClinicFeatureFlags>) {
    if (typeof remote[key] === 'boolean') merged[key] = remote[key] as boolean
    if (typeof local[key] === 'boolean') merged[key] = local[key] as boolean
  }
  return merged
}

export function isFeatureEnabled(flag: keyof ClinicFeatureFlags): boolean {
  return getFeatureFlags()[flag]
}

export function setFeatureFlag(flag: keyof ClinicFeatureFlags, enabled: boolean): ClinicFeatureFlags {
  const local = readFlagRecord(LOCAL_OVERRIDES_KEY)
  local[flag] = enabled
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(local))
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(FEATURE_FLAGS_CHANGED_EVENT))
    }
  } catch {
    // ignore storage errors
  }
  return getFeatureFlags()
}

export function applyRemoteFeatureFlags(remoteFlags: Record<string, unknown> | null | undefined): void {
  if (!remoteFlags || typeof remoteFlags !== 'object') return
  const sanitized: Partial<ClinicFeatureFlags> = {}
  for (const key of Object.keys(DEFAULT_FEATURE_FLAGS) as Array<keyof ClinicFeatureFlags>) {
    if (typeof remoteFlags[key] === 'boolean') {
      sanitized[key] = remoteFlags[key] as boolean
    }
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(REMOTE_FLAGS_KEY, JSON.stringify(sanitized))
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(FEATURE_FLAGS_CHANGED_EVENT))
    }
  } catch {
    // ignore storage errors
  }
}

export function resetLocalFeatureFlagOverrides(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LOCAL_OVERRIDES_KEY)
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(FEATURE_FLAGS_CHANGED_EVENT))
    }
  } catch {
    // ignore storage errors
  }
}
