import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { colorTokens } from '../lib/colorTokens'
import { useBackDismiss } from '../lib/useBackDismiss'
import { useNavigate } from 'react-router-dom'
import {
  X,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Send,
  ArrowLeft,
  RefreshCw,
  Search,
  ExternalLink,
  Phone,
  MessageSquare,
  Sliders,
} from 'lucide-react'
import { chimes } from '../lib/chimes'
import {
  fetchPatients,
  fetchCheques,
  fetchAllInstallments,
  fetchLabOrders,
  fetchImplantCases,
  fetchAppointments,
  fetchTreatments,
  fetchPayments,
  fetchEncounters,
  fetchManualReminders,
} from '../lib/api'
import {
  getUrgentClinicAlarms,
  REMINDER_CATEGORY_META,
  type SmartReminder,
  type ClinicAlarmBundle,
} from '../lib/smartReminders'
import { toPersianDigits, toJalaliStringPretty } from '../lib/persianDate'
import { clinicLocalDate } from '../lib/clinicDate'
import { useDataRefresh } from '../lib/realtimeSync'
import { pushIslandNotification } from './DynamicIsland'
import { showToast } from './ui'
import { h } from '../lib/haptics'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { canAccess } from '../lib/permissions'
import { BellRing } from 'lucide-react'

type FilterTab =
  | 'all'
  | 'manual_reminder_due'
  | 'debtor'
  | 'cheque_due'
  | 'installment_due'
  | 'lab_overdue'
  | 'implant_stage_due'
  | 'clinical'

const TABS: { id: FilterTab; label: string; icon: string }[] = [
  { id: 'all', label: 'همه', icon: '🔔' },
  { id: 'manual_reminder_due', label: 'یادآوری فوری', icon: '🚨' },
  { id: 'debtor', label: 'بدهکاران', icon: '💰' },
  { id: 'cheque_due', label: 'چک‌ها', icon: '🧾' },
  { id: 'installment_due', label: 'اقساط', icon: '📅' },
  { id: 'lab_overdue', label: 'لابراتوار', icon: '🔬' },
  { id: 'implant_stage_due', label: 'ایمپلنت', icon: '🔩' },
  { id: 'clinical', label: 'پیگیری بالینی', icon: '🦷' },
]

export interface ClinicAlarmPrefs {
  repeatHours: 2 | 6 | 24
  soundEnabled: boolean
  escalationEnabled: boolean
}

const ALARM_PREFS_KEY = 'minadent_alarm_prefs_v1'
const DEFAULT_ALARM_PREFS: ClinicAlarmPrefs = {
  repeatHours: 24,
  soundEnabled: true,
  escalationEnabled: true,
}

export function loadClinicAlarmPrefs(): ClinicAlarmPrefs {
  if (typeof localStorage === 'undefined') return DEFAULT_ALARM_PREFS
  try {
    const raw = localStorage.getItem(ALARM_PREFS_KEY)
    if (!raw) return DEFAULT_ALARM_PREFS
    const parsed = JSON.parse(raw) as Partial<ClinicAlarmPrefs>
    const repeatHours = parsed.repeatHours === 2 || parsed.repeatHours === 6 || parsed.repeatHours === 24 ? parsed.repeatHours : 24
    return {
      repeatHours,
      soundEnabled: parsed.soundEnabled !== false,
      escalationEnabled: parsed.escalationEnabled !== false,
    }
  } catch {
    return DEFAULT_ALARM_PREFS
  }
}

export function saveClinicAlarmPrefs(next: ClinicAlarmPrefs): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ALARM_PREFS_KEY, JSON.stringify(next))
    }
  } catch {
    // Ignore storage errors
  }
}

