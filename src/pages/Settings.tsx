import { clinicLocalDate } from '../lib/clinicDate'
// Settings.tsx — Full management: doctors, units, procedures, SMS, packages, categories
import { useState, useEffect, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useOptionalAuth } from '../lib/auth'
import { requestConfirm } from '../components/ConfirmDialog'
import {
  Building2,
  Hash,
  Package,
  Save,
  Cloud,
  Download,
  Upload,
  Vibrate,
  Volume2,
  Database,
  RefreshCw,
  Smartphone,
  Shield,
  AlertTriangle,
  Wifi,
  Plus,
  Edit2,
  Trash2,
  Archive,
  Delete,
  Stethoscope,
  Wrench,
  ListOrdered,
  Tag,
  Copy,
  CheckCircle2,
  History,
  CloudOff,
  Sparkles,
  Fingerprint,
  Share2,
  CreditCard,
  Lock,
  KeyRound,
  ShieldCheck,
  Settings as SettingsIcon,
  Megaphone,
  Eye,
  EyeOff,
  MapPin,
  Phone,
  Coins,
  Calendar,
  Search,
  X,
  ChevronDown,
} from 'lucide-react'
import { type EncryptedBackupContainer } from '../lib/encryptedBackup'
import {
  isAppLockEnabled,
  setAppLockPin,
  disableAppLock,
  isBiometricAvailable,
  registerBiometric,
  hasBiometricRegistered,
  getAppLockTimeoutSec,
  setAppLockTimeoutSec,
  isPrivacyBlurEnabled,
  setPrivacyBlurEnabled,
} from '../lib/appLock'
import {
  listDeviceSessions,
  getCurrentDeviceId,
  revokeDeviceSession,
  restoreDeviceSession,
  type DeviceSessionRecord,
} from '../lib/deviceSessions'
import {
  getFeatureFlags,
  setFeatureFlag,
  FEATURE_FLAG_LABELS,
  type ClinicFeatureFlags,
} from '../lib/featureFlags'
import {
  MATERIAL_LEVELS,
  getMaterialLevel,
  setMaterialLevel,
  prefersReducedTransparency,
  type MaterialLevel,
} from '../lib/materials'
import { CLINICAL_THEMES, applyTheme, getActiveTheme } from '../lib/themeSystem'
import {
  getPerfModePreference,
  setPerfModePreference,
  resolveEffectivePerfMode,
  type PerfModePreference,
} from '../lib/devicePerformance'
import {
  fetchSmsTemplates,
  fetchTreatmentPackages,
  fetchDoctors,
  fetchUnits,
  fetchProcedures,
  fetchInventoryCategories,
  createDoctor,
  updateDoctor,
  deactivateDoctor,
  createUnit,
  updateUnit,
  deactivateUnit,
  createProcedure,
  updateProcedure,
  deactivateProcedure,
  createTreatmentPackage,
  updateTreatmentPackage,
  deactivateTreatmentPackage,
  createInventoryCategory,
  updateInventoryCategory,
  deactivateInventoryCategory,
  fetchDoctorSchedules,
  createDoctorSchedule,
  deactivateDoctorSchedule,
  fetchRolePermissions,
  fetchCustomRoles,
  setRolePermission,
  createCustomRole,
  deactivateCustomRole,
  loadRolePermissionOverrides,
} from '../lib/api'
import { db, TABLE_NAMES } from '../lib/db'
import { explainSyncError, isRetryableError } from '../lib/dateSanitise'
import {
  syncNow,
  subscribeSync,
  SyncStatus,
  getFailedSyncEntries,
  retryFailedEntry,
  retryAllFailedEntries,
  discardFailedEntry,
  repairAndRetryEntry,
} from '../lib/sync'
import { pingRealtime } from '../lib/realtimeSync'
import { toJalaliStringPretty, formatCurrency, toPersianDigits, sanitizeNumericText } from '../lib/persianDate'
import { purgeAllTestData, REQUIRED_CONFIRM_PHRASE } from '../lib/purgeTestData'
import { setClinicSetting, loadAllClinicSettings } from '../lib/clinicSettings'
import {
  SmsTemplate,
  TreatmentPackage,
  Doctor,
  Unit,
  Procedure,
  InventoryCategory,
  DoctorSchedule,
  DoctorInput,
  UnitInput,
  ProcedureInput,
  TreatmentPackageInput,
  InventoryCategoryInput,
  RolePermission,
  CustomRole,
} from '../types'
import { Card, Button, Input, Select, Textarea, Badge, Spinner, EmptyState, Modal, showToast, SubViewHeader } from '../components/ui'
import { tileThemes, getHashColor } from '../lib/colors'
import { useConfirmAction } from '../components/ConfirmAction'
import { h, setHapticsEnabled, setSoundEnabled, getHapticsEnabled, getSoundEnabled } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { CLINIC_ID } from '../lib/supabase'
import { DOCTOR_COLOR_PALETTE } from '../lib/doctorColors'
import {
  getErrorLog,
  clearErrorLog,
  getTelemetryStatus,
  getRuntimeTelemetryConfig,
  setRuntimeTelemetryConfig,
  clearRuntimeTelemetryConfig,
  sendTestTelemetryEvent,
  exportDiagnosticBundle,
  LoggedError,
} from '../lib/errorLog'
import {
  BUNDLED_SUPABASE_MIGRATIONS,
  RLS_SMOKE_VERIFICATION_SQL,
  probeLiveSupabaseHealth,
  type SupabaseHealthReport,
} from '../lib/supabaseDiagnostics'
import { fetchServerAuditLog, clearAuditLog } from '../lib/auditLog'
import { allModules } from '../theme/modules'
import {
  ROLES,
  getAllModulePaths,
  allowedPaths,
  canOpenSettingsSection,
  SettingsSection,
  allowedSettingsSections,
} from '../lib/permissions'
import { listBackupSnapshots, restoreFromSnapshot } from '../lib/autoBackup'
import {
  exportToGoogleDriveFile,
  restoreClinicBackupPayload,
  generateClinicBackupPayload,
  generateEncryptedClinicBackupContainer,
  restoreEncryptedClinicBackupContainer,
} from '../lib/backupService'
import {
  checkForUpdate,
  applyUpdate,
  isAutoCheckEnabled,
  setAutoCheckEnabled,
  isAutoApplyEnabled,
  setAutoApplyEnabled,
  type UpdateCheckResult,
} from '../lib/updateCheck'
import {
  listClinicPushSubscriptions,
  adminRevokePushSubscription,
  subscribeToPush,
  unsubscribeFromPush,
  getExistingPushSubscription,
  isPushSupported,
  getIOSPushUnavailableReason,
  showReminderNotification,
  type ClinicPushSubscription,
} from '../lib/notifications'
import { APP_VERSION, AUDIT_RELEASE_ID, BUILD_DATE } from '../lib/appVersion'
import type { AuditLogEntry, BackupSnapshot } from '../lib/db'
import type { SyncQueueEntry } from '../lib/db'

const procedureCategories: { value: string; label: string }[] = [
  { value: 'diagnostic', label: 'تشخیصی' },
  { value: 'preventive', label: 'پیشگیری' },
  { value: 'restorative', label: 'ترمیمی' },
  { value: 'endodontics', label: 'عصب‌کشی' },
  { value: 'prosthetics', label: 'پروتز' },
  { value: 'cosmetic', label: 'زیبایی' },
  { value: 'surgery', label: 'جراحی' },
  { value: 'implant', label: 'ایمپلنت' },
  { value: 'periodontics', label: 'لثه' },
  { value: 'pediatric', label: 'اطفال' },
  { value: 'orthodontics', label: 'ارتودنسی' },
  { value: 'other', label: 'سایر' },
]

function getCatLabel(cat: string | null) {
  return procedureCategories.find((c) => c.value === cat)?.label || 'سایر'
}

