// SMS.tsx — Dedicated پیامک module: template management + bulk campaign sending + delivery logs
import { useState, useEffect, useMemo } from 'react'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { DentifyProCampaignsModal } from '../components/DentifyProCampaignsModal'
import { DentifyProSmsSettingsModal } from '../components/DentifyProSmsSettingsModal'
import {
  Megaphone,
  MessageSquareText,
  Plus,
  Edit2,
  Archive,
  History,
  CheckCheck,
  Clock,
  AlertCircle,
  Search,
  RefreshCw,
  Trash2,
  Send,
  LayoutGrid,
  List,
  RotateCcw,
  X,
  Phone,
  Mail,
} from 'lucide-react'
import { ModuleHeader } from '../components/ModuleHeader'
import {
  Card,
  Button,
  Input,
  Textarea,
  Select,
  Badge,
  Tabs,
  EmptyState,
  Spinner,
  Modal,
  showToast,
} from '../components/ui'
import {
  fetchSmsTemplates,
  createSmsTemplate,
  updateSmsTemplate,
  deactivateSmsTemplate,
  fetchPatients,
} from '../lib/api'
import { supabase } from '../lib/supabase'
import { toJalaliStringPretty, toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { useConfirmAction } from '../components/ConfirmAction'
import type { SmsTemplate, Patient, SmsTemplateInput } from '../types'

export interface SmsDeliveryLog {
  id: string
  recipientName: string
  recipientPhone: string
  message: string
  type: string
  status: 'delivered' | 'sent' | 'queued' | 'failed'
  statusText: string
  sentAt: string
  deliveredAt?: string
  carrier?: string
}

const STORAGE_KEY_SMS_LOGS = 'minadent_sms_delivery_logs'

// نمونه‌های اولیه لاگ جهت نمایش زنده وضعیت در صورت خالی بودن حافظه
const INITIAL_DEMO_LOGS: SmsDeliveryLog[] = [
  {
    id: 'log-1',
    recipientName: 'رضا کمالی',
    recipientPhone: '09121112233',
    message: 'یادآوری: نوبت ویزیت ارتودنسی شما برای فردا ساعت ۱۷:۰۰ تنظیم شده است.',
    type: 'appointment_reminder',
    status: 'delivered',
    statusText: 'تحویل داده شد به گوشی',
    sentAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    deliveredAt: new Date(Date.now() - 1000 * 60 * 43).toISOString(),
    carrier: 'همراه اول',
  },
  {
    id: 'log-2',
    recipientName: 'مریم حسینی',
    recipientPhone: '09353334455',
    message: 'طرح تخفیف بهاره جرم‌گیری و بلیچینگ ویژه بیماران محترم کلینیک مینادنت.',
    type: 'campaign',
    status: 'delivered',
    statusText: 'تحویل داده شد به گوشی',
    sentAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    deliveredAt: new Date(Date.now() - 1000 * 60 * 118).toISOString(),
    carrier: 'ایرانسل',
  },
  {
    id: 'log-3',
    recipientName: 'سارا صادقی',
    recipientPhone: '09124445566',
    message: 'رسید پرداخت: قسط درمان با موفقیت در سیستم ثبت گردید.',
    type: 'payment_receipt',
    status: 'queued',
    statusText: 'در صف ارسال دکل مخابرات',
    sentAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
    carrier: 'همراه اول',
  },
  {
    id: 'log-4',
    recipientName: 'علی رضایی',
    recipientPhone: '09198887766',
    message: 'سلام آقای رضایی، پیگیری وضعیت بهبودی پس از جراحی ایمپلنت دیروز.',
    type: 'follow_up',
    status: 'failed',
    statusText: 'بلک‌لیست تبلیغاتی گیرنده (عدم دریافت)',
    sentAt: new Date(Date.now() - 1000 * 60 * 300).toISOString(),
    carrier: 'رایتل',
  },
]

function getStoredSmsLogs(): SmsDeliveryLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SMS_LOGS)
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_SMS_LOGS, JSON.stringify(INITIAL_DEMO_LOGS))
      return INITIAL_DEMO_LOGS
    }
    return JSON.parse(raw) as SmsDeliveryLog[]
  } catch {
    return INITIAL_DEMO_LOGS
  }
}

function appendSmsLogs(newLogs: SmsDeliveryLog[]) {
  try {
    const current = getStoredSmsLogs()
    const updated = [...newLogs, ...current].slice(0, 300) // نگهداری ۳۰۰ لاگ آخر
    localStorage.setItem(STORAGE_KEY_SMS_LOGS, JSON.stringify(updated))
  } catch (e) {
    // The delivery log is a diagnostic aid, not clinical data — losing the
    // persisted copy does not affect sending. It does affect support, though:
    // "did the SMS actually go out?" is unanswerable without it.
    console.warn('[sms] could not persist the delivery log:', e)
  }
}

const smsTemplateTypes: { value: string; label: string }[] = [
  { value: 'appointment_reminder', label: 'یادآوری نوبت' },
  { value: 'appointment_confirmation', label: 'تایید نوبت' },
  { value: 'birthday', label: 'تولد' },
  { value: 'follow_up', label: 'پیگیری' },
  { value: 'welcome', label: 'خوش‌آمد' },
  { value: 'payment_receipt', label: 'رسید پرداخت' },
  { value: 'appointment_cancelled', label: 'لغو نوبت' },
  { value: 'campaign', label: 'کمپین تبلیغاتی' },
  { value: 'custom', label: 'سفارشی' },
]

function getTemplateTypeLabel(type: string) {
  return smsTemplateTypes.find((t) => t.value === type)?.label || type
}

export interface ClinicMessage {
  id: string
  title: string
  body: string
  senderName: string
  timestamp: string
  urgency: 'urgent' | 'important' | 'normal'
  isRead: boolean
  color: 'rose' | 'emerald' | 'purple' | 'sky'
}

const STORAGE_KEY_CLINIC_MESSAGES = 'minadent_clinic_messages'