export function useClinicAlarmSummary() {
  const { profile } = useAuth()
  const role = profile?.role || 'other'
  const [bundle, setBundle] = useState<ClinicAlarmBundle>({
    all: [],
    counts: {
      birthday: 0,
      debtor: 0,
      lapsed: 0,
      installment_due: 0,
      no_show: 0,
      unfinished_treatment: 0,
      unresolved_appointment: 0,
      cheque_due: 0,
      implant_stage_due: 0,
      lab_overdue: 0,
      post_op_checkup: 0,
      suture_removal: 0,
      hygiene_recall: 0,
      manual_reminder_due: 0,
    },
    total: 0,
    hasUrgentFinancial: false,
    hasUrgentClinical: false,
    totalUrgentCount: 0,
    countsByCategory: {
      birthday: 0,
      debtor: 0,
      lapsed: 0,
      installment_due: 0,
      no_show: 0,
      unfinished_treatment: 0,
      unresolved_appointment: 0,
      cheque_due: 0,
      implant_stage_due: 0,
      lab_overdue: 0,
      post_op_checkup: 0,
      suture_removal: 0,
      hygiene_recall: 0,
      manual_reminder_due: 0,
    },
    hasCriticalItems: false,
  })
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const canPatients = canAccess(role, '/patients')
      const canBilling = canAccess(role, '/billing')
      const canLab = canAccess(role, '/laboratory')
      const canImplants = canAccess(role, '/implants')
      const canAppts = canAccess(role, '/appointments')
      const canTreatments = canAccess(role, '/treatments')
      const canReminders = canAccess(role, '/reminders')

      const [pats, chqs, insts, labs, impls, appts, trts, pays, encs, manualRems] = await Promise.all([
        canPatients ? fetchPatients() : Promise.resolve([]),
        canBilling ? fetchCheques() : Promise.resolve([]),
        canBilling ? fetchAllInstallments() : Promise.resolve([]),
        canLab ? fetchLabOrders() : Promise.resolve([]),
        canImplants ? fetchImplantCases() : Promise.resolve([]),
        canAppts ? fetchAppointments() : Promise.resolve([]),
        canTreatments ? fetchTreatments() : Promise.resolve([]),
        canBilling ? fetchPayments() : Promise.resolve([]),
        canTreatments ? fetchEncounters() : Promise.resolve([]),
        canReminders ? fetchManualReminders().catch(() => []) : Promise.resolve([]),
      ])

      const b = getUrgentClinicAlarms({
        patients: pats,
        cheques: chqs,
        installments: insts,
        labOrders: labs,
        implantCases: impls,
        appointments: appts,
        treatments: trts,
        payments: pays,
        encounters: encs,
        manualReminders: manualRems,
      })
      setBundle(b)

      // Daily Escalating Critical Red Alarm Engine:
      // Any critical red overdue item (bounced/overdue cheque, overdue installment,
      // overdue lab/implant stage) fires a daily high-priority notification + badge
      // every single day until resolved, AND re-fires if new critical items appear.
      const criticalItems = b.all.filter((item) => item.urgency === 'urgent' || item.priority >= 80)
      if (typeof navigator !== 'undefined' && 'setAppBadge' in navigator) {
        const navBadge = navigator as Navigator & {
          setAppBadge?: (count?: number) => Promise<void>
          clearAppBadge?: () => Promise<void>
        }
        if (criticalItems.length > 0) {
          navBadge.setAppBadge?.(criticalItems.length).catch(() => {})
        } else {
          navBadge.clearAppBadge?.().catch(() => {})
        }
      }
      if (criticalItems.length > 0 && typeof localStorage !== 'undefined') {
        const prefs = loadClinicAlarmPrefs()
        const todayKey = clinicLocalDate()
        const nowMs = Date.now()
        const lastTs = Number(localStorage.getItem('minadent_critical_alarm_notified_ts') || '0')
        const lastDay = localStorage.getItem('minadent_critical_alarm_notified_day')
        const lastCount = Number(localStorage.getItem('minadent_critical_alarm_last_count') || '0')
        const repeatMs = prefs.repeatHours * 60 * 60 * 1000
        const dueByCadence = lastDay !== todayKey || (lastTs > 0 && nowMs - lastTs >= repeatMs)
        if (prefs.escalationEnabled && (dueByCadence || criticalItems.length > lastCount)) {
          localStorage.setItem('minadent_critical_alarm_notified_day', todayKey)
          localStorage.setItem('minadent_critical_alarm_notified_ts', String(nowMs))
          localStorage.setItem('minadent_critical_alarm_last_count', String(criticalItems.length))
          const summaryMsg = `${toPersianDigits(criticalItems.length)} هشدار قرمز فوری (چک/قسط/یادآوری معوق) نیاز به پیگیری دارد`
          pushIslandNotification({
            id: `critical-alarm-${todayKey}-${criticalItems.length}`,
            title: '🚨 هشدار قرمز فوری کلینیک',
            message: summaryMsg,
            color: '#e11d48',
            duration: 6000,
          })
          if (prefs.soundEnabled) chimes.playWarning()
          h.warning()
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification('🚨 هشدار قرمز فوری مینادنت', {
                body: summaryMsg,
                icon: '/icon-192.png',
                tag: `minadent-critical-${todayKey}`,
                requireInteraction: true,
              })
            } catch {
              // ServiceWorker-only Notification environments ignore direct constructor
            }
          }
        }
      }
    } catch (e) {
      console.error('Error fetching clinic alarms:', e)
    } finally {
      setLoading(false)
    }
  }, [role])

  useDataRefresh(
    ['cheques', 'installments', 'payments', 'lab_orders', 'implant_cases', 'appointments', 'treatments', 'manual_reminders'],
    refresh
  )

  useEffect(() => {
    refresh()
    // MOD-FIX: only poll while the tab/app is actually visible — a hidden
    // or backgrounded app has no reason to keep re-fetching nine tables
    // every 45s, and that's exactly the kind of always-on work that keeps
    // a phone's CPU/radio busy and drains its battery for no visible gain.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 45000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  return { bundle, loading, refresh }
}

export interface ClinicalAlarmCenterProps {
  open: boolean
  onClose: () => void
}

export function ClinicalAlarmCenter({ open, onClose }: ClinicalAlarmCenterProps) {
  useBackDismiss(open, onClose)
  const navigate = useNavigate()
  const { bundle, loading, refresh } = useClinicAlarmSummary()
  const [activeTab, setActiveTab] = useState<FilterTab>('all')
  const [search, setSearch] = useState('')
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [pushingId, setPushingId] = useState<string | null>(null)
  const [showPrefs, setShowPrefs] = useState(false)
  const [alarmPrefs, setAlarmPrefs] = useState<ClinicAlarmPrefs>(() => loadClinicAlarmPrefs())
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  )

  const updatePrefs = (patch: Partial<ClinicAlarmPrefs>) => {
    setAlarmPrefs((prev) => {
      const next = { ...prev, ...patch }
      saveClinicAlarmPrefs(next)
      return next
    })
  }

  // Escape key listener to close
  useEffect(() => {
    if (!open) return
    if (bundle.hasCriticalItems || bundle.totalUrgentCount > 0) {
      chimes.playAlarm()
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose, bundle.hasCriticalItems, bundle.totalUrgentCount])

  const filteredItems = useMemo(() => {
    let list = bundle.all

    if (activeTab === 'manual_reminder_due') {
      list = list.filter((i) => i.category === 'manual_reminder_due')
    } else if (activeTab === 'debtor') {
      list = list.filter((i) => i.category === 'debtor')
    } else if (activeTab === 'cheque_due') {
      list = list.filter((i) => i.category === 'cheque_due')
    } else if (activeTab === 'installment_due') {
      list = list.filter((i) => i.category === 'installment_due')
    } else if (activeTab === 'lab_overdue') {
      list = list.filter((i) => i.category === 'lab_overdue')
    } else if (activeTab === 'implant_stage_due') {
      list = list.filter((i) => i.category === 'implant_stage_due')
    } else if (activeTab === 'clinical') {
      list = list.filter((i) => ['no_show', 'unfinished_treatment', 'unresolved_appointment'].includes(i.category))
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.detail.toLowerCase().includes(q) ||
          (i.extraInfo && i.extraInfo.toLowerCase().includes(q))
      )
    }

    return list
  }, [bundle.all, activeTab, search])

  const handleSendSms = async (item: SmartReminder) => {
    if (!item.patient.phone) {
      showToast('error', 'این بیمار شماره تلفن ثبت‌شده ندارد')
      return
    }
    if (!item.smsMessage) {
      showToast('error', 'متن پیامک برای این هشدار تعریف نشده است')
      return
    }
    const itemKey = item.id || item.patient.id + item.category
    setSendingId(itemKey)
    h.tap()
    try {
      const { error } = await supabase.functions.invoke('send-sms', {
        body: {
          to: item.patient.phone,
          message: item.smsMessage,
          type: 'reminder',
        },
      })
      if (error) throw error
      h.confirm()
      chimes.playSuccess()
      showToast('success', `پیامک یادآوری به ${item.patient.first_name} ارسال شد`)
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ارسال پیامک')
    } finally {
      setSendingId(null)
    }
  }

  // Same alert content shown in this list (title/detail), delivered as a
  // real Web Push to every device registered for the clinic — including
  // ones with the app fully closed right now. See supabase/functions/
  // send-push and src/lib/notifications.ts (subscribeToPush) for the
  // other half of this: a device must opt in from Reminders.tsx first.
  const handleSendPush = async (item: SmartReminder) => {
    const itemKey = item.id || item.patient.id + item.category
    setPushingId(itemKey)
    h.tap()
    try {
      const { data, error } = await supabase.functions.invoke('send-push', {
        body: {
          title: item.title,
          body: item.detail,
          url: item.actionPath,
          tag: itemKey,
        },
      })
      if (error) throw error
      if (!data?.sent) {
        showToast('error', 'هیچ دستگاهی برای دریافت اعلان Push ثبت نشده است')
      } else {
        chimes.playSuccess()
        showToast('success', `اعلان Push به ${data.sent} دستگاه ارسال شد`)
      }
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ارسال اعلان Push')
    } finally {
      setPushingId(null)
    }
  }

  const handleNavigate = (path: string) => {
    h.select()
    onClose()
    navigate(path)
  }

  if (!open) return null

  const drawerNode = (
    <div
      className="app-modal-overlay fixed inset-0 z-[120] flex justify-start bg-slate-950/75 animate-in fade-in duration-200"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alarm-center-title"
    >
      {/* Backdrop click to close */}
      <div className="absolute inset-0" aria-hidden="true" onClick={onClose} />

      {/* Solid opaque Drawer surface (zero glass bleed-through over underlying cards/dock) */}
      <div className="relative w-full max-w-md h-full bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-none shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-left duration-200">
        {/* Header — MOD-FIX: pad for the iPhone notch/status bar so the
            title, refresh, and close (X) buttons never sit under it. */}
        <div
          className="flex items-center justify-between px-4 pb-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
          style={{ paddingTop: 'calc(0.875rem + env(safe-area-inset-top, 0px))' }}
        >
          <div className="flex items-center gap-2.5">
            <div className="relative w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-red-500 text-white flex items-center justify-center shadow-md">
              <Bell size={18} />
              {bundle.total > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white dark:border-slate-900 animate-ping"
                />
              )}
            </div>
            <div>
              <h2 id="alarm-center-title" className="text-sm font-bold text-slate-900 dark:text-slate-100">
                مرکز آلارم و هشدارهای بالینی
              </h2>
              <p className="text-2xs text-slate-500 dark:text-slate-400">
                {bundle.all.length > 0
                  ? `${toPersianDigits(bundle.total)} مورد فوری · کل لیست ${toPersianDigits(bundle.all.length)} هشدار`
                  : 'امور بالینی و مالی به‌روز هستند'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                h.tap()
                setShowPrefs((v) => !v)
              }}
              title="تنظیمات تکرار و اعلان آلارم مالی"
              aria-label="تنظیمات آلارم"
              className={`min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center transition-colors press-scale cursor-pointer ${
                showPrefs
                  ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Sliders size={15} />
            </button>
            <button
              onClick={() => {
                h.tap()
                chimes.playPop()
                refresh()
              }}
              disabled={loading}
              title="بروزرسانی داده‌ها"
              aria-label="بروزرسانی هشدارها"
              className="min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 press-scale"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={() => {
                h.tap()
                onClose()
              }}
              aria-label="بستن"
              className="min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Live At-a-Glance Financial Follow-Up Strip («کیا مونده / چک / قسط / یادآوری») */}
        <div className="grid grid-cols-4 gap-1.5 px-3 py-2 bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('debtor')}
            className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 text-center cursor-pointer"
          >
            <span className="block text-[10px] font-bold text-rose-700 dark:text-rose-300">بدهکاران</span>
            <span className="block text-xs font-black text-rose-800 dark:text-rose-200 font-mono">
              {toPersianDigits(bundle.counts.debtor)} نفر
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cheque_due')}
            className="p-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60 text-center cursor-pointer"
          >
            <span className="block text-[10px] font-bold text-amber-800 dark:text-amber-300">چک‌ها</span>
            <span className="block text-xs font-black text-amber-900 dark:text-amber-200 font-mono">
              {toPersianDigits(bundle.counts.cheque_due)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('installment_due')}
            className="p-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-900/60 text-center cursor-pointer"
          >
            <span className="block text-[10px] font-bold text-purple-700 dark:text-purple-300">اقساط</span>
            <span className="block text-xs font-black text-purple-800 dark:text-purple-200 font-mono">
              {toPersianDigits(bundle.counts.installment_due)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual_reminder_due')}
            className="p-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-900/60 text-center cursor-pointer"
          >
            <span className="block text-[10px] font-bold text-sky-700 dark:text-sky-300">یادآوری</span>
            <span className="block text-xs font-black text-sky-800 dark:text-sky-200 font-mono">
              {toPersianDigits(bundle.counts.manual_reminder_due)}
            </span>
          </button>
        </div>

        {/* Configurable Financial Alarm Cadence & Sound Settings */}
        {showPrefs && (
          <div className="px-3 py-2.5 bg-rose-50/70 dark:bg-rose-950/30 border-b border-rose-200 dark:border-rose-900/60 space-y-2 text-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-rose-900 dark:text-rose-200">تکرار خودکار آلارم قرمز تا رفع کامل:</span>
              <div className="flex items-center gap-1">
                {([24, 6, 2] as const).map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => {
                      h.select()
                      updatePrefs({ repeatHours: hrs })
                      showToast('success', hrs === 24 ? 'تکرار روزانه تنظیم شد' : `تکرار هر ${toPersianDigits(hrs)} ساعت تنظیم شد`)
                    }}
                    className={`min-h-[36px] px-2 rounded-lg font-bold border cursor-pointer ${
                      alarmPrefs.repeatHours === hrs
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {hrs === 24 ? 'روزانه' : `هر ${toPersianDigits(hrs)}س`}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alarmPrefs.soundEnabled}
                  onChange={(e) => updatePrefs({ soundEnabled: e.target.checked })}
                  className="w-4 h-4 accent-rose-600"
                />
                <span>صدای آلارم هشدار فعال باشد</span>
              </label>
              {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                <button
                  type="button"
                  onClick={async () => {
                    h.tap()
                    try {
                      const res = await Notification.requestPermission()
                      setNotifPermission(res)
                      showToast(res === 'granted' ? 'success' : 'info', res === 'granted' ? 'نوتیفیکیشن سیستم فعال شد' : 'مجوز نوتیفیکیشن تایید نشد')
                    } catch {
                      showToast('error', 'مرورگر از نوتیفیکیشن مستقیم پشتیبانی نمی‌کند')
                    }
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
                >
                  فعال‌سازی نوتیفیکیشن گوشی
                </button>
              )}
              {notifPermission === 'granted' && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">
                  ✓ نوتیفیکیشن گوشی فعال است
                </span>
              )}
            </div>
          </div>
        )}

        {/* Search bar */}
        <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
          <div className="relative">
            <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در هشدارها یا نام بیمار..."
              className="w-full pr-9 pl-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500 text-slate-800 dark:text-slate-100 placeholder-slate-400"
            />
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-1.5 px-3 py-2 overflow-x-auto border-b border-slate-100 dark:border-slate-800 no-scrollbar">
          {TABS.map((tab) => {
            const active = activeTab === tab.id
            let count = 0
            if (tab.id === 'all') count = bundle.all.length
            else if (tab.id === 'clinical') {
              count = bundle.counts.no_show + bundle.counts.unfinished_treatment + bundle.counts.unresolved_appointment
            } else {
              count = bundle.counts[tab.id] || 0
            }

            return (
              <button
                key={tab.id}
                onClick={() => {
                  h.tap()
                  setActiveTab(tab.id)
                }}
                className={`min-h-11 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all-smooth press-scale ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
                {count > 0 && (
                  <span
                    className={`text-3xs px-1.5 py-0.2 rounded-full font-bold ${
                      active
                        ? 'bg-white/20 text-white dark:bg-slate-900/20 dark:text-slate-900'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {toPersianDigits(count)}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Alert List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-14 h-14 rounded-2xl bg-success-50 dark:bg-success-950/40 text-success-500 flex items-center justify-center mb-3">
                <CheckCircle2 size={28} />
              </div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">هیچ هشداری در این بخش وجود ندارد</p>
              <p className="text-xs text-slate-400 max-w-[240px] mt-1">
                تمامی سررسیدها، چک‌ها و مراحل بالینی درمان بیماران در وضعیت استاندارد قرار دارند.
              </p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const meta = REMINDER_CATEGORY_META[item.category] || {
                label: 'هشدار',
                icon: '⚠️',
                color: colorTokens.secondary[500],
              }
              const itemKey = item.id || `${item.patient.id}-${item.category}`

              const isCritical = item.category === 'cheque_due' && item.detail.includes('برگشتی')
              const isOverdue =
                item.detail.includes('معوق') || item.detail.includes('گذشته') || item.detail.includes('عقب افتاده')

              return (
                <div
                  key={itemKey}
                  className={`p-3 rounded-2xl border transition-all-smooth bg-white dark:bg-slate-800/80 shadow-sm hover:shadow ${
                    isCritical
                      ? 'border-red-300 dark:border-red-900/60 bg-red-50/20 dark:bg-red-950/20'
                      : isOverdue
                        ? 'border-amber-200 dark:border-amber-900/50'
                        : 'border-slate-200/80 dark:border-slate-700/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-sm"
                        style={{ backgroundColor: meta.color }}
                      >
                        {meta.icon}
                      </div>
                      <div className="min-w-0">
                        <button
                          onClick={() => handleNavigate(`/patients/${item.patient.id}`)}
                          className="min-h-11 text-xs font-bold text-slate-900 dark:text-slate-100 hover:text-primary-600 dark:hover:text-primary-400 truncate block text-right"
                        >
                          {item.title}
                        </button>
                        <p className="text-3xs text-slate-400">
                          {meta.label}
                          {item.extraInfo ? ` · ${item.extraInfo}` : ''}
                        </p>
                      </div>
                    </div>

                    {isCritical ? (
                      <span className="flex items-center gap-1 text-3xs font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 shrink-0">
                        <AlertTriangle size={12} />
                        فوری
                      </span>
                    ) : item.dueDate ? (
                      <span className="flex items-center gap-1 text-3xs text-slate-500 dark:text-slate-400 shrink-0">
                        <Clock size={12} />
                        {toJalaliStringPretty(item.dueDate)}
                      </span>
                    ) : null}
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 font-medium my-1.5 leading-relaxed">
                    {item.detail}
                  </p>

                  {/* Action buttons */}
                  <div className="flex items-center justify-between gap-1.5 pt-2 mt-1 border-t border-slate-100 dark:border-slate-700/60">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleNavigate(`/patients/${item.patient.id}`)}
                        className="min-h-11 px-2.5 py-1 rounded-lg text-2xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        مشاهده پرونده
                      </button>

                      {item.patient.phone && (
                        <a
                          href={`tel:${item.patient.phone}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            h.tap()
                          }}
                          className="min-w-[44px] min-h-11 flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-2xs font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 transition-colors press-scale"
                          title={`تماس مستقیم با ${item.patient.phone}`}
                          aria-label={`تماس با ${item.patient.first_name} برای هشدار ${item.title}`}
                        >
                          <Phone size={12} />
                          <span className="hidden sm:inline">تماس</span>
                        </a>
                      )}

                      {item.patient.phone && (
                        <a
                          href={`sms:+${item.patient.phone.replace(/\D/g, '').replace(/^0/, '98')}?body=${encodeURIComponent(item.smsMessage || `سلام ${item.patient.first_name} عزیز، پیگیری از طرف کلینیک دندانپزشکی مینا.`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            e.stopPropagation()
                            chimes.playPop()
                          }}
                          className="min-w-[44px] min-h-11 flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-2xs font-semibold bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-600 dark:text-emerald-400 transition-colors press-scale"
                          title={`ارسال پیام در پیامک به ${item.patient.phone}`}
                          aria-label={`ارسال پیام پیامک به ${item.patient.first_name} درباره ${item.title}`}
                        >
                          <MessageSquare size={12} />
                          <span className="hidden sm:inline">پیامک</span>
                        </a>
                      )}

                      {item.actionPath && (
                        <button
                          onClick={() => handleNavigate(item.actionPath!)}
                          className="min-h-11 flex items-center gap-1 px-2.5 py-1 rounded-lg text-2xs font-semibold text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-950/40 transition-colors press-scale"
                        >
                          <span>اقدام مستقیم</span>
                          <ExternalLink size={12} />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleSendPush(item)}
                        disabled={pushingId === itemKey}
                        title="ارسال اعلان Push به دستگاه‌های ثبت‌شده"
                        className="min-h-11 flex items-center gap-1 px-2.5 py-1 rounded-lg text-2xs font-bold bg-slate-700 hover:bg-slate-800 active:scale-95 text-white transition-all-smooth disabled:opacity-50"
                      >
                        <BellRing size={12} className={pushingId === itemKey ? 'animate-bounce' : ''} />
                        <span className="hidden sm:inline">Push</span>
                      </button>

                      {item.patient.phone && item.smsMessage ? (
                        <button
                          onClick={() => handleSendSms(item)}
                          disabled={sendingId === itemKey}
                          title={`ارسال پیامک به ${item.patient.phone}`}
                          className="min-h-11 flex items-center gap-1 px-2.5 py-1 rounded-lg text-2xs font-bold bg-primary-500 hover:bg-primary-600 active:scale-95 text-white transition-all-smooth disabled:opacity-50"
                        >
                          <Send size={12} className={sendingId === itemKey ? 'animate-bounce' : ''} />
                          <span>ارسال پیامک</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-center">
          <button
            onClick={() => handleNavigate('/reminders')}
            className="w-full min-h-11 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            <span>مشاهده صفحه کامل یادآوری‌ها و پیگیری‌ها</span>
            <ArrowLeft size={14} />
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(drawerNode, document.body) : drawerNode
}

export default ClinicalAlarmCenter