export default function Settings() {
  const auth = useOptionalAuth()
  const profile = auth?.profile || null

  const [subView, setSubView] = useState('general')

  /**
   * MOD-FIX-019: a tab the role cannot open leaves the page blank rather
   * than telling anyone why. If the stored tab is out of reach — a saved
   * preference, a role change, a shared device — fall back to the first
   * section this person actually has.
   */
  useEffect(() => {
    if (subView === 'updates') return
    if (canOpenSettingsSection(profile?.role, subView as SettingsSection)) return
    const first = allowedSettingsSections(profile?.role)[0]
    if (first) setSubView(first)
  }, [profile?.role, subView])

  // MOD-UI-001 — سطح شفازیت فعلی برای نمایش انتخاب جاری در تب ظاهر
  const [materialLevel, setMaterialLevelState] = useState<MaterialLevel>(() => getMaterialLevel())
  const [perfMode, setPerfModeState] = useState<PerfModePreference>(() => getPerfModePreference())
  const [activeThemeId, setActiveThemeId] = useState<string>(() => getActiveTheme().id)
  const [smsTemplates, setSmsTemplates] = useState<SmsTemplate[]>([])
  const [packages, setPackages] = useState<TreatmentPackage[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [procedures, setProcedures] = useState<Procedure[]>([])
  const [categories, setCategories] = useState<InventoryCategory[]>([])
  const [loading, setLoading] = useState(true)

  const [generalForm, setGeneralForm] = useState({
    clinic_name: 'کلینیک دندانپزشکی مینادنتال',
    address: '',
    phone: '',
    email: '',
    currency: 'تومان',
    default_duration: '30',
  })
  const [activeSettingsTab, setActiveSettingsTab] = useState<'clinic' | 'promotions'>('clinic')
  const [, setActiveFullScreenSection] = useState<SettingsSection | null>(null)
  const [promotions, setPromotions] = useState([
    {
      id: 'promo-1',
      title: 'تخفیف ویژه پاییز',
      description: '۲۰٪ تخفیف روی بلیچینگ و زیبایی دندان تا پایان پاییز',
      startDate: '۱۴۰۵/۰۷/۱۸',
      endDate: '۱۴۰۵/۰۸/۱۸',
      audience: 'همه',
      active: true,
    },
    {
      id: 'promo-2',
      title: 'ایمپلنت با شرایط اقساطی',
      description: 'ایمپلنت دندان با ۱۲ ماه پرداخت اقساطی بدون بهره',
      startDate: '۱۴۰۵/۰۷/۱۸',
      endDate: '۱۴۰۵/۰۹/۱۸',
      audience: 'همه',
      active: true,
    },
    {
      id: 'promo-3',
      title: 'معاینه رایگان',
      description: 'معاینه و مشاوره رایگان برای بیماران جدید',
      startDate: '۱۴۰۵/۰۷/۲۳',
      endDate: '۱۴۰۵/۰۸/۰۸',
      audience: 'بیماران',
      active: false,
    },
    {
      id: 'promo-4',
      title: 'ارتودنسی نامرئی',
      description: 'نوع جدید ارتودنسی نامرئی (اینوویزیلاین) در مطب ما',
      startDate: '۱۴۰۵/۰۸/۰۱',
      endDate: '۱۴۰۵/۰۹/۰۱',
      audience: 'همه',
      active: false,
    },
  ])
  const [newPromoModal, setNewPromoModal] = useState(false)
  const [settingsSearch, setSettingsSearch] = useState('')
  const [clinicInfoOpen, setClinicInfoOpen] = useState(false)
  const [newPromoForm, setNewPromoForm] = useState({
    title: '',
    description: '',
    startDate: '۱۴۰۵/۰۸/۱۵',
    endDate: '۱۴۰۵/۰۹/۱۵',
    audience: 'همه',
    active: true,
  })
  const [fileNumberForm, setFileNumberForm] = useState({ prefix: 'MIN', next_number: '1001', format: 'PREFIX-NUMBER' })
  const [posForm, setPosForm] = useState({ ip: '192.168.1.100', port: '8080', enabled: false })

  const [hapticsOn, setHapticsOn] = useState(getHapticsEnabled())
  const [soundOn, setSoundOn] = useState(getSoundEnabled())
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [pendingCount, setPendingCount] = useState(0)
  const [lastSync, setLastSync] = useState<string | null>(null)
  const [backing, setBacking] = useState(false)
  const [, setRestoring] = useState(false)
  const [recordCounts, setRecordCounts] = useState<Record<string, number>>({})

  // ── Modals ──
  const [doctorModal, setDoctorModal] = useState(false)
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null)
  const [doctorSchedule, setDoctorSchedule] = useState<DoctorSchedule[]>([])
  // Saturday-first, matching persianDate.ts's jsDateToPersianWeekday
  // convention (0=Saturday...6=Friday) — this array's index IS the
  // day_of_week value stored on doctor_schedules, so this order isn't
  // just cosmetic, it's the actual encoding.
  const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه']
  const [doctorForm, setDoctorForm] = useState({
    name: '',
    specialty: '',
    license_number: '',
    is_active: 'true',
    color: DOCTOR_COLOR_PALETTE[0],
  })
  const [savingDoctor, setSavingDoctor] = useState(false)

  const [unitModal, setUnitModal] = useState(false)
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null)
  const [unitForm, setUnitForm] = useState({ name: '', number: '1', is_active: 'true' })
  const [savingUnit, setSavingUnit] = useState(false)

  const [procModal, setProcModal] = useState(false)
  const [editingProc, setEditingProc] = useState<Procedure | null>(null)
  const [procForm, setProcForm] = useState({
    code: '',
    name: '',
    category: 'restorative',
    default_price: '',
    description: '',
    is_active: 'true',
  })
  const [savingProc, setSavingProc] = useState(false)

  const [pkgModal, setPkgModal] = useState(false)
  const [editingPkg, setEditingPkg] = useState<TreatmentPackage | null>(null)
  const [pkgForm, setPkgForm] = useState({
    name: '',
    description: '',
    total_price: '',
    discount_percentage: '',
    is_active: 'true',
  })
  const [savingPkg, setSavingPkg] = useState(false)

  const [catModal, setCatModal] = useState(false)
  const [editingCat, setEditingCat] = useState<InventoryCategory | null>(null)
  const [catForm, setCatForm] = useState({ name: '', description: '' })
  const [savingCat, setSavingCat] = useState(false)

  // ── Encrypted Backup States (AES-256-GCM / PBKDF2) ──
  const [encryptModalOpen, setEncryptModalOpen] = useState(false)
  const [decryptModalOpen, setDecryptModalOpen] = useState(false)
  const [backupPassword, setBackupPassword] = useState('')
  const [backupPasswordConfirm, setBackupPasswordConfirm] = useState('')
  const [restorePassword, setRestorePassword] = useState('')
  const [encryptedFileToRestore, setEncryptedFileToRestore] = useState<File | null>(null)
  const [encryptingBackup, setEncryptingBackup] = useState(false)
  const [decryptingBackup, setDecryptingBackup] = useState(false)

  const { confirmAction, ConfirmActionModal } = useConfirmAction()

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [templates, pkgs, docs, uts, procs, cats] = await Promise.all([
        fetchSmsTemplates(),
        fetchTreatmentPackages(),
        fetchDoctors(),
        fetchUnits(),
        fetchProcedures(),
        fetchInventoryCategories(),
      ])
      setSmsTemplates(templates)
      setPackages(pkgs)
      setDoctors(docs)
      setUnits(uts)
      setProcedures(procs)
      setCategories(cats)
      const counts: Record<string, number> = {}
      for (const t of TABLE_NAMES) {
        try {
          counts[t] = await db.table(t).count()
        } catch {
          counts[t] = 0
        }
      }
      setRecordCounts(counts)
    } catch {
      showToast('error', 'خطا در بارگذاری تنظیمات')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
    const unsub = subscribeSync((s, p, l) => {
      setSyncStatus(s)
      setPendingCount(p)
      setLastSync(l)
    })
    return unsub
  }, [loadData])

  const fileNumberPreview = useMemo(() => {
    const num = fileNumberForm.next_number || '0'
    const padded = num.padStart(5, '0')
    switch (fileNumberForm.format) {
      case 'PREFIX-NUMBER':
        return `${fileNumberForm.prefix}-${toPersianDigits(padded)}`
      case 'PREFIX/NUMBER':
        return `${fileNumberForm.prefix}/${toPersianDigits(padded)}`
      case 'NUMBER-PREFIX':
        return `${toPersianDigits(padded)}-${fileNumberForm.prefix}`
      case 'NUMBER':
        return toPersianDigits(padded)
      default:
        return `${fileNumberForm.prefix}-${toPersianDigits(padded)}`
    }
  }, [fileNumberForm])

  const _stats = useMemo(
    () => ({
      templates: smsTemplates.length,
      activeTemplates: smsTemplates.filter((t) => t.is_active).length,
      packages: packages.length,
      activePackages: packages.filter((p) => p.is_active).length,
      doctors: doctors.length,
      units: units.length,
      procedures: procedures.length,
      categories: categories.length,
    }),
    [smsTemplates, packages, doctors, units, procedures, categories]
  )

  const totalRecords = useMemo(() => Object.values(recordCounts).reduce((a, b) => a + b, 0), [recordCounts])

  // ── Persist clinic-wide settings to Supabase (cross-device sync) ──
  // Per-device preferences (haptics, sound) stay in localStorage.
  const handleSaveGeneral = () => {
    h.confirm()
    chimes.playSuccess()
    setClinicSetting('general', generalForm)
    showToast('success', 'تنظیمات عمومی ذخیره شد')
  }

  const handleTogglePromo = (id: string) => {
    h.select()
    setPromotions((prev) =>
      prev.map((p) => (p.id === id ? { ...p, active: !p.active } : p))
    )
    showToast('info', 'وضعیت تبلیغ به‌روزرسانی شد')
  }

  const handleDeletePromo = (id: string) => {
    h.warning()
    setPromotions((prev) => prev.filter((p) => p.id !== id))
    showToast('success', 'تبلیغ حذف شد')
  }

  const handleAddPromo = () => {
    if (!newPromoForm.title) return
    h.confirm()
    setPromotions((prev) => [
      ...prev,
      {
        id: `promo-${Date.now()}`,
        ...newPromoForm,
      },
    ])
    setNewPromoModal(false)
    setNewPromoForm({
      title: '',
      description: '',
      startDate: '۱۴۰۵/۰۸/۱۵',
      endDate: '۱۴۰۵/۰۹/۱۵',
      audience: 'همه',
      active: true,
    })
    showToast('success', 'تبلیغ جدید اضافه شد')
  }
  const handleSaveFileNumber = () => {
    h.confirm()
    chimes.playSuccess()
    setClinicSetting('fileNumber', fileNumberForm)
    showToast('success', 'تنظیمات شماره پرونده ذخیره شد')
  }
  const handleSavePos = () => {
    h.confirm()
    chimes.playSuccess()
    setClinicSetting('pos', posForm)
    showToast('success', 'تنظیمات دستگاه کارتخوان ذخیره شد')
  }

  useEffect(() => {
    // Load clinic-wide settings from Supabase (with localStorage offline fallback)
    loadAllClinicSettings().then((settings) => {
      if (settings.general && Object.keys(settings.general as object).length > 0)
        setGeneralForm(settings.general as typeof generalForm)
      if (settings.fileNumber && Object.keys(settings.fileNumber as object).length > 0)
        setFileNumberForm(settings.fileNumber as typeof fileNumberForm)
      if (settings.pos && Object.keys(settings.pos as object).length > 0) setPosForm(settings.pos as typeof posForm)
    })
  }, [])

  const toggleHaptics = () => {
    const v = !hapticsOn
    setHapticsOn(v)
    setHapticsEnabled(v)
    try {
      localStorage.setItem('minadent_haptics', String(v))
    } catch {
      // Preference applies to this session; storage is unavailable only in
      // private browsing, where the default will be re-derived next time.
    }
    if (v) h.success()
    showToast('success', v ? 'لرزش فعال شد' : 'لرزش غیرفعال شد')
  }
  const toggleSound = () => {
    const v = !soundOn
    setSoundOn(v)
    setSoundEnabled(v)
    try {
      localStorage.setItem('minadent_sound', String(v))
    } catch {
      // Preference applies to this session; see the haptics toggle above.
    }
    if (v) {
      h.pop()
      chimes.playSuccess()
    }
    showToast('success', v ? 'صدا فعال شد' : 'صدا غیرفعال شد')
  }

  const handleServerSync = () => {
    confirmAction({
      type: 'create',
      title: 'همگام‌سازی با سرور؛ بدون نسخهٔ پشتیبان مستقل',
      fields: [
        { label: 'کل رکوردها', value: toPersianDigits(totalRecords), icon: <Database size={16} />, highlight: true },
        { label: 'جداول', value: toPersianDigits(TABLE_NAMES.length), icon: <Cloud size={16} /> },
        { label: 'مقصد', value: 'Supabase Cloud', icon: <Wifi size={16} /> },
      ],
      confirmLabel: 'شروع همگام‌سازی',
      onConfirm: async () => {
        setBacking(true)
        try {
          const res = await syncNow()
          if (!res.success || res.errors.length > 0 || res.heldLocallyOnly || res.blockedByRls || res.conflicts)
            throw new Error('همگام‌سازی کامل نشد؛ موارد بخش همگام‌سازی را بررسی کنید')
          if (res.pushed > 0 || res.pulled > 0) {
            showToast(
              'success',
              `همگام‌سازی انجام شد؛ نسخهٔ پشتیبان مستقل ساخته نشد (${toPersianDigits(res.pushed)} ارسال، ${toPersianDigits(res.pulled)} دریافت)`
            )
          } else {
            showToast('success', 'تغییر تازه‌ای برای همگام‌سازی گزارش نشد؛ نسخهٔ پشتیبان مستقل ساخته نشد')
          }
        } catch (error) {
          showToast('error', error instanceof Error ? error.message : 'خطا در همگام‌سازی')
          throw error
        } finally {
          setBacking(false)
        }
      },
    })
  }

  const handleLocalBackup = async () => {
    h.confirm()
    try {
      const payload = await generateClinicBackupPayload()
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `minadent-backup-${clinicLocalDate()}.json`
      a.click()
      URL.revokeObjectURL(url)
      showToast('success', 'فایل پشتیبان دانلود شد')
    } catch {
      showToast('error', 'خطا در ایجاد فایل پشتیبان')
    }
  }

  const handleRestore = (file: File) => {
    confirmAction({
      type: 'status',
      title: 'بازیابی از فایل',
      warning: 'داده‌های کلینیک فعال با محتوای معتبر فایل جایگزین می‌شود؛ ارسال به سرور نیازمند بررسی جداگانه است',
      fields: [
        { label: 'فایل', value: file.name, icon: <Upload size={16} />, highlight: true },
        { label: 'حجم', value: toPersianDigits((file.size / 1024).toFixed(0)) + ' KB', icon: <Database size={16} /> },
      ],
      confirmLabel: 'تایید بازیابی',
      onConfirm: async () => {
        setRestoring(true)
        try {
          const parsed = JSON.parse(await file.text())
          if (!parsed.data && !parsed.tables) throw new Error('فایل پشتیبان نامعتبر است')
          // The shared service validates tenant ownership and restores all tables
          // in one paused transaction. Rejection must also reject the dialog.
          await restoreClinicBackupPayload(parsed)
          showToast('success', 'بازیابی محلی انجام شد؛ پیش از ارسال به سرور، موارد بخش همگام‌سازی را بررسی کنید')
          await loadData()
        } catch (error) {
          showToast(
            'error',
            error instanceof SyntaxError
              ? 'فایل پشتیبان نامعتبر است'
              : error instanceof Error
                ? error.message
                : 'بازیابی انجام نشد؛ هیچ داده‌ای تغییر نکرد'
          )
          throw error
        } finally {
          setRestoring(false)
        }
      },
    })
  }

  // ── Encrypted Backup & Restore (AES-256-GCM / PBKDF2) ──
  const handleEncryptedBackupDownload = async () => {
    if (!backupPassword || backupPassword.length < 6) {
      showToast('error', 'رمز عبور باید حداقل ۶ کاراکتر باشد')
      return
    }
    if (backupPassword !== backupPasswordConfirm) {
      showToast('error', 'تکرار رمز عبور با رمز عبور اصلی یکسان نیست')
      return
    }

    setEncryptingBackup(true)
    h.confirm()
    try {
      const encryptedContainer = await generateEncryptedClinicBackupContainer(backupPassword)
      const blob = new Blob([JSON.stringify(encryptedContainer, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const todayDate = clinicLocalDate()
      a.href = url
      a.download = `minadent-encrypted-${todayDate}.minasafe`
      a.click()
      URL.revokeObjectURL(url)

      showToast('success', 'پشتیبان رمزنگاری‌شده (AES-256) با موفقیت تولید و دانلود شد')
      chimes.playSuccess()
      setEncryptModalOpen(false)
      setBackupPassword('')
      setBackupPasswordConfirm('')
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در ساخت پشتیبان رمزنگاری‌شده')
      chimes.playWarning()
    } finally {
      setEncryptingBackup(false)
    }
  }

  const handleEncryptedFileChosen = (file: File) => {
    setEncryptedFileToRestore(file)
    setRestorePassword('')
    setDecryptModalOpen(true)
  }

  const handleConfirmEncryptedRestore = async () => {
    if (!encryptedFileToRestore) {
      showToast('error', 'فایلی انتخاب نشده است')
      return
    }
    if (!restorePassword || restorePassword.length < 6) {
      showToast('error', 'رمز عبور پشتیبان را وارد کنید')
      return
    }

    setDecryptingBackup(true)
    h.select()
    try {
      const fileText = await encryptedFileToRestore.text()
      let parsedContainer: EncryptedBackupContainer
      try {
        parsedContainer = JSON.parse(fileText)
      } catch {
        throw new Error('ساختار فایل آسیب‌دیده یا فرمت JSON نیست')
      }

      await restoreEncryptedClinicBackupContainer(parsedContainer, restorePassword)

      showToast('success', 'بازیابی محلی پشتیبان رمزشده انجام شد؛ موارد همگام‌سازی نیازمند بررسی است')
      chimes.playSuccess()
      setDecryptModalOpen(false)
      setEncryptedFileToRestore(null)
      setRestorePassword('')
      await loadData()
    } catch (err: any) {
      showToast('error', err?.message || 'رمز عبور اشتباه است یا فایل پشتیبان نامعتبر است')
      chimes.playWarning()
    } finally {
      setDecryptingBackup(false)
    }
  }

  // ── Doctor handlers ──
  const openCreateDoctor = () => {
    setEditingDoctor(null)
    const usedCount = doctors.length
    setDoctorForm({
      name: '',
      specialty: '',
      license_number: '',
      is_active: 'true',
      color: DOCTOR_COLOR_PALETTE[usedCount % DOCTOR_COLOR_PALETTE.length],
    })
    setDoctorSchedule([])
    setDoctorModal(true)
  }

  // Working-hours editor for a doctor — each weekday is either absent
  // from doctorSchedule (day off) or present with start/end times.
  const getDaySchedule = (day: number) => doctorSchedule.find((s) => s.day_of_week === day)
  const toggleDay = (day: number) => {
    const existing = getDaySchedule(day)
    if (existing) {
      setDoctorSchedule(doctorSchedule.filter((s) => s.day_of_week !== day))
    } else {
      setDoctorSchedule([
        ...doctorSchedule,
        {
          id: `new-${day}`,
          clinic_id: '',
          doctor_id: editingDoctor?.id || '',
          day_of_week: day,
          start_time: '09:00',
          end_time: '17:00',
          slot_duration: 30,
          break_duration: null,
          break_start: null,
          break_end: null,
          max_appointments: null,
          is_active: true,
          notes: null,
          created_at: '',
          updated_at: '',
        } as DoctorSchedule,
      ])
    }
  }
  /**
   * MOD-FEAT-036 | شیفت پیش‌فرض هفت‌روزه
   *
   * گزارش مهدی: «معمولاً هر روز کاری وجود داره از ساعت ۸ صبح تا ۲۳ برای
   * همه پزشک‌ها فعاله، ولی تداخل و اینها باید رعایت بشه.»
   *
   * The week had to be built one day at a time, seven taps per doctor
   * before a single appointment could be booked — which is a large part
   * of why `doctor_schedules` still had zero rows and the whole booking
   * module was untestable.
   *
   * The hours are Mehdi's, not a guess. Every day is filled rather than
   * only weekdays, because he described the clinic as open daily; a day
   * that is genuinely off can be toggled back off in one tap, which is
   * cheaper than adding six.
   *
   * Conflict checking is unaffected: `checkConflict` compares real
   * appointments against each other, so two doctors sharing the same
   * hours never collide unless they share a unit at the same moment.
   */
  const DEFAULT_SHIFT = { start: '08:00', end: '23:00' }
  const applyDefaultWeek = () => {
    h.tap()
    setDoctorSchedule(
      weekdays.map(
        (_, day) =>
          ({
            id: `new-${day}`,
            clinic_id: '',
            doctor_id: editingDoctor?.id || '',
            day_of_week: day,
            start_time: DEFAULT_SHIFT.start,
            end_time: DEFAULT_SHIFT.end,
            slot_duration: 30,
            break_duration: null,
            break_start: null,
            break_end: null,
            max_appointments: null,
            is_active: true,
            notes: null,
            created_at: '',
            updated_at: '',
          }) as DoctorSchedule
      )
    )
  }

  const updateDayTime = (day: number, field: 'start_time' | 'end_time', value: string) => {
    setDoctorSchedule(doctorSchedule.map((s) => (s.day_of_week === day ? { ...s, [field]: value } : s)))
  }

  /**
   * MOD-FIX-020 | یک دکمه‌ی ذخیره، نه دو
   *
   * گزارش مهدی: «ذخیره می‌کنم ولی میام بیرون دوباره پریده.»
   *
   * The doctor modal had two save buttons: the large one at the bottom
   * wrote the doctor's details and closed the modal; a small one under
   * the weekly grid wrote the schedule. Press the obvious one and the
   * week you just filled in was thrown away. Two paths to one place —
   * the exact thing this project's standard forbids — and the reason
   * `doctor_schedules` stayed at zero rows through three rounds of
   * «انجام شد».
   *
   * The schedule now persists as part of the doctor's save. Extracted to
   * take the doctor id so a doctor created and scheduled in one sitting
   * gets both written.
   */
  const persistSchedule = async (doctorId: string) => {
    // Replace the whole week: deactivate what existed, recreate the
    // current state. Few rows per doctor, so this is the simplest
    // approach that cannot leave a stale day behind.
    const existing = (await fetchDoctorSchedules()).filter((sc) => sc.doctor_id === doctorId)
    for (const sc of existing) await deactivateDoctorSchedule(sc.id)
    for (const sc of doctorSchedule) {
      await createDoctorSchedule({
        doctor_id: doctorId,
        day_of_week: sc.day_of_week,
        start_time: sc.start_time,
        end_time: sc.end_time,
        slot_duration: sc.slot_duration || 30,
        break_duration: null,
        break_start: null,
        break_end: null,
        max_appointments: null,
        is_active: true,
        notes: null,
      })
    }
  }
  const openEditDoctor = (d: Doctor) => {
    setEditingDoctor(d)
    setDoctorForm({
      name: d.name || '',
      specialty: d.specialty || '',
      license_number: d.license_number || '',
      is_active: d.is_active ? 'true' : 'false',
      color: d.color || DOCTOR_COLOR_PALETTE[0],
    })
    setDoctorModal(true)
    fetchDoctorSchedules().then((all) => setDoctorSchedule(all.filter((sc) => sc.doctor_id === d.id)))
  }
  const handleSaveDoctor = async () => {
    if (!doctorForm.name.trim()) {
      showToast('error', 'نام پزشک الزامی است')
      return
    }
    setSavingDoctor(true)
    try {
      const payload: DoctorInput = {
        clinic_id: CLINIC_ID,
        user_id: null,
        staff_id: editingDoctor?.staff_id ?? null,
        name: doctorForm.name.trim(),
        specialty: doctorForm.specialty.trim() || null,
        license_number: doctorForm.license_number || null,
        color: doctorForm.color,
        is_active: doctorForm.is_active === 'true',
      }
      let doctorId: string
      if (editingDoctor) {
        await updateDoctor(editingDoctor.id, payload)
        doctorId = editingDoctor.id
      } else {
        const created = await createDoctor(payload)
        doctorId = created.id
      }
      // MOD-FIX-020: the week is part of the doctor, so it saves with the
      // doctor. Before this it had its own button that nobody pressed.
      await persistSchedule(doctorId)
      chimes.playSuccess()
      showToast('success', editingDoctor ? 'پزشک و برنامه‌ی کاری ذخیره شد' : 'پزشک اضافه شد')
      setDoctorModal(false)
      loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ذخیره')
    } finally {
      setSavingDoctor(false)
    }
  }
  const handleDeleteDoctor = (d: Doctor) => {
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن پزشک',
      fields: [{ label: 'تخصص', value: d.specialty || '', highlight: true }],
      confirmLabel: 'غیرفعال کن',
      onConfirm: async () => {
        await deactivateDoctor(d.id)
        chimes.playPop()
        showToast('success', 'غیرفعال شد')
        loadData()
      },
    })
  }

  // ── Unit handlers ──
  const openCreateUnit = () => {
    setEditingUnit(null)
    setUnitForm({ name: '', number: '1', is_active: 'true' })
    setUnitModal(true)
  }
  const openEditUnit = (u: Unit) => {
    setEditingUnit(u)
    setUnitForm({ name: u.name || '', number: String(u.number || '1'), is_active: u.is_active ? 'true' : 'false' })
    setUnitModal(true)
  }
  const handleSaveUnit = async () => {
    if (!unitForm.name.trim()) {
      showToast('error', 'نام یونیت الزامی است')
      return
    }
    setSavingUnit(true)
    try {
      const payload: UnitInput = {
        clinic_id: CLINIC_ID,
        name: unitForm.name.trim(),
        number: Number(unitForm.number) || 1,
        is_active: unitForm.is_active === 'true',
      }
      if (editingUnit) {
        await updateUnit(editingUnit.id, payload)
        chimes.playSuccess()
        showToast('success', 'یونیت ویرایش شد')
      } else {
        await createUnit(payload)
        chimes.playSuccess()
        showToast('success', 'یونیت اضافه شد')
      }
      setUnitModal(false)
      loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ذخیره')
    } finally {
      setSavingUnit(false)
    }
  }
  const handleDeleteUnit = (u: Unit) => {
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن یونیت',
      fields: [{ label: 'نام', value: u.name || '', highlight: true }],
      confirmLabel: 'غیرفعال کن',
      onConfirm: async () => {
        await deactivateUnit(u.id)
        chimes.playPop()
        showToast('success', 'غیرفعال شد')
        loadData()
      },
    })
  }

  // ── Procedure handlers ──
  const openCreateProc = () => {
    setEditingProc(null)
    setProcForm({ code: '', name: '', category: 'restorative', default_price: '', description: '', is_active: 'true' })
    setProcModal(true)
  }
  const openEditProc = (p: Procedure) => {
    setEditingProc(p)
    setProcForm({
      code: p.code,
      name: p.name,
      category: p.category || 'other',
      default_price: p.default_price != null ? String(p.default_price) : '',
      description: p.description || '',
      is_active: p.is_active ? 'true' : 'false',
    })
    setProcModal(true)
  }
  const handleSaveProc = async () => {
    if (!procForm.code.trim() || !procForm.name.trim()) {
      showToast('error', 'کد و نام رویه الزامی است')
      return
    }
    setSavingProc(true)
    try {
      const payload: ProcedureInput = {
        clinic_id: CLINIC_ID,
        code: procForm.code.trim(),
        name: procForm.name.trim(),
        category: procForm.category,
        default_price: procForm.default_price ? Number(procForm.default_price) : null,
        description: procForm.description || null,
        is_active: procForm.is_active === 'true',
      }
      if (editingProc) {
        await updateProcedure(editingProc.id, payload)
        chimes.playSuccess()
        showToast('success', 'رویه ویرایش شد')
      } else {
        await createProcedure(payload)
        chimes.playSuccess()
        showToast('success', 'رویه اضافه شد')
      }
      setProcModal(false)
      loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ذخیره')
    } finally {
      setSavingProc(false)
    }
  }
  const handleDeleteProc = (p: Procedure) => {
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن رویه',
      fields: [
        { label: 'نام', value: p.name, highlight: true },
        { label: 'کد', value: p.code },
      ],
      confirmLabel: 'غیرفعال کن',
      onConfirm: async () => {
        await deactivateProcedure(p.id)
        chimes.playPop()
        showToast('success', 'غیرفعال شد')
        loadData()
      },
    })
  }

  // ── Package handlers ──
  const openCreatePkg = () => {
    setEditingPkg(null)
    setPkgForm({ name: '', description: '', total_price: '', discount_percentage: '', is_active: 'true' })
    setPkgModal(true)
  }
  const openEditPkg = (p: TreatmentPackage) => {
    setEditingPkg(p)
    setPkgForm({
      name: p.name,
      description: p.description || '',
      total_price: p.total_price != null ? String(p.total_price) : '',
      discount_percentage: p.discount_percentage != null ? String(p.discount_percentage) : '',
      is_active: p.is_active ? 'true' : 'false',
    })
    setPkgModal(true)
  }
  const handleSavePkg = async () => {
    if (!pkgForm.name.trim()) {
      showToast('error', 'نام پکیج الزامی است')
      return
    }
    setSavingPkg(true)
    try {
      const payload: TreatmentPackageInput = {
        clinic_id: CLINIC_ID,
        name: pkgForm.name.trim(),
        description: pkgForm.description || null,
        included_procedures: null,
        total_price: pkgForm.total_price ? Number(pkgForm.total_price) : null,
        discount_percentage: pkgForm.discount_percentage ? Number(pkgForm.discount_percentage) : null,
        is_active: pkgForm.is_active === 'true',
      }
      if (editingPkg) {
        await updateTreatmentPackage(editingPkg.id, payload)
        chimes.playSuccess()
        showToast('success', 'پکیج ویرایش شد')
      } else {
        await createTreatmentPackage(payload)
        chimes.playSuccess()
        showToast('success', 'پکیج اضافه شد')
      }
      setPkgModal(false)
      loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ذخیره')
    } finally {
      setSavingPkg(false)
    }
  }
  const handleDeletePkg = (p: TreatmentPackage) => {
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن پکیج',
      fields: [{ label: 'نام', value: p.name, highlight: true }],
      confirmLabel: 'غیرفعال کن',
      onConfirm: async () => {
        await deactivateTreatmentPackage(p.id)
        chimes.playPop()
        showToast('success', 'غیرفعال شد')
        loadData()
      },
    })
  }

  // ── Category handlers ──
  const openCreateCat = () => {
    setEditingCat(null)
    setCatForm({ name: '', description: '' })
    setCatModal(true)
  }
  const openEditCat = (c: InventoryCategory) => {
    setEditingCat(c)
    setCatForm({ name: c.name, description: c.description || '' })
    setCatModal(true)
  }
  const handleSaveCat = async () => {
    if (!catForm.name.trim()) {
      showToast('error', 'نام دسته‌بندی الزامی است')
      return
    }
    setSavingCat(true)
    try {
      const payload: InventoryCategoryInput = {
        clinic_id: CLINIC_ID,
        name: catForm.name.trim(),
        description: catForm.description || null,
      }
      if (editingCat) {
        await updateInventoryCategory(editingCat.id, payload)
        chimes.playSuccess()
        showToast('success', 'دسته‌بندی ویرایش شد')
      } else {
        await createInventoryCategory(payload)
        chimes.playSuccess()
        showToast('success', 'دسته‌بندی اضافه شد')
      }
      setCatModal(false)
      loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ذخیره')
    } finally {
      setSavingCat(false)
    }
  }
  const handleDeleteCat = (c: InventoryCategory) => {
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن دسته‌بندی',
      fields: [{ label: 'نام', value: c.name, highlight: true }],
      confirmLabel: 'غیرفعال کن',
      onConfirm: async () => {
        await deactivateInventoryCategory(c.id)
        showToast('success', 'غیرفعال شد')
        loadData()
      },
    })
  }

  // ── Generic CRUD list renderer ──
  function renderCrudList<T extends { id: string }>(
    items: T[],
    onEdit: (item: T) => void,
    onDelete: (item: T) => void,
    renderItem: (item: T) => React.ReactNode,
    onCreate: () => void,
    createLabel: string,
    emptyIcon: React.ReactNode,
    emptyTitle: string
  ) {
    return (
      <div className="space-y-3">
        <div className="flex justify-end">
          <Button variant="primary" size="sm" onClick={onCreate}>
            <Plus size={16} className="inline ml-1" /> {createLabel}
          </Button>
        </div>
        {items.length === 0 ? (
          <Card className="p-5">
            <EmptyState
              icon={emptyIcon}
              title={emptyTitle}
              action={
                <Button size="sm" onClick={onCreate}>
                  <Plus size={16} /> افزودن
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="space-y-2">
            {items.map((item, idx) => {
              const theme = tileThemes[getHashColor(item.id)]
              const staggerDelay = Math.min(idx, 15) * 0.05
              return (
                <Card
                  key={item.id}
                  className={`p-3.5 relative overflow-hidden transition-all duration-300 stagger-item bg-gradient-to-br ${theme.bg} ${theme.border}`}
                  style={{ animationDelay: `${staggerDelay}s` }}
                >
                  <div
                    className={`absolute -right-16 -top-16 w-32 h-32 rounded-full blur-3xl opacity-20 breathe-slow pointer-events-none ${theme.text}`}
                  />
                  <div className="relative z-10 flex items-center justify-between w-full">
                    <div className="flex-1 min-w-0">{renderItem(item)}</div>
                    <div className="flex gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        aria-label="ویرایش آیتم"
                        title="ویرایش"
                        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-primary-700 hover:bg-primary-50 dark:hover:bg-slate-800 transition-colors cursor-pointer touch-manipulation"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        aria-label="غیرفعال کردن"
                        title="غیرفعال کردن"
                        className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-error-600 hover:bg-error-50 dark:hover:bg-slate-800 transition-colors cursor-pointer touch-manipulation"
                      >
                        <Archive size={15} />
                      </button>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  if (loading)
    return (
      <div className="space-y-4 w-full" aria-busy="true" aria-live="polite">
        <div className="skeleton h-10 w-48 rounded-xl" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-16 rounded-2xl" />
          ))}
        </div>
        <div className="skeleton h-12 rounded-xl" />
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-16 rounded-2xl" />
          ))}
        </div>
      </div>
    )

  return (
    <div
      className="space-y-4 w-full min-w-0 [overflow-x:clip]"
    >
      {/* ═══ Bolt Dental Care Settings Header Card (.glass-card) ═══ */}
      <div
        className="glass-card relative overflow-hidden p-4 space-y-3.5"
        data-testid="dentalcare-settings-hero"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-slate-600 text-white flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(71,85,105,0.34)]">
              <SettingsIcon size={23} strokeWidth={2.1} />
            </div>
            <div className="text-right flex-1 min-w-0">
              <h1 className="text-[19px] sm:text-xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                تنظیمات
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">
                پیکربندی کلینیک، پزشکان، پشتیبان‌گیری و امنیت
              </p>
            </div>
          </div>
        </div>

        {/* Segmented Switch: کلینیک / تبلیغات */}
        <div className="dt-segmented-bar grid grid-cols-2 gap-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeSettingsTab === 'clinic'}
            onClick={() => {
              h.select()
              setActiveSettingsTab('clinic')
              setSubView('general')
            }}
            className={`flex items-center justify-center gap-2 min-h-[40px] py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer touch-manipulation ${
              activeSettingsTab === 'clinic'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Building2 size={15} />
            <span>کلینیک و بخش‌ها</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSettingsTab === 'promotions'}
            onClick={() => {
              h.select()
              setActiveSettingsTab('promotions')
              setSubView('general')
            }}
            className={`flex items-center justify-center gap-2 min-h-[40px] py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer touch-manipulation ${
              activeSettingsTab === 'promotions'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Megaphone size={15} />
            <span>تبلیغات و اطلاعیه‌ها</span>
          </button>
        </div>

        {/* Live Settings Quick-Search */}
        {activeSettingsTab === 'clinic' && (
          <div className="dt-search-pill flex items-center gap-2.5 px-3.5 min-h-[46px]">
            <Search size={17} className="text-slate-400 shrink-0" />
            <input
              type="text"
              aria-label="جستجو در بخش‌های تنظیمات"
              value={settingsSearch}
              onChange={(e) => setSettingsSearch(e.target.value)}
              placeholder="جستجوی سریع بخش‌ها (پشتیبان، پزشک، کارتخوان، نقش‌ها...)"
              className="w-full bg-transparent text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {settingsSearch && (
              <button
                type="button"
                onClick={() => setSettingsSearch('')}
                aria-label="پاک کردن جستجوی تنظیمات"
                className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* ═══ Progressive-Disclosure Clinic Identity Card (Collapsed by Default so 16 Sections Stay Above Fold!) ═══ */}
      {activeSettingsTab === 'clinic' && subView === 'general' && (
        <Card className="p-3.5 sm:p-4 rounded-3xl bg-white/95 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3" data-testid="clinic-info-section">
          <button
            type="button"
            aria-expanded={clinicInfoOpen}
            onClick={() => {
              h.tap()
              setClinicInfoOpen((v) => !v)
            }}
            className="w-full min-h-[48px] flex items-center justify-between gap-3 text-right cursor-pointer touch-manipulation"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800 flex items-center justify-center shrink-0">
                <Building2 size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
                  مشخصات کلینیک و هویت مرکز
                </h2>
                <p className="text-2xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {generalForm.clinic_name || 'نام ثبت‌نشده'}
                  {generalForm.phone ? ` • ${toPersianDigits(generalForm.phone)}` : ''}
                  {` • نوبت پیش‌فرض: ${toPersianDigits(generalForm.default_duration || '30')} دقیقه`}
                </p>
              </div>
            </div>
            <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold">
              <span>{clinicInfoOpen ? 'بستن فرم' : 'ویرایش'}</span>
              <ChevronDown size={15} className={`transition-transform ${clinicInfoOpen ? 'rotate-180' : ''}`} />
            </span>
          </button>

          {clinicInfoOpen && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3.5 text-right animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* نام کلینیک */}
                <div className="space-y-1">
                  <label htmlFor="settings-clinic-name" className="block text-xs font-bold text-slate-700 dark:text-slate-300">نام کلینیک</label>
                  <div className="relative flex items-center">
                    <input
                      id="settings-clinic-name"
                      type="text"
                      value={generalForm.clinic_name}
                      onChange={(e) => setGeneralForm({ ...generalForm, clinic_name: e.target.value })}
                      className="w-full min-h-[44px] pl-3 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-primary-500/30 text-right"
                      placeholder="کلینیک دندانپزشکی دکتر مینا مازندرانی"
                    />
                    <Building2 size={17} className="absolute right-3.5 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {/* تلفن کلینیک */}
                <div className="space-y-1">
                  <label htmlFor="settings-clinic-phone" className="block text-xs font-bold text-slate-700 dark:text-slate-300">تلفن کلینیک</label>
                  <div className="relative flex items-center">
                    <input
                      id="settings-clinic-phone"
                      type="tel"
                      dir="ltr"
                      value={generalForm.phone}
                      onChange={(e) => setGeneralForm({ ...generalForm, phone: e.target.value })}
                      className="w-full min-h-[44px] pl-3 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-primary-500/30 text-right"
                      placeholder="021..."
                    />
                    <Phone size={17} className="absolute right-3.5 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {/* واحد پول */}
                <div className="space-y-1">
                  <label htmlFor="settings-clinic-currency" className="block text-xs font-bold text-slate-700 dark:text-slate-300">واحد پول</label>
                  <div className="relative flex items-center">
                    <input
                      id="settings-clinic-currency"
                      type="text"
                      value={generalForm.currency || 'تومان'}
                      onChange={(e) => setGeneralForm({ ...generalForm, currency: e.target.value })}
                      className="w-full min-h-[44px] pl-3 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-primary-500/30 text-right"
                      placeholder="تومان"
                    />
                    <Coins size={17} className="absolute right-3.5 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {/* مدت پیش‌فرض نوبت (دقیقه) */}
                <div className="space-y-1">
                  <label htmlFor="settings-default-duration" className="block text-xs font-bold text-slate-700 dark:text-slate-300">مدت پیش‌فرض نوبت (دقیقه)</label>
                  <div className="relative flex items-center">
                    <input
                      id="settings-default-duration"
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={generalForm.default_duration || '30'}
                      onChange={(e) => setGeneralForm({ ...generalForm, default_duration: sanitizeNumericText(e.target.value) })}
                      className="w-full min-h-[44px] pl-3 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-primary-500/30 text-right"
                      placeholder="30"
                    />
                    <Calendar size={17} className="absolute right-3.5 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {/* آدرس کلینیک */}
                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="settings-clinic-address" className="block text-xs font-bold text-slate-700 dark:text-slate-300">آدرس کلینیک</label>
                  <div className="relative flex items-center">
                    <input
                      id="settings-clinic-address"
                      type="text"
                      value={generalForm.address}
                      onChange={(e) => setGeneralForm({ ...generalForm, address: e.target.value })}
                      className="w-full min-h-[44px] pl-3 pr-10 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-primary-500/30 text-right"
                      placeholder="آدرس"
                    />
                    <MapPin size={17} className="absolute right-3.5 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {/* ایمیل (اختیاری) */}
                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="settings-clinic-email" className="block text-xs font-bold text-slate-700 dark:text-slate-300">ایمیل کلینیک</label>
                  <input
                    id="settings-clinic-email"
                    type="email"
                    dir="ltr"
                    value={generalForm.email}
                    onChange={(e) => setGeneralForm({ ...generalForm, email: e.target.value })}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-base sm:text-sm font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-primary-500/30 text-right placeholder:text-right"
                    placeholder="email@example.com"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveGeneral}
                className="w-full min-h-[48px] py-3 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm transition-all press-scale cursor-pointer"
              >
                <Save size={18} />
                <span>ذخیره تنظیمات</span>
              </button>
            </div>
          )}
        </Card>
      )}

      {/* ═══ Photo 9: Promotions Tab (تبلیغات و اطلاعیه‌ها) ═══ */}
      {activeSettingsTab === 'promotions' && subView === 'general' && (
        <div className="space-y-3" data-testid="promotions-section">
          {/* Section Header with + Button */}
          <div className="flex items-center justify-between pb-1">
            <button
              type="button"
              onClick={() => setNewPromoModal(true)}
              className="min-w-[44px] min-h-[44px] px-3.5 rounded-2xl bg-slate-700 dark:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs hover:bg-slate-800 transition-all cursor-pointer touch-manipulation"
              aria-label="افزودن تبلیغ جدید"
              title="افزودن تبلیغ"
            >
              <Plus size={16} strokeWidth={2.4} />
              <span>افزودن تبلیغ</span>
            </button>
            <div className="text-right flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
                تبلیغات و اطلاعیه‌ها
              </h2>
              <Megaphone size={18} className="text-slate-600 dark:text-slate-300" />
            </div>
          </div>

          {/* Promotion Cards matching Photo 9 */}
          <div className="space-y-2.5">
            {promotions.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-3xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeletePromo(p.id)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white/80 dark:bg-slate-800 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 flex items-center justify-center transition-all cursor-pointer touch-manipulation"
                      title="حذف"
                      aria-label={`حذف تبلیغ ${p.title}`}
                    >
                      <Trash2 size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePromo(p.id)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 flex items-center justify-center transition-all cursor-pointer touch-manipulation"
                      title={p.active ? 'غیرفعال کردن' : 'فعال کردن'}
                      aria-label={`تغییر وضعیت تبلیغ ${p.title}`}
                    >
                      {p.active ? <Eye size={15} /> : <EyeOff size={15} />}
                    </button>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-2xs font-extrabold ${
                        p.active
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {p.active ? 'فعال' : 'غیرفعال'}
                    </span>
                  </div>
                  <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-slate-100 text-right">
                    {p.title}
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 text-right leading-relaxed">
                  {p.description}
                </p>
                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-2xs text-slate-400 dark:text-slate-500">
                  <div className="flex items-center gap-1 font-mono">
                    <span>{p.startDate} تا {p.endDate}</span>
                    <Calendar size={12} />
                  </div>
                  <span>مخاطب: {p.audience}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Modal for adding new promo */}
          {newPromoModal && (
            <Modal
              open={newPromoModal}
              onClose={() => setNewPromoModal(false)}
              title="ثبت تبلیغ یا اطلاعیه جدید"
              size="md"
            >
              <div className="space-y-3.5 text-right">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">عنوان تبلیغ</label>
                  <input
                    type="text"
                    value={newPromoForm.title}
                    onChange={(e) => setNewPromoForm({ ...newPromoForm, title: e.target.value })}
                    placeholder="مثال: جشنواره ویژه زمستان"
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">متن تبلیغ یا اطلاعیه</label>
                  <textarea
                    value={newPromoForm.description}
                    onChange={(e) => setNewPromoForm({ ...newPromoForm, description: e.target.value })}
                    rows={3}
                    placeholder="توضیحات تخفیف یا شرایط ویژه..."
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 text-base sm:text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">تاریخ شروع</label>
                    <input
                      type="text"
                      value={newPromoForm.startDate}
                      onChange={(e) => setNewPromoForm({ ...newPromoForm, startDate: e.target.value })}
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 text-base sm:text-sm text-center font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">تاریخ پایان</label>
                    <input
                      type="text"
                      value={newPromoForm.endDate}
                      onChange={(e) => setNewPromoForm({ ...newPromoForm, endDate: e.target.value })}
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 text-base sm:text-sm text-center font-mono"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setNewPromoModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold"
                  >
                    انصراف
                  </button>
                  <button
                    type="button"
                    onClick={handleAddPromo}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold"
                  >
                    ثبت تبلیغ
                  </button>
                </div>
              </div>
            </Modal>
          )}
        </div>
      )}

      {/* ═══ Categorized Global-Standard Settings Hub (4 Clear Operational Domains + Search) ═══ */}
      {activeSettingsTab === 'clinic' && (
        <div className="space-y-4 pt-1" data-testid="settings-tabs-grid">
          {[
            {
              groupTitle: '۱. بالینی، پزشکان و تعرفه‌ها',
              items: [
                { key: 'doctors', label: 'پزشکان و یونیت‌ها', icon: <Stethoscope size={18} />, color: '#2563eb' },
                { key: 'procedures', label: 'رویه‌ها و تعرفه', icon: <ListOrdered size={18} />, color: '#d97706' },
                { key: 'packages', label: 'پکیج درمان', icon: <Package size={18} />, color: '#ea580c' },
                { key: 'file_number', label: 'شماره پرونده', icon: <Hash size={18} />, color: '#475569' },
                { key: 'categories', label: 'دسته‌بندی انبار', icon: <Tag size={18} />, color: '#0284c7' },
              ],
            },
            {
              groupTitle: '۲. سخت‌افزار، اعلان‌ها و تجربه کاربری',
              items: [
                { key: 'pos', label: 'کارتخوان (POS)', icon: <CreditCard size={18} />, color: '#16a34a' },
                { key: 'devices', label: 'دستگاه‌های اعلان', icon: <Smartphone size={18} />, color: '#0e7490' },
                { key: 'appearance', label: 'ظاهر و شفافیت', icon: <Sparkles size={18} />, color: '#7c3aed' },
                { key: 'haptics', label: 'لرزش و صدا', icon: <Vibrate size={18} />, color: '#c026d3' },
              ],
            },
            {
              groupTitle: '۳. پشتیبان‌گیری، امنیت و دسترسی نقش‌ها',
              items: [
                { key: 'backup', label: 'پشتیبان و بازیابی', icon: <Cloud size={18} />, color: '#0891b2' },
                { key: 'app_lock', label: 'قفل امنیتی', icon: <Fingerprint size={18} />, color: '#e11d48' },
                { key: 'rbac', label: 'دسترسی نقش‌ها', icon: <Shield size={18} />, color: '#9d174d' },
                { key: 'updates', label: 'به‌روزرسانی', icon: <Sparkles size={18} />, color: '#059669' },
              ],
            },
            {
              groupTitle: '۴. پایش سیستم و عیب‌یابی',
              items: [
                { key: 'audit', label: 'گزارش فعالیت‌ها', icon: <History size={18} />, color: '#4338ca' },
                { key: 'failed_sync', label: 'همگام‌سازی ناموفق', icon: <CloudOff size={18} />, color: '#b45309' },
                { key: 'errors', label: 'گزارش خطاها', icon: <AlertTriangle size={18} />, color: '#dc2626' },
              ],
            },
          ].map((group) => {
            const visibleItems = group.items.filter((t) => {
              const allowed = t.key === 'updates' || canOpenSettingsSection(profile?.role, t.key as SettingsSection)
              if (!allowed) return false
              if (!settingsSearch.trim()) return true
              return t.label.toLowerCase().includes(settingsSearch.trim().toLowerCase())
            })
            if (visibleItems.length === 0) return null
            return (
              <div key={group.groupTitle} className="space-y-2">
                <h3 className="text-xs font-black text-slate-200 text-right px-1">
                  {group.groupTitle}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5 w-full min-w-0">
                  {visibleItems.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        h.select()
                        setSubView(t.key as SettingsSection)
                        setActiveFullScreenSection(t.key as SettingsSection)
                      }}
                      aria-pressed={subView === t.key}
                      className={`settings-tab min-w-0 flex flex-col items-center justify-center gap-1.5 min-h-[64px] sm:min-h-[70px] rounded-2xl p-2 sm:p-2.5 text-2xs font-extrabold leading-tight text-center press-scale transition-all cursor-pointer touch-manipulation ${subView === t.key ? 'settings-tab-active' : ''}`}
                      style={{ '--tab-color': t.color } as React.CSSProperties}
                    >
                      {t.icon}
                      <span className="line-clamp-2 leading-tight break-words text-center">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ═══ Universal iOS 27 Fullscreen Subview (کلیک روی هر بخش فول‌صفحه باز می‌شود) ═══ */}
      {subView !== 'general' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="app-modal-overlay fixed inset-0 z-[45] bg-slate-50 dark:bg-slate-950 flex flex-col animate-in fade-in slide-in-from-bottom duration-200 pb-safe" data-testid="ios27-settings-fullscreen-subview">
          <SubViewHeader
            sticky={false}
            className="shrink-0 pt-safe rounded-none"
            title={
              subView === 'doctors' ? 'پزشکان و یونیت‌ها' :
              subView === 'procedures' ? 'رویه‌ها و تعرفه‌ها' :
              subView === 'backup' ? 'پشتیبان‌گیری و بازیابی' :
              subView === 'appearance' ? 'ظاهر و شفافیت' :
              subView === 'haptics' ? 'لرزش و صدا' :
              subView === 'app_lock' ? 'قفل امنیتی' :
              subView === 'file_number' ? 'شماره پرونده' :
              subView === 'pos' ? 'کارتخوان (PC-POS)' :
              subView === 'packages' ? 'پکیج درمان' :
              subView === 'categories' ? 'دسته‌بندی انبار' :
              subView === 'errors' ? 'گزارش خطاها' :
              subView === 'audit' ? 'گزارش فعالیت‌ها' :
              subView === 'rbac' ? 'دسترسی نقش‌ها' :
              subView === 'devices' ? 'دستگاه‌های اعلان' :
              subView === 'failed_sync' ? 'همگام‌سازی ناموفق' :
              subView === 'updates' ? 'به‌روزرسانی نرم‌افزار' : 'تنظیمات'
            }
            subtitle="مدیریت و پیکربندی تخصصی کلینیک"
            onBack={() => {
              setSubView('general')
              setActiveFullScreenSection(null)
            }}
            backLabel="بازگشت به تنظیمات"
          />
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 pb-28 w-full space-y-4">

      {/* Doctors & Units Tab */}
      {subView === 'doctors' && canOpenSettingsSection(profile?.role, 'doctors') && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Stethoscope size={16} className="text-primary-600" /> پزشکان
              </h3>
            </div>
            {renderCrudList(
              doctors,
              openEditDoctor,
              handleDeleteDoctor,
              (d: Doctor) => (
                <div>
                  <p className="font-bold text-sm text-slate-800">{d.name || 'بدون نام'}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    {d.specialty && <span className="text-2xs text-slate-500">{d.specialty}</span>}
                    {d.license_number && (
                      <span className="text-2xs text-slate-400">پروانه: {toPersianDigits(d.license_number)}</span>
                    )}
                    <Badge color={d.is_active ? 'success' : 'slate'}>{d.is_active ? 'فعال' : 'غیرفعال'}</Badge>
                  </div>
                </div>
              ),
              openCreateDoctor,
              'پزشک جدید',
              <Stethoscope size={56} />,
              'پزشکی ثبت نشده است'
            )}
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Wrench size={16} className="text-accent-600" /> یونیت‌ها
              </h3>
            </div>
            {renderCrudList(
              units,
              openEditUnit,
              handleDeleteUnit,
              (u: Unit) => (
                <div>
                  <p className="font-bold text-sm text-slate-800">{u.name || `یونیت ${u.number}`}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-2xs text-slate-500">شماره: {toPersianDigits(u.number || 0)}</span>
                    <Badge color={u.is_active ? 'success' : 'slate'}>{u.is_active ? 'فعال' : 'غیرفعال'}</Badge>
                  </div>
                </div>
              ),
              openCreateUnit,
              'یونیت جدید',
              <Wrench size={56} />,
              'یونیتی ثبت نشده است'
            )}
          </Card>
        </div>
      )}

      {/* Procedures Tab */}
      {subView === 'procedures' && canOpenSettingsSection(profile?.role, 'procedures') && (
        <Card className="p-4">
          <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
            <ListOrdered size={16} className="text-primary-600" /> کاتالوگ رویه‌های درمانی
          </h3>
          {renderCrudList(
            procedures,
            openEditProc,
            handleDeleteProc,
            (p: Procedure) => (
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-slate-800 truncate">{p.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-2xs text-slate-500 font-mono">{toPersianDigits(p.code)}</span>
                    <Badge color="primary">{getCatLabel(p.category)}</Badge>
                    {p.default_price != null && (
                      <span className="text-2xs text-success-600 font-medium">{formatCurrency(p.default_price)} ت</span>
                    )}
                  </div>
                </div>
                {!p.is_active && <Badge color="slate">غیرفعال</Badge>}
              </div>
            ),
            openCreateProc,
            'رویه جدید',
            <ListOrdered size={56} />,
            'رویه‌ای ثبت نشده است'
          )}
        </Card>
      )}

      {/* Backup Tab */}
      {subView === 'backup' && canOpenSettingsSection(profile?.role, 'backup') && (
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
              <RefreshCw size={18} className="text-primary-600" /> وضعیت سینک
            </h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${syncStatus === 'online' ? 'bg-success-500 animate-pulse' : syncStatus === 'syncing' ? 'bg-primary-500 animate-pulse' : syncStatus === 'offline' ? 'bg-warning-500' : 'bg-error-500'}`}
                  />
                  <span className="text-sm font-medium text-slate-700">
                    {syncStatus === 'online'
                      ? 'آنلاین'
                      : syncStatus === 'syncing'
                        ? 'در حال سینک...'
                        : syncStatus === 'offline'
                          ? 'آفلاین'
                          : 'خطا'}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    h.tap()
                    syncNow()
                  }}
                >
                  <RefreshCw size={14} className={`inline ml-1 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />{' '}
                  سینک دستی
                </Button>
              </div>
              {pendingCount > 0 && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-warning-50 border border-warning-200">
                  <AlertTriangle size={16} className="text-warning-600" />
                  <span className="text-xs text-warning-700">{toPersianDigits(pendingCount)} تغییر در انتظار سینک</span>
                </div>
              )}
              {lastSync && <p className="text-xs text-slate-400">آخرین سینک: {toJalaliStringPretty(lastSync)}</p>}
            </div>
          </Card>
          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Cloud size={18} className="text-primary-600" /> همگام‌سازی با سرور؛ بدون نسخهٔ پشتیبان مستقل
            </h2>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-3 rounded-xl bg-primary-50 text-center">
                <p className="text-2xl font-extrabold text-primary-700">{toPersianDigits(totalRecords)}</p>
                <p className="text-2xs text-slate-500">کل رکوردها</p>
              </div>
              <div className="p-3 rounded-xl bg-accent-50 text-center">
                <p className="text-2xl font-extrabold text-accent-700">{toPersianDigits(TABLE_NAMES.length)}</p>
                <p className="text-2xs text-slate-500">جداول</p>
              </div>
            </div>
            <Button variant="primary" onClick={handleServerSync} disabled={backing} className="w-full">
              {backing ? <Spinner size={16} /> : <Cloud size={16} className="inline ml-1" />}
              {backing ? 'در حال همگام‌سازی...' : 'همگام‌سازی تغییرات با سرور'}
            </Button>
          </Card>
          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Database size={18} className="text-primary-600" /> پشتیبان محلی
            </h2>
            <div className="space-y-3">
              <Button variant="secondary" onClick={handleLocalBackup} className="w-full">
                <Download size={16} className="inline ml-1" /> دانلود فایل پشتیبان (JSON)
              </Button>
              <label className="block">
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) handleRestore(f)
                    e.target.value = ''
                  }}
                />
                <span className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium transition-all-smooth press-scale cursor-pointer">
                  <Upload size={16} /> بازیابی از فایل
                </span>
              </label>
            </div>
          </Card>
          {/* Google Drive JSON Export Card */}
          <Card className="p-5 border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/10">
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-2 flex items-center gap-2">
              <Share2 size={18} className="text-emerald-600" /> پشتیبان سازگار با گوگل درایو (Google Drive)
            </h2>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              این فایل JSON رمزگذاری نشده است؛ بارگذاری در Google Drive باید توسط شما انجام شود.
            </p>
            <Button
              variant="secondary"
              onClick={async () => {
                h.select()
                try {
                  const res = await exportToGoogleDriveFile()
                  showToast('success', `فایل پشتیبان گوگل درایو (${res.filename}) آماده شد`)
                  h.confirm()
                } catch {
                  showToast('error', 'خطا در ایجاد بسته گوگل درایو')
                  h.warning()
                }
              }}
              className="w-full flex items-center justify-center gap-2 border-emerald-300 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
            >
              <Download size={16} /> خروجی بسته گوگل درایو (JSON)
            </Button>
          </Card>

          {/* Encrypted Backup (AES-256-GCM / Web Crypto) */}
          <Card className="p-5 border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/20 dark:bg-indigo-950/10">
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-2 flex items-center gap-2">
              <Lock size={18} className="text-indigo-600 dark:text-indigo-400" /> پشتیبان‌گیری رمزنگاری‌شده
              (AES-256-GCM)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
              رمزگذاری متقارن پیشرفته با استاندارد جهانی AES-256 و مشتق‌سازی کلید با PBKDF2 (۱۰۰٬۰۰۰ تکرار). خروجی به
              فرمت اختصاصی <code className="text-indigo-600 font-mono font-bold">.minasafe</code> ذخیره شده و برای
              بازیابی آن به گذرواژه نیاز دارید.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                variant="primary"
                onClick={() => {
                  setBackupPassword('')
                  setBackupPasswordConfirm('')
                  setEncryptModalOpen(true)
                }}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <Lock size={16} /> دانلود پشتیبان رمزشده (.minasafe)
              </Button>
              <label className="block">
                <input
                  type="file"
                  accept=".minasafe,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) handleEncryptedFileChosen(f)
                    e.target.value = ''
                  }}
                />
                <span className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 text-sm font-medium transition-all-smooth press-scale cursor-pointer shadow-sm">
                  <KeyRound size={16} /> بازیابی از فایل رمزشده
                </span>
              </label>
            </div>
          </Card>
          <AutoBackupCard />
          <ZeroStatePurgeCard onPurged={loadData} />
        </div>
      )}

      {/* Error Log Tab */}
      {subView === 'errors' && canOpenSettingsSection(profile?.role, 'errors') && <ErrorLogTab />}

      {/* Audit Log Tab */}
      {subView === 'audit' && canOpenSettingsSection(profile?.role, 'audit') && <AuditLogTab />}
      {subView === 'rbac' && canOpenSettingsSection(profile?.role, 'rbac') && <RbacMatrixTab />}
      {subView === 'devices' && canOpenSettingsSection(profile?.role, 'devices') && <PushDevicesTab />}

      {/* Failed Sync Tab */}
      {subView === 'failed_sync' && canOpenSettingsSection(profile?.role, 'failed_sync') && <FailedSyncTab />}

      {/* Updates Tab */}
      {subView === 'updates' && <UpdatesTab />}

      {/* Haptics Tab */}
      {subView === 'appearance' && canOpenSettingsSection(profile?.role, 'appearance') && (
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-800 mb-1 flex items-center gap-2">
              <Sparkles size={18} className="text-primary-600" /> شفافیت شیشه‌ای
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              اگر متن روی پس‌زمینه‌ی شلوغ کم‌رنگ یا سخت‌خوان به‌نظر می‌رسد، سطح را مات‌تر کنید. تغییر بلافاصله در کل
              برنامه اعمال می‌شود.
            </p>
            <div className="space-y-2">
              {(Object.keys(MATERIAL_LEVELS) as MaterialLevel[]).map((level) => {
                const isActive = materialLevel === level
                return (
                  <button
                    key={level}
                    onClick={() => {
                      h.select()
                      setMaterialLevel(level)
                      setMaterialLevelState(level)
                    }}
                    className={`w-full flex items-center justify-between p-4 rounded-xl transition-all-smooth press-scale border-2 ${
                      isActive
                        ? 'border-primary-400 bg-primary-50 dark:bg-primary-950/40 dark:border-primary-600'
                        : 'border-transparent bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className={`text-sm font-medium ${isActive ? 'text-primary-700 dark:text-primary-300' : 'text-slate-700 dark:text-slate-200'}`}>
                      {MATERIAL_LEVELS[level]}
                    </span>
                    {isActive && <CheckCircle2 size={18} className="text-primary-600 dark:text-primary-400" />}
                  </button>
                )
              })}
            </div>
            {prefersReducedTransparency() && (
              <p className="text-2xs text-amber-600 mt-3 leading-relaxed">
                ⚠️ در تنظیمات دستگاه شما «کاهش شفافیت» فعال است، بنابراین برنامه همیشه حالت مات را نشان می‌دهد — این
                ترجیح دسترس‌پذیری بر انتخاب بالا اولویت دارد.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1 flex items-center gap-2">
              <Smartphone size={18} className="text-emerald-600 dark:text-emerald-400" /> سرعت و روانی گوشی‌های قدیمی‌تر (مانند Galaxy Note 8)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              حالت «فوق‌سریع» افکت‌های سنگین مات‌سازی پس‌زمینه (blur) و انیمیشن‌های اضافی را خاموش می‌کند تا برنامه روی گوشی‌های قدیمی‌تر بدون لگ و با سرعت ۶۰ فریم اجرا شود. وضعیت فعلی:{' '}
              <strong>{resolveEffectivePerfMode(perfMode) === 'lite' ? 'فوق‌سریع (سبک)' : 'کیفیت کامل'}</strong>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'auto', title: 'خودکار (توصیه‌شده)', desc: 'تشخیص خودکار گوشی‌های قدیمی یا افت فریم' },
                  { id: 'lite', title: 'فوق‌سریع (Note 8)', desc: 'حذف لگ و بلور سنگین برای حداکثر سرعت' },
                  { id: 'full', title: 'گرافیک کامل', desc: 'تمام افکت‌های شیشه‌ای برای گوشی‌های جدید' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    h.select()
                    setPerfModePreference(opt.id)
                    setPerfModeState(opt.id)
                    showToast('success', `حالت عملکرد روی «${opt.title}» تنظیم شد`)
                  }}
                  className={`min-h-[44px] p-3 rounded-xl border-2 text-right transition-all cursor-pointer touch-manipulation ${
                    perfMode === opt.id
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                      : 'border-slate-200/70 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/70'
                  }`}
                >
                  <p className="text-xs font-black text-slate-800 dark:text-slate-100">{opt.title}</p>
                  <p className="text-2xs text-slate-500 dark:text-slate-400 mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1 flex items-center gap-2">
              <Sparkles size={18} className="text-primary-600 dark:text-primary-400" /> پالت رنگی و تم بالینی
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              انتخاب پوسته بصری برنامه بدون تغییر در منطق بالینی یا مالی کلینیک.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.values(CLINICAL_THEMES).map((theme) => {
                const isSelected = activeThemeId === theme.id
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      h.select()
                      const applied = applyTheme(theme.id)
                      setActiveThemeId(applied.id)
                    }}
                    className={`flex items-center justify-between p-3.5 rounded-xl border-2 transition-all-smooth press-scale ${
                      isSelected
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40 dark:border-primary-500'
                        : 'border-slate-200/70 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-5 h-5 rounded-full border border-white shadow-sm shrink-0"
                        style={{ backgroundColor: theme.primary }}
                      />
                      <span className={`text-sm font-medium ${isSelected ? 'text-primary-700 dark:text-primary-300' : 'text-slate-700 dark:text-slate-200'}`}>
                        {theme.persianName}
                      </span>
                    </div>
                    {isSelected && <CheckCircle2 size={18} className="text-primary-600 dark:text-primary-400" />}
                  </button>
                )
              })}
            </div>
          </Card>
        </div>
      )}

      {subView === 'haptics' && canOpenSettingsSection(profile?.role, 'haptics') && (
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
              <Vibrate size={18} className="text-primary-600 dark:text-primary-400" /> لرزش و بازخورد لمسی
            </h2>
            <div className="space-y-3">
              <button
                onClick={toggleHaptics}
                className="w-full flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all-smooth press-scale"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${hapticsOn ? 'bg-primary-100 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400' : 'bg-slate-200 dark:bg-slate-700 text-slate-400'}`}
                  >
                    <Vibrate size={20} />
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100">لرزش هپتیک</p>
                    <p className="text-2xs text-slate-500 dark:text-slate-400">بازخورد لمسی</p>
                  </div>
                </div>
                <div
                  className={`w-12 h-7 rounded-full transition-all-smooth relative ${hapticsOn ? 'bg-primary-500' : 'bg-slate-300 dark:bg-slate-700'}`}
                >
                  <div
                    className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-md transition-all-smooth ${hapticsOn ? 'left-0.5' : 'right-0.5'}`}
                  />
                </div>
              </button>
              <button
                onClick={toggleSound}
                className="w-full flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all-smooth press-scale"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${soundOn ? 'bg-accent-100 dark:bg-accent-950/60 text-accent-600 dark:text-accent-400' : 'bg-slate-200 dark:bg-slate-700 text-slate-400'}`}
                  >
                    <Volume2 size={20} />
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100">صدای رابط</p>
                    <p className="text-2xs text-slate-500 dark:text-slate-400">افکت‌های صوتی</p>
                  </div>
                </div>
                <div
                  className={`w-12 h-7 rounded-full transition-all-smooth relative ${soundOn ? 'bg-accent-500' : 'bg-slate-300 dark:bg-slate-700'}`}
                >
                  <div
                    className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-md transition-all-smooth ${soundOn ? 'left-0.5' : 'right-0.5'}`}
                  />
                </div>
              </button>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">تست بازخورد بالینی و هپتیک</h3>
              <span className="text-2xs text-slate-400">لرزش و افکت‌های صوتی کلینیک</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  chimes.playPop()
                }}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold text-center transition-all-smooth press-scale border border-slate-200/60 dark:border-slate-700/70 flex flex-col items-center gap-1.5"
              >
                <span>👆 کلیک نرم</span>
                <span className="text-2xs font-normal text-slate-400">Pop Chime</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  h.success()
                  chimes.playSuccess()
                }}
                className="p-3.5 rounded-xl bg-success-50 hover:bg-success-100 text-success-700 text-xs font-bold text-center transition-all-smooth press-scale border border-success-200/60 flex flex-col items-center gap-1.5"
              >
                <span>✅ موفقیت</span>
                <span className="text-2xs font-normal text-success-500">Success Chime</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  h.warning()
                  chimes.playWarning()
                }}
                className="p-3.5 rounded-xl bg-warning-50 hover:bg-warning-100 text-warning-700 text-xs font-bold text-center transition-all-smooth press-scale border border-warning-200/60 flex flex-col items-center gap-1.5"
              >
                <span>⚠️ هشدار</span>
                <span className="text-2xs font-normal text-warning-500">Warning Chime</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  h.error()
                  chimes.playAlarm()
                }}
                className="p-3.5 rounded-xl bg-error-50 hover:bg-error-100 text-error-700 text-xs font-bold text-center transition-all-smooth press-scale border border-error-200/60 flex flex-col items-center gap-1.5"
              >
                <span>🚨 آلارم بحرانی</span>
                <span className="text-2xs font-normal text-error-500">Alarm Chime</span>
              </button>
            </div>
          </Card>
        </div>
      )}
      {subView === 'app_lock' && canOpenSettingsSection(profile?.role, 'app_lock') && <AppLockTab />}

      {/* File Number Tab */}
      {subView === 'file_number' && canOpenSettingsSection(profile?.role, 'file_number') && (
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Hash size={18} className="text-primary-600" /> پیکربندی شماره پرونده
            </h2>
            <div className="space-y-3">
              <Input
                label="پیشوند"
                value={fileNumberForm.prefix}
                onChange={(v) => setFileNumberForm({ ...fileNumberForm, prefix: v })}
                placeholder="مثلا: MIN"
              />
              <Input
                label="شماره بعدی"
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={fileNumberForm.next_number}
                onChange={(v) => setFileNumberForm({ ...fileNumberForm, next_number: sanitizeNumericText(v) })}
                placeholder="1001"
              />
              <Select
                label="فرمت"
                value={fileNumberForm.format}
                onChange={(v) => setFileNumberForm({ ...fileNumberForm, format: v })}
                options={[
                  { value: 'PREFIX-NUMBER', label: 'پیشوند - شماره (MIN-01001)' },
                  { value: 'PREFIX/NUMBER', label: 'پیشوند / شماره (MIN/01001)' },
                  { value: 'NUMBER-PREFIX', label: 'شماره - پیشوند (01001-MIN)' },
                  { value: 'NUMBER', label: 'فقط شماره (01001)' },
                ]}
              />
              <Button onClick={handleSaveFileNumber} variant="primary">
                <Save size={16} className="inline ml-1" /> ذخیره تنظیمات
              </Button>
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-4">پیش‌نمایش زنده</h3>
            <div className="bg-gradient-to-br from-primary-50 to-accent-50 rounded-2xl p-8 flex flex-col items-center justify-center min-h-[160px]">
              <p className="text-xs text-slate-500 mb-2">نمونه شماره پرونده</p>
              <p className="text-3xl font-bold text-primary-700 tracking-wider">{fileNumberPreview}</p>
            </div>
          </Card>
        </div>
      )}

      {/* POS Tab */}
      {subView === 'pos' && canOpenSettingsSection(profile?.role, 'pos') && (
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
              <CreditCard size={18} className="text-primary-600" /> پیکربندی اتصال به دستگاه کارتخوان
            </h2>
            <div className="space-y-3">
              <label className="flex items-center gap-2 cursor-pointer mb-2">
                <input
                  type="checkbox"
                  checked={posForm.enabled}
                  onChange={(e) => setPosForm({ ...posForm, enabled: e.target.checked })}
                  className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-slate-700">فعال‌سازی اتصال PC-POS</span>
              </label>
              {posForm.enabled && (
                <>
                  <Input
                    label="آدرس IP دستگاه کارتخوان"
                    value={posForm.ip}
                    onChange={(v) => setPosForm({ ...posForm, ip: v })}
                    placeholder="192.168.1.100"
                  />
                  <Input
                    label="پورت (Port)"
                    value={posForm.port}
                    onChange={(v) => setPosForm({ ...posForm, port: v })}
                    placeholder="8080"
                  />
                </>
              )}
              <Button onClick={handleSavePos} variant="primary">
                <Save size={16} className="inline ml-1" /> ذخیره تنظیمات
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* SMS Templates Tab */}

      {/* Packages Tab */}
      {subView === 'packages' && canOpenSettingsSection(profile?.role, 'packages') && (
        <Card className="p-4">
          <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
            <Package size={16} className="text-primary-600" /> پکیج‌های درمانی
          </h3>
          {renderCrudList(
            packages,
            openEditPkg,
            handleDeletePkg,
            (p: TreatmentPackage) => (
              <div>
                <p className="font-bold text-sm text-slate-800">{p.name}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  {p.total_price != null && (
                    <span className="text-2xs text-success-600 font-medium">{formatCurrency(p.total_price)} ت</span>
                  )}
                  {p.discount_percentage != null && p.discount_percentage > 0 && (
                    <Badge color="success">{toPersianDigits(p.discount_percentage)}٪ تخفیف</Badge>
                  )}
                  <Badge color={p.is_active ? 'success' : 'slate'}>{p.is_active ? 'فعال' : 'غیرفعال'}</Badge>
                </div>
              </div>
            ),
            openCreatePkg,
            'پکیج جدید',
            <Package size={56} />,
            'پکیج درمانی ثبت نشده است'
          )}
        </Card>
      )}

      {/* Categories Tab */}
      {subView === 'categories' && canOpenSettingsSection(profile?.role, 'categories') && (
        <Card className="p-4">
          <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
            <Tag size={16} className="text-primary-600" /> دسته‌بندی‌های انبار
          </h3>
          {renderCrudList(
            categories,
            openEditCat,
            handleDeleteCat,
            (c: InventoryCategory) => (
              <div>
                <p className="font-bold text-sm text-slate-800">{c.name}</p>
                {c.description && <p className="text-2xs text-slate-500 truncate">{c.description}</p>}
              </div>
            ),
            openCreateCat,
            'دسته‌بندی جدید',
            <Tag size={56} />,
            'دسته‌بندی ثبت نشده است'
          )}
        </Card>
      )}

          </div>
        </div>,
          document.body
        )}

      {/* ── Modals ── */}
      <Modal
        open={doctorModal}
        onClose={() => setDoctorModal(false)}
        title={editingDoctor ? 'ویرایش پزشک' : 'پزشک جدید'}
        size="lg"
      >
        <div className="space-y-3">
          <Input
            label="نام و نام خانوادگی"
            value={doctorForm.name}
            onChange={(v) => setDoctorForm({ ...doctorForm, name: v })}
            placeholder="مثلا: دکتر احمدی"
          />
          <Input
            label="تخصص"
            value={doctorForm.specialty}
            onChange={(v) => setDoctorForm({ ...doctorForm, specialty: v })}
            placeholder="مثلا: دندانپزشک عمومی"
          />
          <Input
            label="شماره پروانه"
            value={doctorForm.license_number}
            onChange={(v) => setDoctorForm({ ...doctorForm, license_number: v })}
            placeholder="شماره پروانه"
            dir="ltr"
          />
          <Select
            label="وضعیت"
            value={doctorForm.is_active}
            onChange={(v) => setDoctorForm({ ...doctorForm, is_active: v })}
            options={[
              { value: 'true', label: 'فعال' },
              { value: 'false', label: 'غیرفعال' },
            ]}
          />

          <div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">
              رنگ پزشک (برای نوبت‌دهی و تقویم)
            </p>
            <div className="flex flex-wrap gap-2.5">
              {DOCTOR_COLOR_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDoctorForm({ ...doctorForm, color: c })}
                  aria-label={`انتخاب رنگ ${c}`}
                  className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full transition-all-smooth ${doctorForm.color === c ? 'ring-2 ring-offset-2 ring-slate-800 dark:ring-slate-200 scale-110' : ''}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>

          {editingDoctor && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-700">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">برنامه‌ی کاری هفتگی</p>
                {/* MOD-FEAT-036: seven taps per doctor before a single
                    appointment could be booked is a large part of why
                    doctor_schedules still had zero rows. */}
                <button
                  type="button"
                  onClick={applyDefaultWeek}
                  className="shrink-0 text-2xs font-bold text-primary-700 bg-primary-50 dark:bg-primary-900/20 px-2.5 py-1.5 rounded-lg press-scale"
                >
                  همه‌ی روزها ۸ تا ۲۳
                </button>
              </div>
              <p className="text-xs text-slate-400 mb-3">
                روزهایی که پزشک کار نمی‌کند را خاموش بگذارید. این برنامه در نوبت‌دهی برای هشدار تداخل با ساعت کاری
                استفاده می‌شود.
              </p>
              <div className="space-y-2">
                {weekdays.map((label, day) => {
                  const sched = getDaySchedule(day)
                  return (
                    <div key={day} className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                      <button
                        onClick={() => toggleDay(day)}
                        role="switch"
                        aria-checked={!!sched}
                        className={`relative w-10 h-5.5 rounded-full transition-colors shrink-0 ${sched ? 'bg-primary-600' : 'bg-slate-300 dark:bg-slate-600'}`}
                      >
                        <span
                          className={`absolute top-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${sched ? 'right-0.5' : 'right-4.5'}`}
                        />
                      </button>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 w-16 shrink-0">
                        {label}
                      </span>
                      {sched ? (
                        <div className="flex items-center gap-1.5 flex-1">
                          <input
                            type="time"
                            value={sched.start_time}
                            onChange={(e) => updateDayTime(day, 'start_time', e.target.value)}
                            className="flex-1 min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 text-base sm:text-xs bg-white dark:bg-slate-700"
                          />
                          <span className="text-slate-400 text-xs">تا</span>
                          <input
                            type="time"
                            value={sched.end_time}
                            onChange={(e) => updateDayTime(day, 'end_time', e.target.value)}
                            className="flex-1 min-h-[44px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 text-base sm:text-xs bg-white dark:bg-slate-700"
                          />
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">تعطیل</span>
                      )}
                    </div>
                  )
                })}
              </div>
              <p className="text-2xs text-slate-400 mt-2">با دکمه‌ی «ذخیره» پایین پنجره، برنامه هم ذخیره می‌شود.</p>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setDoctorModal(false)}>
              انصراف
            </Button>
            <Button variant="primary" onClick={handleSaveDoctor} disabled={savingDoctor}>
              {savingDoctor ? <Spinner size={16} /> : editingDoctor ? 'ذخیره' : 'افزودن'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={unitModal}
        onClose={() => setUnitModal(false)}
        title={editingUnit ? 'ویرایش یونیت' : 'یونیت جدید'}
        size="md"
      >
        <div className="space-y-3">
          <Input
            label="نام یونیت"
            value={unitForm.name}
            onChange={(v) => setUnitForm({ ...unitForm, name: v })}
            placeholder="مثلا: یونیت ۱"
          />
          <Input
            label="شماره"
            type="text"
            inputMode="numeric"
            value={unitForm.number}
            onChange={(v) => setUnitForm({ ...unitForm, number: sanitizeNumericText(v) })}
            placeholder="1"
            dir="ltr"
          />
          <Select
            label="وضعیت"
            value={unitForm.is_active}
            onChange={(v) => setUnitForm({ ...unitForm, is_active: v })}
            options={[
              { value: 'true', label: 'فعال' },
              { value: 'false', label: 'غیرفعال' },
            ]}
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setUnitModal(false)}>
              انصراف
            </Button>
            <Button variant="primary" onClick={handleSaveUnit} disabled={savingUnit}>
              {savingUnit ? <Spinner size={16} /> : editingUnit ? 'ذخیره' : 'افزودن'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={procModal}
        onClose={() => setProcModal(false)}
        title={editingProc ? 'ویرایش رویه' : 'رویه جدید'}
        size="md"
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="کد"
              value={procForm.code}
              onChange={(v) => setProcForm({ ...procForm, code: v })}
              placeholder="مثلا: RCT"
              dir="ltr"
            />
            <Input
              label="قیمت پیش‌فرض"
              value={procForm.default_price}
              onChange={(v) => setProcForm({ ...procForm, default_price: v })}
              placeholder="تومان"
              dir="ltr"
            />
          </div>
          <Input
            label="نام رویه"
            value={procForm.name}
            onChange={(v) => setProcForm({ ...procForm, name: v })}
            placeholder="نام رویه درمانی"
          />
          <Select
            label="دسته‌بندی"
            value={procForm.category}
            onChange={(v) => setProcForm({ ...procForm, category: v })}
            options={procedureCategories.map((c) => ({ value: c.value, label: c.label }))}
          />
          <Textarea
            label="توضیحات"
            value={procForm.description}
            onChange={(v) => setProcForm({ ...procForm, description: v })}
            placeholder="توضیحات..."
            rows={2}
          />
          <Select
            label="وضعیت"
            value={procForm.is_active}
            onChange={(v) => setProcForm({ ...procForm, is_active: v })}
            options={[
              { value: 'true', label: 'فعال' },
              { value: 'false', label: 'غیرفعال' },
            ]}
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setProcModal(false)}>
              انصراف
            </Button>
            <Button variant="primary" onClick={handleSaveProc} disabled={savingProc}>
              {savingProc ? <Spinner size={16} /> : editingProc ? 'ذخیره' : 'افزودن'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={pkgModal}
        onClose={() => setPkgModal(false)}
        title={editingPkg ? 'ویرایش پکیج' : 'پکیج درمانی جدید'}
        size="md"
      >
        <div className="space-y-3">
          <Input
            label="نام پکیج"
            value={pkgForm.name}
            onChange={(v) => setPkgForm({ ...pkgForm, name: v })}
            placeholder="نام پکیج"
          />
          <Textarea
            label="توضیحات"
            value={pkgForm.description}
            onChange={(v) => setPkgForm({ ...pkgForm, description: v })}
            placeholder="توضیحات پکیج..."
            rows={2}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="قیمت کل"
              value={pkgForm.total_price}
              onChange={(v) => setPkgForm({ ...pkgForm, total_price: v })}
              placeholder="تومان"
              dir="ltr"
            />
            <Input
              label="درصد تخفیف"
              value={pkgForm.discount_percentage}
              onChange={(v) => setPkgForm({ ...pkgForm, discount_percentage: v })}
              placeholder="مثلا: 10"
              dir="ltr"
            />
          </div>
          <Select
            label="وضعیت"
            value={pkgForm.is_active}
            onChange={(v) => setPkgForm({ ...pkgForm, is_active: v })}
            options={[
              { value: 'true', label: 'فعال' },
              { value: 'false', label: 'غیرفعال' },
            ]}
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setPkgModal(false)}>
              انصراف
            </Button>
            <Button variant="primary" onClick={handleSavePkg} disabled={savingPkg}>
              {savingPkg ? <Spinner size={16} /> : editingPkg ? 'ذخیره' : 'افزودن'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={catModal}
        onClose={() => setCatModal(false)}
        title={editingCat ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}
        size="md"
      >
        <div className="space-y-3">
          <Input
            label="نام"
            value={catForm.name}
            onChange={(v) => setCatForm({ ...catForm, name: v })}
            placeholder="نام دسته‌بندی"
          />
          <Textarea
            label="توضیحات"
            value={catForm.description}
            onChange={(v) => setCatForm({ ...catForm, description: v })}
            placeholder="توضیحات..."
            rows={2}
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setCatModal(false)}>
              انصراف
            </Button>
            <Button variant="primary" onClick={handleSaveCat} disabled={savingCat}>
              {savingCat ? <Spinner size={16} /> : editingCat ? 'ذخیره' : 'افزودن'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* مدال ایجاد پشتیبان رمزشده با پسورد */}
      <Modal
        open={encryptModalOpen}
        onClose={() => setEncryptModalOpen(false)}
        title="ایجاد پشتیبان رمزنگاری‌شده (AES-256-GCM)"
        size="md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 flex items-start gap-3">
            <ShieldCheck size={20} className="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <p className="text-xs text-indigo-950 dark:text-indigo-200 leading-relaxed">
              رمز عبور انتخابی خود را با دقت به خاطر بسپارید. به دلیل ماهیت رمزنگاری زیرو-نالج (Zero-Knowledge) در
              مرورگر، در صورت فراموشی رمز عبور، بازیابی اطلاعات به هیچ عنوان مقدور نخواهد بود.
            </p>
          </div>

          <Input
            label="گذرواژه امن پشتیبان (حداقل ۶ کاراکتر)"
            type="password"
            value={backupPassword}
            onChange={(v) => setBackupPassword(v)}
            placeholder="••••••••"
            dir="ltr"
          />

          <Input
            label="تکرار گذرواژه"
            type="password"
            value={backupPasswordConfirm}
            onChange={(v) => setBackupPasswordConfirm(v)}
            placeholder="••••••••"
            dir="ltr"
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" onClick={() => setEncryptModalOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              onClick={handleEncryptedBackupDownload}
              disabled={encryptingBackup || !backupPassword || backupPassword.length < 6}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {encryptingBackup ? <Spinner size={16} /> : <Lock size={16} className="inline ml-1" />}
              {encryptingBackup ? 'در حال رمزگذاری...' : 'تولید و دانلود (.minasafe)'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* مدال ورود پسورد جهت بازیابی فایل رمزشده */}
      <Modal
        open={decryptModalOpen}
        onClose={() => {
          setDecryptModalOpen(false)
          setEncryptedFileToRestore(null)
        }}
        title="رمزگشایی و بازیابی پشتیبان رمزشده"
        size="md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3">
            <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-bold">هشدار جایگزینی اطلاعات:</p>
              <p>با تأیید بازیابی، تمام اطلاعات فعلی کلینیک با محتوای این فایل بازنویسی خواهند شد.</p>
              {encryptedFileToRestore && (
                <p className="font-mono text-2xs text-amber-700 dark:text-amber-400">
                  فایل انتخابی: {encryptedFileToRestore.name}
                </p>
              )}
            </div>
          </div>

          <Input
            label="گذرواژه تعیین‌شده در زمان پشتیبان‌گیری"
            type="password"
            value={restorePassword}
            onChange={(v) => setRestorePassword(v)}
            placeholder="••••••••"
            dir="ltr"
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="secondary"
              onClick={() => {
                setDecryptModalOpen(false)
                setEncryptedFileToRestore(null)
              }}
            >
              انصراف
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmEncryptedRestore}
              disabled={decryptingBackup || !restorePassword}
            >
              {decryptingBackup ? <Spinner size={16} /> : <KeyRound size={16} className="inline ml-1" />}
              {decryptingBackup ? 'در حال بررسی و رمزگشایی...' : 'تأیید و بازیابی اطلاعات'}
            </Button>
          </div>
        </div>
      </Modal>

      {ConfirmActionModal}
    </div>
  )
}

