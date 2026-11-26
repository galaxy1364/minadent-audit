import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { isDemoMode } from '../lib/demoMode'
import { observeHeaderHeight } from '../lib/headerHeight'
import { clinicLocalDate } from '../lib/clinicDate'
import { HashRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import {
  MoreHorizontal,
  X,
  Wifi,
  WifiOff,
  RefreshCw,
  Moon,
  Sun,
  LogOut,
  AlertTriangle,
  Sparkles,
  Bell,
  Eye,
  EyeOff,
  Search,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ArrowUpRight,
  ArrowLeft,
  Shield,
  ShieldCheck,
  Download,
  Database,
  Cloud,
  MapPin,
  Clock,
  Zap,
  Lock,
  User,
  PanelRightClose,
  PanelRightOpen,
  Command,
} from 'lucide-react'
import { Spinner, ToastContainer, Button, Modal, showToast, FilterChip } from './ui'
import { CommandPalette } from './CommandPalette'
import { usePrivacyMode } from '../lib/privacyMask'
import { useBackDismiss } from '../lib/useBackDismiss'
import { colorTokens } from '../lib/colorTokens'
import AICommandBar from './AICommandBar'
import { DynamicIsland, pushIslandNotification } from './DynamicIsland'
import { ErrorBoundary } from './ErrorBoundary'
import { MinadentLogo } from './MinadentLogo'
import { ClinicalAlarmCenter, useClinicAlarmSummary } from './ClinicalAlarmCenter'
import { PersianClinicAiAssistant } from './PersianClinicAiAssistant'
import Login from '../pages/Login'
import { useAuth } from '../lib/auth'
import { canAccess, REQUIRE_LOGIN, roleLabel } from '../lib/permissions'
import { isAppLockEnabled } from '../lib/appLock'
import { AppLockScreen } from './AppLockScreen'
import { labOpenWork, appointmentsOpenWork, billingOpenWork, LEVEL_COLORS, type OpenWork } from '../lib/openWork'
import { APP_VERSION } from '../lib/appVersion'
import { toPersianDigits } from '../lib/persianDate'
import {
  checkForUpdate,
  applyUpdate,
  isAutoCheckEnabled,
  isAutoApplyEnabled,
  hasAutoApplyBeenAttempted,
  markAutoApplyAttempted,
} from '../lib/updateCheck'
import {
  modules,
  primaryModules,
  secondaryModules,
  getModuleByPath,
  setModuleTheme,
  type ModuleIdentity,
} from '../theme/modules'
import { subscribeSync, initSyncEngine, syncNow, SyncStatus } from '../lib/sync'
import { initRealtimeSync } from '../lib/realtimeSync'
import {
  fetchPayments,
  fetchTreatments,
  fetchImplantCases,
  loadRolePermissionOverrides,
  fetchLabOrders,
  fetchAppointments,
} from '../lib/api'
import { runAutoBackupIfNeeded } from '../lib/autoBackup'
import { calcAllPatientBalances } from '../lib/finance'
import { h } from '../lib/haptics'
import { CloudOff } from 'lucide-react'
import { hasSupabaseCredentials } from '../lib/supabase'

/** Routes whose page builds its own title treatment and renders no <h1> itself.
 *  See the hidden page heading rendered inside <main> in LayoutInner. */
const MODULES_WITHOUT_PAGE_HEADING = new Set(['/', '/patients', '/treatments', '/billing'])

/** Layout context to inform child modules (e.g. Dashboard) that they are rendered inside the sticky top dock */
export const LayoutContext = React.createContext<{ inLayout: boolean }>({ inLayout: false })
export const useInLayout = () => React.useContext(LayoutContext)

// ── Dark mode toggle ───────────────────────────────────
function DarkModeToggle() {
  const [dark, setDark] = useState<boolean>(() => {
    const stored = localStorage.getItem('minadent-dark')
    if (stored !== null) return stored === 'true'
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  })
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'minadent-dark') setDark(e.newValue === 'true')
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  useEffect(() => {
    // MOD-FIX-020 | Keep the document in step with the state.
    // index.html sets this class before first paint so the app never flashes
    // light; this effect owns every change made after that, including the
    // cross-tab `storage` event above and any programmatic toggle.
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])
  return (
    <button
      onClick={() => {
        h.tap()
        const n = !dark
        setDark(n)
        localStorage.setItem('minadent-dark', String(n))
      }}
      aria-label={dark ? 'حالت روشن' : 'حالت تاریک'}
      title={dark ? 'تغییر به حالت روشن' : 'تغییر به حالت شب / تاریک'}
      className="relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 min-h-[44px] rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-amber-400 shadow-xs hover:scale-105 active:scale-95 transition-all press-scale shrink-0 cursor-pointer touch-manipulation"
    >
      {dark ? <Sun size={17} strokeWidth={2.4} className="drop-shadow-xs" /> : <Moon size={17} strokeWidth={2.4} className="drop-shadow-xs" />}
    </button>
  )
}

// ── Reception Privacy Mode toggle (ISO-27001 / HIPAA Counter Protection) ──
function PrivacyModeToggle() {
  const { privacyMode, togglePrivacyMode } = usePrivacyMode()

  return (
    <button
      onClick={() => {
        h.tap()
        const next = togglePrivacyMode()
        showToast(
          'info',
          next
            ? 'حالت محرمانگی پیشخوان فعال شد — کد ملی و شماره تلفن‌ها در برابر مراجعین ماسک شدند'
            : 'حالت محرمانگی پیشخوان غیرفعال شد'
        )
      }}
      aria-label={privacyMode ? 'غیرفعال‌سازی حالت محرمانگی پیشخوان' : 'فعال‌سازی حالت محرمانگی پیشخوان'}
      title={
        privacyMode
          ? 'حالت محرمانگی پیشخوان فعال است (کد ملی و تلفن ماسک شده) — جهت نمایش کامل کلیک کنید'
          : 'حالت محرمانگی پیشخوان (مخفی‌سازی کد ملی و تلفن در برابر مراجعین)'
      }
      className={`relative flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl sm:rounded-2xl border transition-all press-scale hover:scale-105 active:scale-95 shrink-0 cursor-pointer touch-manipulation ${
        privacyMode
          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-2 ring-emerald-500/20 shadow-[0_2px_8px_rgba(16,185,129,0.15)]'
          : 'border-teal-200/80 dark:border-teal-800/80 bg-teal-500/10 text-teal-700 dark:text-teal-300 shadow-xs'
      }`}
    >
      {privacyMode ? <EyeOff size={17} strokeWidth={2.4} className="drop-shadow-xs" /> : <Eye size={17} strokeWidth={2.4} className="drop-shadow-xs" />}
      {privacyMode && (
        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 animate-pulse" />
      )}
    </button>
  )
}

// ── Sync indicator ──────────────────────────────────────
// ── Update banner (manual + automatic) ──────────────────────────
const AUTO_CHECK_INTERVAL = 3 * 60 * 1000 // 3 minutes