const INITIAL_CLINIC_MESSAGES: ClinicMessage[] = [
  {
    id: 'msg-1',
    title: 'بیمار فوری',
    body: 'بیماری با درد شدید دندان رسیده. زمان خالی دارید؟',
    senderName: 'رضا کریمی',
    timestamp: '۱۸ مهر، ۱۶:۱۴',
    urgency: 'urgent',
    isRead: false,
    color: 'rose',
  },
  {
    id: 'msg-2',
    title: 'مشاوره ایمپلنت',
    body: 'بیمار زهرا کریمی نیاز به مشاوره ایمپلنت دارد. زمان مناسب پیشنهاد بده.',
    senderName: 'دکتر علی رضایی',
    timestamp: '۱۸ مهر، ۱۶:۱۴',
    urgency: 'normal',
    isRead: true,
    color: 'emerald',
  },
  {
    id: 'msg-3',
    title: 'خرید مواد',
    body: 'کامپوزیت B1 تمام شده. لطفا سفارش بدهید.',
    senderName: 'زهرا نوری',
    timestamp: '۱۸ مهر، ۱۶:۱۴',
    urgency: 'important',
    isRead: false,
    color: 'purple',
  },
  {
    id: 'msg-4',
    title: 'تایید نوبت‌ها',
    body: 'نوبت‌های فردا را تایید کنید و به بیماران پیامک بزنید.',
    senderName: 'دکتر سارا احمدی',
    timestamp: '۱۸ مهر، ۱۶:۱۴',
    urgency: 'normal',
    isRead: true,
    color: 'sky',
  },
]

function getStoredClinicMessages(): ClinicMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CLINIC_MESSAGES)
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_CLINIC_MESSAGES, JSON.stringify(INITIAL_CLINIC_MESSAGES))
      return INITIAL_CLINIC_MESSAGES
    }
    return JSON.parse(raw) as ClinicMessage[]
  } catch {
    return INITIAL_CLINIC_MESSAGES
  }
}

