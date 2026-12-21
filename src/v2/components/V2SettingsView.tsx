import React, { useState } from 'react'
import {
  ChevronLeft,
  Stethoscope,
  FlaskConical,
  Anchor,
  Bell,
  MessageSquare,
  ShieldCheck,
  HardDrive,
  Settings,
  ArrowUpRight,
  Users,
  Wallet,
  Lock,
} from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { roleLabel } from '../../lib/permissions'
import { checkBrowserStorageHealth, type StorageHealthReport } from '../../lib/storageHealth'
import { toPersianDigits } from '../../lib/persianDate'
import { V2Card, V2PageHeader, V2Sheet } from './V2Primitives'

function formatMB(bytes: number | null): string {
  if (bytes == null || !Number.isFinite(bytes)) return 'نامشخص'
  const mb = bytes / (1024 * 1024)
  return `${toPersianDigits(mb.toFixed(1))} مگابایت`
}

const HEALTH_LABEL: Record<StorageHealthReport['status'], { text: string; cls: string }> = {
  ok: { text: 'عادی', cls: 'bg-teal-50 text-teal-800' },
  warning: { text: 'نزدیک به پر شدن', cls: 'bg-amber-50 text-amber-800' },
  critical: { text: 'بحرانی', cls: 'bg-rose-50 text-rose-700' },
  unknown: { text: 'در دسترس نیست', cls: 'bg-slate-100 text-slate-600' },
}

function MenuRow({
  icon,
  title,
  subtitle,
  onClick,
  badge,
}: {
  icon: React.ReactNode
  title: string
  subtitle?: string
  onClick: () => void
  badge?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900 truncate">{title}</p>
          {subtitle && <p className="text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {badge && (
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600 tabular-nums">
            {badge}
          </span>
        )}
        <ChevronLeft size={18} className="text-slate-300" />
      </div>
    </button>
  )
}