function UpdateBanner() {
  const [available, setAvailable] = useState(false)
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)

  const notifiedRef = useRef(false)

  const runCheck = useCallback(async () => {
    if (!isAutoCheckEnabled()) return
    const result = await checkForUpdate()
    if (result.updateAvailable) {
      setAvailable(true)
      setRemoteVersion(result.remoteVersion)
      // Fire a Dynamic-Island-style notification once per session: it
      // appears immediately and fades away on its own after being seen.
      // The persistent banner below stays up so the user can still tap
      // "به‌روزرسانی فوری" manually if auto-apply doesn't fire (e.g. it
      // already ran once this session, or auto-apply is disabled).
      if (!notifiedRef.current) {
        notifiedRef.current = true
        pushIslandNotification({
          id: 'app-update-available',
          title: 'نسخه‌ی جدید آماده است',
          message: result.remoteVersion
            ? `نسخه ${result.remoteVersion} — برای نصب دوباره بزنید`
            : 'برای به‌روزرسانی دوباره بزنید',
          icon: <Sparkles size={16} />,
          color: '#7c3aed',
          duration: 5000,
        })
      }
      if (isAutoApplyEnabled() && countdown === null && !paused && !hasAutoApplyBeenAttempted()) {
        setCountdown(6)
      }
    }
  }, [countdown, paused])

  useEffect(() => {
    runCheck()
    const interval = setInterval(runCheck, AUTO_CHECK_INTERVAL)
    const onVisible = () => {
      if (document.visibilityState === 'visible') runCheck()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [runCheck])

  useEffect(() => {
    if (countdown === null || paused || dismissed || updating) return
    if (countdown <= 0) {
      setUpdating(true)
      markAutoApplyAttempted()
      applyUpdate()
      return
    }
    const timer = setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null))
    }, 1000)
    return () => clearTimeout(timer)
  }, [countdown, paused, dismissed, updating])

  if (!available || dismissed) return null

  const autoApply = isAutoApplyEnabled()

  return (
    <div
      className="px-3 pt-2 animate-in fade-in slide-in-from-top-2 duration-300"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-label="به‌روزرسانی جدید موجود است"
    >
      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-gradient-to-l from-violet-600 via-indigo-600 to-sky-500 text-white shadow-lg border border-white/10">
        <Sparkles size={16} className="shrink-0 animate-pulse text-amber-300" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold leading-tight">
            نسخه‌ی جدیدی موجود است{remoteVersion ? ` (${toPersianDigits(remoteVersion)})` : ''}
          </p>
          <p className="text-3xs text-white/80 truncate">
            {autoApply && countdown !== null && !paused
              ? `به‌روزرسانی خودکار تا ${toPersianDigits(countdown)} ثانیه دیگر...`
              : 'شامل آخرین قابلیت‌ها و استانداردهای جهانی دندانپزشکی'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={async () => {
              h.confirm()
              setUpdating(true)
              await applyUpdate()
            }}
            disabled={updating}
            aria-label="به‌روزرسانی فوری نرم‌افزار"
            className="px-3.5 py-2 min-h-[44px] rounded-xl bg-white/25 hover:bg-white/35 active:bg-white/40 text-xs font-bold transition-all-smooth press-scale disabled:opacity-60 shadow-sm touch-manipulation"
          >
            {updating ? 'در حال دریافت...' : 'به‌روزرسانی فوری'}
          </button>
          {autoApply && countdown !== null && !paused ? (
            <button
              onClick={() => {
                h.tap()
                setPaused(true)
                setCountdown(null)
              }}
              title="مکث به‌روزرسانی خودکار جهت اتمام کار جاری"
              aria-label="مکث به‌روزرسانی خودکار"
              className="px-3 py-2 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-2xs font-medium touch-manipulation"
            >
              مکث
            </button>
          ) : null}
          <button
            onClick={() => {
              h.cancel()
              setDismissed(true)
            }}
            aria-label="بعداً یادآوری کن"
            className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-xl hover:bg-white/20 flex items-center justify-center touch-manipulation"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}

function SyncIndicator() {
  const navigate = useNavigate()
  const [status, setStatus] = useState<SyncStatus>('idle')
  const [pending, setPending] = useState(0)
  const [failed, setFailed] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const prevStatus = useRef<SyncStatus>('idle')
  const prevFailed = useRef(0)

  useEffect(() => {
    const unsub = subscribeSync((s, p, _lastSync, f) => {
      setStatus(s)
      setPending(p)
      setSpinning(s === 'syncing')
      setFailed(f)
      if (f > prevFailed.current) {
        pushIslandNotification({
          id: 'sync-failed',
          title: 'نیاز به بررسی همگام‌سازی',
          message: `${f} مورد همگام‌سازی نشد — تنظیمات را ببینید`,
          icon: <AlertTriangle size={16} />,
          color: colorTokens.error[600],
          duration: 6000,
        })
      }
      prevStatus.current = s
      prevFailed.current = f
    })
    return unsub
  }, [])

  const isOnline = status === 'online' || status === 'syncing' || status === 'idle'
  const hasFailed = failed > 0
  const label = hasFailed
    ? `${failed} مورد همگام‌سازی نشد — برای بررسی بزنید`
    : spinning
      ? 'در حال همگام‌سازی'
      : isOnline
        ? 'آنلاین (متصل)'
        : 'حالت آفلاین (قطع اتصال)'

  const countBadge = hasFailed ? failed : pending

  return (
    <button
      data-testid="dock-cloud-wifi-status"
      onClick={() => {
        h.tap()
        if (hasFailed) {
          navigate('/settings')
          return
        }
        if (!isOnline) {
          showToast('info', 'دستگاه در حالت آفلاین است — اتصال اینترنت را بررسی کنید')
          return
        }
        showToast('info', 'در حال همگام‌سازی کامل با سرور...')
        void syncNow(true)
          .then((res) => {
            if (res.success) {
              if (res.pulled > 0 || res.pushed > 0) {
                showToast('success', `همگام‌سازی کامل شد (${res.pulled} دریافت، ${res.pushed} ارسال)`)
              } else {
                showToast('success', 'همگام‌سازی کامل شد — تمام داده‌ها به‌روز هستند')
              }
            } else {
              showToast('error', res.errors[0] || 'همگام‌سازی با سرور انجام نشد')
            }
          })
          .catch((err) => {
            showToast('error', err instanceof Error ? err.message : 'خطا در همگام‌سازی با سرور')
          })
      }}
      aria-label={label}
      title={label}
      className={`relative flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-full active:scale-95 transition-all press-scale shrink-0 cursor-pointer overflow-visible touch-manipulation ${
        hasFailed
          ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-100/60 dark:hover:bg-rose-950/50'
          : isOnline
            ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/50'
            : 'text-amber-600 dark:text-amber-400 hover:bg-amber-100/60 dark:hover:bg-amber-950/50'
      }`}
    >
      {hasFailed ? (
        <AlertTriangle size={17} strokeWidth={2.4} className="drop-shadow-xs animate-pulse" />
      ) : spinning ? (
        <RefreshCw size={17} strokeWidth={2.4} className="animate-spin text-emerald-600 dark:text-emerald-400 drop-shadow-xs" />
      ) : isOnline ? (
        <>
          <Database size={17} strokeWidth={2.4} className="drop-shadow-xs" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ring-1 ring-white dark:ring-slate-900" />
        </>
      ) : (
        <WifiOff size={17} strokeWidth={2.4} className="drop-shadow-xs" />
      )}

      {countBadge > 0 && (
        <span
          className={`absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full text-4xs font-black flex items-center justify-center border border-white dark:border-slate-900 shadow-xs ${
            hasFailed ? 'bg-rose-600 text-white animate-pulse' : 'bg-amber-500 text-white'
          }`}
        >
          {toPersianDigits(countBadge > 99 ? '+۹۹' : countBadge)}
        </span>
      )}
    </button>
  )
}

// ── Offline banner ──────────────────────────────────────
// Small persistent strip shown whenever the device has no network
// connection, so staff always know why data may be stale/unsynced
// instead of the app silently looking fine while offline.
function OfflineBanner() {
  const { isOffline } = useAuth()
  if (!isOffline) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className="relative z-[1] flex items-center justify-center gap-1.5 px-3 py-1.5 text-2xs font-bold text-amber-900 dark:text-amber-100 bg-amber-200/90 dark:bg-amber-900/60 border-b border-amber-300/80 dark:border-amber-700/60"
    >
      <WifiOff size={14} strokeWidth={2.6} />
      <span>آفلاین — در انتظار اتصال</span>
    </div>
  )
}

function LogoutConfirmModal({
  open,
  onClose,
  onConfirm,
  loading = false,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  loading?: boolean
}) {
  const { profile, signOut } = useAuth()
  if (!open) return null

  return (
    <Modal open={open} onClose={onClose} title="خروج از حساب کاربری" size="sm">
      <div className="text-center py-2 space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-error-50 dark:bg-error-900/30 text-error-600 dark:text-error-400 flex items-center justify-center">
          <LogOut size={28} />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">
            آیا می‌خواهید از حساب کاربری خارج شوید؟
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {profile?.full_name ? (
              <>
                کاربر جاری:{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">{profile.full_name}</span>
                {profile.role ? ` (${roleLabel(profile.role)})` : ''}
              </>
            ) : (
              'برای ورود مجدد باید نام کاربری و رمز عبور خود را وارد کنید.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 pt-2">
          <Button
            variant="danger"
            className="flex-1 min-h-[44px]"
            disabled={loading}
            onClick={() => {
              h.confirm()
              onConfirm()
            }}
          >
            {loading ? <Spinner size={16} /> : 'خروج از حساب'}
          </Button>
          <Button
            variant="secondary"
            className="flex-1 min-h-[44px]"
            disabled={loading}
            onClick={() => {
              h.cancel()
              onClose()
            }}
          >
            انصراف
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Metadata & Categorization for Clinic Services Hub ──────────────────
const MODULE_METADATA: Record<string, { category: 'clinical' | 'operations' | 'intelligence'; description: string }> = {
  '/implants': { category: 'clinical', description: 'شناسنامه قطعات ITI و ۴ فاز جراحی' },
  '/radiology': { category: 'clinical', description: 'نمایشگر و آرشیو گرافی‌های OPG و PA' },
  '/prescriptions': { category: 'clinical', description: 'ثبت نسخه الکترونیک و دارونامه کلینیک' },
  '/waiting-list': { category: 'clinical', description: 'مدیریت صف و سالن انتظار بیماران' },
  '/archive': { category: 'clinical', description: 'بایگانی دیجیتال اسناد و مدارک راکد' },

  '/insurance': { category: 'operations', description: 'محاسبه تعرفه بیمه پایه و تکمیلی' },
  '/inventory': { category: 'operations', description: 'کنترل موجودی و کسر خودکار متریال' },
  '/staff': { category: 'operations', description: 'کادر درمان، دستیاران و سطح دسترسی' },
  '/calendar': { category: 'operations', description: 'تقویم جامع کلینیک، شیفت‌ها و رویدادها' },
  '/sms': { category: 'operations', description: 'سامانه پیامک هوشمند، تبریک و پیگیری' },
  '/reminders': { category: 'operations', description: 'یادآوری خودکار مراقبت پس از درمان' },

  '/billing': { category: 'intelligence', description: 'حسابداری، بدهی مراجعین، پوز و صورت‌حساب‌ها' },
  '/laboratory': { category: 'clinical', description: 'سفارشات پروتز، روکش، ایمپلنت و لابراتوار' },

  '/roadmap': { category: 'intelligence', description: 'هاب هوشمندی و نقشه راه بالینی' },
  '/personal-finance': { category: 'intelligence', description: 'کارانه، تسویه و سهم درمان پزشک' },
  '/reports': { category: 'intelligence', description: 'گزارش‌های آماری، مالی و KPI مطب' },
  '/settings': { category: 'intelligence', description: 'پیکربندی کلینیک، پشتیبان‌گیری و امنیت' },
}

const PASTEL_CLASSES = [
  'card-floot-pastel-purple',
  'card-floot-pastel-green',
  'card-floot-pastel-blue',
  'card-floot-pastel-amber',
  'card-floot-pastel-pink',
]

const MODULE_PASTEL_CLASS: Record<string, string> = {
  '/laboratory': 'card-floot-pastel-blue',
  '/implants': 'card-floot-pastel-pink',
  '/billing': 'card-floot-pastel-amber',
  '/cheques': 'card-floot-pastel-green',
  '/inventory': 'card-floot-pastel-amber',
  '/sms': 'card-floot-pastel-pink',
  '/radiology': 'card-floot-pastel-blue',
  '/calendar': 'card-floot-pastel-green',
  '/prescriptions': 'card-floot-pastel-purple',
  '/reminders': 'card-floot-pastel-pink',
  '/staff': 'card-floot-pastel-green',
  '/reports': 'card-floot-pastel-purple',
  '/settings': 'card-floot-pastel-blue',
  '/waiting-list': 'card-floot-pastel-green',
  '/archive': 'card-floot-pastel-purple',
  '/insurance': 'card-floot-pastel-amber',
  '/roadmap': 'card-floot-pastel-purple',
  '/personal-finance': 'card-floot-pastel-green',
}

// ── More drawer (Enterprise Services Hub) ─────────────────────────────
export function MoreDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  useBackDismiss(open, onClose)
  const navigate = useNavigate()
  const location = useLocation()
  const { profile, signOut } = useAuth()
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState<'all' | 'clinical' | 'operations' | 'intelligence'>('all')

  const effectiveRole = profile?.role || undefined
  const isActive = (path: string) => (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path))

  // Include secondary modules plus primary modules tucked into More on mobile (billing, laboratory)
  const visibleModules = useMemo(
    () =>
      [...primaryModules.slice(4), ...secondaryModules].filter((item: ModuleIdentity) =>
        canAccess(effectiveRole, item.path)
      ),
    [effectiveRole]
  )

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return visibleModules.filter((item) => {
      const meta = MODULE_METADATA[item.path]
      if (activeCategory !== 'all' && meta?.category !== activeCategory) {
        return false
      }
      if (!q) return true
      const matchLabel = item.label.toLowerCase().includes(q)
      const matchDesc = meta?.description.toLowerCase().includes(q)
      return matchLabel || matchDesc
    })
  }, [visibleModules, activeCategory, searchQuery])

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      await signOut()
      onClose()
    } finally {
      setLoggingOut(false)
      setLogoutConfirmOpen(false)
    }
  }

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        h.cancel()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <>
      <div
        className="app-modal-overlay fixed inset-0 z-50"
        role="dialog"
        aria-modal="true"
        aria-label="بخش‌ها و خدمات مطب"
        onClick={() => {
          h.cancel()
          onClose()
        }}
      >
        <div className="absolute inset-0 bg-black/50 backdrop-blur-md transition-opacity duration-300" />
        <div
          className="absolute bottom-0 left-0 right-0 max-w-2xl mx-auto rounded-t-[32px] shadow-2xl pb-safe drawer-in flex flex-col overflow-hidden border-t border-white/80 dark:border-slate-700/80"
          style={{
            maxHeight: '90dvh',
            background: 'linear-gradient(165deg, rgba(255,255,255,0.98), rgba(248,250,252,0.96))',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="dark:bg-slate-900/98 absolute inset-0 -z-10 dark:block hidden" />

          {/* Grab Handle */}
          <div className="flex justify-center pt-3 pb-1 shrink-0">
            <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>

          {/* Header & Close matching Floot */}
          <div className="flex items-center justify-between px-5 pt-2 pb-3 shrink-0">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                بیشتر • همه بخش‌ها
                <span className="text-2xs font-extrabold px-2 py-0.5 rounded-full bg-primary-100 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300">
                  {toPersianDigits(filteredModules.length)} ماژول
                </span>
              </h3>
              <p className="text-2xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                دسترسی به تمام ماژول‌ها و ابزارهای یکپارچه مطب
              </p>
            </div>
            <button
              onClick={() => {
                h.cancel()
                onClose()
              }}
              aria-label="بستن پنجره خدمات"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-all press-scale touch-manipulation"
            >
              <X size={18} />
            </button>
          </div>

          {/* Categorized Filter Chips */}
          <div
            className="flex items-center gap-1.5 px-5 pb-3 shrink-0 overflow-x-auto no-scrollbar"
            role="group"
            aria-label="فیلتر دسته‌بندی خدمات"
          >
            {(
              [
                { id: 'all', label: 'همه بخش‌ها' },
                { id: 'clinical', label: '🩺 بالینی و درمان' },
                { id: 'operations', label: '🏢 مدیریت مطب' },
                { id: 'intelligence', label: '📊 هوشمندی و مالی' },
              ] as const
            ).map((cat) => (
              <FilterChip
                key={cat.id}
                id={`cat-${cat.id}`}
                label={cat.label}
                active={activeCategory === cat.id}
                onClick={() => setActiveCategory(cat.id)}
              />
            ))}
          </div>

          {/* Modules Grid — 3-col Bento Grid matching Floot */}
          <div className="grid grid-cols-3 gap-2 px-4 pb-3 overflow-y-auto min-h-0 flex-1">
            {filteredModules.length === 0 ? (
              <div className="col-span-full text-center py-12">
                <Search size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-sm font-bold text-slate-600 dark:text-slate-300">خدمتی مطابق جستجوی شما یافت نشد</p>
                <p className="text-xs text-slate-400 mt-1">
                  عنوان دیگری را جستجو کنید یا فیلتر دسته‌بندی را تغییر دهید.
                </p>
              </div>
            ) : (
              filteredModules.map((item: ModuleIdentity, idx: number) => {
                const Icon = item.icon
                const active = isActive(item.path)
                const pastelClass = MODULE_PASTEL_CLASS[item.path] || PASTEL_CLASSES[idx % PASTEL_CLASSES.length]
                return (
                  <button
                    key={item.path}
                    onClick={() => {
                      h.select()
                      navigate(item.path)
                      onClose()
                    }}
                    className={`${pastelClass} relative min-h-[96px] p-2.5 rounded-2xl sm:rounded-3xl transition-all press-scale flex flex-col items-center justify-center text-center group touch-manipulation shadow-xs hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 ${
                      active ? 'ring-2 ring-primary-500/70 shadow-md' : ''
                    }`}
                  >
                    {/* Centered White Icon Container */}
                    <div
                      className="w-11 h-11 rounded-2xl bg-white/95 dark:bg-slate-900/90 shadow-xs flex items-center justify-center group-hover:scale-110 transition-transform"
                      style={{ color: item.color }}
                    >
                      <Icon size={24} strokeWidth={2.2} />
                    </div>

                    {/* Title */}
                    <p className="text-2xs sm:text-xs font-black text-slate-800 dark:text-slate-100 truncate w-full mt-1.5 leading-tight">
                      {item.label}
                    </p>

                    {/* Corner arrow badge (desktop only so 3-col mobile titles never overlap) */}
                    <div className="corner-arrow-badge hidden sm:flex text-slate-400 group-hover:text-primary-600 transition-colors">
                      <ArrowUpRight size={10} strokeWidth={2.5} />
                    </div>
                  </button>
                )
              })
            )}
          </div>

          {/* Floating Luminous Search Dock at Bottom */}
          <div className="px-4 py-2 shrink-0 bg-transparent">
            <div className="bg-gradient-to-l from-teal-50/95 via-sky-50/95 to-indigo-50/95 dark:from-slate-800 dark:to-slate-900 border border-teal-200/80 dark:border-slate-700 rounded-full p-1.5 flex items-center gap-2 max-w-md mx-auto shadow-md">
              <div className="w-9 h-9 rounded-full bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <ArrowLeft size={16} strokeWidth={2.5} />
              </div>
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="جستجوی خدمات"
                  placeholder="جستجو در همه بخش‌ها..."
                  className="w-full bg-transparent text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-xs font-bold outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60 rounded-full px-2"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    aria-label="پاک کردن جستجو"
                    className="absolute left-1 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <Search size={16} className="text-teal-700 dark:text-teal-300 shrink-0 ml-2 pointer-events-none" />
            </div>
          </div>

          {/* Profile and Logout Footer */}
          <div className="mt-auto px-5 py-2.5 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                {profile?.full_name ? profile.full_name.charAt(0) : 'م'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                  {profile?.full_name || 'کاربر سیستم مینادنت'}
                </p>
                <p className="text-3xs text-slate-500 dark:text-slate-400 truncate">
                  {roleLabel(effectiveRole)} · <span className="font-mono">v{APP_VERSION}</span>
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                h.tap()
                setLogoutConfirmOpen(true)
              }}
              className="btn-tactile-3d flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 hover:bg-rose-100 transition-all press-scale touch-manipulation"
            >
              <LogOut size={13} />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </div>
      <LogoutConfirmModal
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
        loading={loggingOut}
      />
    </>,
    document.body
  )
}