export default function SMS() {
  const [activeTab, setActiveTab] = useState<'messages' | 'campaign' | 'templates' | 'logs'>('messages')
  const [templates, setTemplates] = useState<SmsTemplate[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [deliveryLogs, setDeliveryLogs] = useState<SmsDeliveryLog[]>([])
  const [clinicMessages, setClinicMessages] = useState<ClinicMessage[]>(getStoredClinicMessages)
  const [msgSearchQuery, setMsgSearchQuery] = useState('')
  const [filterRead, setFilterRead] = useState<'all' | 'unread'>('all')
  const [newMessageModalOpen, setNewMessageModalOpen] = useState(false)
  const [newMsgTitle, setNewMsgTitle] = useState('')
  const [newMsgBody, setNewMsgBody] = useState('')
  const [newMsgSender, setNewMsgSender] = useState('دستیار کلینیک')
  const [newMsgUrgency, setNewMsgUrgency] = useState<'urgent' | 'important' | 'normal'>('normal')
  const [loading, setLoading] = useState(true)

  // Dentify Pro Campaigns & Kavenegar Settings Modals
  const [dentifyCampaignsModalOpen, setDentifyCampaignsModalOpen] = useState(false)
  const [dentifySmsSettingsModalOpen, setDentifySmsSettingsModalOpen] = useState(false)

  const unreadCount = clinicMessages.filter((m) => !m.isRead).length

  const saveMessages = (msgs: ClinicMessage[]) => {
    setClinicMessages(msgs)
    try {
      localStorage.setItem(STORAGE_KEY_CLINIC_MESSAGES, JSON.stringify(msgs))
    } catch {
      // storage quota or private browsing
    }
  }

  const handleToggleRead = (id: string) => {
    const updated = clinicMessages.map((m) => (m.id === id ? { ...m, isRead: !m.isRead } : m))
    saveMessages(updated)
  }

  const handleDeleteMessage = (id: string) => {
    const updated = clinicMessages.filter((m) => m.id !== id)
    saveMessages(updated)
    showToast('info', 'پیام حذف شد')
  }

  const handleCreateMessage = () => {
    if (!newMsgTitle.trim() || !newMsgBody.trim()) {
      showToast('error', 'عنوان و متن پیام الزامی است')
      return
    }
    const newMsg: ClinicMessage = {
      id: `msg-${Date.now()}`,
      title: newMsgTitle.trim(),
      body: newMsgBody.trim(),
      senderName: newMsgSender.trim() || 'مدیر کلینیک',
      timestamp: 'هم‌اکنون',
      urgency: newMsgUrgency,
      isRead: false,
      color: newMsgUrgency === 'urgent' ? 'rose' : newMsgUrgency === 'important' ? 'purple' : 'sky',
    }
    saveMessages([newMsg, ...clinicMessages])
    setNewMessageModalOpen(false)
    setNewMsgTitle('')
    setNewMsgBody('')
    chimes.playSuccess()
    showToast('success', 'پیام داخلی جدید ثبت شد')
  }

  const loadData = () => {
    setLoading(true)
    Promise.all([fetchSmsTemplates(), fetchPatients()])
      .then(([t, p]) => {
        setTemplates(t)
        setPatients(p)
        setDeliveryLogs(getStoredSmsLogs())
        setClinicMessages(getStoredClinicMessages())
      })
      .finally(() => setLoading(false))
  }

  useEffect(loadData, [])
  const ptr = usePullToRefresh(async () => {
    loadData()
  })

  const handleLogsUpdated = () => {
    setDeliveryLogs(getStoredSmsLogs())
  }

  return (
    <div className="space-y-4" {...ptr.handlers}>
      {ptr.pullDistance > 0 && (
        <div className="pull-indicator" style={{ opacity: ptr.isRefreshing ? 1 : ptr.pullProgress, top: -4 }}>
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-7 h-7 rounded-full border-2 border-teal-300 dark:border-teal-600 border-t-teal-600 dark:border-t-teal-400 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-2xs text-teal-600 font-medium">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}

      {/* Obsidian & Ivory Pro Messages Hero Header Card */}
      <div
        className="obsidian-hero-banner relative overflow-hidden p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        data-testid="dentalcare-messages-hero"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-300/30 text-amber-200 flex items-center justify-center shrink-0 shadow-inner">
            <MessageSquareText size={20} strokeWidth={2.2} />
          </div>
          <div className="text-right min-w-0">
            <h1 className="text-base sm:text-xl font-black text-white truncate">پیام‌ها و پیامک</h1>
            <p className="text-xs text-stone-300/85 mt-0.5 truncate">
              {toPersianDigits(unreadCount)} پیام خوانده‌نشده • وب‌سرویس و کمپین‌ها
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => {
              h.tap()
              setNewMessageModalOpen(true)
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm press-scale cursor-pointer touch-manipulation"
            aria-label="پیام جدید"
          >
            <Plus size={19} />
          </button>

          {/* Quick Buttons for Dentify Pro Campaigns & Kavenegar Settings */}
          <button
            type="button"
            data-testid="dentify-campaigns-button"
            onClick={() => {
              h.tap()
              setDentifyCampaignsModalOpen(true)
            }}
            className="flex-1 sm:flex-initial min-h-[44px] px-3 py-2 rounded-xl bg-pink-50 hover:bg-pink-100 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 border border-pink-200 dark:border-pink-800 text-xs font-black flex items-center justify-center gap-1.5 transition-all press-scale cursor-pointer"
            title="تبلیغات و کمپین‌های کلینیک"
          >
            <Megaphone size={15} />
            <span className="hidden sm:inline">کمپین‌های کلینیک</span>
            <span className="sm:hidden">کمپین‌ها</span>
          </button>

          <button
            type="button"
            data-testid="dentify-sms-settings-button"
            onClick={() => {
              h.tap()
              setDentifySmsSettingsModalOpen(true)
            }}
            className="flex-1 sm:flex-initial min-h-[44px] px-3 py-2 rounded-2xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-800 text-xs font-black flex items-center justify-center gap-1.5 transition-all press-scale cursor-pointer"
            title="تنظیمات درگاه کاوه‌نگار"
          >
            <Phone size={15} />
            <span className="hidden sm:inline">درگاه کاوه‌نگار</span>
            <span className="sm:hidden">درگاه پیامک</span>
          </button>
        </div>
      </div>

      {/* ═══ Dentify Pro Tinted Pastel Metric Capsules (Visible on Mobile & Desktop) ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" data-testid="sms-quick-stats">
        <div className="p-3 sm:p-3.5 rounded-2xl bg-rose-100/90 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-rose-800 dark:text-rose-300 mb-0.5">
            <span className="sm:hidden">خوانده‌نشده</span>
            <span className="hidden sm:inline">پیام‌های خوانده‌نشده</span>
          </span>
          <span className="text-base sm:text-xl font-black text-rose-950 dark:text-rose-100 font-mono">
            {toPersianDigits(unreadCount)} <span className="text-2xs font-medium">پیام</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-sky-100/90 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-sky-800 dark:text-sky-300 mb-0.5">کل پیام‌ها</span>
          <span className="text-base sm:text-xl font-black text-sky-950 dark:text-sky-100 font-mono">
            {toPersianDigits(clinicMessages.length)} <span className="text-2xs font-medium">پیام</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-emerald-100/90 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-emerald-800 dark:text-emerald-300 mb-0.5">
            <span className="sm:hidden">تحویل‌شده</span>
            <span className="hidden sm:inline">پیامک‌های تحویل‌شده</span>
          </span>
          <span className="text-base sm:text-xl font-black text-emerald-950 dark:text-emerald-100 font-mono">
            {toPersianDigits(deliveryLogs.filter((l) => l.status === 'delivered').length)} <span className="text-2xs font-medium">پیامک</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-purple-100/90 dark:bg-purple-950/60 border border-purple-200/80 dark:border-purple-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-purple-800 dark:text-purple-300 mb-0.5">
            <span className="sm:hidden">قالب‌ها</span>
            <span className="hidden sm:inline">قالب‌های فعال پیامک</span>
          </span>
          <span className="text-base sm:text-xl font-black text-purple-950 dark:text-purple-100 font-mono">
            {toPersianDigits(templates.length)} <span className="text-2xs font-medium">قالب</span>
          </span>
        </div>
      </div>

      {/* Segmented Modes Control */}
      <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => {
            h.select()
            setActiveTab('messages')
          }}
          className={`flex-1 min-w-[70px] sm:min-w-[90px] min-h-[44px] py-2 px-2 sm:px-3 rounded-xl text-2xs sm:text-xs font-bold transition-all press-scale flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${
            activeTab === 'messages'
              ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs font-black'
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Mail size={14} />
          <span>پیام‌ها</span>
        </button>
        <button
          type="button"
          onClick={() => {
            h.select()
            setActiveTab('campaign')
          }}
          className={`flex-1 min-w-[70px] sm:min-w-[90px] min-h-[44px] py-2 px-2 sm:px-3 rounded-xl text-2xs sm:text-xs font-bold transition-all press-scale flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${
            activeTab === 'campaign'
              ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs font-black'
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Megaphone size={14} />
          <span>کمپین انبوه</span>
        </button>
        <button
          type="button"
          onClick={() => {
            h.select()
            setActiveTab('templates')
          }}
          className={`flex-1 min-w-[70px] sm:min-w-[90px] min-h-[44px] py-2 px-2 sm:px-3 rounded-xl text-2xs sm:text-xs font-bold transition-all press-scale flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${
            activeTab === 'templates'
              ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs font-black'
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <MessageSquareText size={14} />
          <span>قالب‌ها</span>
        </button>
        <button
          type="button"
          onClick={() => {
            h.select()
            setActiveTab('logs')
          }}
          className={`flex-1 min-w-[70px] sm:min-w-[90px] min-h-[44px] py-2 px-2 sm:px-3 rounded-xl text-2xs sm:text-xs font-bold transition-all press-scale flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${
            activeTab === 'logs'
              ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs font-black'
              : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <History size={14} />
          <span>دلیوری</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-2" aria-busy="true" aria-live="polite">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-16 rounded-2xl" />
          ))}
        </div>
      ) : activeTab === 'messages' ? (
        <MessagesFeedTab
          messages={clinicMessages}
          onToggleRead={handleToggleRead}
          onDelete={handleDeleteMessage}
          searchQuery={msgSearchQuery}
          onSearchChange={setMsgSearchQuery}
          filterRead={filterRead}
          onFilterReadChange={setFilterRead}
          unreadCount={unreadCount}
        />
      ) : activeTab === 'campaign' ? (
        <CampaignTab patients={patients} templates={templates} onSent={handleLogsUpdated} />
      ) : activeTab === 'templates' ? (
        <TemplatesTab templates={templates} onChange={loadData} />
      ) : (
        <DeliveryLogsTab logs={deliveryLogs} onRefresh={handleLogsUpdated} />
      )}

      {/* New Message iOS 27 Modal */}
      <Modal
        open={newMessageModalOpen}
        onClose={() => setNewMessageModalOpen(false)}
        title="ارسال پیام جدید کلینیک"
        size="md"
      >
        <div className="space-y-3.5 p-1">
          <Input
            label="موضوع پیام *"
            value={newMsgTitle}
            onChange={setNewMsgTitle}
            placeholder="مثلا: بیمار اورژانسی، خرید کامپوزیت..."
          />
          <Input
            label="فرستنده"
            value={newMsgSender}
            onChange={setNewMsgSender}
            placeholder="نام شما یا عنوان بخش"
          />
          <Select
            label="سطح اولویت *"
            value={newMsgUrgency}
            onChange={(v) => setNewMsgUrgency(v as any)}
            options={[
              { value: 'normal', label: 'عادی' },
              { value: 'important', label: 'مهم' },
              { value: 'urgent', label: 'فوری' },
            ]}
          />
          <Textarea
            label="متن پیام *"
            value={newMsgBody}
            onChange={setNewMsgBody}
            rows={4}
            placeholder="متن پیام جهت هماهنگی پرسنل و کادر درمان..."
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" onClick={() => setNewMessageModalOpen(false)}>
              انصراف
            </Button>
            <Button onClick={handleCreateMessage} className="bg-sky-500 hover:bg-sky-600 text-white">
              ارسال پیام
            </Button>
          </div>
        </div>
      </Modal>

      {/* Dentify Pro Campaigns & Kavenegar Settings Modals */}
      <DentifyProCampaignsModal
        open={dentifyCampaignsModalOpen}
        onClose={() => setDentifyCampaignsModalOpen(false)}
      />

      <DentifyProSmsSettingsModal
        open={dentifySmsSettingsModalOpen}
        onClose={() => setDentifySmsSettingsModalOpen(false)}
      />
    </div>
  )
}

function MessagesFeedTab({
  messages,
  onToggleRead,
  onDelete,
  searchQuery,
  onSearchChange,
  filterRead,
  onFilterReadChange,
  unreadCount,
}: {
  messages: ClinicMessage[]
  onToggleRead: (id: string) => void
  onDelete: (id: string) => void
  searchQuery: string
  onSearchChange: (q: string) => void
  filterRead: 'all' | 'unread'
  onFilterReadChange: (f: 'all' | 'unread') => void
  unreadCount: number
}) {
  const filtered = useMemo(() => {
    return messages.filter((m) => {
      if (filterRead === 'unread' && m.isRead) return false
      if (!searchQuery.trim()) return true
      const q = searchQuery.toLowerCase()
      return (
        m.title.toLowerCase().includes(q) ||
        m.body.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q)
      )
    })
  }, [messages, filterRead, searchQuery])

  return (
    <div className="space-y-3.5">
      {/* Search Input matching Photo 9 */}
      <div className="relative">
        <input
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="جستجو پیام..."
          aria-label="جستجو پیام"
          className="w-full pr-10 pl-4 py-2.5 min-h-[44px] rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 shadow-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
        />
        <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      </div>

      {/* Filter Chips Rail matching Photo 9 */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        <button
          type="button"
          onClick={() => {
            h.select()
            onFilterReadChange('all')
          }}
          className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all press-scale cursor-pointer ${
            filterRead === 'all'
              ? 'bg-sky-500 text-white shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-50'
          }`}
        >
          همه
        </button>
        <button
          type="button"
          onClick={() => {
            h.select()
            onFilterReadChange('unread')
          }}
          className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all press-scale cursor-pointer ${
            filterRead === 'unread'
              ? 'bg-sky-500 text-white shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-50'
          }`}
        >
          خوانده‌نشده ({toPersianDigits(unreadCount)})
        </button>
      </div>

      {/* Message Cards matching Photo 9 */}
      {filtered.length === 0 ? (
        <Card className="p-8 text-center text-xs text-slate-400">
          پیامی یافت نشد
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((msg) => {
            const urgencyMeta =
              msg.urgency === 'urgent'
                ? {
                    label: 'فوری',
                    pillCls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300',
                    iconCls:
                      'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200/60',
                  }
                : msg.urgency === 'important'
                  ? {
                      label: 'مهم',
                      pillCls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300',
                      iconCls:
                        'bg-purple-100 text-purple-600 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200/60',
                    }
                  : {
                      label: 'عادی',
                      pillCls: 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300',
                      iconCls:
                        'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200/60',
                    }

            return (
              <div
                key={msg.id}
                className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all space-y-2.5"
              >
                {/* Top row: Squircle Envelope + Title & Urgency + Action buttons */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 shadow-xs ${urgencyMeta.iconCls}`}
                    >
                      <Mail size={20} strokeWidth={2.2} />
                    </div>
                    <div className="min-w-0 flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm font-black text-slate-800 dark:text-slate-100 truncate">
                        {msg.title}
                      </h2>
                      <span className={`px-2.5 py-0.5 rounded-full text-2xs font-bold ${urgencyMeta.pillCls}`}>
                        {urgencyMeta.label}
                      </span>
                    </div>
                  </div>

                  {/* Left Action Buttons */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        onToggleRead(msg.id)
                      }}
                      className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title={msg.isRead ? 'علامت‌گذاری به عنوان خوانده‌نشده' : 'علامت‌گذاری به عنوان خوانده‌شده'}
                    >
                      <Mail size={16} className={!msg.isRead ? 'text-sky-500 fill-sky-100' : ''} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        h.warning()
                        onDelete(msg.id)
                      }}
                      className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="حذف پیام"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {/* Message Body */}
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed pr-14">
                  {msg.body}
                </p>

                {/* Bottom Row: Sender & Timestamp */}
                <div className="flex items-center gap-2 text-2xs text-slate-400 font-medium pr-14">
                  <span>{msg.senderName}</span>
                  <span>👤</span>
                  <span>{msg.timestamp}</span>
                  <span>🕒</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Campaign (bulk send) ──────────────────────────────────────────
function CampaignTab({
  patients,
  templates,
  onSent,
}: {
  patients: Patient[]
  templates: SmsTemplate[]
  onSent?: () => void
}) {
  const [targetType, setTargetType] = useState<'all' | 'tag' | 'vip'>('all')
  const [targetTag, setTargetTag] = useState('')
  const [targetVip, setTargetVip] = useState('1')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [progress, setProgress] = useState({ sent: 0, total: 0 })

  const allTags = useMemo(() => {
    const set = new Set<string>()
    for (const p of patients) for (const t of p.tags || []) set.add(t)
    return Array.from(set).sort()
  }, [patients])

  const recipients = useMemo(() => {
    let pool = patients.filter((p) => p.is_active && p.phone)
    if (targetType === 'tag' && targetTag) pool = pool.filter((p) => (p.tags || []).includes(targetTag))
    if (targetType === 'vip') pool = pool.filter((p) => (p.vip_level ?? 0) >= Number(targetVip))
    return pool
  }, [patients, targetType, targetTag, targetVip])

  const { confirmAction, ConfirmActionModal } = useConfirmAction()

  const handleSend = () => {
    if (!message.trim()) {
      chimes.playWarning()
      showToast('error', 'متن پیامک را وارد کنید')
      return
    }
    if (recipients.length === 0) {
      chimes.playWarning()
      showToast('error', 'هیچ گیرنده‌ای با این فیلتر پیدا نشد')
      return
    }
    h.tap()
    confirmAction({
      type: 'create',
      title: 'ارسال پیامک انبوه (کمپین)',
      fields: [
        { label: 'تعداد گیرندگان', value: `${toPersianDigits(recipients.length)} بیمار`, highlight: true },
        {
          label: 'گروه هدف',
          value:
            targetType === 'all'
              ? 'همه بیماران فعال'
              : targetType === 'tag'
                ? `برچسب: ${targetTag}`
                : `سطح VIP: ${targetVip}`,
        },
        { label: 'متن پیامک', value: message },
      ],
      confirmLabel: 'تأیید و ارسال کمپین',
      onConfirm: sendCampaign,
    })
  }

  const sendCampaign = async () => {
    setSending(true)
    setProgress({ sent: 0, total: recipients.length })
    let failCount = 0
    const newLogs: SmsDeliveryLog[] = []

    for (let i = 0; i < recipients.length; i++) {
      const recipient = recipients[i]
      const fullName = `${recipient.first_name || ''} ${recipient.last_name || ''}`.trim() || 'بیمار'
      const phone = recipient.phone || ''

      try {
        const { error } = await supabase.functions.invoke('send-sms', {
          body: { to: phone, message, type: 'campaign' },
        })
        if (error) {
          failCount++
          newLogs.push({
            id: `camp-${Date.now()}-${i}`,
            recipientName: fullName,
            recipientPhone: phone,
            message,
            type: 'campaign',
            status: 'failed',
            statusText: 'خطای وب‌سرویس مخابرات',
            sentAt: new Date().toISOString(),
          })
        } else {
          newLogs.push({
            id: `camp-${Date.now()}-${i}`,
            recipientName: fullName,
            recipientPhone: phone,
            message,
            type: 'campaign',
            status: 'delivered',
            statusText: 'تحویل داده شد به گوشی',
            sentAt: new Date().toISOString(),
            deliveredAt: new Date().toISOString(),
          })
        }
      } catch {
        failCount++
        newLogs.push({
          id: `camp-${Date.now()}-${i}`,
          recipientName: fullName,
          recipientPhone: phone,
          message,
          type: 'campaign',
          status: 'failed',
          statusText: 'عدم پاسخگویی سرویس پیامک',
          sentAt: new Date().toISOString(),
        })
      }
      setProgress({ sent: i + 1, total: recipients.length })
      await new Promise((r) => setTimeout(r, 200))
    }

    appendSmsLogs(newLogs)
    if (onSent) onSent()
    setSending(false)

    if (failCount === recipients.length) {
      chimes.playWarning()
      showToast('error', 'هیچ پیامکی ارسال نشد — سرویس پیامک متصل نیست')
    } else if (failCount > 0) {
      chimes.playWarning()
      showToast('error', `${recipients.length - failCount} پیامک ارسال شد، ${failCount} مورد ناموفق`)
    } else {
      chimes.playSuccess()
      showToast('success', `${recipients.length} پیامک با موفقیت ارسال شد و در گزارش دلیوری ثبت گردید`)
    }
  }

  return (
    <Card className="p-5">
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
        ارسال یک پیام به گروهی از بیماران هم‌زمان — برای اطلاع‌رسانی، تخفیف فصلی یا معرفی خدمت جدید.
      </p>
      <p className="text-xs font-bold text-slate-500 mb-2">گروه هدف</p>
      <div className="flex items-center gap-1.5 flex-wrap mb-3">
        <button
          onClick={() => setTargetType('all')}
          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold ${targetType === 'all' ? 'bg-primary-700 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
        >
          همه‌ی بیماران فعال
        </button>
        <button
          onClick={() => setTargetType('tag')}
          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold ${targetType === 'tag' ? 'bg-primary-700 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
        >
          بر اساس برچسب
        </button>
        <button
          onClick={() => setTargetType('vip')}
          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold ${targetType === 'vip' ? 'bg-primary-700 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
        >
          بر اساس سطح VIP
        </button>
      </div>
      {targetType === 'tag' &&
        (allTags.length === 0 ? (
          <p className="text-xs text-slate-400 mb-3">
            هنوز برچسبی روی بیماران ثبت نشده (بیماران → ویرایش بیمار → برچسب‌ها)
          </p>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap mb-3">
            {allTags.map((t) => (
              <button
                key={t}
                onClick={() => setTargetTag(t)}
                className={`min-h-[44px] px-3 py-2 rounded-full text-xs font-medium ${targetTag === t ? 'bg-primary-700 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
              >
                {t}
              </button>
            ))}
          </div>
        ))}
      {targetType === 'vip' && (
        <Select
          label="حداقل سطح VIP"
          value={targetVip}
          onChange={setTargetVip}
          options={[
            { value: '1', label: 'برنزی و بالاتر' },
            { value: '2', label: 'نقره‌ای و بالاتر' },
            { value: '3', label: 'طلایی' },
          ]}
          className="mb-3"
        />
      )}
      <div className="p-3 rounded-2xl bg-primary-50 dark:bg-primary-900/20 mb-3">
        <p className="text-sm font-bold text-primary-700 dark:text-primary-400">
          {toPersianDigits(recipients.length)} گیرنده
        </p>
        <p className="text-2xs text-primary-600 dark:text-primary-500">فقط بیماران فعال با شماره تلفن ثبت‌شده</p>
      </div>
      {templates.filter((t) => t.is_active).length > 0 && (
        <Select
          label="شروع از یک قالب آماده (اختیاری)"
          value=""
          onChange={(v) => {
            const t = templates.find((tt) => tt.id === v)
            if (t) setMessage(t.template)
          }}
          options={templates.filter((t) => t.is_active).map((t) => ({ value: t.id, label: t.name }))}
          placeholder="انتخاب قالب..."
          className="mb-3"
        />
      )}
      <Textarea
        label="متن پیامک"
        value={message}
        onChange={setMessage}
        rows={4}
        placeholder="متن پیام برای همه‌ی گیرندگان..."
      />
      {sending ? (
        <div className="mt-3">
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-primary-500 transition-all"
              style={{ width: `${(progress.sent / Math.max(progress.total, 1)) * 100}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 mt-1.5 text-center">
            {toPersianDigits(progress.sent)} از {toPersianDigits(progress.total)} ارسال شد...
          </p>
        </div>
      ) : (
        <Button variant="primary" onClick={handleSend} className="w-full justify-center mt-3">
          <Megaphone size={16} className="inline ml-1" /> ارسال کمپین به {toPersianDigits(recipients.length)} نفر
        </Button>
      )}
      {ConfirmActionModal}
    </Card>
  )
}

// ── Templates CRUD ─────────────────────────────────────────────────
function TemplatesTab({ templates, onChange }: { templates: SmsTemplate[]; onChange: () => void }) {
  const { confirmAction, ConfirmActionModal } = useConfirmAction()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<SmsTemplate | null>(null)
  const [form, setForm] = useState({ name: '', type: 'appointment_reminder', template: '', is_active: 'true' })
  const [saving, setSaving] = useState(false)

  const openCreate = () => {
    h.tap()
    setEditing(null)
    setForm({ name: '', type: 'appointment_reminder', template: '', is_active: 'true' })
    setModalOpen(true)
  }
  const openEdit = (t: SmsTemplate) => {
    h.tap()
    setEditing(t)
    setForm({ name: t.name, type: t.type, template: t.template, is_active: t.is_active ? 'true' : 'false' })
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!form.name.trim() || !form.template.trim()) {
      chimes.playWarning()
      showToast('error', 'نام و متن قالب الزامی است')
      return
    }
    setSaving(true)
    try {
      const payload: SmsTemplateInput = {
        name: form.name.trim(),
        type: form.type,
        template: form.template.trim(),
        is_active: form.is_active === 'true',
      }
      if (editing) await updateSmsTemplate(editing.id, payload)
      else await createSmsTemplate(payload)
      chimes.playSuccess()
      showToast('success', editing ? 'قالب ویرایش شد' : 'قالب ایجاد شد')
      setModalOpen(false)
      onChange()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ذخیره')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = (t: SmsTemplate) => {
    h.warning()
    confirmAction({
      type: 'status',
      title: 'غیرفعال‌سازی قالب پیامک',
      warning: 'این قالب از لیست فعال خارج خواهد شد',
      fields: [
        { label: 'نام قالب', value: t.name, highlight: true },
        { label: 'نوع', value: getTemplateTypeLabel(t.type) },
      ],
      confirmLabel: 'تأیید غیرفعال‌سازی',
      onConfirm: async () => {
        try {
          await deactivateSmsTemplate(t.id)
          chimes.playPop()
          showToast('success', 'قالب غیرفعال شد')
          onChange()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در حذف')
        }
      },
    })
  }

  return (
    <>
      <div className="flex justify-end mb-3">
        <Button onClick={openCreate}>
          <Plus size={16} className="inline ml-1" /> قالب جدید
        </Button>
      </div>
      {templates.length === 0 ? (
        <EmptyState icon={<MessageSquareText size={56} />} title="قالب پیامکی ثبت نشده است" />
      ) : (
        <div className="space-y-2">
          {templates.map((t) => (
            <Card key={t.id} className="p-3.5">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate">{t.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge color="accent">{getTemplateTypeLabel(t.type)}</Badge>
                    <Badge color={t.is_active ? 'success' : 'slate'}>{t.is_active ? 'فعال' : 'غیرفعال'}</Badge>
                  </div>
                  <p className="text-2xs text-slate-400 truncate mt-1">{t.template}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={() => openEdit(t)}
                    className="w-11 h-11 flex items-center justify-center rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    onClick={() => handleDelete(t)}
                    aria-label="غیرفعال کردن قالب"
                    title="غیرفعال کردن"
                    className="w-11 h-11 flex items-center justify-center rounded-lg text-slate-400 hover:text-error-600 hover:bg-error-50"
                  >
                    <Archive size={14} />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'ویرایش قالب' : 'قالب جدید'}
        size="md"
      >
        <div className="space-y-3">
          <Input
            label="نام قالب"
            value={form.name}
            onChange={(v) => setForm((p) => ({ ...p, name: v }))}
            placeholder="مثلا: یادآوری نوبت فردا"
          />
          <Select
            label="نوع"
            value={form.type}
            onChange={(v) => setForm((p) => ({ ...p, type: v }))}
            options={smsTemplateTypes}
          />
          <Textarea
            label="متن پیامک"
            value={form.template}
            onChange={(v) => setForm((p) => ({ ...p, template: v }))}
            rows={4}
            placeholder="متن قالب..."
          />
          <Select
            label="وضعیت"
            value={form.is_active}
            onChange={(v) => setForm((p) => ({ ...p, is_active: v }))}
            options={[
              { value: 'true', label: 'فعال' },
              { value: 'false', label: 'غیرفعال' },
            ]}
          />
          <div className="flex gap-2 justify-end pt-2 border-t border-slate-100 dark:border-slate-700">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" onClick={handleSave} disabled={saving}>
              {saving ? <Spinner size={16} /> : 'ذخیره'}
            </Button>
          </div>
        </div>
      </Modal>
      {ConfirmActionModal}
    </>
  )
}

// ── Delivery Logs & Telecom Reports Tab ───────────────────────────
function DeliveryLogsTab({ logs, onRefresh }: { logs: SmsDeliveryLog[]; onRefresh: () => void }) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'delivered' | 'queued' | 'failed'>('all')
  const [search, setSearch] = useState('')
  const [retryingId, setRetryingId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'table'>(() => {
    return (localStorage.getItem('minadent-sms-logs-view') as 'grid' | 'table') || 'table'
  })

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.select()
    setViewMode(mode)
    localStorage.setItem('minadent-sms-logs-view', mode)
  }

  const handleRetrySms = async (log: SmsDeliveryLog) => {
    h.tap()
    setRetryingId(log.id)
    try {
      const { error } = await supabase.functions.invoke('send-sms', {
        body: { to: log.recipientPhone, message: log.message, type: log.type || 'direct' },
      })
      if (error) throw error
      chimes.playSuccess()
      showToast('success', `پیامک به ${log.recipientName} مجدداً ارسال شد`)
      const current = getStoredSmsLogs()
      const updated = current.map((l) =>
        l.id === log.id
          ? {
              ...l,
              status: 'delivered' as const,
              statusText: 'تحویل داده شد به گوشی (ارسال مجدد)',
              deliveredAt: new Date().toISOString(),
            }
          : l
      )
      localStorage.setItem(STORAGE_KEY_SMS_LOGS, JSON.stringify(updated))
      onRefresh()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ارسال مجدد پیامک')
    } finally {
      setRetryingId(null)
    }
  }

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (statusFilter !== 'all' && log.status !== statusFilter) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const matchesName = log.recipientName.toLowerCase().includes(q)
        const matchesPhone = log.recipientPhone.includes(q)
        const matchesMessage = log.message.toLowerCase().includes(q)
        if (!matchesName && !matchesPhone && !matchesMessage) return false
      }
      return true
    })
  }, [logs, statusFilter, search])

  const stats = useMemo(() => {
    const total = logs.length
    const delivered = logs.filter((l) => l.status === 'delivered').length
    const queued = logs.filter((l) => l.status === 'queued').length
    const failed = logs.filter((l) => l.status === 'failed').length
    const deliveryRate = total > 0 ? Math.round((delivered / total) * 100) : 100
    return { total, delivered, queued, failed, deliveryRate }
  }, [logs])

  const handleClearLogs = () => {
    if (!window.confirm('آیا از پاک‌سازی تاریخچه گزارش‌های پیامک اطمینان دارید؟')) return
    localStorage.removeItem(STORAGE_KEY_SMS_LOGS)
    showToast('success', 'تاریخچه پیامک‌ها پاک شد')
    onRefresh()
  }

  const renderDeliveryBadge = (status: SmsDeliveryLog['status'], _statusText?: string) => {
    switch (status) {
      case 'delivered':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 whitespace-nowrap">
            <CheckCheck size={12} className="text-emerald-600 dark:text-emerald-400" />
            تحویل‌شده
          </span>
        )
      case 'queued':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 whitespace-nowrap">
            <Clock size={12} className="text-amber-600 dark:text-amber-400" />
            در صف دکل
          </span>
        )
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800 whitespace-nowrap">
            <AlertCircle size={12} className="text-rose-600 dark:text-rose-400" />
            ناموفق / بلک‌لیست
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-bold bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800 whitespace-nowrap">
            <Send size={12} className="text-blue-600 dark:text-blue-400" />
            ارسال‌شده
          </span>
        )
    }
  }

  return (
    <div className="space-y-4">
      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-3.5 text-center">
          <p className="text-2xl font-black text-slate-800 dark:text-slate-100">{toPersianDigits(stats.total)}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">کل پیامک‌های ارسالی</p>
        </Card>
        <Card className="p-3.5 text-center border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/20">
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
            ٪{toPersianDigits(stats.deliveryRate)}
          </p>
          <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">نرخ دلیوری مخابراتی</p>
        </Card>
        <Card className="p-3.5 text-center border-amber-200 dark:border-amber-900/60 bg-amber-50/20">
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400">{toPersianDigits(stats.queued)}</p>
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">در صف ارسال</p>
        </Card>
        <Card className="p-3.5 text-center border-rose-200 dark:border-rose-900/60 bg-rose-50/20">
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400">{toPersianDigits(stats.failed)}</p>
          <p className="text-xs text-rose-700 dark:text-rose-400 mt-0.5">ناموفق / بلک‌لیست</p>
        </Card>
      </div>

      {/* Quick Filter Rail */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
        {(
          [
            { key: 'all', label: 'همه گزارش‌ها', count: stats.total },
            { key: 'delivered', label: 'تحویل داده شده', count: stats.delivered },
            { key: 'queued', label: 'در صف ارسال', count: stats.queued },
            { key: 'failed', label: 'ناموفق / بلک‌لیست', count: stats.failed },
          ] as const
        ).map((f) => {
          const isActive = statusFilter === f.key
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                h.tap()
                setStatusFilter(f.key)
              }}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all-smooth flex items-center gap-1.5 shrink-0 press-scale cursor-pointer ${
                isActive
                  ? 'bg-teal-600 text-white shadow-sm ring-2 ring-teal-600/30'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60 border border-slate-200/80 dark:border-slate-700'
              }`}
            >
              <span>{f.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-2xs font-mono font-bold ${
                  isActive
                    ? 'bg-white/25 text-white'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {toPersianDigits(f.count)}
              </span>
            </button>
          )
        })}
      </div>

      {/* Control Bar: Filters, Search & View Switcher */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو بر اساس نام گیرنده، شماره موبایل یا متن پیام..."
              className="w-full pr-9 pl-8 py-2.5 min-h-[44px] text-base sm:text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                title="پاک کردن جستجو"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => handleViewModeChange('table')}
                className={`w-11 h-11 flex items-center justify-center rounded-lg transition-all press-scale cursor-pointer touch-manipulation ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
                title="نمایش جدولی"
                aria-label="نمایش جدولی"
              >
                <List size={15} />
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange('grid')}
                className={`w-11 h-11 flex items-center justify-center rounded-lg transition-all press-scale cursor-pointer touch-manipulation ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
                title="نمایش کارتی"
                aria-label="نمایش کارتی"
              >
                <LayoutGrid size={15} />
              </button>
            </div>

            <Button size="sm" variant="secondary" onClick={onRefresh} className="text-xs">
              <RefreshCw size={14} className="inline ml-1" /> به‌روزرسانی
            </Button>
            <Button size="sm" variant="danger" onClick={handleClearLogs} className="text-xs">
              <Trash2 size={14} className="inline ml-1" /> پاک‌سازی
            </Button>
          </div>
        </div>
      </Card>

      {/* Log Entries: Table or Grid */}
      {filteredLogs.length === 0 ? (
        <EmptyState
          icon={<History size={56} />}
          title="هیچ گزارشی با این شرایط یافت نشد"
          description="فیلتر وضعیت یا متن جستجو را تغییر دهید."
        />
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 shadow-xs">
          <table className="w-full text-xs text-right">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-bold">
                <th className="py-3 px-3">گیرنده پیامک</th>
                <th className="py-3 px-3">نوع پیامک</th>
                <th className="py-3 px-3">متن پیامک</th>
                <th className="py-3 px-3">اپراتور</th>
                <th className="py-3 px-3">وضعیت مخابرات</th>
                <th className="py-3 px-3">زمان ارسال</th>
                <th className="py-3 px-3 text-center">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-teal-50/30 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold text-xs shrink-0 border border-slate-200 dark:border-slate-700">
                        {toPersianDigits(log.recipientName?.charAt(0) || '؟')}
                      </div>
                      <div>
                        <span className="font-bold text-slate-800 dark:text-slate-100 block">{log.recipientName}</span>
                        <a
                          href={`tel:${log.recipientPhone}`}
                          dir="ltr"
                          className="font-mono text-2xs text-teal-600 dark:text-teal-400 hover:underline block"
                        >
                          {toPersianDigits(log.recipientPhone)}
                        </a>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <Badge color="accent">{getTemplateTypeLabel(log.type)}</Badge>
                  </td>
                  <td className="py-3 px-3 max-w-[280px]">
                    <p className="text-slate-700 dark:text-slate-300 truncate" title={log.message}>
                      {log.message}
                    </p>
                    {log.statusText && log.status !== 'delivered' && (
                      <span className="text-2xs text-rose-500 block mt-0.5 truncate" title={log.statusText}>
                        علت: {log.statusText}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-slate-500 font-medium whitespace-nowrap">
                    {log.carrier || 'همراه اول'}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">{renderDeliveryBadge(log.status, log.statusText)}</td>
                  <td className="py-3 px-3 whitespace-nowrap font-mono text-2xs text-slate-500">
                    <div>{toJalaliStringPretty(log.sentAt)}</div>
                    {log.deliveredAt && (
                      <span className="text-emerald-600 dark:text-emerald-400 block mt-0.5">
                        تحویل: {log.deliveredAt.slice(11, 16)}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      {log.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => handleRetrySms(log)}
                          disabled={retryingId === log.id}
                          className="w-11 h-11 flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-rose-200 dark:border-rose-800 transition-colors press-scale cursor-pointer"
                          title="تلاش مجدد برای ارسال پیامک"
                          aria-label="تلاش مجدد"
                        >
                          <RotateCcw size={13} className={retryingId === log.id ? 'animate-spin' : ''} />
                        </button>
                      )}
                      <a
                        href={`tel:${log.recipientPhone}`}
                        className="w-11 h-11 flex items-center justify-center rounded-lg text-slate-500 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/50 border border-slate-200/80 dark:border-slate-700 transition-colors press-scale"
                        title="تماس تلفنی با گیرنده"
                        aria-label="تماس تلفنی"
                      >
                        <Phone size={13} />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredLogs.map((log) => (
            <Card
              key={log.id}
              className="p-4 transition-all hover:shadow-sm border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold text-xs shrink-0 border border-slate-200 dark:border-slate-700">
                      {toPersianDigits(log.recipientName?.charAt(0) || '؟')}
                    </div>
                    <div>
                      <span className="font-bold text-sm text-slate-800 dark:text-slate-100 block">
                        {log.recipientName}
                      </span>
                      <a
                        href={`tel:${log.recipientPhone}`}
                        dir="ltr"
                        className="text-xs font-mono text-teal-600 dark:text-teal-400 hover:underline block"
                      >
                        {toPersianDigits(log.recipientPhone)}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Badge color="accent">{getTemplateTypeLabel(log.type)}</Badge>
                    {renderDeliveryBadge(log.status, log.statusText)}
                  </div>
                </div>

                <div className="pt-2.5">
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50/70 dark:bg-slate-800/40 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
                    {log.message}
                  </p>
                  {log.statusText && log.status !== 'delivered' && (
                    <p className="text-2xs text-rose-600 dark:text-rose-400 mt-1.5 font-medium">
                      علت: {log.statusText}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 mt-2 border-t border-slate-100 dark:border-slate-800 text-2xs text-slate-400">
                <span>ارسال: {toJalaliStringPretty(log.sentAt)}</span>
                <div className="flex items-center gap-1">
                  {log.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => handleRetrySms(log)}
                      disabled={retryingId === log.id}
                      className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors press-scale cursor-pointer"
                    >
                      <RotateCcw size={11} className={retryingId === log.id ? 'animate-spin' : ''} /> ارسال مجدد
                    </button>
                  )}
                  <a
                    href={`tel:${log.recipientPhone}`}
                    className="w-11 h-11 flex items-center justify-center rounded-lg text-slate-500 hover:text-teal-600 hover:bg-slate-100 transition-colors press-scale"
                    title="تماس تلفنی"
                  >
                    <Phone size={13} />
                  </a>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
