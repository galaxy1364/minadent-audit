/**
 * devicePerformance.ts — موتور بهینه‌سازی گرافیکی برای گوشی‌های قدیمی‌تر (مانند Galaxy Note 8)
 *
 * روی گوشی‌های نسل ۲۰۱۷-۲۰۱۹ (مانند Samsung Galaxy Note 8 / S8 / S9 با Android 8-10 و Mali-G71)،
 * افکت‌های هم‌زمان backdrop-filter: blur و سایه‌های چندلایه باعث افت فریم هنگام اسکرول می‌شوند.
 * این ماژول به‌صورت خودکار (و با کلید انتخابی در تنظیمات) حالت «فوق‌سریع / Lite GPU» را فعال
 * می‌کند تا بدون هیچ تغییری در امکانات یا زیبایی گوشی‌های جدید، روی Note 8 کاملاً روان ۶۰fps اجرا شود.
 */

export type PerfModePreference = 'auto' | 'lite' | 'full'

const PERF_MODE_KEY = 'minadent_perf_mode'

const LEGACY_ANDROID_MODEL_RE = /\b(SM-N950|SM-G950|SM-G955|SM-N960|SM-G960|SM-G965|SM-A[0-5]\d{2}|Redmi\s*[5-9]|Mi\s*[6-8])\b/i
const LEGACY_ANDROID_OS_RE = /Android\s+([5-9]|10)(?:\.|\b)/i

export function detectLegacyOrLowPowerDevice(
  ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  hints: {
    deviceMemory?: number
    hardwareConcurrency?: number
    prefersReducedMotion?: boolean
  } = {}
): boolean {
  const mem =
    hints.deviceMemory ??
    (typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory : undefined)
  const cores =
    hints.hardwareConcurrency ?? (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined)
  const reducedMotion =
    hints.prefersReducedMotion ??
    (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)

  if (reducedMotion) return true
  if (LEGACY_ANDROID_MODEL_RE.test(ua)) return true
  if (LEGACY_ANDROID_OS_RE.test(ua)) return true
  if (typeof mem === 'number' && mem > 0 && mem <= 4) return true
  if (typeof cores === 'number' && cores > 0 && cores <= 4 && /Android|Mobile/i.test(ua)) return true
  return false
}

export function getPerfModePreference(): PerfModePreference {
  if (typeof localStorage === 'undefined') return 'auto'
  const raw = localStorage.getItem(PERF_MODE_KEY)
  if (raw === 'lite' || raw === 'full' || raw === 'auto') return raw
  return 'auto'
}

export function resolveEffectivePerfMode(pref: PerfModePreference = getPerfModePreference()): 'lite' | 'full' {
  if (pref === 'lite') return 'lite'
  if (pref === 'full') return 'full'
  return detectLegacyOrLowPowerDevice() ? 'lite' : 'full'
}

export function applyPerfModeToDocument(pref: PerfModePreference = getPerfModePreference()): 'lite' | 'full' {
  const effective = resolveEffectivePerfMode(pref)
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    root.setAttribute('data-perf-mode', effective)
    if (effective === 'lite') {
      root.style.setProperty('--glass-blur', '0px')
      root.style.setProperty('--glass-opacity', '0.99')
      root.style.setProperty('--glass-saturate', '100%')
    } else {
      root.style.removeProperty('--glass-blur')
      root.style.removeProperty('--glass-opacity')
      root.style.removeProperty('--glass-saturate')
    }
  }
  return effective
}

export function setPerfModePreference(pref: PerfModePreference): 'lite' | 'full' {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PERF_MODE_KEY, pref)
    }
  } catch {
    // Ignore storage failures in private browsing
  }
  return applyPerfModeToDocument(pref)
}

/**
 * Initializes performance mode on app boot. In 'auto' mode on mobile touch devices,
 * also runs a passive 12-frame rAF probe so any device experiencing >34ms average
 * frame times automatically switches to smooth 'lite' GPU rendering.
 */
export function initDevicePerformanceMode(): () => void {
  const pref = getPerfModePreference()
  const initial = applyPerfModeToDocument(pref)

  if (
    pref !== 'auto' ||
    initial === 'lite' ||
    typeof window === 'undefined' ||
    typeof requestAnimationFrame !== 'function'
  ) {
    return () => {}
  }

  const isTouchMobile =
    window.matchMedia?.('(pointer: coarse)')?.matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '')
  if (!isTouchMobile) return () => {}

  let rafId = 0
  let lastTs = 0
  let frames = 0
  let totalDelta = 0
  let cancelled = false

  const sample = (ts: number) => {
    if (cancelled) return
    if (lastTs > 0) {
      const dt = ts - lastTs
      // Ignore tab background pauses (>250ms)
      if (dt < 250) {
        totalDelta += dt
        frames++
      }
    }
    lastTs = ts
    if (frames >= 12) {
      const avgMs = totalDelta / frames
      if (avgMs > 34 && getPerfModePreference() === 'auto') {
        document.documentElement.setAttribute('data-perf-mode', 'lite')
      }
      return
    }
    rafId = requestAnimationFrame(sample)
  }

  const timer = window.setTimeout(() => {
    rafId = requestAnimationFrame(sample)
  }, 1500)

  return () => {
    cancelled = true
    window.clearTimeout(timer)
    if (rafId) cancelAnimationFrame(rafId)
  }
}