// ============================================================================
// Error Log Tab — self-hosted error monitoring (no external service needed)
// ============================================================================

function ErrorLogTab() {
  const [errors, setErrors] = useState<LoggedError[]>(() => getErrorLog())
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [runtimeCfg, setRuntimeCfg] = useState(() => getRuntimeTelemetryConfig())
  const [, setTelemetryRev] = useState(0)
  const [testingTelemetry, setTestingTelemetry] = useState(false)
  const [supabaseHealth, setSupabaseHealth] = useState<SupabaseHealthReport | null>(null)
  const [checkingSupabase, setCheckingSupabase] = useState(false)
  const [activeSqlTab, setActiveSqlTab] = useState<string>('rls')
  const [showSqlPreview, setShowSqlPreview] = useState(false)
  const telemetry = getTelemetryStatus()

  const handleSaveTelemetryConfig = () => {
    const res = setRuntimeTelemetryConfig(runtimeCfg)
    if (!res.ok) {
      showToast('error', res.error || 'خطا در تنظیمات تله‌متری')
      return
    }
    setTelemetryRev((r) => r + 1)
    showToast('success', 'تنظیمات تله‌متری داخل برنامه ذخیره شد')
  }

  const handleResetTelemetryConfig = () => {
    clearRuntimeTelemetryConfig()
    setRuntimeCfg({ sentryDsn: '', webhookUrl: '' })
    setTelemetryRev((r) => r + 1)
    showToast('info', 'تنظیمات دستی تله‌متری پاک شد')
  }

  const handleTestTelemetry = async () => {
    setTestingTelemetry(true)
    try {
      const result = await sendTestTelemetryEvent()
      setTelemetryRev((r) => r + 1)
      showToast(result.delivered ? 'success' : 'info', result.message)
    } finally {
      setTestingTelemetry(false)
    }
  }

  const handleCheckSupabaseHealth = async () => {
    setCheckingSupabase(true)
    try {
      const report = await probeLiveSupabaseHealth()
      setSupabaseHealth(report)
      showToast(report.restReachable ? 'success' : 'info', report.details)
    } finally {
      setCheckingSupabase(false)
    }
  }

  const activeSqlContent =
    activeSqlTab === 'smoke'
      ? RLS_SMOKE_VERIFICATION_SQL
      : BUNDLED_SUPABASE_MIGRATIONS.find((m) => m.id === activeSqlTab)?.sql || BUNDLED_SUPABASE_MIGRATIONS[0].sql

  const activeSqlFilename =
    activeSqlTab === 'smoke'
      ? 'verify_rls_isolation.sql'
      : BUNDLED_SUPABASE_MIGRATIONS.find((m) => m.id === activeSqlTab)?.filename || BUNDLED_SUPABASE_MIGRATIONS[0].filename

  const handleCopySql = () => {
    navigator.clipboard.writeText(activeSqlContent).then(() => showToast('success', 'اسکریپت SQL در کلیپ‌بورد کپی شد'))
  }

  const handleDownloadSql = () => {
    const blob = new Blob([activeSqlContent], { type: 'application/sql;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = activeSqlFilename
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast('success', `فایل ${activeSqlFilename} دانلود شد`)
  }

  const handleClear = async () => {
    const ok = await requestConfirm({
      title: 'پاک‌سازی گزارش خطاها',
      message: 'همه‌ی گزارش‌های خطا پاک شوند؟',
      confirmLabel: 'پاک کردن',
      danger: true,
    })
    if (!ok) return
    clearErrorLog()
    setErrors([])
    showToast('success', 'گزارش خطاها پاک شد')
  }

  const handleCopyAll = () => {
    const text = errors
      .map((e) => `[${e.timestamp}] (${e.source}) ${e.message}${e.stack ? `\n${e.stack}` : ''}`)
      .join('\n\n---\n\n')
    navigator.clipboard.writeText(text || 'بدون خطا').then(() => showToast('success', 'کپی شد'))
  }

  const handleExportBundle = () => {
    try {
      const json = exportDiagnosticBundle()
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `minadent-diagnostics-${clinicLocalDate()}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      showToast('success', 'بسته عیب‌یابی (پاک‌سازی‌شده از PII) دانلود شد')
    } catch {
      showToast('error', 'خطا در خروجی بسته عیب‌یابی')
    }
  }

  const providerBadgeLabel =
    telemetry.provider === 'sentry'
      ? 'محلی + Sentry متصل'
      : telemetry.provider === 'webhook'
        ? 'محلی + Webhook متصل'
        : 'ذخیره‌سازی محلی امن (PII پاک‌سازی‌شده)'

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <AlertTriangle size={18} className="text-primary-600" /> گزارش خطاها و پایش سلامت
          </h2>
          <div className="flex items-center gap-1.5">
            <Badge color={telemetry.remoteEnabled ? 'success' : 'slate'}>{providerBadgeLabel}</Badge>
            <Badge color="slate">{toPersianDigits(telemetry.breadcrumbCount)} ردپا</Badge>
            <Badge color={errors.length > 0 ? 'error' : 'success'}>{toPersianDigits(errors.length)}</Badge>
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
          تمامی خطاها و ردپای ناوبری پیش از ذخیره و ارسال به‌طور خودکار از اطلاعات حساس بیماران (کد ملی، موبایل، ایمیل و توکن) پاک‌سازی می‌شوند. تنظیمات Sentry یا Webhook مستقیماً از همین بخش درون برنامه قابل ذخیره و آزمایش است.
        </p>

        <div className="mb-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Sentry DSN (اختیاری — ذخیره مستقیم درون برنامه)"
              type="text"
              dir="ltr"
              value={runtimeCfg.sentryDsn}
              onChange={(v) => setRuntimeCfg((prev) => ({ ...prev, sentryDsn: v }))}
              placeholder="https://publicKey@o0.ingest.sentry.io/123456"
            />
            <Input
              label="Telemetry Webhook URL (اختیاری — جایگزین Sentry)"
              type="text"
              dir="ltr"
              value={runtimeCfg.webhookUrl}
              onChange={(v) => setRuntimeCfg((prev) => ({ ...prev, webhookUrl: v }))}
              placeholder="https://your-telemetry-endpoint.example.com/ingest"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={handleSaveTelemetryConfig}>
              <Save size={14} className="inline ml-1" /> ذخیره اتصال تله‌متری
            </Button>
            <Button size="sm" variant="secondary" onClick={handleTestTelemetry} disabled={testingTelemetry}>
              <RefreshCw size={14} className={`inline ml-1 ${testingTelemetry ? 'animate-spin' : ''}`} /> تست ارسال و پاک‌سازی PII
            </Button>
            {(runtimeCfg.sentryDsn || runtimeCfg.webhookUrl) && (
              <Button size="sm" variant="secondary" onClick={handleResetTelemetryConfig}>
                <Trash2 size={14} className="inline ml-1" /> حذف اتصال دستی
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          <Button size="sm" variant="secondary" onClick={handleExportBundle}>
            <Download size={14} className="inline ml-1" /> دانلود بسته عیب‌یابی (JSON)
          </Button>
          {errors.length > 0 && (
            <>
              <Button size="sm" variant="secondary" onClick={handleCopyAll}>
                <Copy size={14} className="inline ml-1" /> کپی همه
              </Button>
              <Button size="sm" variant="danger" onClick={handleClear}>
                <Trash2 size={14} className="inline ml-1" /> پاک کردن
              </Button>
            </>
          )}
        </div>

        {errors.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="w-14 h-14 rounded-2xl bg-success-50 dark:bg-success-900/20 flex items-center justify-center mb-3">
              <CheckCircle2 size={24} className="text-success-500" />
            </div>
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">تا الان هیچ خطایی ثبت نشده 🎉</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1 -mr-1">
            {errors.map((err) => (
              <div
                key={err.id}
                className="p-3 rounded-xl bg-error-50 dark:bg-error-900/10 border border-error-100 dark:border-error-800 cursor-pointer"
                onClick={() => setExpandedId(expandedId === err.id ? null : err.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-error-700 dark:text-error-300 break-words flex-1">
                    {err.message}
                  </p>
                  <Badge color="slate">{err.source}</Badge>
                </div>
                <p className="text-2xs text-slate-400 mt-1">{toJalaliStringPretty(err.timestamp)}</p>
                {expandedId === err.id && err.stack && (
                  <pre className="text-2xs text-slate-500 dark:text-slate-400 mt-2 whitespace-pre-wrap break-all bg-white dark:bg-slate-900 rounded-lg p-2 max-h-[200px] overflow-y-auto">
                    {err.stack}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Database size={18} className="text-primary-600" /> وضعیت زنده Supabase، ممیزی RLS و مایگریشن‌های SQL
          </h2>
          {supabaseHealth && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge color={supabaseHealth.credentialsPresent ? 'success' : 'warning'}>
                {supabaseHealth.credentialsPresent ? 'کلید ابری متصل' : 'حالت آفلاین'}
              </Badge>
              <Badge color={supabaseHealth.restReachable ? 'success' : 'slate'}>
                {supabaseHealth.restReachable ? 'REST فعال' : 'بدون پاسخ REST'}
              </Badge>
              <Badge
                color={
                  supabaseHealth.atomicRpcStatus === 'installed' || supabaseHealth.atomicRpcStatus === 'auth_required'
                    ? 'success'
                    : supabaseHealth.atomicRpcStatus === 'missing'
                      ? 'warning'
                      : 'slate'
                }
              >
                {supabaseHealth.atomicRpcStatus === 'installed'
                  ? 'RPC اتمیک نصب‌شده'
                  : supabaseHealth.atomicRpcStatus === 'auth_required'
                    ? 'RPC محافظت‌شده با Auth'
                    : supabaseHealth.atomicRpcStatus === 'missing'
                      ? 'نیازمند اجرای مایگریشن ۲'
                      : 'بررسی‌نشده'}
              </Badge>
            </div>
          )}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 leading-relaxed">
          بررسی مستقیم اتصال کلینیک به Supabase Cloud، وضعیت قوانین RLS و دسترسی به تمام اسکریپت‌های SQL امنیتی و اتمیک مالی بدون نیاز به خروج از برنامه.
        </p>

        <div className="flex flex-wrap gap-2 mb-4">
          <Button size="sm" variant="primary" onClick={handleCheckSupabaseHealth} disabled={checkingSupabase}>
            <RefreshCw size={14} className={`inline ml-1 ${checkingSupabase ? 'animate-spin' : ''}`} /> بررسی زنده اتصال و سلامت RLS/RPC
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setShowSqlPreview((s) => !s)}>
            <ShieldCheck size={14} className="inline ml-1" /> {showSqlPreview ? 'بستن کد SQL مایگریشن‌ها' : 'نمایش و کپی اسکریپت‌های SQL درون برنامه'}
          </Button>
        </div>

        {supabaseHealth && (
          <div className="mb-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>میزبان سرور: <strong dir="ltr" className="font-mono">{supabaseHealth.hostLabel}</strong></span>
              <span>نشست کاربر: <strong>{supabaseHealth.sessionAuthenticated ? `واردشده (${supabaseHealth.activeRole || 'user'})` : 'میهمان / قبل از ورود'}</strong></span>
            </div>
            <p className="text-slate-600 dark:text-slate-300">{supabaseHealth.details}</p>
          </div>
        )}

        {showSqlPreview && (
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap gap-2">
              {BUNDLED_SUPABASE_MIGRATIONS.map((mig) => (
                <button
                  key={mig.id}
                  type="button"
                  onClick={() => setActiveSqlTab(mig.id)}
                  className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    activeSqlTab === mig.id
                      ? 'bg-primary-700 text-white border-primary-700'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {mig.title}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveSqlTab('smoke')}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  activeSqlTab === 'smoke'
                    ? 'bg-primary-700 text-white border-primary-700'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                اسکریپت تست ایزوله‌سازی RLS
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={handleCopySql}>
                <Copy size={14} className="inline ml-1" /> کپی کامل SQL ({activeSqlFilename})
              </Button>
              <Button size="sm" variant="secondary" onClick={handleDownloadSql}>
                <Download size={14} className="inline ml-1" /> دانلود {activeSqlFilename}
              </Button>
            </div>
            <pre
              dir="ltr"
              className="text-2xs font-mono bg-slate-900 text-slate-100 p-3 rounded-xl max-h-64 overflow-y-auto whitespace-pre-wrap break-words"
            >
              {activeSqlContent}
            </pre>
          </div>
        )}
      </Card>
    </div>
  )
}

// ============================================================================
// Auto Backup Card — shows the automatic daily on-device snapshots
// ============================================================================

function AutoBackupCard() {
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>([])
  const [loading, setLoading] = useState(true)
  const [restoring, setRestoring] = useState<number | null>(null)

  const load = () => {
    listBackupSnapshots().then((s) => {
      setSnapshots(s)
      setLoading(false)
    })
  }
  useEffect(() => {
    load()
  }, [])

  const handleRestoreSnapshot = async (snap: BackupSnapshot) => {
    const ok = await requestConfirm({
      title: 'بازیابی نسخه پشتیبان',
      message: `بازگردانی به نسخه‌ی ${toJalaliStringPretty(snap.created_at)}؟ داده‌های فعلی جایگزین می‌شوند.`,
      confirmLabel: 'بازیابی نسخه',
      danger: true,
    })
    if (!ok) return
    setRestoring(snap.id ?? -1)
    restoreFromSnapshot(snap)
      .then(() => {
        showToast('success', 'بازیابی محلی انجام شد؛ ارسال به سرور نیازمند بررسی در بخش همگام‌سازی است')
        setTimeout(() => window.location.reload(), 2500)
      })
      .catch(() => showToast('error', 'خطا در بازیابی'))
      .finally(() => setRestoring(null))
  }

  return (
    <Card className="p-5">
      <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1 flex items-center gap-2">
        <RefreshCw size={18} className="text-primary-600" /> پشتیبان خودکار روزانه
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
        هر روز که برنامه باز می‌شود، یک نسخه‌ی کامل از داده‌ها به‌صورت خودکار داخل همین دستگاه ذخیره می‌شود (۷ روز آخر
        نگه داشته می‌شود).
      </p>
      {loading ? (
        <div className="space-y-2" aria-busy="true" aria-live="polite">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-14 rounded-xl" />
          ))}
        </div>
      ) : snapshots.length === 0 ? (
        <p className="text-xs text-slate-400 text-center py-4">
          هنوز نسخه‌ی خودکاری ساخته نشده — فردا که برنامه باز شود، اولین نسخه ساخته می‌شود.
        </p>
      ) : (
        <div className="space-y-2">
          {snapshots.map((snap) => (
            <div
              key={snap.id}
              className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {toJalaliStringPretty(snap.created_at)}
                </p>
                <p className="text-2xs text-slate-400">{toPersianDigits(snap.record_count)} رکورد</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleRestoreSnapshot(snap)}
                disabled={restoring !== null}
              >
                {restoring === snap.id ? <Spinner size={14} /> : 'بازیابی'}
              </Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

// ============================================================================
// Zero-State Purge Card — Cleans all test/dummy data for clean clinic launch
// ============================================================================

function ZeroStatePurgeCard({ onPurged }: { onPurged: () => void }) {
  const auth = useOptionalAuth()
  const profile = auth?.profile
  const isOwnerOrAdmin = profile?.role === 'owner' || profile?.role === 'admin' || profile?.role === 'manager'
  const [modalOpen, setModalOpen] = useState(false)
  const [confirmInput, setConfirmInput] = useState('')
  const [purgeRemote, setPurgeRemote] = useState(true)
  const [purging, setPurging] = useState(false)

  if (!isOwnerOrAdmin) return null

  const handleStartPurge = async () => {
    if (confirmInput.trim() !== REQUIRED_CONFIRM_PHRASE && confirmInput.trim() !== 'PURGE-CONFIRM') {
      showToast('error', `لطفاً عبارت «${REQUIRED_CONFIRM_PHRASE}» را دقیق تایپ کنید`)
      return
    }

    setPurging(true)
    h.confirm()
    try {
      const res = await purgeAllTestData({
        confirmPhrase: confirmInput.trim(),
        purgeRemote,
      })

      if (res.success) {
        showToast('success', 'تمام داده‌های آزمایشی با موفقیت پاک شدند و کلینیک آماده کار واقعی شد')
        chimes.playSuccess()
        setModalOpen(false)
        setConfirmInput('')
        onPurged()
      } else {
        showToast('error', res.error || 'برخی جداول پاک‌سازی نشدند')
        chimes.playWarning()
      }
    } catch (err: any) {
      showToast('error', err?.message || 'خطا در فرآیند پاک‌سازی')
      chimes.playWarning()
    } finally {
      setPurging(false)
    }
  }

  return (
    <>
      <Card className="p-5 border border-rose-200 dark:border-rose-900/60 bg-rose-50/25 dark:bg-rose-950/15">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Trash2 size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold text-rose-800 dark:text-rose-300 mb-1 flex items-center gap-2">
              پاک‌سازی داده‌های آزمایشی و آماده‌سازی کلینیک برای انتشار (Zero-State)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">
              این ابزار تمام پرونده‌های آزمایشی بیماران، درمان‌ها، نوبت‌ها، صورت‌حساب‌ها، چک‌ها، اقساط، سفارش‌های
              لابراتوار و بک‌آپ‌های موقت را پاک کرده و برنامه را آماده ورود اطلاعات واقعی مطب می‌کند.
              <span className="font-semibold text-rose-700 dark:text-rose-400 block mt-1">
                داده‌های پایه کلینیک (تعاریف کاتالوگ رویه‌ها و قیمت‌ها، یونیت‌ها، نقش‌ها، کدهای استاندارد بیمه و ساختار
                سیستم) ۱۰۰٪ دست‌نخورده حفظ می‌شوند.
              </span>
            </p>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmInput('')
                setModalOpen(true)
              }}
              className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white"
            >
              <Trash2 size={16} /> پاک‌سازی داده‌های آزمایشی
            </Button>
          </div>
        </div>
      </Card>

      {/* Confirmation Modal */}
      {modalOpen && (
        <Modal open={modalOpen} onClose={() => !purging && setModalOpen(false)} title="تایید پاک‌سازی داده‌های آزمایشی">
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs leading-relaxed space-y-1">
              <p className="font-bold">⚠️ هشدار مهم غیرقابل بازگشت:</p>
              <p>
                این عملیات تمامی رکوردهای تستی ایجادشده (بیماران، نوبت‌ها، اسناد مالی، لابراتوار، ایمپلنت، لاگ‌ها و
                صف‌های سنکرون قدیمی) را پاک می‌کند.
              </p>
              <p>کاتالوگ خدمات و تعرفه‌ها، نقش‌ها، یونیت‌ها و حساب پزشک مدیر کلینیک حفظ خواهند شد.</p>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={purgeRemote}
                onChange={(e) => setPurgeRemote(e.target.checked)}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              <span>پاک‌سازی کامل از سرور ابری Supabase همزمان با حافظه دستگاه (توصیه‌شده)</span>
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                برای تایید، عبارت «{REQUIRED_CONFIRM_PHRASE}» را تایپ کنید:
              </label>
              <Input
                value={confirmInput}
                onChange={(val) => setConfirmInput(val)}
                placeholder={REQUIRED_CONFIRM_PHRASE}
                disabled={purging}
                dir="rtl"
                className="font-medium text-center"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={purging}>
                انصراف
              </Button>
              <Button
                variant="danger"
                onClick={handleStartPurge}
                disabled={
                  purging ||
                  (confirmInput.trim() !== REQUIRED_CONFIRM_PHRASE && confirmInput.trim() !== 'PURGE-CONFIRM')
                }
                className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white"
              >
                {purging ? <Spinner size={16} /> : <Trash2 size={16} />}
                {purging ? 'در حال پاک‌سازی...' : 'تایید نهایی و پاک‌سازی'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

// ============================================================================
// Audit Log Tab — who changed what, when
// ============================================================================

const AUDIT_CATEGORIES: { key: string; label: string; tables: string[] }[] = [
  {
    key: 'financial',
    label: 'مالی و چک',
    tables: ['payments', 'cheques', 'expenses', 'payment_plans', 'installments', 'cash_register_sessions'],
  },
  { key: 'treatment', label: 'طرح درمان', tables: ['treatments', 'treatment_phases', 'encounters', 'tooth_records'] },
  { key: 'records', label: 'پرونده‌ها', tables: ['patients'] },
  { key: 'rbac', label: 'RBAC و امنیت', tables: ['users', 'staff'] },
  { key: 'system', label: 'سیستم', tables: [] }, // fallback for anything not in the above
]

// ============================================================================
// RBAC Matrix Tab — real, database-backed, editable permission matrix.
// Built-in roles (owner/doctor/receptionist/assistant/lab/accountant) plus
// any admin-defined custom roles, each with a per-module allow/deny toggle
// that writes to role_permissions and takes effect immediately (via
// loadRolePermissionOverrides refreshing permissions.ts' in-memory map —
// no reload needed). Was previously a read-only display of the hardcoded
// ROLE_ACCESS map; that map now only serves as the safety-net fallback
// used before this table has loaded, or if it's ever unreachable.
// ============================================================================

function RbacMatrixTab() {
  const { confirmAction, ConfirmActionModal } = useConfirmAction()
  const [activeRole, setActiveRole] = useState<string>('owner')
  const [permissions, setPermissions] = useState<RolePermission[]>([])
  const [customRoles, setCustomRoles] = useState<CustomRole[]>([])
  const [loading, setLoading] = useState(true)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [newRoleModalOpen, setNewRoleModalOpen] = useState(false)
  const [newRoleLabel, setNewRoleLabel] = useState('')
  const [savingNewRole, setSavingNewRole] = useState(false)

  const load = useCallback(async () => {
    const [perms, roles] = await Promise.all([fetchRolePermissions(), fetchCustomRoles()])
    setPermissions(perms)
    setCustomRoles(roles)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const builtInRoleEntries = Object.entries(ROLES) // [key, label][]
  const allRoleEntries: { key: string; label: string; isCustom: boolean }[] = [
    ...builtInRoleEntries.map(([key, label]) => ({ key, label, isCustom: false })),
    ...customRoles.filter((r) => (r as CustomRole & { is_active?: boolean }).is_active !== false).map((r) => ({ key: r.role_key, label: r.label, isCustom: true })),
  ]

  const hasSavedRowsForRole = (roleKey: string) => permissions.some((p) => p.role_key === roleKey)

  const isAllowed = (roleKey: string, modulePath: string) => {
    const row = permissions.find((p) => p.role_key === roleKey && p.module_path === modulePath)
    if (row) return row.allowed
    if (hasSavedRowsForRole(roleKey)) return false
    return allowedPaths(roleKey).includes(modulePath)
  }

  const moduleCountForRole = (roleKey: string) =>
    allModules.filter((m) => isAllowed(roleKey, m.path)).length

  const handleToggle = async (modulePath: string) => {
    if (activeRole === 'owner' && modulePath === '/settings' && isAllowed(activeRole, modulePath)) {
      showToast('error', 'دسترسی مدیر کلینیک به تنظیمات را نمی‌توان غیرفعال کرد')
      return
    }
    const cellKey = `${activeRole}|${modulePath}`
    const next = !isAllowed(activeRole, modulePath)
    const hadRows = hasSavedRowsForRole(activeRole)
    const effectiveBefore = new Set(allModules.filter((m) => isAllowed(activeRole, m.path)).map((m) => m.path))
    setSavingKey(cellKey)
    h.tap()
    setPermissions((prev) => {
      if (!hadRows) {
        const seeded: RolePermission[] = allModules.map((m) => ({
          id: `${activeRole}|${m.path}`,
          clinic_id: CLINIC_ID,
          role_key: activeRole,
          module_path: m.path,
          allowed: m.path === modulePath ? next : effectiveBefore.has(m.path),
          created_at: '',
          updated_at: '',
          sync_version: 1,
        }))
        return [...prev, ...seeded]
      }
      const existing = prev.find((p) => p.role_key === activeRole && p.module_path === modulePath)
      if (existing) return prev.map((p) => (p === existing ? { ...p, allowed: next } : p))
      return [
        ...prev,
        {
          id: cellKey,
          clinic_id: CLINIC_ID,
          role_key: activeRole,
          module_path: modulePath,
          allowed: next,
          created_at: '',
          updated_at: '',
          sync_version: 1,
        },
      ]
    })
    try {
      if (!hadRows) {
        // Seed all built-in defaults first so toggling one cell never locks a role out of everything else.
        for (const m of allModules) {
          const val = m.path === modulePath ? next : effectiveBefore.has(m.path)
          await setRolePermission(activeRole, m.path, val)
        }
      } else {
        await setRolePermission(activeRole, modulePath, next)
      }
      await loadRolePermissionOverrides()
      await load()
    } catch {
      showToast('error', 'خطا در ذخیره — بازگردانده شد')
      await load()
    } finally {
      setSavingKey(null)
    }
  }

  const handleCreateRole = async () => {
    const label = newRoleLabel.trim()
    if (!label) {
      showToast('error', 'نام نقش را وارد کنید')
      return
    }
    // Slugify to a stable key: Persian/Arabic labels keep their letters
    // (no reason to force English), just strip whitespace/punctuation that
    // would be awkward as an identifier and guarantee uniqueness.
    let roleKey = label
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^\p{L}\p{N}_]/gu, '')
    if (!roleKey) roleKey = `role_${Date.now()}`
    const existingKeys = new Set([...builtInRoleEntries.map(([k]) => k), ...customRoles.map((r) => r.role_key)])
    if (existingKeys.has(roleKey)) roleKey = `${roleKey}_${Date.now().toString().slice(-4)}`
    setSavingNewRole(true)
    try {
      await createCustomRole(roleKey, label, getAllModulePaths())
      await load()
      await loadRolePermissionOverrides()
      setActiveRole(roleKey)
      setNewRoleModalOpen(false)
      setNewRoleLabel('')
      showToast('success', 'نقش جدید ایجاد شد — همه‌ی ماژول‌ها غیرفعال شروع می‌شوند')
    } catch {
      showToast('error', 'خطا در ایجاد نقش')
    } finally {
      setSavingNewRole(false)
    }
  }

  const handleDeleteRole = (role: { key: string; label: string }) => {
    h.warning()
    confirmAction({
      type: 'status',
      title: 'غیرفعال کردن نقش سفارشی',
      warning:
        'این عملیات قابل بازگشت نیست. کارکنانی که این نقش به آن‌ها اختصاص داده شده، تا تغییر نقش‌شان فقط به داشبورد دسترسی خواهند داشت.',
      fields: [{ label: 'نقش', value: role.label, highlight: true }],
      confirmLabel: 'غیرفعال کن',
      onConfirm: async () => {
        try {
          await deactivateCustomRole(role.key)
          if (activeRole === role.key) setActiveRole('owner')
          await load()
          await loadRolePermissionOverrides()
          showToast('success', 'نقش غیرفعال شد')
        } catch {
          showToast('error', 'خطا در حذف نقش')
        }
      },
    })
  }

  const activeRoleMeta = allRoleEntries.find((r) => r.key === activeRole)

  if (loading) {
    return (
      <Card className="p-6 space-y-2" aria-busy="true" aria-live="polite">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-10 rounded-xl" />
        ))}
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2 mb-1">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Shield size={18} className="text-primary-600" /> دسترسی نقش‌ها (RBAC)
          </h2>
          <Button variant="secondary" size="sm" onClick={() => setNewRoleModalOpen(true)}>
            + نقش سفارشی
          </Button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          دسترسی هر نقش را به هر ماژول جداگانه روشن یا خاموش کنید. تغییرات فوراً روی کارکنانی که آن نقش را دارند اعمال
          می‌شود.
        </p>
        <div className="flex items-center gap-1.5 flex-wrap mb-4">
          {allRoleEntries.map(({ key, label, isCustom }) => (
            <button
              key={key}
              onClick={() => setActiveRole(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all-smooth flex items-center gap-1 ${activeRole === key ? 'bg-primary-700 text-white' : isCustom ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
            >
              {label} <span className="opacity-70">({toPersianDigits(moduleCountForRole(key))} ماژول)</span>
            </button>
          ))}
        </div>
        <div className="p-3 rounded-2xl bg-primary-50 dark:bg-primary-900/20 mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-primary-700 dark:text-primary-400">
              نقش انتخابی: {activeRoleMeta?.label}
            </p>
            <p className="text-xs text-primary-600 dark:text-primary-500">
              دسترسی به {toPersianDigits(moduleCountForRole(activeRole))} ماژول از {toPersianDigits(allModules.length)}{' '}
              ماژول
            </p>
          </div>
          {activeRoleMeta?.isCustom && (
            <button
              onClick={() => handleDeleteRole(activeRoleMeta)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-error-600 hover:bg-error-50 transition-colors"
            >
              <Archive size={12} /> غیرفعال کردن نقش
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {allModules.map((m) => {
            const allowed = isAllowed(activeRole, m.path)
            const cellKey = `${activeRole}|${m.path}`
            const isSaving = savingKey === cellKey
            const isLockedOwnerSettings = activeRole === 'owner' && m.path === '/settings'
            return (
              <button
                key={m.path}
                onClick={() => handleToggle(m.path)}
                disabled={isSaving || isLockedOwnerSettings}
                className={`flex items-center gap-2 p-2.5 rounded-xl transition-all-smooth text-right ${allowed ? 'bg-success-50 dark:bg-success-900/20' : 'bg-slate-50 dark:bg-slate-800/60'} ${isLockedOwnerSettings ? 'opacity-70 cursor-not-allowed' : 'active:scale-[0.98]'}`}
              >
                {isSaving ? (
                  <Spinner size={14} />
                ) : allowed ? (
                  <CheckCircle2 size={14} className="text-success-600 shrink-0" />
                ) : (
                  <div className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0" />
                )}
                <span
                  className={`text-xs font-medium ${allowed ? 'text-success-700 dark:text-success-400' : 'text-slate-400'}`}
                >
                  {m.label}
                </span>
                {isLockedOwnerSettings && <span className="text-4xs text-slate-400 mr-auto">قفل</span>}
              </button>
            )
          })}
        </div>
      </Card>

      <Modal open={newRoleModalOpen} onClose={() => setNewRoleModalOpen(false)} title="نقش سفارشی جدید">
        <div className="space-y-3 p-1">
          <Input
            label="نام نقش"
            value={newRoleLabel}
            onChange={setNewRoleLabel}
            placeholder="مثلاً: بهداشتکار دهان و دندان"
          />
          <p className="text-xs text-slate-500">
            نقش جدید با همه‌ی ماژول‌ها غیرفعال ایجاد می‌شود — بعد از ساخت، دسترسی‌های لازم را روشن کنید.
          </p>
          <Button onClick={handleCreateRole} disabled={savingNewRole || !newRoleLabel.trim()} className="w-full">
            {savingNewRole ? <Spinner size={16} /> : 'ایجاد نقش'}
          </Button>
        </div>
      </Modal>
      {ConfirmActionModal}
    </div>
  )
}

// ============================================================================
// App Lock Tab — PIN setup (always works) + optional biometric
// (Face ID / fingerprint) as a quick-unlock shortcut on top of it.
// ============================================================================

function AppLockTab() {
  const [enabled, setEnabled] = useState(isAppLockEnabled())
  const [bioAvailable, setBioAvailable] = useState(false)
  const [bioRegistered, setBioRegistered] = useState(hasBiometricRegistered())
  const [timeoutSec, setTimeoutSec] = useState(() => getAppLockTimeoutSec())
  const [privacyBlur, setPrivacyBlur] = useState(() => isPrivacyBlurEnabled())
  const [sessions, setSessions] = useState<DeviceSessionRecord[]>(() => listDeviceSessions(CLINIC_ID || 'default'))
  const currentDeviceId = getCurrentDeviceId()
  const [step, setStep] = useState<'idle' | 'set-pin' | 'confirm-pin'>('idle')
  const [pin1, setPin1] = useState('')
  const [, setPin2] = useState('')

  useEffect(() => {
    isBiometricAvailable().then(setBioAvailable)
  }, [])

  const startSetup = () => {
    setStep('set-pin')
    setPin1('')
    setPin2('')
  }

  const handlePin1Complete = (v: string) => {
    setPin1(v)
    setStep('confirm-pin')
  }
  const handlePin2Complete = async (v: string) => {
    if (v !== pin1) {
      showToast('error', 'رمزها یکسان نبودند — دوباره تلاش کنید')
      setStep('set-pin')
      setPin1('')
      return
    }
    await setAppLockPin(v)
    setEnabled(true)
    setStep('idle')
    showToast('success', 'قفل امنیتی (PBKDF2) فعال شد')
  }

  const handleDisable = async () => {
    const ok = await requestConfirm({
      title: 'غیرفعال‌سازی قفل امنیتی',
      message: 'قفل امنیتی غیرفعال شود؟',
      confirmLabel: 'غیرفعال‌سازی',
      danger: true,
    })
    if (!ok) return
    disableAppLock()
    setEnabled(false)
    setBioRegistered(false)
    showToast('success', 'قفل امنیتی غیرفعال شد')
  }

  const handleRegisterBiometric = async () => {
    h.tap()
    const ok = await registerBiometric()
    if (ok) {
      setBioRegistered(true)
      showToast('success', 'اثرانگشت/فیس‌آیدی ثبت شد')
    } else showToast('error', 'ثبت ناموفق بود — دستگاه یا مرورگر پشتیبانی نمی‌کند')
  }

  if (step !== 'idle') {
    return (
      <Card className="p-6">
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200 text-center mb-1">
          {step === 'set-pin' ? 'یک رمز ۴ رقمی انتخاب کنید' : 'رمز را دوباره وارد کنید'}
        </p>
        <PinEntryInline onComplete={step === 'set-pin' ? handlePin1Complete : handlePin2Complete} />
        <button onClick={() => setStep('idle')} className="block mx-auto mt-4 text-xs text-slate-400">
          انصراف
        </button>
      </Card>
    )
  }

  const clinicKey = CLINIC_ID || 'default'

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-1">
          <Fingerprint size={18} className="text-primary-600" /> قفل امنیتی و حریم خصوصی مطب
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
          رمز ۴ رقمی با الگوریتم مقاوم PBKDF2-SHA256 و نمک تصادفی هش می‌شود و در صورت خروج از برنامه یا عدم فعالیت، صفحه به‌صورت خودکار قفل می‌شود.
        </p>
        {!enabled ? (
          <Button variant="primary" onClick={startSetup} className="w-full justify-center">
            فعال‌سازی قفل امنیتی
          </Button>
        ) : (
          <>
            <div className="flex items-center justify-between p-3 rounded-xl bg-success-50 dark:bg-success-900/20 mb-3">
              <span className="text-sm font-bold text-success-700 dark:text-success-400">قفل امنیتی فعال است</span>
              <Badge color="success">PBKDF2</Badge>
            </div>
            {bioAvailable && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 mb-3">
                <div>
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">فیس‌آیدی / اثرانگشت</p>
                  <p className="text-2xs text-slate-400">باز کردن سریع‌تر بدون تایپ رمز</p>
                </div>
                {bioRegistered ? (
                  <Badge color="success">فعال</Badge>
                ) : (
                  <Button size="sm" variant="secondary" onClick={handleRegisterBiometric}>
                    فعال‌سازی
                  </Button>
                )}
              </div>
            )}
            <Button variant="danger" onClick={handleDisable} className="w-full justify-center mb-3">
              غیرفعال‌سازی قفل امنیتی
            </Button>
          </>
        )}

        <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">قفل خودکار هنگام عدم فعالیت</p>
              <p className="text-2xs text-slate-400">قفل خودکار صفحه پس از بی‌کاری کاربر</p>
            </div>
            <div className="flex gap-1">
              {[30, 60, 300].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    setAppLockTimeoutSec(sec)
                    setTimeoutSec(sec)
                    showToast('success', `زمان قفل خودکار روی ${toPersianDigits(sec)} ثانیه تنظیم شد`)
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-2xs font-bold border transition-colors ${
                    timeoutSec === sec
                      ? 'bg-primary-600 text-white border-primary-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {sec < 60 ? `${toPersianDigits(sec)} ث` : `${toPersianDigits(sec / 60)} د`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">پرده حریم خصوصی در پس‌زمینه</p>
              <p className="text-2xs text-slate-400">مخفی‌سازی اطلاعات بیمار هنگام جابه‌جایی تب/برنامه</p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !privacyBlur
                setPrivacyBlurEnabled(next)
                setPrivacyBlur(next)
                showToast('success', next ? 'پرده حریم خصوصی فعال شد' : 'پرده حریم خصوصی غیرفعال شد')
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                privacyBlur
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {privacyBlur ? 'فعال' : 'خاموش'}
            </button>
          </div>
        </div>
      </Card>

      {/* Active Clinic Device Sessions */}
      <Card className="p-5">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-1">
          <Smartphone size={16} className="text-teal-600" /> نشست‌های فعال دستگاه‌ها
        </h3>
        <p className="text-2xs text-slate-500 dark:text-slate-400 mb-3">
          دستگاه‌های متصل به کلینیک را مشاهده و در صورت مفقودی یا ترک کارمند، دسترسی دستگاه را لغو کنید.
        </p>
        {sessions.length === 0 ? (
          <p className="text-xs text-slate-400">نشست فعالی ثبت نشده است</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((sess) => {
              const isSelf = sess.deviceId === currentDeviceId
              return (
                <div
                  key={sess.deviceId}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {sess.deviceLabel} {isSelf ? ' (این دستگاه)' : ''}
                    </p>
                    <p className="text-2xs text-slate-400 truncate">
                      {sess.userName} · آخرین فعالیت: {toJalaliStringPretty(sess.lastSeenAt)}
                    </p>
                  </div>
                  {sess.revoked ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSessions(restoreDeviceSession(clinicKey, sess.deviceId))
                        showToast('success', 'دسترسی دستگاه بازگردانی شد')
                      }}
                    >
                      بازگردانی
                    </Button>
                  ) : (
                    !isSelf && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          setSessions(revokeDeviceSession(clinicKey, sess.deviceId))
                          showToast('success', 'دسترسی دستگاه قطع شد')
                        }}
                      >
                        قطع دسترسی
                      </Button>
                    )
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {/* Clinical Privacy & Health Data Compliance Notice */}
      <Card className="p-5">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-2">
          <ShieldCheck size={16} className="text-emerald-600" /> توافق‌نامه حریم خصوصی و انطباق داده‌های سلامت
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          تمامی پرونده‌های بیماران، سوابق درمان، چک‌های صیادی و اسناد رادیولوژی تحت کنترل دسترسی نقش‌محور (RBAC)، جداسازی مستأجر دیتابیس (RLS)، ثبت تغییرناپذیر گزارش ممیزی (Audit Log) و پشتیبان‌گیری رمزنگاری‌شده AES-256-GCM نگهداری می‌شوند و در گزارش‌های خطا نیز اطلاعات هویتی به‌طور خودکار حذف می‌گردند.
        </p>
      </Card>
    </div>
  )
}

function PinEntryInline({ onComplete }: { onComplete: (pin: string) => void }) {
  const [pin, setPin] = useState('')
  const press = (d: string) => {
    h.tap()
    const next = pin.length < 4 ? pin + d : pin
    setPin(next)
    if (next.length === 4) {
      setTimeout(() => onComplete(next), 150)
    }
  }
  const backspace = () => {
    h.tap()
    setPin((p) => p.slice(0, -1))
  }
  return (
    <div className="flex flex-col items-center">
      <div className="flex gap-3 mb-6">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`w-3.5 h-3.5 rounded-full border-2 ${i < pin.length ? 'bg-primary-600 border-primary-600' : 'border-slate-300'}`}
          />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3 w-full max-w-[240px]">
        {/* The PIN itself stays ASCII — only what the key SHOWS is
            Persian, like every other number in the app. */}
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button
            key={d}
            onClick={() => press(d)}
            aria-label={d}
            className="w-14 h-14 rounded-full bg-slate-100 dark:bg-slate-700 text-lg font-bold text-slate-700 dark:text-slate-200 mx-auto"
          >
            {toPersianDigits(d)}
          </button>
        ))}
        <div />
        <button
          onClick={() => press('0')}
          aria-label="0"
          className="w-14 h-14 rounded-full bg-slate-100 dark:bg-slate-700 text-lg font-bold text-slate-700 dark:text-slate-200 mx-auto"
        >
          {toPersianDigits('0')}
        </button>
        <button
          onClick={backspace}
          aria-label="پاک کردن آخرین رقم"
          className="w-14 h-14 rounded-full flex items-center justify-center text-slate-400 mx-auto"
        >
          <Delete size={16} />
        </button>
      </div>
    </div>
  )
}

function AuditLogTab() {
  const [entries, setEntries] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')

  useEffect(() => {
    fetchServerAuditLog(150).then((e) => {
      setEntries(e)
      setLoading(false)
    })
  }, [])

  const handleClear = async () => {
    const ok = await requestConfirm({
      title: 'پاک‌سازی گزارش محلی',
      message: 'گزارش فعالیت‌های محلی پاک شود؟ (کپی سرور غیرقابل حذف است)',
      confirmLabel: 'پاک کردن',
      danger: true,
    })
    if (!ok) return
    clearAuditLog().then(() => {
      setEntries([])
      showToast('success', 'گزارش فعالیت‌های محلی پاک شد')
    })
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit-log-${clinicLocalDate()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast('success', 'خروجی JSON دانلود شد')
  }

  const filteredEntries = entries.filter((e) => {
    if (category !== 'all') {
      const cat = AUDIT_CATEGORIES.find((c) => c.key === category)
      if (cat) {
        const inCategory = cat.tables.includes(e.table_name)
        const isSystemFallback =
          cat.key === 'system' && !AUDIT_CATEGORIES.some((c) => c.key !== 'system' && c.tables.includes(e.table_name))
        if (!inCategory && !isSystemFallback) return false
      }
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      if (!e.summary.toLowerCase().includes(q) && !(e.actor_name || '').toLowerCase().includes(q)) return false
    }
    return true
  })

  const opColor: Record<string, string> = { insert: 'success', update: 'primary', delete: 'error' }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <History size={18} className="text-primary-600" /> گزارش فعالیت‌ها
          </h2>
          <div className="flex items-center gap-1.5">
            {entries.length > 0 && (
              <Button size="sm" variant="secondary" onClick={handleExportJson}>
                <Download size={14} className="inline ml-1" /> JSON
              </Button>
            )}
            {entries.length > 0 && (
              <Button size="sm" variant="danger" onClick={handleClear}>
                <Trash2 size={14} className="inline ml-1" /> پاک کردن
              </Button>
            )}
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          هر ثبت، ویرایش یا حذف در برنامه اینجا با زمان و کاربر انجام‌دهنده ثبت می‌شود. تا وقتی سیستم ورود فعال نشده،
          همه‌چیز به نام «کاربر سیستم» ثبت می‌شود.
        </p>
        <Input value={search} onChange={setSearch} placeholder="جستجو در متن لاگ یا نام کاربر..." className="mb-2.5" />
        <div className="flex items-center gap-1.5 flex-wrap mb-3">
          <button
            onClick={() => setCategory('all')}
            className={`px-2.5 py-1 rounded-full text-2xs font-medium ${category === 'all' ? 'bg-primary-700 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
          >
            همه
          </button>
          {AUDIT_CATEGORIES.map((c) => (
            <button
              key={c.key}
              onClick={() => setCategory(c.key)}
              className={`px-2.5 py-1 rounded-full text-2xs font-medium ${category === c.key ? 'bg-primary-700 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
            >
              {c.label}
            </button>
          ))}
        </div>
        {loading ? (
          <div className="space-y-1.5" aria-busy="true" aria-live="polite">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton h-10 rounded-xl" />
            ))}
          </div>
        ) : filteredEntries.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">
            {entries.length === 0 ? 'هنوز فعالیتی ثبت نشده' : 'نتیجه‌ای برای این فیلتر نیست'}
          </p>
        ) : (
          <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1 -mr-1">
            {filteredEntries.map((e) => (
              <div key={e.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <Badge color={opColor[e.operation] || 'slate'}>{e.summary}</Badge>
                <span className="text-xs text-slate-500 dark:text-slate-400 flex-1 truncate">{e.actor_name}</span>
                <span className="text-2xs text-slate-400">{toJalaliStringPretty(e.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}

// ============================================================================
// Push Devices Tab — owner/manager view of every device registered for
// clinic push alerts (migration 047/049), with the ability to revoke any
// of them, not just the current device (see notifications.ts).
// ============================================================================

/** Turns a raw User-Agent string into something a non-technical staff
 * member can recognize, without pulling in a full UA-parsing library. */
function summarizeUserAgent(ua: string | null): string {
  if (!ua) return 'دستگاه ناشناس'
  const isIOS = /iPhone|iPad|iPod/.test(ua)
  const isAndroid = /Android/.test(ua)
  const isWindows = /Windows/.test(ua)
  const isMac = /Macintosh/.test(ua)
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'مرورگر'
  const device = isIOS
    ? 'آیفون/آیپد'
    : isAndroid
      ? 'گوشی/تبلت اندروید'
      : isWindows
        ? 'کامپیوتر ویندوز'
        : isMac
          ? 'مک'
          : 'دستگاه'
  return `${device} — ${browser}`
}

function PushDevicesTab() {
  const [subs, setSubs] = useState<ClinicPushSubscription[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [thisDeviceActive, setThisDeviceActive] = useState(false)
  const [togglingThisDevice, setTogglingThisDevice] = useState(false)
  const pushSupported = isPushSupported()
  const iosReason = getIOSPushUnavailableReason()

  const load = () => {
    setLoading(true)
    Promise.all([
      listClinicPushSubscriptions().catch(() => [] as ClinicPushSubscription[]),
      getExistingPushSubscription().catch(() => null),
    ])
      .then(([list, existing]) => {
        setSubs(list)
        setThisDeviceActive(Boolean(existing))
      })
      .finally(() => setLoading(false))
  }
  useEffect(() => {
    load()
  }, [])

  const handleToggleThisDevice = async () => {
    setTogglingThisDevice(true)
    try {
      if (thisDeviceActive) {
        const res = await unsubscribeFromPush()
        if (res.ok) {
          setThisDeviceActive(false)
          showToast('info', 'اعلان زنده روی این گوشی غیرفعال شد')
          load()
        } else {
          showToast('error', res.error || 'خطا در غیرفعال‌سازی اعلان')
        }
      } else {
        const res = await subscribeToPush()
        if (res.ok) {
          setThisDeviceActive(true)
          h.success()
          showToast('success', 'این گوشی به یادآوری و اعلان زنده مینادنتال متصل شد ✓')
          await showReminderNotification(
            'مینادنتال — اعلان زنده فعال شد',
            'یادآوری نوبت‌ها، چک‌ها و هشدارهای بالینی حتی در پس‌زمینه روی این گوشی ارسال می‌شود.',
            'minadent-push-activated',
            '/#/reminders'
          )
          load()
        } else {
          h.error()
          showToast('error', res.error || 'فعال‌سازی اعلان روی این دستگاه ناموفق بود')
        }
      }
    } finally {
      setTogglingThisDevice(false)
    }
  }

  const handleTestNotification = async () => {
    if (!thisDeviceActive) {
      showToast('info', 'ابتدا دکمه «فعال‌سازی اعلان زنده روی این گوشی» را بزنید')
      return
    }
    await showReminderNotification(
      'مینادنتال — تست اعلان زنده با لوگو',
      'اعلان‌های یادآوری و بالینی با لوگوی رسمی مینادنتال روی این گوشی فعال و آماده است ✓',
      `minadent-test-${Date.now()}`,
      '/#/reminders'
    )
    h.success()
    showToast('success', 'اعلان آزمایشی با لوگوی مینادنتال به این گوشی ارسال شد')
  }

  const handleRevoke = async (sub: ClinicPushSubscription) => {
    const label = `${sub.owner_name || 'کاربر'} (${summarizeUserAgent(sub.user_agent)})`
    const ok = await requestConfirm({
      title: 'قطع اعلان دستگاه',
      message: `اعلان‌های پوش برای «${label}» قطع شود؟ این دستگاه دیگر هیچ یادآوری یا هشداری دریافت نخواهد کرد.`,
      confirmLabel: 'قطع دسترسی',
      danger: true,
    })
    if (!ok) return
    setBusyId(sub.id)
    const res = await adminRevokePushSubscription(sub.id)
    if (res.ok) {
      showToast('success', 'دستگاه حذف شد و اعلان‌ها برایش قطع شد')
      h.confirm()
      setSubs((prev) => prev.filter((s) => s.id !== sub.id))
    } else {
      showToast('error', res.error || 'حذف دستگاه ناموفق بود')
      h.warning()
    }
    setBusyId(null)
  }

  return (
    <div className="space-y-4">
      <Card className="p-5 border-teal-200/80 dark:border-teal-800/60 bg-gradient-to-br from-teal-50/60 via-white to-cyan-50/40 dark:from-teal-950/30 dark:via-slate-900 dark:to-cyan-950/20">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Smartphone size={18} className="text-teal-600 dark:text-teal-400" /> اتصال این گوشی (آیفون / اندروید) به یادآوری زنده
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              با فعال‌سازی این بخش، اعلان‌های یادآوری، نوبت‌ها و چک‌ها با <strong>لوگوی رسمی مینادنتال</strong> حتی زمانی که برنامه بسته است یا گوشی قفل است به این دستگاه ارسال می‌شود.
            </p>
          </div>
          <Badge color={thisDeviceActive ? 'success' : 'secondary'}>
            {thisDeviceActive ? 'متصل و زنده' : 'غیرفعال'}
          </Badge>
        </div>

        {iosReason === 'needs_home_screen' && (
          <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            <strong>راهنمای آیفون (iOS):</strong> در آیفون برای دریافت اعلان در پس‌زمینه، ابتدا در Safari دکمه <strong>Share (اشتراک‌گذاری)</strong> را بزنید، گزینه <strong>Add to Home Screen</strong> را انتخاب کنید و سپس برنامه را از آیکون روی صفحهٔ اصلی باز کرده و دکمهٔ زیر را بزنید.
          </div>
        )}

        {iosReason === 'needs_ios_update' && (
          <div className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
            اعلان‌های پس‌زمینهٔ آیفون نیازمند iOS نسخه ۱۶.۴ یا بالاتر است.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 mt-4">
          <Button
            variant={thisDeviceActive ? 'secondary' : 'primary'}
            size="sm"
            disabled={togglingThisDevice || !pushSupported}
            onClick={handleToggleThisDevice}
          >
            {togglingThisDevice
              ? 'در حال تنظیم...'
              : thisDeviceActive
                ? 'قطع اعلان روی این گوشی'
                : 'فعال‌سازی اعلان زنده روی این گوشی'}
          </Button>
          {thisDeviceActive && (
            <Button variant="secondary" size="sm" onClick={handleTestNotification}>
              ارسال اعلان آزمایشی با لوگو
            </Button>
          )}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-1">
          <Smartphone size={18} className="text-cyan-600" /> دستگاه‌های ثبت‌شده برای اعلان‌های Push
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
          هر بار که یکی از کارکنان اعلان‌های یادآوری را روی گوشی یا کامپیوتر خود فعال می‌کند، آن دستگاه در این لیست ثبت
          می‌شود. اگر گوشی گم شد، کارمندی از کلینیک رفت، یا مرورگر عوض شد، دستگاه موردنظر را از همین‌جا حذف کنید تا دیگر
          اعلانی دریافت نکند.
        </p>
        {loading ? (
          <div className="space-y-2" aria-busy="true" aria-live="polite">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-16 rounded-xl" />
            ))}
          </div>
        ) : subs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
              <Smartphone size={24} className="text-slate-400" />
            </div>
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              هنوز هیچ دستگاهی برای اعلان‌ها ثبت نشده است
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {subs.map((sub) => (
              <div
                key={sub.id}
                className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
              >
                <div className="w-10 h-10 rounded-xl bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 flex items-center justify-center shrink-0">
                  <Smartphone size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                      {sub.owner_name || 'کاربر ناشناس'}
                    </p>
                    {sub.is_current_device && <Badge color="primary">همین دستگاه</Badge>}
                  </div>
                  <p className="text-2xs text-slate-500 dark:text-slate-400 truncate">
                    {summarizeUserAgent(sub.user_agent)}
                  </p>
                  <p className="text-2xs text-slate-400 mt-0.5">
                    ثبت: {toJalaliStringPretty(sub.created_at)} · آخرین فعالیت: {toJalaliStringPretty(sub.last_seen_at)}
                  </p>
                </div>
                <Button size="sm" variant="danger" onClick={() => handleRevoke(sub)} disabled={busyId !== null}>
                  {busyId === sub.id ? (
                    <Spinner size={14} />
                  ) : (
                    <>
                      <Trash2 size={14} className="inline ml-1" /> حذف
                    </>
                  )}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}

// ============================================================================
// Failed Sync Tab — data that could NOT reach the server after repeated
// retries. Never auto-deleted; the admin sees and resolves it here.
// ============================================================================

const TABLE_LABELS_FA: Record<string, string> = {
  patients: 'بیمار',
  doctors: 'پزشک',
  units: 'یونیت',
  appointments: 'نوبت',
  encounters: 'ویزیت',
  treatments: 'درمان',
  payments: 'پرداخت',
  procedures: 'رویه درمانی',
  laboratories: 'لابراتوار',
  lab_orders: 'سفارش لابراتوار',
  insurance_companies: 'شرکت بیمه',
  insurance_claims: 'ادعای بیمه',
  prescriptions: 'نسخه',
  radiology_images: 'تصویر رادیولوژی',
  treatment_phases: 'فاز درمان',
  waiting_list: 'لیست انتظار',
  staff: 'پرسنل',
  expenses: 'هزینه',
  treatment_packages: 'پکیج درمان',
  consent_forms: 'فرم رضایت',
  tooth_records: 'رکورد دندان',
  inventory_items: 'قلم انبار',
  inventory_categories: 'دسته‌بندی انبار',
  payment_plans: 'طرح قسطی',
  installments: 'قسط',
  cheques: 'چک',
  doctor_schedules: 'برنامه پزشک',
  implant_cases: 'مورد ایمپلنت',
  implant_components: 'کامپوننت ایمپلنت',
  sms_templates: 'قالب پیامک',
}
const OP_LABELS_FA: Record<string, string> = { insert: 'ثبت', update: 'ویرایش', delete: 'حذف' }

function FailedSyncTab() {
  const [entries, setEntries] = useState<SyncQueueEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [pingResult, setPingResult] = useState<{ ok: boolean; status: string; latencyMs?: number } | null>(null)
  const [pingLoading, setPingLoading] = useState(false)

  const load = () => {
    getFailedSyncEntries().then((e) => {
      setEntries(e)
      setLoading(false)
    })
  }
  useEffect(() => {
    load()
  }, [])

  const handlePingTest = async () => {
    setPingLoading(true)
    try {
      const res = await pingRealtime()
      setPingResult(res)
      if (res.ok) {
        showToast('success', `اتصال برقرار است (تأخیر: ${toPersianDigits(res.latencyMs || 0)} میلی‌ثانیه)`)
      } else {
        showToast('error', res.status)
      }
    } catch (e: any) {
      setPingResult({ ok: false, status: e?.message || 'خطا در تست وب‌سوکت' })
      showToast('error', 'خطا در تست اتصال')
    } finally {
      setPingLoading(false)
    }
  }

  const handleRepair = async (id: number) => {
    setBusyId(id)
    try {
      const { clearedFields, syncResult } = await repairAndRetryEntry(id)
      if (syncResult.pushed > 0) {
        showToast('success', 'اصلاح شد و با موفقیت به سرور ابری ارسال شد! 🎉')
      } else {
        showToast(
          'info',
          clearedFields.length
            ? `فیلدهای نامعتبر (${clearedFields.join('، ')}) اصلاح شدند و ذخیره محلی شدند.`
            : 'اصلاح شد و در صف ارسال قرار گرفت.'
        )
      }
      await load()
    } catch {
      showToast('error', 'اصلاح ناموفق بود')
    } finally {
      setBusyId(null)
    }
  }

  const handleRetry = async (id: number) => {
    setBusyId(id)
    try {
      const res = await retryFailedEntry(id)
      if (res.pushed > 0) {
        showToast('success', 'با موفقیت به سرور ارسال و همگام شد! 🎉')
      } else if (res.errors.length > 0) {
        showToast('error', `خطای ارسال: ${res.errors[0]}`)
      } else {
        showToast('info', 'دوباره بررسی شد')
      }
    } catch (e: any) {
      showToast('error', e?.message || 'خطا در تلاش مجدد')
    } finally {
      setBusyId(null)
      load()
    }
  }

  const handleRetryAll = async () => {
    setBusyId(-1)
    try {
      const res = await retryAllFailedEntries()
      if (res.pushed > 0) {
        showToast('success', `${toPersianDigits(res.pushed)} مورد با موفقیت به سرور ارسال شد! 🎉`)
      } else {
        showToast('info', 'بررسی انجام شد.')
      }
    } catch (e: any) {
      showToast('error', e?.message || 'خطا در ارسال')
    } finally {
      setBusyId(null)
      load()
    }
  }

  const handleDiscard = async (entry: SyncQueueEntry) => {
    const ok = await requestConfirm({
      title: 'نادیده‌گرفتن مورد همگام‌سازی',
      message: `این مورد («${OP_LABELS_FA[entry.operation]} ${TABLE_LABELS_FA[entry.table_name] || entry.table_name}») برای همیشه نادیده گرفته شود؟ این کار قابل بازگشت نیست.`,
      confirmLabel: 'نادیده بگیر',
      danger: true,
    })
    if (!ok) return
    if (!entry.id) return
    await discardFailedEntry(entry.id)
    showToast('success', 'نادیده گرفته شد')
    load()
  }

  const handleClearAllFailed = async () => {
    const ok = await requestConfirm({
      title: 'پاکسازی صف خطای همگام‌سازی',
      message:
        'آیا مطمئنید تمام موارد صف خطا نادیده گرفته شوند؟ هشدار: با حذف از صف همگام‌سازی، در همگام‌سازی بعدی نسخه سرور جایگزین تغییرات همگام‌نشده این دستگاه خواهد شد.',
      confirmLabel: 'پاکسازی صف خطا',
      danger: true,
    })
    if (!ok) return
    for (const entry of entries) {
      if (entry.id) await discardFailedEntry(entry.id)
    }
    showToast('info', 'صف خطاها پاکسازی شد و در همگام‌سازی بعدی وضعیت سرور دریافت می‌شود.')
    load()
  }

  const handleCopy = (entry: SyncQueueEntry) => {
    navigator.clipboard.writeText(JSON.stringify(entry.data, null, 2)).then(() => showToast('success', 'کپی شد'))
  }

  return (
    <div className="space-y-4">
      {/* Realtime Live Diagnostic Card */}
      <Card className="p-4 bg-gradient-to-br from-teal-500/10 via-sky-500/10 to-indigo-500/10 border-teal-200 dark:border-teal-800/40">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                پایشگر زنده همگام‌سازی بین دستگاه‌ها (گوشی، تبلت و لپ‌تاپ)
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              پیام‌های همگام‌سازی به صورت مستقیم از طریق وب‌سوکت بلادرنگ بین تمام گوشی‌ها و کامپیوترهای کلینیک مبادله
              می‌شوند.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={handlePingTest}
            disabled={pingLoading}
            className="shrink-0 bg-white/80 dark:bg-slate-800/80 shadow-sm"
          >
            {pingLoading ? <Spinner size={14} /> : <Wifi size={14} className="ml-1.5 text-teal-600" />}
            تست زنده پینگ و اتصال
          </Button>
        </div>

        {pingResult && (
          <div
            className={`mt-3 p-2.5 rounded-lg text-xs flex items-center justify-between ${
              pingResult.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
            }`}
          >
            <span className="font-medium">{pingResult.status}</span>
            {pingResult.latencyMs !== undefined && (
              <span dir="ltr" className="font-mono text-2xs bg-white/60 dark:bg-black/30 px-2 py-0.5 rounded">
                {toPersianDigits(pingResult.latencyMs)} ms
              </span>
            )}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <CloudOff size={18} className="text-error-600" /> هشدارهای صف همگام‌سازی ابری
          </h2>
          <div className="flex items-center gap-2">
            {entries.length > 0 && (
              <>
                <Button size="sm" variant="secondary" onClick={handleClearAllFailed} disabled={busyId !== null}>
                  بایگانی و پاکسازی صف
                </Button>
                <Button size="sm" variant="primary" onClick={handleRetryAll} disabled={busyId !== null}>
                  تلاش مجدد همه
                </Button>
              </>
            )}
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          این موارد تغییراتی هستند که روی همین دستگاه با موفقیت ثبت شده و <b>به صورت محلی کاملاً محفوظ هستند</b>. در
          صورت استفاده از حساب کاربری ابری با اتصال مجدد فرستاده می‌شوند.
        </p>
        {loading ? (
          <div className="space-y-2" aria-busy="true" aria-live="polite">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-14 rounded-xl" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="w-14 h-14 rounded-2xl bg-success-50 dark:bg-success-900/20 flex items-center justify-center mb-3">
              <CheckCircle2 size={24} className="text-success-500" />
            </div>
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              صف همگام‌سازی کاملاً تمیز و بدون هیچ خطایی است 🎉
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-xl bg-error-50 dark:bg-error-900/10 border border-error-100 dark:border-error-800"
              >
                <div
                  className="flex items-center justify-between gap-2 cursor-pointer"
                  onClick={() => setExpandedId(expandedId === entry.id ? null : (entry.id ?? null))}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-error-700 dark:text-error-300">
                      {OP_LABELS_FA[entry.operation]} {TABLE_LABELS_FA[entry.table_name] || entry.table_name}
                    </p>
                    <p className="text-2xs text-slate-400 truncate">{entry.last_error || 'خطای اتصال یا احراز هویت'}</p>
                    <p className="text-2xs text-slate-500 mt-0.5">{explainSyncError(entry.last_error || '')}</p>
                  </div>
                  <Badge color="error">{toPersianDigits(entry.retry_count)} بار تلاش</Badge>
                </div>
                {expandedId === entry.id && (
                  <pre className="text-2xs text-slate-500 dark:text-slate-400 mt-2 whitespace-pre-wrap break-all bg-white dark:bg-slate-900 rounded-lg p-2 max-h-[160px] overflow-y-auto">
                    {JSON.stringify(entry.data, null, 2)}
                  </pre>
                )}
                <div className="flex flex-wrap gap-2 mt-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => entry.id && handleRetry(entry.id)}
                    disabled={busyId !== null}
                  >
                    {busyId === entry.id ? <Spinner size={14} /> : 'تلاش مجدد'}
                  </Button>
                  {!isRetryableError(entry.last_error || '') && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => entry.id && handleRepair(entry.id)}
                      disabled={busyId !== null}
                    >
                      اصلاح و ارسال
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => handleCopy(entry)}>
                    <Copy size={14} className="inline ml-1" /> کپی داده
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => handleDiscard(entry)}>
                    نادیده بگیر
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}

// ============================================================================
// Updates Tab — real version number, manual + automatic update checking
// ============================================================================

function UpdatesTab() {
  const [checking, setChecking] = useState(false)
  const [lastChecked, setLastChecked] = useState<Date | null>(null)
  const [result, setResult] = useState<UpdateCheckResult | null>(null)
  const [autoCheck, setAutoCheck] = useState(() => isAutoCheckEnabled())
  const [autoApply, setAutoApply] = useState(() => isAutoApplyEnabled())
  const [applying, setApplying] = useState(false)
  const [featureFlags, setFeatureFlagsState] = useState<ClinicFeatureFlags>(() => getFeatureFlags())

  const handleCheck = async () => {
    setChecking(true)
    const r = await checkForUpdate()
    setResult(r)
    setLastChecked(new Date())
    setChecking(false)
    if (!r.updateAvailable) showToast('success', 'شما آخرین نسخه را دارید')
  }

  useEffect(() => {
    handleCheck()
  }, [])

  const toggleAutoCheck = () => {
    const next = !autoCheck
    setAutoCheck(next)
    setAutoCheckEnabled(next)
    showToast('success', next ? 'بررسی خودکار فعال شد' : 'بررسی خودکار غیرفعال شد')
  }

  const toggleAutoApply = () => {
    const next = !autoApply
    setAutoApply(next)
    setAutoApplyEnabled(next)
    showToast('success', next ? 'اعمال خودکار به‌روزرسانی فعال شد' : 'اعمال خودکار غیرفعال شد (فقط دستی)')
  }

  const handleApply = async () => {
    setApplying(true)
    await applyUpdate()
  }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Sparkles size={18} className="text-primary-600" /> نسخه و به‌روزرسانی هوشمند
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-4">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <p className="text-2xs text-slate-400 mb-0.5">نسخه‌ی جاری نرم‌افزار</p>
            <p className="text-base font-extrabold text-slate-800 dark:text-slate-100">v{APP_VERSION}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <p className="text-2xs text-slate-400 mb-0.5">شناسه رهگیری ممیزی</p>
            <p className="text-xs font-mono font-bold text-primary-600 dark:text-primary-400" data-testid="audit-release-id">
              {AUDIT_RELEASE_ID}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <p className="text-2xs text-slate-400 mb-0.5">تاریخ ساخت و انتشار</p>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{toJalaliStringPretty(BUILD_DATE)}</p>
          </div>
        </div>

        {result?.updateAvailable ? (
          <div className="p-3.5 rounded-xl bg-gradient-to-l from-violet-50 to-sky-50 dark:from-violet-900/20 dark:to-sky-900/20 border border-violet-100 dark:border-violet-800 mb-4">
            <p className="text-sm font-bold text-violet-700 dark:text-violet-300 mb-1">
              {result.forceUpdateRequired
                ? `به‌روزرسانی اجباری لازم است (حداقل نسخه مجاز: ${result.minSupportedVersion})`
                : `نسخه‌ی جدید ${result.remoteVersion} آماده است`}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              شامل آخرین اصلاحات بالینی، سرعت و استانداردهای جهانی.
            </p>
            <Button variant="primary" onClick={handleApply} disabled={applying} className="w-full justify-center">
              {applying ? <Spinner size={16} /> : 'به‌روزرسانی فوری'}
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 p-3.5 rounded-xl bg-success-50 dark:bg-success-900/20 border border-success-100 dark:border-success-800 mb-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={18} className="text-success-600 shrink-0" />
              <p className="text-sm font-semibold text-success-700 dark:text-success-300">
                شما از به‌روزترین نسخه مینادنت استفاده می‌کنید
              </p>
            </div>
            {result?.minSupportedVersion && (
              <Badge color="success">حداقل مجاز: v{result.minSupportedVersion}</Badge>
            )}
          </div>
        )}

        <div className="pt-3 mt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <h3 className="text-xs font-black text-slate-700 dark:text-slate-200 mb-1">
            پرچم‌های قابلیت و تنظیمات از راه دور (Feature Flags)
          </h3>
          {(Object.keys(FEATURE_FLAG_LABELS) as Array<keyof ClinicFeatureFlags>).map((flagKey) => {
            const meta = FEATURE_FLAG_LABELS[flagKey]
            const active = featureFlags[flagKey]
            return (
              <div
                key={flagKey}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{meta.title}</p>
                  <p className="text-2xs text-slate-500 dark:text-slate-400">{meta.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const updated = setFeatureFlag(flagKey, !active)
                    setFeatureFlagsState(updated)
                    showToast('success', `${meta.title} ${!active ? 'فعال' : 'غیرفعال'} شد`)
                  }}
                  className={`px-3 py-1.5 rounded-lg text-2xs font-bold shrink-0 ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {active ? 'فعال' : 'خاموش'}
                </button>
              </div>
            )
          })}
        </div>

        <Button variant="secondary" onClick={handleCheck} disabled={checking} className="w-full justify-center mb-3">
          {checking ? (
            <Spinner size={16} />
          ) : (
            <>
              <RefreshCw size={14} className="inline ml-1.5" /> بررسی دستی وضعیت نسخه
            </>
          )}
        </Button>

        {lastChecked && (
          <p className="text-2xs text-slate-400 text-center mb-4">
            آخرین استعلام سرور: {toJalaliStringPretty(lastChecked.toISOString())}
          </p>
        )}

        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
            <div>
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200 block">بررسی خودکار نسخه‌ها</span>
              <span className="text-2xs text-slate-400">استعلام پس‌زمینه هر ۳ دقیقه و هنگام بازگشت به تب برنامه</span>
            </div>
            <button
              onClick={toggleAutoCheck}
              role="switch"
              aria-checked={autoCheck}
              aria-label="بررسی خودکار نسخه‌ها"
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 mr-2 ${autoCheck ? 'bg-primary-600' : 'bg-slate-300 dark:bg-slate-600'}`}
            >
              <span
                className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${autoCheck ? 'right-0.5' : 'right-5'}`}
              />
            </button>
          </label>

          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
            <div>
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200 block">
                اعمال خودکار به‌روزرسانی (Auto-Update)
              </span>
              <span className="text-2xs text-slate-400">
                به‌روزرسانی خودکار هوشمند به محض انتشار نسخه با مهلت شمارش معکوس جهت اتمام کار
              </span>
            </div>
            <button
              onClick={toggleAutoApply}
              role="switch"
              aria-checked={autoApply}
              aria-label="به‌روزرسانی خودکار"
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 mr-2 ${autoApply ? 'bg-primary-600' : 'bg-slate-300 dark:bg-slate-600'}`}
            >
              <span
                className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${autoApply ? 'right-0.5' : 'right-5'}`}
              />
            </button>
          </label>
        </div>
      </Card>

      {/* ── بسته‌های نصبی نیتیو (APK / IPA / PWA) ──────────────────── */}
      <Card className="p-5">
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-2">
          <Smartphone size={18} className="text-indigo-600" /> بسته‌های نصبی موبایل (APK و IPA)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
          نرم‌افزار مینادنت علاوه بر وب‌اپلیکیشن (PWA)، دارای فایل‌های نصبی مستقل برای گوشی‌ها و تبلت‌های مطب است که
          به‌صورت بلادرنگ با سرور و کلاینت‌های دیگر سینک می‌شوند.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {result?.apkUrl ? (
            <a
              href={result.apkUrl}
              download="minadent.apk"
              onClick={() => {
                h.tap()
                chimes.playPop()
              }}
              className="flex items-center justify-between p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 transition-all hover:scale-[1.02] active:scale-98 group cursor-pointer shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                  <Download size={20} />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">فایل نصبی اندروید (APK)</p>
                  <p className="text-2xs text-emerald-700 dark:text-emerald-400">
                    دانلود و نصب مستقیم روی گوشی‌ها و تبلت‌های اندروید
                  </p>
                </div>
              </div>
            </a>
          ) : (
            <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-400 text-white flex items-center justify-center shadow-sm">
                  <Smartphone size={20} />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    {result ? 'نصب روی اندروید' : 'در حال بررسی بسته نصبی اندروید'}
                  </p>
                  <p className="text-2xs text-slate-500 dark:text-slate-400">
                    {result ? (
                      <>
                        در حال حاضر بسته نصبی اندروید منتشر نشده است. در Chrome روی گوشی اندروید، منو &larr; سپس
                        <span className="font-medium"> Add to Home screen</span> را انتخاب کنید؛ مینادنت مثل یک اپلیکیشن
                        بومی نصب می‌شود و همیشه به‌روز است.
                      </>
                    ) : (
                      <>
                        در حال استعلام سرور برای بسته نصبی اندروید. اگر بسته‌ای موجود باشد، دکمه دانلود همین‌جا ظاهر
                        می‌شود.
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between p-3.5 rounded-2xl border border-sky-200 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/30 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
                <Smartphone size={20} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">نصب روی آیفون/آیپد</p>
                <p className="text-2xs text-sky-700 dark:text-sky-400">
                  اپل اجازه توزیع IPA خارج از App Store را نمی‌دهد؛ در Safari دکمه اشتراک‌گذاری را بزنید و «Add to Home
                  Screen» را انتخاب کنید
                </p>
              </div>
            </div>
          </div>
        </div>

        {result?.apkUrl && (
          <p className="text-2xs text-amber-700 dark:text-amber-400 mt-3 leading-relaxed">
            اگر پیش‌تر نسخه‌ای از مینادنت را به‌صورت APK نصب کرده‌اید، ابتدا آن را
            <span className="font-medium"> حذف (Uninstall)</span> کنید و سپس این فایل را نصب کنید. کلید امضای این نسخه
            با نسخه قبلی متفاوت است و اندروید اجازه نصب روی نسخه قبلی را نمی‌دهد.
          </p>
        )}
      </Card>
    </div>
  )
}