export function V2SettingsView({
  pendingLabs,
  pendingCheques,
  onOpenLegacyRoute,
  onOpenV2SubView,
}: {
  pendingLabs: number
  pendingCheques: number
  onOpenLegacyRoute: (route: string) => void
  onOpenV2SubView?: (view: 'treatments' | 'lab' | 'implants') => void
}) {
  const { profile } = useAuth()
  const [storageOpen, setStorageOpen] = useState(false)
  const [storage, setStorage] = useState<StorageHealthReport | null>(null)
  const [checking, setChecking] = useState(false)

  const displayName = profile?.full_name || 'کاربر کلینیک'
  const roleText = profile?.role ? roleLabel(profile.role) : 'مدیر'

  const openStorageCheck = async () => {
    setStorageOpen(true)
    setChecking(true)
    try {
      const report = await checkBrowserStorageHealth()
      setStorage(report)
    } finally {
      setChecking(false)
    }
  }

  return (
    <div data-testid="v2-settings-view">
      <V2PageHeader title="مدیریت" subtitle="ماژول‌ها، امنیت و تنظیمات" />

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {/* Clean Profile Summary Card */}
        <V2Card className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-teal-900 text-white font-extrabold text-base flex items-center justify-center shrink-0">
            {displayName.charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-base font-extrabold text-slate-900 truncate">{displayName}</p>
            <p className="text-xs font-semibold text-teal-700 mt-0.5">{roleText}</p>
          </div>
          <span className="shrink-0 w-9 h-9 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center">
            <ShieldCheck size={18} />
          </span>
        </V2Card>

        {/* Clinic Modules Group */}
        <div className="space-y-2">
          <h2 className="text-xs font-bold text-slate-500 px-1">بخش‌های کلینیک</h2>
          <V2Card padding="p-0 overflow-hidden divide-y divide-slate-100">
            <MenuRow
              icon={<Stethoscope size={18} />}
              title="درمان‌ها"
              subtitle="ثبت و پیگیری طرح درمان"
              onClick={() => (onOpenV2SubView ? onOpenV2SubView('treatments') : onOpenLegacyRoute('/treatments'))}
            />
            <MenuRow
              icon={<FlaskConical size={18} />}
              title="لابراتوار"
              subtitle="سفارش‌ها و تحویل کار"
              badge={pendingLabs > 0 ? toPersianDigits(pendingLabs) : undefined}
              onClick={() => (onOpenV2SubView ? onOpenV2SubView('lab') : onOpenLegacyRoute('/laboratory'))}
            />
            <MenuRow
              icon={<Anchor size={18} />}
              title="ایمپلنت"
              subtitle="مراحل جراحی و پروتز"
              onClick={() => (onOpenV2SubView ? onOpenV2SubView('implants') : onOpenLegacyRoute('/implants'))}
            />
            <MenuRow
              icon={<Bell size={18} />}
              title="یادآوری‌ها"
              subtitle="پیگیری نوبت و سررسید"
              badge={pendingCheques > 0 ? toPersianDigits(pendingCheques) : undefined}
              onClick={() => onOpenLegacyRoute('/reminders')}
            />
            <MenuRow
              icon={<MessageSquare size={18} />}
              title="پیامک"
              subtitle="اعلان و کمپین بیماران"
              onClick={() => onOpenLegacyRoute('/sms')}
            />
            <MenuRow
              icon={<Wallet size={18} />}
              title="سهم پزشکان"
              subtitle="محاسبه و تسویه پورسانت"
              onClick={() => onOpenLegacyRoute('/doctor-shares')}
            />
            <MenuRow
              icon={<Users size={18} />}
              title="پرسنل و دسترسی"
              subtitle="مدیریت تیم و نقش‌ها"
              onClick={() => onOpenLegacyRoute('/staff')}
            />
          </V2Card>
        </div>

        {/* Security & System Group */}
        <div className="space-y-2">
          <h2 className="text-xs font-bold text-slate-500 px-1">امنیت و سیستم</h2>
          <V2Card padding="p-0 overflow-hidden divide-y divide-slate-100">
            <MenuRow
              icon={<HardDrive size={18} />}
              title="فضای ذخیره‌سازی"
              subtitle="بررسی ظرفیت حافظه دستگاه"
              onClick={() => void openStorageCheck()}
            />
            <MenuRow
              icon={<Lock size={18} />}
              title="گزارش ممیزی"
              subtitle="تغییرناپذیر و غیرقابل حذف"
              onClick={() => onOpenLegacyRoute('/settings')}
            />
            <MenuRow
              icon={<Settings size={18} />}
              title="تنظیمات و پشتیبان‌گیری"
              subtitle="مشخصات مطب، تعرفه و خروجی"
              onClick={() => onOpenLegacyRoute('/settings')}
            />
            <MenuRow
              icon={<ArrowUpRight size={18} />}
              title="نمای قبلی"
              subtitle="بازگشت به پوسته کلاسیک"
              onClick={() => onOpenLegacyRoute('/')}
            />
          </V2Card>
        </div>
      </main>

      <V2Sheet open={storageOpen} onClose={() => setStorageOpen(false)} title="فضای ذخیره‌سازی دستگاه">
        {checking || !storage ? (
          <p className="text-sm text-slate-500 py-6 text-center">در حال بررسی...</p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">وضعیت</span>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${HEALTH_LABEL[storage.status].cls}`}>
                {HEALTH_LABEL[storage.status].text}
              </span>
            </div>
            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">مصرف فعلی</span>
                <span className="font-bold text-slate-900 tabular-nums">{formatMB(storage.usageBytes)}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">سقف مجاز</span>
                <span className="font-bold text-slate-900 tabular-nums">{formatMB(storage.quotaBytes)}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500">درصد استفاده</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {storage.usagePercent != null ? `${toPersianDigits(storage.usagePercent)}٪` : 'نامشخص'}
                </span>
              </div>
            </div>
          </div>
        )}
      </V2Sheet>
    </div>
  )
}