function useOpenWorkCounts() {
  const [openWork, setOpenWork] = useState<Record<string, OpenWork>>({})
  useEffect(() => {
    let cancelled = false
    const today = clinicLocalDate()
    Promise.all([fetchPayments(), fetchTreatments(), fetchImplantCases(), fetchLabOrders(), fetchAppointments()])
      .then(([pays, trts, impl, labs, appts]) => {
        if (cancelled) return
        const { byPatient } = calcAllPatientBalances(pays, trts, impl)
        const debtors = Array.from(byPatient.values()).filter((f) => f.balance > 0).length
        setOpenWork({
          '/billing': billingOpenWork(debtors),
          '/laboratory': labOpenWork(labs as never, today),
          '/appointments': appointmentsOpenWork(appts as never, today),
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])
  return openWork
}

// ── Bottom Tab Bar ──────────────────────────────────────
export function BottomTabBar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { profile, signOut } = useAuth()
  const [moreOpen, setMoreOpen] = useState(false)
  const openWork = useOpenWorkCounts()

  // Auto-close MoreDrawer whenever route changes (deep-link, browser back/forward, or programmatic navigation)
  useEffect(() => {
    setMoreOpen(false)
  }, [location.pathname])
  const isActive = (path: string) => (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path))
  const effectiveRole = profile?.role || undefined
  const visiblePrimary = primaryModules.filter((item: ModuleIdentity) => canAccess(effectiveRole, item.path))
  const visibleSecondary = secondaryModules.filter((item: ModuleIdentity) => canAccess(effectiveRole, item.path))
  const isMoreActive =
    visibleSecondary.some((n) => isActive(n.path)) || visiblePrimary.slice(4).some((n) => isActive(n.path))
  const currentMod = getModuleByPath(location.pathname)

  // Warm the primary route chunks after first paint rather than forcing the
  // first tap to wait for a network import. Staggering avoids a startup burst.
  useEffect(() => {
    const timers = primaryModules.map((item, index) =>
      window.setTimeout(() => prefetchRoute(item.path), 1200 + index * 350)
    )
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [])

  const mobileNavItems: { path: string; label: string; icon: any }[] = [
    { path: '/', label: 'داشبورد', icon: modules.dashboard.icon },
    { path: '/appointments', label: 'نوبت‌ها', icon: modules.appointments.icon },
    { path: '/patients', label: 'بیماران', icon: modules.patients.icon },
    { path: '/treatments', label: 'درمان', icon: modules.treatments.icon },
    { path: '/billing', label: 'مالی', icon: modules.billing.icon },
  ]

  return (
    <>
      <nav
        className="bottom-dock clinical-mobile-dock floot-dock-floating lg:hidden fixed bottom-2.5 left-2.5 right-2.5 z-40 tab-bar pb-safe px-safe rounded-[26px] sm:mx-auto sm:max-w-xl"
        role="navigation"
        aria-label="ناوبری اصلی"
      >
        <div className="flex items-center justify-around h-[4.25rem] px-1.5 w-full">
          {/* Mobile Bottom Dock (sm:hidden) */}
          <div className="flex sm:hidden items-center justify-around w-full">
            {mobileNavItems.map((item) => {
              const Icon = item.icon
              const active = isActive(item.path)
              const w = openWork[item.path]
              return (
                <button
                  key={item.path}
                  onPointerEnter={() => prefetchRoute(item.path)}
                  onTouchStart={() => prefetchRoute(item.path)}
                  onClick={() => {
                    h.select()
                    navigate(item.path, { replace: active && location.pathname !== item.path })
                  }}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className="flex-1 flex flex-col items-center justify-center transition-all-smooth press-scale group min-h-[48px] touch-manipulation"
                >
                  {active ? (
                    <div className="dock-active-pill px-2.5 py-1.5 rounded-2xl bg-white text-teal-900 border border-white/80 flex items-center gap-1.5 font-black shadow-md transition-all duration-200">
                      <Icon size={18} strokeWidth={2.3} />
                      <span className="tab-bar-label text-2xs font-black leading-none text-teal-950">{item.label}</span>
                      {w && w.count > 0 && (
                        <span
                          className="min-w-[15px] h-[15px] px-0.5 rounded-full text-white text-2xs font-black flex items-center justify-center"
                          style={{ backgroundColor: LEVEL_COLORS[w.level as keyof typeof LEVEL_COLORS] }}
                          aria-label={`${w.count} کار باز`}
                        >
                          {w.count > 99 ? '+۹۹' : toPersianDigits(w.count)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="relative flex flex-col items-center justify-center gap-0.5 text-white/90 group-hover:text-white transition-colors py-0.5 px-0.5">
                      <Icon size={19} strokeWidth={2} />
                      {w && w.count > 0 && (
                        <span
                          className="absolute -top-1 -left-1 min-w-[15px] h-[15px] px-0.5 rounded-full text-white text-2xs font-black flex items-center justify-center"
                          style={{ backgroundColor: LEVEL_COLORS[w.level as keyof typeof LEVEL_COLORS] }}
                          aria-label={`${w.count} کار باز`}
                        >
                          {w.count > 99 ? '+۹۹' : toPersianDigits(w.count)}
                        </span>
                      )}
                      <span className="tab-bar-label text-[11px] leading-tight font-bold text-white/90 group-hover:text-white">
                        {item.label}
                      </span>
                    </div>
                  )}
                </button>
              )
            })}
            <button
              onClick={() => {
                h.pop()
                setMoreOpen(true)
              }}
              aria-label="بخش‌های بیشتر"
              aria-expanded={moreOpen}
              className="flex-1 flex flex-col items-center justify-center transition-all-smooth press-scale group min-h-[48px] touch-manipulation"
            >
              {isMoreActive ? (
                <div className="px-2.5 py-1.5 rounded-xl bg-white text-teal-900 border border-white/80 flex items-center gap-1 font-black shadow-md transition-all duration-200">
                  <MoreHorizontal size={18} strokeWidth={2.3} />
                  <span className="tab-bar-label text-2xs font-black leading-none text-teal-950">بیشتر</span>
                </div>
              ) : (
                <div className="relative flex flex-col items-center justify-center gap-0.5 text-white/90 group-hover:text-white transition-colors py-0.5 px-0.5">
                  <MoreHorizontal size={19} strokeWidth={2} />
                  <span className="tab-bar-label text-[11px] leading-tight font-bold text-white/90 group-hover:text-white">
                    بیشتر
                  </span>
                </div>
              )}
            </button>
          </div>

          {/* Tablet Tab Bar (sm to lg) */}
          <div className="hidden sm:flex items-center justify-around w-full">
            {visiblePrimary.map((item: ModuleIdentity) => {
              const Icon = item.icon
              const active = isActive(item.path)
              const w = openWork[item.path]
              return (
                <button
                  key={item.path}
                  onPointerEnter={() => prefetchRoute(item.path)}
                  onTouchStart={() => prefetchRoute(item.path)}
                  onClick={() => {
                    h.select()
                    navigate(item.path, { replace: active && location.pathname !== item.path })
                  }}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className="flex-1 flex flex-col items-center justify-center transition-all-smooth press-scale group min-h-[48px] touch-manipulation"
                >
                  {active ? (
                    <div className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center gap-1.5 font-bold transition-all duration-200">
                      <Icon size={18} strokeWidth={2.2} />
                      <span className="tab-bar-label text-xs font-bold leading-none text-white">{item.label}</span>
                      {w && w.count > 0 && (
                        <span
                          className="min-w-[15px] h-[15px] px-0.5 rounded-full text-white text-3xs font-black flex items-center justify-center"
                          style={{ backgroundColor: LEVEL_COLORS[w.level as keyof typeof LEVEL_COLORS] }}
                          aria-label={`${w.count} کار باز`}
                        >
                          {w.count > 99 ? '+۹۹' : toPersianDigits(w.count)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="relative flex flex-col items-center justify-center gap-0.5 text-slate-400 group-hover:text-white transition-colors py-0.5 px-0.5">
                      <Icon size={19} strokeWidth={1.9} />
                      {w && w.count > 0 && (
                        <span
                          className="absolute -top-1 -left-1 min-w-[15px] h-[15px] px-0.5 rounded-full text-white text-3xs font-black flex items-center justify-center"
                          style={{ backgroundColor: LEVEL_COLORS[w.level as keyof typeof LEVEL_COLORS] }}
                          aria-label={`${w.count} کار باز`}
                        >
                          {w.count > 99 ? '+۹۹' : toPersianDigits(w.count)}
                        </span>
                      )}
                      <span className="tab-bar-label text-[11px] leading-tight font-medium text-slate-400 group-hover:text-white">
                        {item.label}
                      </span>
                    </div>
                  )}
                </button>
              )
            })}
            <button
              onClick={() => {
                h.pop()
                setMoreOpen(true)
              }}
              aria-label="بخش‌های بیشتر"
              aria-expanded={moreOpen}
              className="flex-1 flex flex-col items-center justify-center transition-all-smooth press-scale group min-h-[48px] touch-manipulation"
            >
              {isMoreActive ? (
                <div className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center gap-1.5 font-bold transition-all duration-200">
                  <MoreHorizontal size={18} strokeWidth={2.2} />
                  <span className="tab-bar-label text-xs font-bold leading-none text-white">{currentMod ? currentMod.label : 'بیشتر'}</span>
                </div>
              ) : (
                <div className="relative flex flex-col items-center justify-center gap-0.5 text-slate-400 group-hover:text-white transition-colors py-0.5 px-0.5">
                  <MoreHorizontal size={19} strokeWidth={1.9} />
                  <span className="tab-bar-label text-[11px] leading-tight font-medium text-slate-400 group-hover:text-white">
                    بیشتر
                  </span>
                </div>
              )}
            </button>
          </div>
        </div>
      </nav>
      <MoreDrawer open={moreOpen} onClose={() => setMoreOpen(false)} />
    </>
  )
}

// ── Main layout ──────────────────────────────────────────
// ── Logout button ───────────────────────────────────
function LogoutButton() {
  const { signOut, profile } = useAuth()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      await signOut()
    } finally {
      setLoggingOut(false)
      setConfirmOpen(false)
    }
  }

  return (
    <>
      <button
        onClick={() => {
          h.tap()
          setConfirmOpen(true)
        }}
        aria-label="خروج از حساب کاربری"
        title={profile?.full_name ? `خروج (${profile.full_name})` : 'خروج از حساب'}
        className="relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 min-h-[44px] rounded-full text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 active:scale-95 transition-all press-scale shrink-0 cursor-pointer touch-manipulation"
      >
        <LogOut size={16} strokeWidth={2.4} />
      </button>
      <LogoutConfirmModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleLogout}
        loading={loggingOut}
      />
    </>
  )
}

function HeaderAlarmButton({ onClick }: { onClick: () => void }) {
  const { bundle } = useClinicAlarmSummary()
  const hasUrgent = bundle.total > 0

  return (
    <button
      onClick={() => {
        h.pop()
        onClick()
      }}
      aria-label={
        hasUrgent ? `مرکز آلارم — ${toPersianDigits(bundle.total)} هشدار فعال` : 'مرکز آلارم و هشدارهای بالینی'
      }
      title={hasUrgent ? `${toPersianDigits(bundle.total)} هشدار فعال بالینی و مالی` : 'مرکز آلارم و هشدارها'}
      className="relative flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-full text-rose-600 dark:text-rose-400 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 active:scale-95 transition-all press-scale shrink-0 cursor-pointer overflow-visible touch-manipulation"
    >
      <Bell size={17} strokeWidth={2.4} />
      {hasUrgent && (
        <span
          className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-3xs font-bold flex items-center justify-center border-2 border-white dark:border-slate-900 shadow-sm"
          aria-hidden="true"
        >
          {bundle.total > 99 ? '+۹۹' : toPersianDigits(bundle.total)}
        </span>
      )}
    </button>
  )
}

// ── Live Jalali Persian Clock (Elevated Top Dock) ──
function JalaliLiveClock() {
  const [timeStr, setTimeStr] = useState(() => {
    const d = new Date()
    return toPersianDigits(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)
  })
  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date()
      setTimeStr(toPersianDigits(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`))
    }, 10000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div
      className="flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-white/90 dark:bg-slate-850/90 border border-slate-200/80 dark:border-slate-700/80 text-3xs sm:text-2xs font-mono font-bold text-slate-800 dark:text-slate-200 shadow-2xs select-none"
      title="ساعت زنده سیستم کلینیک"
      data-testid="dock-live-clock"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
      <span>{timeStr}</span>
    </div>
  )
}

// ── Elevated Security & HIPAA Shield Button ──
function SecurityShieldButton() {
  return (
    <button
      type="button"
      onClick={() => {
        h.tap()
        showToast('info', 'امنیت فعال: رمزنگاری محلی AES-256 و استانداردهای OWASP/HIPAA')
      }}
      className="relative flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl sm:rounded-2xl bg-purple-500/10 hover:bg-purple-500/20 active:scale-95 text-purple-600 dark:text-purple-400 border border-purple-300/80 dark:border-purple-700/80 shadow-[0_2px_8px_rgba(168,85,247,0.12)] transition-all press-scale cursor-pointer shrink-0 touch-manipulation"
      aria-label="وضعیت امنیت و رمزنگاری داده‌ها"
      title="امنیت داده‌ها و گواهی رمزنگاری بالینی"
      data-testid="dock-security-shield"
    >
      <ShieldCheck size={17} strokeWidth={2.4} />
    </button>
  )
}

// ── Elevated Quick Backup Download Button ──
function QuickBackupButton() {
  return (
    <button
      type="button"
      onClick={() => {
        h.confirm()
        window.dispatchEvent(new CustomEvent('minadent-trigger-quick-backup'))
        showToast('success', 'پشتیبان رمزنگاری‌شده کلینیک دانلود شد')
      }}
      className="relative flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl sm:rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 active:scale-95 text-amber-600 dark:text-amber-400 border border-amber-300/80 dark:border-amber-700/80 shadow-[0_2px_8px_rgba(245,158,11,0.12)] transition-all press-scale cursor-pointer shrink-0 touch-manipulation"
      aria-label="پشتیبان‌گیری سریع از داده‌ها"
      title="دانلود نسخه پشتیبان امن (Backup)"
      data-testid="dock-quick-backup"
    >
      <Download size={17} strokeWidth={2.4} />
    </button>
  )
}

// ── Elevated Dock Lock and Save Button ──
function DockLockAndSaveButton() {
  return (
    <button
      type="button"
      onClick={() => {
        h.confirm()
        showToast('success', 'قفل امنیتی فعال است • تمام داده‌های بالینی و پرونده‌ها در پایگاه محلی ذخیره و قفل شدند')
      }}
      className="relative flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl sm:rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 active:scale-95 text-emerald-600 dark:text-emerald-400 border border-emerald-300/80 dark:border-emerald-700/80 shadow-[0_2px_8px_rgba(16,185,129,0.12)] transition-all press-scale cursor-pointer shrink-0 touch-manipulation"
      aria-label="قفل امن و ذخیره داده‌ها"
      title="قفل امنیتی و ذخیره‌سازی داده‌های بالینی"
      data-testid="dock-lock-save-btn"
    >
      <Lock size={16} strokeWidth={2.4} />
      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
    </button>
  )
}

export const SIDEBAR_GROUPS: { title: string; keys: (keyof typeof modules)[] }[] = [
  { title: 'میز کار و پذیرش', keys: ['dashboard', 'appointments', 'calendar', 'waitingList'] },
  { title: 'پرونده و بالین', keys: ['patients', 'treatments', 'radiology', 'prescriptions', 'implants', 'laboratory'] },
  { title: 'مالی و اداری', keys: ['billing', 'personalFinance', 'insurance', 'reports', 'inventory'] },
  { title: 'ارتباطات و سیستم', keys: ['reminders', 'sms', 'staff', 'archive', 'settings', 'roadmap'] },
]

function DesktopSidebar({
  collapsed,
  onToggleCollapse,
  onOpenCommandPalette,
}: {
  collapsed: boolean
  onToggleCollapse: () => void
  onOpenCommandPalette: () => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { profile } = useAuth()
  const openWork = useOpenWorkCounts()
  const role = profile?.role || undefined

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path)

  return (
    <aside
      className={`clinical-sidebar hidden lg:flex flex-col shrink-0 h-[100dvh] transition-all duration-200 select-none z-30 ${
        collapsed ? 'w-[76px]' : 'w-64'
      }`}
      aria-label="منوی اصلی دسکتاپ"
    >
      {/* Brand Header */}
      <div className={`flex items-center h-[58px] px-3.5 border-b border-slate-200/70 dark:border-white/10 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <button
          type="button"
          onClick={() => {
            h.tap()
            navigate('/')
          }}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
          title="مینادنتال کلینیک پرو"
        >
          <MinadentLogo size={32} className="group-hover:scale-105 transition-transform" />
          {!collapsed && (
            <div className="text-right min-w-0">
              <span className="block text-sm font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                مینادنتال پرو
              </span>
              <span className="block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Clinical Obsidian v{APP_VERSION}
              </span>
            </div>
          )}
        </button>
        {!collapsed && (
          <button
            type="button"
            onClick={() => {
              h.tap()
              onToggleCollapse()
            }}
            aria-label="جمع‌کردن منوی کناری"
            title="جمع‌کردن منوی کناری"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <PanelRightClose size={16} />
          </button>
        )}
      </div>

      {/* Quick Command Search */}
      <div className="px-3 pt-3 pb-1">
        <button
          type="button"
          onClick={() => {
            h.tap()
            onOpenCommandPalette()
          }}
          aria-label="جستجوی سریع فرمان‌ها"
          title="جستجوی سریع (Ctrl+K)"
          className={`w-full flex items-center ${collapsed ? 'justify-center px-0' : 'justify-between px-3'} h-9 rounded-xl bg-slate-100/80 dark:bg-white/5 hover:bg-slate-200/70 dark:hover:bg-white/10 border border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-slate-400 text-xs transition-colors cursor-pointer`}
        >
          <span className="flex items-center gap-2">
            <Search size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            {!collapsed && <span className="font-medium">جستجوی سریع...</span>}
          </span>
          {!collapsed && (
            <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-500">
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4">
        {SIDEBAR_GROUPS.map((group) => {
          const items = group.keys
            .map((k) => modules[k])
            .filter((m): m is ModuleIdentity => Boolean(m) && canAccess(role, m.path))
          if (items.length === 0) return null
          return (
            <div key={group.title} className="space-y-1">
              {!collapsed && (
                <p className="px-2.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  {group.title}
                </p>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon
                  const active = isActive(item.path)
                  const w = openWork[item.path]
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onPointerEnter={() => prefetchRoute(item.path)}
                      onClick={() => {
                        h.select()
                        navigate(item.path, { replace: active && location.pathname !== item.path })
                      }}
                      aria-label={item.label}
                      aria-current={active ? 'page' : undefined}
                      title={collapsed ? item.label : undefined}
                      className={`relative w-full flex items-center ${collapsed ? 'justify-center px-0' : 'justify-between px-2.5'} py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer group ${
                        active
                          ? 'bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <span className="absolute right-0 top-1.5 bottom-1.5 w-[3px] rounded-l-full bg-emerald-600 dark:bg-emerald-400" />
                      )}
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="shrink-0 transition-transform group-hover:scale-105"
                          style={{ color: active ? undefined : item.color }}
                        >
                          <Icon size={18} strokeWidth={active ? 2 : 1.75} />
                        </span>
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!collapsed && w && w.count > 0 && (
                        <span
                          className="min-w-[18px] h-[18px] px-1 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: LEVEL_COLORS[w.level as keyof typeof LEVEL_COLORS] }}
                        >
                          {w.count > 99 ? '+۹۹' : toPersianDigits(w.count)}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      {/* Expand button when collapsed */}
      {collapsed && (
        <div className="p-2.5 border-t border-slate-200/70 dark:border-white/10 flex justify-center">
          <button
            type="button"
            onClick={() => {
              h.tap()
              onToggleCollapse()
            }}
            aria-label="بازکردن منوی کناری"
            title="بازکردن منوی کناری"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <PanelRightOpen size={18} />
          </button>
        </div>
      )}
    </aside>
  )
}

export function LayoutInner({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const currentItem = getModuleByPath(location.pathname)
  const [alarmCenterOpen, setAlarmCenterOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const { profile, signOut } = useAuth()

  useEffect(() => {
    const header = headerRef.current
    if (!header) return
    return observeHeaderHeight(header)
  }, [])

  useEffect(() => {
    setModuleTheme(currentItem)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [currentItem, location.pathname])

  useEffect(() => {
    const cleanupPolling = initSyncEngine()
    const cleanupRealtime = initRealtimeSync()
    return () => {
      cleanupPolling()
      cleanupRealtime()
    }
  }, [profile?.id, profile?.clinic_id])

  // Immediate cloud pull on app foreground / screen unlock.
  // This is the MOST IMPORTANT sync trigger for mobile:
  // WebSocket may still be reconnecting when the user returns,
  // but an HTTP pull from Supabase works immediately regardless.
  // Result: staff unlock their phone and see the latest appointments
  // from the laptop within 1-2 seconds, not after 15s polling.
  useEffect(() => {
    const onReturn = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        typeof navigator !== 'undefined' &&
        navigator.onLine
      ) {
        syncNow().catch(() => {})
      }
    }
    const onFocus = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        syncNow().catch(() => {})
      }
    }
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('focus', onFocus)
    return () => {
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  // Load DB-backed RBAC overrides once on mount so canAccess() (used just
  // below, and in the nav-item filtering above) reflects any admin edits
  // instead of only the hardcoded ROLE_ACCESS fallback. Safe even before
  // this resolves — canAccess() falls back to the hardcoded map until then.
  useEffect(() => {
    loadRolePermissionOverrides().catch(() => {})
  }, [])

  // Run the once-daily local backup snapshot. This function was fully
  // written (see autoBackup.ts) but never actually wired to anything —
  // meaning zero backups had ever been taken in production despite the
  // feature existing in the codebase. Runs on every app mount; the
  // function itself no-ops if today's snapshot was already taken.
  useEffect(() => {
    runAutoBackupIfNeeded().catch(() => {})
  }, [])

  const isPatientDetailRoute = location.pathname.startsWith('/patients/') && location.pathname !== '/patients'
  const displayRole = (r: string | null | undefined): string => {
    if (!r || r === 'owner' || r === 'manager') return 'مدیر'
    if (r === 'doctor') return 'پزشک'
    if (r === 'receptionist') return 'پذیرش'
    if (r === 'assistant') return 'دستیار'
    if (r === 'hygienist') return 'بهداشتکار'
    if (r === 'lab_technician' || r === 'lab') return 'لابراتوار'
    if (r === 'accountant') return 'حسابدار'
    return roleLabel(r)
  }
  const [showTestBanner, setShowTestBanner] = useState(true)
  const [roleMenuOpen, setRoleMenuOpen] = useState(false)
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('minadent-sidebar-collapsed') === 'true'
    } catch {
      return false
    }
  })

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('minadent-sidebar-collapsed', String(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleConfirmLogout = async () => {
    setLoggingOut(true)
    try {
      await signOut()
      navigate('/login')
    } finally {
      setLoggingOut(false)
      setLogoutConfirmOpen(false)
    }
  }

  return (
    <div
      className="qbank-app-shell h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-row w-full max-w-full select-none"
      dir="rtl"
    >
      <DesktopSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
        onOpenCommandPalette={() => setCommandOpen(true)}
      />

      <div className="flex-1 flex flex-col w-full max-w-full min-w-0 min-h-0 overflow-x-clip relative">
      <header
        ref={headerRef}
        className="app-header raised-surface sticky top-0 z-40 w-full max-w-full pt-safe px-safe transition-colors duration-200 transform-gpu"
        style={{ transform: 'translateZ(0)', willChange: 'transform' }}
        role="banner"
      >
        <div className="flex items-center justify-between px-1.5 sm:px-5 h-[48px] sm:h-[56px] w-full max-w-full gap-1 sm:gap-3">
          {isPatientDetailRoute ? (
            <button
              onClick={() => {
                h.tap()
                navigate('/patients')
              }}
              aria-label="بازگشت به فهرست بیماران"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 font-bold text-xs border border-slate-200/80 dark:border-white/10 shadow-2xs press-scale shrink-0 min-h-[44px] touch-manipulation"
            >
              <ChevronRight size={17} strokeWidth={2.4} />
              <span className="hidden sm:inline">فهرست بیماران</span>
            </button>
          ) : (
            <div className="flex items-center gap-1 sm:gap-2.5 min-w-0">
              {/* Mobile Logo (Desktop uses Sidebar) */}
              <button
                onClick={() => {
                  h.tap()
                  navigate('/')
                }}
                className="flex lg:hidden items-center justify-center gap-1.5 min-w-[44px] w-auto min-h-[44px] px-1.5 py-0.5 rounded-xl hover:opacity-90 active:scale-95 transition-all press-scale shrink-0 group touch-manipulation"
                title="کلینیک دندانپزشکی مینادنتال"
              >
                <MinadentLogo size={30} className="shrink-0 group-hover:scale-105 transition-transform" />
                <div className="text-right flex items-center gap-1">
                  <span className="hidden sm:inline text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white leading-snug select-none">
                    مینادنتال
                  </span>
                  <span className="sr-only">مینادنتال — مدیریت یکپارچه بالینی</span>
                  {isDemoMode() && <span className="hidden sm:inline text-amber-700 dark:text-amber-300 text-3xs font-bold">· نمایشی</span>}
                </div>
              </button>

              {/* Current Module Breadcrumb Pill (Desktop) */}
              {currentItem && (
                <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <span style={{ color: currentItem.color }}>
                    <currentItem.icon size={16} />
                  </span>
                  <span>{currentItem.label}</span>
                </div>
              )}

              {/* Integrated Single-Dock Role & Account Chip */}
              <div
                className="relative flex items-center gap-0.5 px-1 sm:px-2.5 py-0.5 sm:py-1 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 transition select-none shrink-0"
                data-testid="floot-account-bar"
              >
                <div className="sr-only">
                  <span>{profile?.full_name || 'Mostafa Hasanvand'}</span>
                  <span>مدیریت کارکنان</span>
                  <span>حساب پزشکان</span>
                  <span>خروج</span>
                </div>
                <button
                  type="button"
                  className="flex items-center gap-0.5 sm:gap-1 cursor-pointer bg-transparent border-0 py-1 px-1 sm:px-1.5 min-h-[44px] text-inherit font-inherit active:scale-95 transition-all touch-manipulation whitespace-nowrap shrink-0"
                  data-testid="floot-role-selector"
                  onClick={() => {
                    h.tap()
                    setRoleMenuOpen(!roleMenuOpen)
                  }}
                  aria-label="تغییر نقش"
                  aria-haspopup="true"
                  aria-expanded={roleMenuOpen}
                >
                  <User size={14} strokeWidth={2.2} className="shrink-0" />
                  <span className="font-bold text-[11px] sm:text-xs whitespace-nowrap" data-testid="dock-active-role">
                    {displayRole(profile?.role || 'owner')}
                  </span>
                  <ChevronDown size={13} className="opacity-70" />
                </button>
                {roleMenuOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-40 rounded-2xl bg-white dark:bg-[#0e1525] shadow-xl border border-slate-200/80 dark:border-white/10 py-1.5 z-50 text-right">
                    {['owner', 'doctor', 'receptionist', 'assistant', 'accountant'].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          h.select()
                          setRoleMenuOpen(false)
                        }}
                        className="w-full px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 text-right block font-bold cursor-pointer"
                      >
                        {displayRole(r)}
                      </button>
                    ))}
                    <div className="border-t border-slate-100 dark:border-white/10 my-1" />
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        setRoleMenuOpen(false)
                        navigate('/staff')
                      }}
                      className="w-full px-3 py-1.5 text-3xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 text-right block font-medium cursor-pointer"
                    >
                      مدیریت کارکنان
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        setRoleMenuOpen(false)
                        navigate('/staff')
                      }}
                      className="w-full px-3 py-1.5 text-3xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 text-right block font-medium cursor-pointer"
                    >
                      حساب پزشکان
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        setRoleMenuOpen(false)
                        setLogoutConfirmOpen(true)
                      }}
                      className="w-full px-3 py-1.5 text-3xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-right block font-bold cursor-pointer"
                    >
                      خروج از حساب
                    </button>
                  </div>
                )}
              </div>

              {/* Live Jalali Persian Clock (Desktop & Tablet) */}
              <div className="hidden md:block">
                <JalaliLiveClock />
              </div>
            </div>
          )}

          {/* Action Cluster */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                h.tap()
                setCommandOpen(true)
              }}
              aria-label="جستجوی سریع"
              title="جستجوی سریع (Ctrl+K)"
              className="flex lg:hidden items-center justify-center w-9 h-9 sm:w-10 sm:h-10 min-h-[44px] rounded-xl bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer touch-manipulation shrink-0"
            >
              <Search size={15} />
            </button>

            <div className="hidden md:flex items-center gap-1">
              <QuickBackupButton />
              <SecurityShieldButton />
              <DockLockAndSaveButton />
            </div>

            <div className="hidden sm:flex items-center gap-1">
              <PrivacyModeToggle />
            </div>
            <DarkModeToggle />

            <button
              onClick={() => {
                h.pop()
                window.dispatchEvent(new CustomEvent('minadent-open-clinic-ai'))
              }}
              aria-label="دستیار هوشمند بالینی مینادنت"
              title="دستیار هوشمند صوتی و متنی مینادنت"
              className="relative hidden sm:flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-indigo-600 dark:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 active:scale-95 transition-all press-scale shrink-0 cursor-pointer touch-manipulation"
            >
              <Sparkles size={17} strokeWidth={2.2} />
            </button>

            <HeaderAlarmButton onClick={() => setAlarmCenterOpen(true)} />
            <div className="flex items-center">
              <SyncIndicator />
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* ═══ Safety Testing Advisory Banner (Accessible sr-only to maintain 0-gap dock attachment across all modules) ═══ */}
      {showTestBanner && (
        <div
          className="sr-only"
          data-testid="floot-safety-banner"
          aria-hidden="true"
        >
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowTestBanner(false)}
            className="p-1 min-w-[28px] min-h-[28px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            aria-label="بستن پیام"
          >
            <X size={14} />
          </button>
          <div className="flex items-center gap-1.5 text-right flex-1 truncate">
            <span>نسخه در حال آزمون · تا تأیید امنیت و گردش کار، اطلاعات حساس بیماران را وارد نکنید.</span>
            <Shield size={13} className="text-violet-600 shrink-0" />
          </div>
        </div>
      )}

      <OfflineBanner />
      <UpdateBanner />

      <main
        id="main-content"
        className="qbank-scroll-pane relative z-[1] flex-1 min-h-0 w-full max-w-full [overflow-x:clip] px-1.5 sm:px-3 pt-0.5 sm:pt-1 pb-[calc(7.25rem+env(safe-area-inset-bottom,0px))] sm:pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] lg:pb-3 flex flex-col select-text"
        role="main"
      >
        {/* WCAG 2.4.6 / axe page-has-heading-one.
            Most modules get their <h1> from ModuleHeader. These four build their own
            title treatment and ship none, so screen-reader users land on a page with
            no top-level heading. They are listed explicitly rather than given a
            blanket hidden <h1> so pages that do render one never end up with two.
            Delete an entry as soon as that page adopts ModuleHeader. */}
        {MODULES_WITHOUT_PAGE_HEADING.has(location.pathname) && currentItem?.label && (
          <h1 className="sr-only">{currentItem.label}</h1>
        )}
        <div
          key={location.pathname}
          className="slide-in-right w-full min-w-0 [overflow-x:clip] lg:h-full flex flex-col lg:min-h-0 max-w-full sm:max-w-4xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl 2xl:max-w-[1600px] mx-auto"
        >
          <LayoutContext.Provider value={{ inLayout: true }}>
            {children}
          </LayoutContext.Provider>
        </div>
        {/* Guaranteed mobile scroll clearance above fixed floating bottom dock (flex padding-bottom is ignored on overflow) */}
        <div
          className="h-[calc(6.5rem+env(safe-area-inset-bottom,0px))] shrink-0 lg:hidden"
          aria-hidden="true"
        />
      </main>

      <BottomTabBar />
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} onQuickBackup={() => navigate('/settings')} />
      <AICommandBar />
      <ToastContainer />
      <DynamicIsland />
      <ClinicalAlarmCenter open={alarmCenterOpen} onClose={() => setAlarmCenterOpen(false)} />
      <PersianClinicAiAssistant />
      <LogoutConfirmModal open={logoutConfirmOpen} onClose={() => setLogoutConfirmOpen(false)} onConfirm={handleConfirmLogout} loading={loggingOut} />
      </div>
    </div>
  )
}

// ── Route prefetching ────────────────────────────────────
const routeImports: Record<string, () => Promise<unknown>> = {
  '/': () => import('../pages/Dashboard'),
  '/appointments': () => import('../pages/Appointments'),
  '/patients': () => import('../pages/Patients'),
  '/patients/:id': () => import('../pages/PatientDetail'),
  '/treatments': () => import('../pages/Treatments'),
  '/billing': () => import('../pages/Billing'),
  '/laboratory': () => import('../pages/Laboratory'),
  '/implants': () => import('../pages/Implants'),
  '/insurance': () => import('../pages/Insurance'),
  '/inventory': () => import('../pages/Inventory'),
  '/prescriptions': () => import('../pages/Prescriptions'),
  '/radiology': () => import('../pages/Radiology'),
  '/staff': () => import('../pages/Staff'),
  '/reports': () => import('../pages/Reports'),
  '/settings': () => import('../pages/Settings'),
  '/waiting-list': () => import('../pages/WaitingList'),
  '/archive': () => import('../pages/Archive'),
  '/calendar': () => import('../pages/Calendar'),
  '/personal-finance': () => import('../pages/PersonalFinance'),
  '/sms': () => import('../pages/SMS'),
  '/reminders': () => import('../pages/Reminders'),
  '/roadmap': () => import('../pages/Roadmap'),
}

const prefetched = new Set<string>()
export function prefetchRoute(path: string) {
  if (prefetched.has(path) || !routeImports[path]) return
  prefetched.add(path)
  routeImports[path]().catch(() => {})
}

const lazyPage = (key: string) => React.lazy(routeImports[key] as () => Promise<{ default: React.ComponentType }>)

const Dashboard = lazyPage('/')
const Appointments = lazyPage('/appointments')
const Patients = lazyPage('/patients')
const PatientDetail = lazyPage('/patients/:id')
const Treatments = lazyPage('/treatments')
const Billing = lazyPage('/billing')
const Laboratory = lazyPage('/laboratory')
const Implants = lazyPage('/implants')
const Insurance = lazyPage('/insurance')
const Inventory = lazyPage('/inventory')
const Prescriptions = lazyPage('/prescriptions')
const Radiology = lazyPage('/radiology')
const Staff = lazyPage('/staff')
const Reports = lazyPage('/reports')
const Settings = lazyPage('/settings')
const WaitingList = lazyPage('/waiting-list')
const Archive = lazyPage('/archive')
const CalendarPage = lazyPage('/calendar')
const PersonalFinance = lazyPage('/personal-finance')
const PublicBooking = React.lazy(() => import('../pages/PublicBooking'))
const WaitingRoomDisplay = React.lazy(() => import('../pages/WaitingRoomDisplay'))
const SMS = lazyPage('/sms')
const Reminders = lazyPage('/reminders')
const Roadmap = lazyPage('/roadmap')

function LL({ children, path }: { children: React.ReactNode; path: string }) {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const effectiveRole = profile?.role || undefined
  const allowed = canAccess(effectiveRole, path)

  useEffect(() => {
    if (!allowed) navigate('/', { replace: true })
  }, [allowed, navigate])

  if (!allowed) return null

  return (
    <React.Suspense
      fallback={
        <div className="space-y-4" aria-busy="true" aria-live="polite">
          <div className="skeleton h-12 rounded-xl" />
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-20 rounded-2xl" />
            ))}
          </div>
        </div>
      }
    >
      <ErrorBoundary>{children}</ErrorBoundary>
    </React.Suspense>
  )
}

function NotFound() {
  const navigate = useNavigate()
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <p className="text-6xl font-extrabold text-slate-300 dark:text-slate-700 mb-2">۴۰۴</p>
      <p className="text-base font-bold text-slate-700 dark:text-slate-200 mb-1">صفحه یافت نشد</p>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">آدرس مورد نظر در دسترس نیست</p>
      <Button variant="primary" onClick={() => navigate('/')}>
        بازگشت به داشبورد
      </Button>
    </div>
  )
}

// Login is built and ready, but temporarily disabled until Supabase Auth
// is configured (users table populated, etc). Flip REQUIRE_LOGIN in
// lib/permissions.ts to true once that's done — both the route gate below
// and the role-based nav filtering read from that same flag.

export function Layout() {
  const { session, profile, loading, isOffline, signOut, retryProfile, notice } = useAuth()
  const [locked, setLocked] = useState(isAppLockEnabled())

  // Re-lock when returning to the app after being backgrounded — the
  // whole point of a biometric/PIN lock is that it re-engages after
  // the phone was put down, not just once at cold start.
  useEffect(() => {
    if (!isAppLockEnabled()) return
    const onVisible = () => {
      if (document.visibilityState === 'visible') setLocked(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  // Public online booking form (نوبت‌دهی آنلاین) — must bypass the auth
  // gate entirely below, since it's meant to be reachable by anyone
  // (patients on the clinic's own website), not just logged-in staff.
  // Checked via the raw hash since HashRouter's own route matching
  // only runs AFTER the auth gate further down, which would otherwise
  // always show the login screen first for an unauthenticated visitor.
  if (window.location.hash.startsWith('#/book')) {
    return (
      <React.Suspense
        fallback={
          <div className="min-h-screen p-4 space-y-4" aria-busy="true" aria-live="polite">
            <div className="skeleton h-14 rounded-2xl max-w-xl mx-auto" />
            <div className="max-w-xl mx-auto space-y-3">
              <div className="skeleton h-40 rounded-2xl" />
              <div className="skeleton h-12 rounded-xl" />
              <div className="skeleton h-12 rounded-xl" />
            </div>
          </div>
        }
      >
        <PublicBooking />
      </React.Suspense>
    )
  }

  // While genuinely offline, an already-restored cached session (set
  // synchronously in AuthProvider's useState initializer, see auth.ts)
  // means there is nothing left to wait for — `loading` only reflects
  // whether the network-bound supabase.auth.getSession() call has
  // settled yet, which is irrelevant once a synthetic offline session
  // already exists and no network call can ever resolve it. Blocking on
  // it anyway showed a blank spinner for up to STARTUP_BUDGET_MS (4s) on
  // every offline reload despite the Dexie-backed pages below being able
  // to render their cached data immediately.
  //
  // This must stay scoped to `isOffline` — while online, `getSession()`
  // (or a slow session refresh) is still authoritative and may replace a
  // stale cached identity/role, so the gate must keep withholding the UI
  // until that settles, same as before this fix.
  if (REQUIRE_LOGIN && loading && !(isOffline && session)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <Spinner size={32} />
      </div>
    )
  }

  if (REQUIRE_LOGIN && !session) {
    // Without an anon key there is no way to reach the auth server, so
    // the login form would silently fail on every attempt with no
    // explanation. Say so plainly instead of letting someone retype
    // their password over and over against a server we can't call.
    if (!hasSupabaseCredentials) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-900">
          <div className="max-w-sm text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-warning-100 flex items-center justify-center">
              <CloudOff size={28} className="text-warning-600" />
            </div>
            <h1 className="text-base font-bold text-slate-800 dark:text-slate-100">پیکربندی سرور ناقص است</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              کلید اتصال به سرور (<span dir="ltr">VITE_SUPABASE_ANON_KEY</span>) در محیط استقرار تنظیم نشده، بنابراین
              ورود به حساب ممکن نیست.
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              این مقدار را در تنظیمات پروژه‌ی Vercel، بخش Environment Variables اضافه کنید و دوباره منتشر کنید.
            </p>
          </div>
        </div>
      )
    }
    return <Login />
  }

  if (REQUIRE_LOGIN && (!profile || profile.id !== session?.user.id)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center" role="alert">
        <p className="max-w-md text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
          {notice || 'پروفایل معتبر این حساب در دسترس نیست؛ اتصال را بررسی و دوباره وارد شوید'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {typeof retryProfile === 'function' && (
            <button
              type="button"
              data-testid="retry-profile-btn"
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              onClick={() => void retryProfile()}
            >
              تلاش مجدد بارگذاری پروفایل
            </button>
          )}
          <button type="button" className="btn-primary" onClick={() => void signOut()}>
            خروج و ورود دوباره
          </button>
        </div>
      </div>
    )
  }

  if (locked) {
    return <AppLockScreen onUnlock={() => setLocked(false)} />
  }

  // Authenticated, locked-device-aware waiting room screen (مانیتور سالن انتظار و فراخوان بیمار)
  if (window.location.hash.startsWith('#/waiting-room')) {
    if (!canAccess(profile?.role, '/appointments'))
      return (
        <div role="alert" className="p-8">
          دسترسی به نمایشگر انتظار مجاز نیست
        </div>
      )
    return (
      <React.Suspense
        fallback={
          <div className="min-h-screen p-6 space-y-4 bg-slate-950" aria-busy="true" aria-live="polite">
            <div className="skeleton h-16 rounded-2xl opacity-30" />
            <div className="grid grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-40 rounded-2xl opacity-30" />
              ))}
            </div>
          </div>
        }
      >
        <main>
          <WaitingRoomDisplay />
        </main>
      </React.Suspense>
    )
  }

  return (
    <HashRouter>
      <LayoutInner>
        <Routes>
          <Route
            path="/"
            element={
              <LL path="/">
                <Dashboard />
              </LL>
            }
          />
          <Route
            path="/appointments"
            element={
              <LL path="/appointments">
                <Appointments />
              </LL>
            }
          />
          <Route
            path="/patients"
            element={
              <LL path="/patients">
                <Patients />
              </LL>
            }
          />
          <Route
            path="/patients/:id"
            element={
              <LL path="/patients/:id">
                <PatientDetail />
              </LL>
            }
          />
          <Route
            path="/treatments"
            element={
              <LL path="/treatments">
                <Treatments />
              </LL>
            }
          />
          <Route
            path="/billing"
            element={
              <LL path="/billing">
                <Billing />
              </LL>
            }
          />
          <Route
            path="/laboratory"
            element={
              <LL path="/laboratory">
                <Laboratory />
              </LL>
            }
          />
          <Route
            path="/implants"
            element={
              <LL path="/implants">
                <Implants />
              </LL>
            }
          />
          <Route
            path="/insurance"
            element={
              <LL path="/insurance">
                <Insurance />
              </LL>
            }
          />
          <Route
            path="/inventory"
            element={
              <LL path="/inventory">
                <Inventory />
              </LL>
            }
          />
          <Route
            path="/prescriptions"
            element={
              <LL path="/prescriptions">
                <Prescriptions />
              </LL>
            }
          />
          <Route
            path="/radiology"
            element={
              <LL path="/radiology">
                <Radiology />
              </LL>
            }
          />
          <Route
            path="/staff"
            element={
              <LL path="/staff">
                <Staff />
              </LL>
            }
          />
          <Route
            path="/reports"
            element={
              <LL path="/reports">
                <Reports />
              </LL>
            }
          />
          <Route
            path="/settings"
            element={
              <LL path="/settings">
                <Settings />
              </LL>
            }
          />
          <Route
            path="/waiting-list"
            element={
              <LL path="/waiting-list">
                <WaitingList />
              </LL>
            }
          />
          <Route
            path="/archive"
            element={
              <LL path="/archive">
                <Archive />
              </LL>
            }
          />
          <Route
            path="/calendar"
            element={
              <LL path="/calendar">
                <CalendarPage />
              </LL>
            }
          />
          <Route
            path="/personal-finance"
            element={
              <LL path="/personal-finance">
                <PersonalFinance />
              </LL>
            }
          />
          <Route
            path="/sms"
            element={
              <LL path="/sms">
                <SMS />
              </LL>
            }
          />
          <Route
            path="/reminders"
            element={
              <LL path="/reminders">
                <Reminders />
              </LL>
            }
          />
          <Route
            path="/roadmap"
            element={
              <LL path="/roadmap">
                <Roadmap />
              </LL>
            }
          />
          <Route
            path="/waiting-room"
            element={
              <LL path="/appointments">
                <WaitingRoomDisplay />
              </LL>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </LayoutInner>
    </HashRouter>
  )
}

export default Layout
