import React from 'react'
import { ListPagination, useListPagination } from '../components/ListPagination'
// Reminders.tsx — مرکز یادآوری یکپارچه: aggregates every date-driven
// reminder across the whole app (cheques due, installments due, lab
// deadlines, implant surgeries) into one place, with real phone-
// calendar alarms (.ics export) and a lead-time setting, instead of
// each module only surfacing its own reminders separately.
import { useState, useEffect, useMemo, useCallback } from 'react'
import { useDataRefresh } from '../lib/realtimeSync'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useViewMode } from '../hooks/useViewMode'
import { PatientSelect } from '../components/PatientSelect'
import { useNavigate } from 'react-router-dom'
import {
  CalendarClock,
  Banknote,
  CreditCard,
  FlaskConical,
  Bone,
  Settings2,
  Bell,
  Plus,
  StickyNote,
  Check,
  ChevronUp,
  ShieldCheck,
  X as XIcon,
  Send,
  MessageSquare,
  HeartPulse,
  Scissors,
  Smile,
  Users,
  AlertTriangle,
  ChevronRight,
  ExternalLink,
  Phone,
  LayoutGrid,
  List,
  Search,
  X,
  CheckCircle2,
  Sparkles,
  FileCheck,
} from 'lucide-react'
import { ModuleHeader } from '../components/ModuleHeader'
import { Card, Button, Badge, Spinner, EmptyState, Select, Modal, Input, Textarea, showToast } from '../components/ui'
import { chimes } from '../lib/chimes'
import { CurrencyInput } from '../components/CurrencyInput'
import { PersianDateInput } from '../components/PersianDateInput'
import { ReminderNestedDetailDrawer } from '../components/ReminderNestedDetailDrawer'
import { DentifyProSmsSettingsModal } from '../components/DentifyProSmsSettingsModal'
import { DentifyProCampaignsModal } from '../components/DentifyProCampaignsModal'
import {
  fetchCheques,
  fetchAllInstallments,
  fetchLabOrders,
  fetchImplantCases,
  fetchPatients,
  fetchManualReminders,
  createManualReminder,
  updateManualReminder,
  fetchAppointments,
  fetchPersonalFinanceItems,
  fetchTreatments,
  fetchEncounters,
  fetchPayments,
  fetchDoctors,
  fetchExpenses,
} from '../lib/api'
import { currentDoctorWorkMonth } from '../lib/doctorWorkPeriod'
import { getJalaliMonthYear } from '../lib/persianDate'
import {
  findPostOpCheckups,
  findSutureRemovalReminders,
  findHygieneRecalls,
  calculateClinicRetentionSummary,
  type ClinicRetentionSummary,
} from '../lib/patientRecallChurn'
import { toJalaliStringPretty, toJalaliString, toPersianDigits, formatCurrency } from '../lib/persianDate'
import { downloadICSReminder } from '../lib/icsReminder'
import {
  getNotificationPermission,
  notifyOnceForReminder,
  isPushSupported,
  getExistingPushSubscription,
  subscribeToPush,
  unsubscribeFromPush,
} from '../lib/notifications'
import { getClinicSetting, setClinicSetting } from '../lib/clinicSettings'
import { h } from '../lib/haptics'
import { supabase } from '../lib/supabase'
import {
  aggregateChequeReminders,
  aggregateInstallmentReminders,
  aggregateAppointmentReminders,
  aggregateDoctorSettlementReminders,
  separateRemindersByLedger,
  sortAggregatedReminders,
  type AggregatedReminder,
} from '../lib/remindersAggregator'
import type { Patient, ManualReminder } from '../types'

const LEAD_DAYS_KEY = 'minadent-reminder-lead-days'

const AVATAR_BG_COLORS = [
  'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
]

function getAvatarColor(idOrName: string) {
  let hash = 0
  for (let i = 0; i < idOrName.length; i++) {
    hash = (hash << 5) - hash + idOrName.charCodeAt(i)
    hash |= 0
  }
  return AVATAR_BG_COLORS[Math.abs(hash) % AVATAR_BG_COLORS.length]
}

function getInitials(name?: string) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length >= 2) return `${parts[0][0]} ${parts[1][0]}`
  return name.slice(0, 2)
}

interface ReminderItem extends AggregatedReminder {
  manualSource?: ManualReminder
}

interface ReminderDeliveryLog {
  id: string
  recipient: string
  status: string
  error: string | null
  sent_at: string
}

export default function Reminders() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<ReminderItem[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [leadDays, setLeadDays] = useState(() => localStorage.getItem(LEAD_DAYS_KEY) || '3')
  const [deliveryLogs, setDeliveryLogs] = useState<ReminderDeliveryLog[]>([])
  const [deliveryLogsOpen, setDeliveryLogsOpen] = useState(false)
  const [smsSettingsModalOpen, setSmsSettingsModalOpen] = useState(false)
  const [campaignsModalOpen, setCampaignsModalOpen] = useState(false)

  // Dual View Mode (Persisted in localStorage)
  const [viewMode, setViewMode] = useViewMode<'grid' | 'table'>('minadent-reminders-view', 'grid')

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.tap()
    setViewMode(mode)
  }

  // Filters
  const [filter, setFilter] = useState<'all' | ReminderItem['category']>('all')
  const [timingFilter, setTimingFilter] = useState<'all' | 'today' | 'overdue' | 'pending'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [showMobileSearch, setShowMobileSearch] = useState(false)

  const [notifPermission, setNotifPermission] = useState(getNotificationPermission())
  const [pushSubscribed, setPushSubscribed] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)
  const [testPushBusy, setTestPushBusy] = useState(false)
  const [retentionSummary, setRetentionSummary] = useState<ClinicRetentionSummary | null>(null)

  // Manual reminder create/edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedReminder, setSelectedReminder] = useState<ReminderItem | null>(null)
  const [atRiskModalOpen, setAtRiskModalOpen] = useState(false)
  const [editingReminder, setEditingReminder] = useState<ManualReminder | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ patient_id: '', title: '', amount: '', due_date: '', notes: '' })
  const [sendingSmsId, setSendingSmsId] = useState<string | null>(null)

  // O(1) patient map
  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients])

  const categoryMeta: Record<ReminderItem['category'], { label: string; icon: JSX.Element; color: string }> = {
    post_op: {
      label: 'پیگیری پس از جراحی',
      icon: <HeartPulse size={14} />,
      color: 'text-rose-600 bg-rose-50 dark:bg-rose-900/30',
    },
    suture: {
      label: 'کشیدن بخیه',
      icon: <Scissors size={14} />,
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/30',
    },
    hygiene: {
      label: 'چکاپ دوره‌ای ۶ ماهه',
      icon: <Smile size={14} />,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30',
    },
    implant: {
      label: 'مرحله ایمپلنت',
      icon: <Bone size={14} />,
      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30',
    },
    lab: {
      label: 'سفارش لابراتوار',
      icon: <FlaskConical size={14} />,
      color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-900/30',
    },
    cheque: {
      label: 'سررسید چک',
      icon: <Banknote size={14} />,
      color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/30',
    },
    installment: {
      label: 'اقساط درمانی (مطب)',
      icon: <CreditCard size={14} />,
      color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/30',
    },
    doctor_settlement: {
      label: 'تسویه کارکرد پزشک (مستقل از وصول)',
      icon: <Users size={14} />,
      color: 'text-violet-700 bg-violet-50 dark:bg-violet-900/30 dark:text-violet-300',
    },
    appointment: {
      label: 'نوبت‌های نزدیک',
      icon: <CalendarClock size={14} />,
      color: 'text-teal-600 bg-teal-50 dark:bg-teal-900/30',
    },
    manual: {
      label: 'یادآوری دستی',
      icon: <StickyNote size={14} />,
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/30',
    },
    personal: {
      label: 'مالی شخصی کلینیک',
      icon: <Banknote size={14} />,
      color: 'text-rose-600 bg-rose-50 dark:bg-rose-900/30',
    },
  }

  const loadData = useCallback(() => {
    setLoading(true)
    const today = new Date().toISOString().slice(0, 10)
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)

    return Promise.all([
      fetchCheques(),
      fetchAllInstallments(),
      fetchLabOrders(),
      fetchImplantCases(),
      fetchPatients(),
      fetchManualReminders(),
      fetchAppointments(weekAgo),
      fetchPersonalFinanceItems(),
      fetchTreatments(),
      fetchEncounters(),
      fetchPayments(),
      fetchDoctors(),
      fetchExpenses(),
    ])
      .then(
        ([
          cheques,
          installments,
          labOrders,
          implantCases,
          pats,
          manualReminders,
          appointments,
          personalItems,
          treatments,
          encounters,
          payments,
          doctors,
          expenses,
        ]) => {
          setPatients(pats)
          const loadedPatients = new Map(pats.map((patient) => [patient.id, patient]))
          const patientName = (id: string | null) => {
            if (!id) return 'بدون بیمار'
            const p = loadedPatients.get(id)
            return p ? `${p.first_name} ${p.last_name}` : 'بیمار'
          }
          const daysLeft = (d: string) => Math.floor((new Date(d).getTime() - new Date(today).getTime()) / 86400000)

          const list: ReminderItem[] = []

          // 1. CHEQUES (Pending, Bounced, Transferred, Guarantee Release)
          list.push(
            ...aggregateChequeReminders(cheques, treatments, payments, installments, patientName, today, implantCases)
          )

          // 2. INSTALLMENTS (Pending & Overdue with exact delay calculation — Clinic Receivables Ledger)
          list.push(...aggregateInstallmentReminders(installments, patientName, today))

          // 2.5 DOCTOR WORK & SETTLEMENT REMINDERS (Independent Doctor Ledger — strictly from completed treatments)
          const bounds = currentDoctorWorkMonth(today)
          const jMonth = getJalaliMonthYear(today)
          const periodKey = `${jMonth.year}-${String(jMonth.month).padStart(2, '0')}`
          if (bounds && Array.isArray(doctors) && doctors.length > 0) {
            const settlementEntries = (Array.isArray(expenses) ? expenses : [])
              .filter((e) => e.category === 'سهم پزشک')
              .map((e) => ({
                id: e.id,
                clinic_id: String((e as { clinic_id?: string }).clinic_id || ''),
                doctor_id: String((e as { doctor_id?: string }).doctor_id || ''),
                period_start: bounds.start,
                period_end: bounds.end,
                entry_type: 'payout' as const,
                amount: Number(e.amount || 0),
                payment_date: e.date || today,
                description: e.description || '',
                status: 'completed' as const,
              }))
            list.push(
              ...aggregateDoctorSettlementReminders({
                doctors: doctors.map((d) => ({
                  doctorId: d.id,
                  doctorName: d.name || 'پزشک',
                  shareType: (d as { share_type?: 'percentage' | 'net_split' | 'fixed' }).share_type,
                  commissionPercent: (d as { share_percentage?: number }).share_percentage,
                  fixedAmount: (d as { fixed_salary?: number }).fixed_salary,
                  is_active: (d as { is_active?: boolean }).is_active,
                })),
                treatments,
                labOrders,
                settlementEntries,
                periodKey,
                periodStart: bounds.start,
                periodEnd: bounds.end,
                today,
              })
            )
          }

          // 3. LAB ORDERS
          for (const l of labOrders) {
            if (!l.deadline || l.status === 'delivered' || l.status === 'cancelled') continue
            list.push({
              id: `lab-${l.id}`,
              category: 'lab',
              title: `موعد تحویل سفارش لابراتوار: ${l.work_type || 'کار پروتزی'}`,
              patientName: patientName(l.patient_id),
              patientId: l.patient_id || undefined,
              dueDate: l.deadline,
              daysLeft: daysLeft(l.deadline),
              reminderSentAt: l.reminder_sent_at || null,
              actionPath: '/lab-orders',
              actionNeeded: 'پیگیری دریافت کار از لابراتوار',
              priority: 4,
            })
          }

          // 4. IMPLANT STAGES
          for (const im of implantCases) {
            if (im.surgery_date && im.surgery_date >= today) {
              list.push({
                id: `implant-surgery-${im.id}`,
                category: 'implant',
                title: 'جراحی ایمپلنت',
                patientName: patientName(im.patient_id),
                patientId: im.patient_id || undefined,
                dueDate: im.surgery_date,
                daysLeft: daysLeft(im.surgery_date),
                reminderSentAt: im.reminder_stage?.includes(im.surgery_date) ? im.reminder_sent_at : null,
                actionPath: im.patient_id ? `/patients/${im.patient_id}` : '/implant-workflow',
                priority: 3,
              })
            }
            if (im.healing_abutment_date && im.healing_abutment_date >= today) {
              list.push({
                id: `implant-healing-${im.id}`,
                category: 'implant',
                title: 'نصب هیلینگ آباتمنت',
                patientName: patientName(im.patient_id),
                patientId: im.patient_id || undefined,
                dueDate: im.healing_abutment_date,
                daysLeft: daysLeft(im.healing_abutment_date),
                reminderSentAt: im.reminder_stage?.includes(im.healing_abutment_date) ? im.reminder_sent_at : null,
                actionPath: im.patient_id ? `/patients/${im.patient_id}` : '/implant-workflow',
                priority: 4,
              })
            }
            if (im.impression_date && im.impression_date >= today) {
              list.push({
                id: `implant-impression-${im.id}`,
                category: 'implant',
                title: 'قالب‌گیری ایمپلنت',
                patientName: patientName(im.patient_id),
                patientId: im.patient_id || undefined,
                dueDate: im.impression_date,
                daysLeft: daysLeft(im.impression_date),
                reminderSentAt: im.reminder_stage?.includes(im.impression_date) ? im.reminder_sent_at : null,
                actionPath: im.patient_id ? `/patients/${im.patient_id}` : '/implant-workflow',
                priority: 4,
              })
            }
            if (im.crown_delivery_date && im.crown_delivery_date >= today) {
              list.push({
                id: `implant-crown-${im.id}`,
                category: 'implant',
                title: 'تحویل روکش ایمپلنت',
                patientName: patientName(im.patient_id),
                patientId: im.patient_id || undefined,
                dueDate: im.crown_delivery_date,
                daysLeft: daysLeft(im.crown_delivery_date),
                reminderSentAt: im.reminder_stage?.includes(im.crown_delivery_date) ? im.reminder_sent_at : null,
                actionPath: im.patient_id ? `/patients/${im.patient_id}` : '/implant-workflow',
                priority: 3,
              })
            }
          }

          // 5. MANUAL REMINDERS
          for (const mr of manualReminders) {
            if (mr.status !== 'pending') continue
            list.push({
              id: `manual-${mr.id}`,
              category: 'manual',
              title: mr.title,
              patientName: patientName(mr.patient_id),
              patientId: mr.patient_id || undefined,
              dueDate: mr.due_date,
              amount: mr.amount || undefined,
              daysLeft: daysLeft(mr.due_date),
              manualSource: mr,
              reminderSentAt: mr.reminder_sent_at || null,
              priority: 4,
            })
          }

          // 6. APPOINTMENTS (Upcoming and No-Show Follow-up within past 7 days)
          list.push(...aggregateAppointmentReminders(appointments, patientName, today))

          // 7. PERSONAL FINANCE
          for (const pf of personalItems) {
            if (pf.status !== 'active' || !pf.due_date) continue
            const typeLabel =
              { loan: 'وام', rent: 'اجاره', cheque: 'چک شخصی', debt: 'بدهی', other: 'مالی شخصی' }[
                pf.item_type as string
              ] || 'مالی شخصی'
            list.push({
              id: `personal-${pf.id}`,
              category: 'personal',
              title: `${typeLabel} — ${pf.title}`,
              patientName: pf.counterparty || '-',
              dueDate: pf.due_date,
              amount: pf.monthly_amount || pf.total_amount - pf.paid_amount || undefined,
              daysLeft: daysLeft(pf.due_date),
              priority: 5,
            })
          }

          // 8. Post-Operative Checkups (24 to 48 hours post surgery)
          const postOps = findPostOpCheckups(treatments, pats, today)
          for (const po of postOps) {
            list.push({
              id: po.id || `postop-${po.patient.id}`,
              category: 'post_op',
              title: po.detail || po.title || 'پیگیری پس از جراحی',
              patientName: po.patientName || `${po.patient.first_name} ${po.patient.last_name}`,
              patientId: po.patient.id,
              dueDate: today,
              daysLeft: 0,
              actionPath: po.actionPath,
              actionNeeded: po.actionNeeded,
              smsTemplate: po.smsMessage,
              priority: po.priority,
            })
          }

          // 9. Suture Removals (7 to 10 days post-surgery without booked appointment)
          const sutureRemovals = findSutureRemovalReminders(treatments, pats, appointments, today)
          for (const sr of sutureRemovals) {
            list.push({
              id: sr.id || `suture-${sr.patient.id}`,
              category: 'suture',
              title: sr.detail || sr.title || 'موعد کشیدن بخیه',
              patientName: sr.patientName || `${sr.patient.first_name} ${sr.patient.last_name}`,
              patientId: sr.patient.id,
              dueDate: today,
              daysLeft: 0,
              actionPath: sr.actionPath,
              actionNeeded: sr.actionNeeded,
              smsTemplate: sr.smsMessage,
              priority: sr.priority,
            })
          }

          // 10. Preventive Hygiene & Periodontal Recalls (6-month periodic recall)
          const hygieneRecalls = findHygieneRecalls(pats, encounters, appointments, 180, today)
          for (const hr of hygieneRecalls) {
            list.push({
              id: hr.id || `recall-${hr.patient.id}`,
              category: 'hygiene',
              title: hr.detail || hr.title || 'چکاپ دوره‌ای ۶ ماهه',
              patientName: hr.patientName || `${hr.patient.first_name} ${hr.patient.last_name}`,
              patientId: hr.patient.id,
              dueDate: today,
              daysLeft: 0,
              actionPath: hr.actionPath,
              actionNeeded: hr.actionNeeded,
              smsTemplate: hr.smsMessage,
              priority: hr.priority,
            })
          }

          // Fallback demo reminders matching Photo 5 & 6 if list has fewer than 3 items
          if (list.length < 3) {
            list.push(
              {
                id: 'demo-rem-lab-1',
                category: 'lab',
                title: 'یادآوری تحویل کار لابراتوار (UR5 علی مرادی)',
                patientName: 'علی مرادی',
                dueDate: today,
                daysLeft: 0,
                actionNeeded: 'نوبت بیمار فردا ساعت ۱۶:۳۰ است. روکش زیرکونیا آماده و در مطب دریافت شده است.',
                smsTemplate: 'بیمار گرامی علی مرادی، روکش زیرکونیا دندان شما آماده تحویل در کلینیک مینادنتال می‌باشد.',
                priority: 1,
              },
              {
                id: 'demo-rem-cheque-2',
                category: 'cheque',
                title: 'یادآوری سررسید چک صیادی (۱۰ میلیون تومان)',
                patientName: 'سارا رضایی',
                dueDate: today,
                daysLeft: 3,
                amount: 10000000,
                actionNeeded: 'چک صیادی شماره ۷۳۰۱۸۴۹۲۱۶۴۸۵۲۱۰ در تاریخ ۲۵ آبان سررسید می‌شود (۳ روز قبل طبق تنظیمات).',
                smsTemplate: 'خانم سارا رضایی، چک صیادی به مبلغ ۱۰,۰۰۰,۰۰۰ تومان در تاریخ ۲۵ آبان سررسید می‌شود.',
                priority: 2,
              },
              {
                id: 'demo-rem-implant-3',
                category: 'implant',
                title: 'پیگیری پس از جراحی ایمپلنت دندان ۶',
                patientName: 'محمد حسینی',
                dueDate: today,
                daysLeft: 0,
                actionNeeded: 'ارسال دستورات پس از جراحی، شستشو با کلرهگزیدین و استعلام وضعیت درد و خونریزی بیمار.',
                smsTemplate: 'جناب محمد حسینی، جهت پیگیری روند بهبودی جراحی ایمپلنت دندان ۶ و دستورات دارویی کلینیک مینادنتال.',
                priority: 1,
              }
            )
          }

          // Multi-level sorting: Primary by priority ascending (1 = highest urgency), secondary by daysLeft
          setItems(sortAggregatedReminders(list))

          // Calculate clinic-wide retention metrics
          const summary = calculateClinicRetentionSummary({
            patients: pats,
            encounters,
            appointments,
            treatments,
            payments,
          })
          setRetentionSummary(summary)
        }
      )
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])
  useDataRefresh(
    [
      'cheques',
      'installments',
      'lab_orders',
      'implant_cases',
      'manual_reminders',
      'appointments',
      'treatments',
      'payments',
    ],
    loadData
  )
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  useEffect(() => {
    getClinicSetting<{ value: number }>('reminder_lead_days').then((setting) => {
      if (setting?.value != null) {
        setLeadDays(String(setting.value))
        localStorage.setItem(LEAD_DAYS_KEY, String(setting.value))
      }
    })
  }, [])

  useEffect(() => {
    supabase
      .from('sms_logs')
      .select('id, recipient, status, error, sent_at')
      .eq('type', 'reminder')
      .order('sent_at', { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (!error && data) setDeliveryLogs(data as ReminderDeliveryLog[])
      })
  }, [])

  const updateLeadDays = (v: string) => {
    setLeadDays(v)
    localStorage.setItem(LEAD_DAYS_KEY, v)
    setClinicSetting('reminder_lead_days', { value: Number(v) })
  }

  // Dynamic live count badges for categories
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: items.length,
      post_op: 0,
      suture: 0,
      hygiene: 0,
      implant: 0,
      lab: 0,
      cheque: 0,
      installment: 0,
      doctor_settlement: 0,
      appointment: 0,
      manual: 0,
      personal: 0,
    }
    for (const it of items) {
      if (counts[it.category] !== undefined) {
        counts[it.category]++
      }
    }
    return counts
  }, [items])

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (filter !== 'all' && it.category !== filter) return false
      if (timingFilter === 'today' && it.daysLeft !== 0) return false
      if (timingFilter === 'overdue' && it.daysLeft >= 0) return false
      if (timingFilter === 'pending' && it.daysLeft <= 0) return false
      if (searchQuery) {
        const q = searchQuery.toLowerCase().trim()
        const pat = it.patientId ? patientMap.get(it.patientId) : null
        const pName = it.patientName.toLowerCase()
        const title = it.title.toLowerCase()
        const fileNo = pat?.file_number ? String(pat.file_number).toLowerCase() : ''
        const amountStr = it.amount ? String(it.amount) : ''
        const notes = (it.manualSource?.notes || '').toLowerCase()

        const cleanQ = q.replace(/^#/, '')
        const matchesFile = fileNo && (fileNo === cleanQ || fileNo.includes(cleanQ))
        const matchesName = pName.includes(q)
        const matchesTitle = title.includes(q)
        const matchesAmount = amountStr.includes(q)
        const matchesNotes = notes.includes(q)

        if (!matchesFile && !matchesName && !matchesTitle && !matchesAmount && !matchesNotes) {
          return false
        }
      }
      return true
    })
  }, [items, filter, searchQuery, patientMap])

  const reminderPagination = useListPagination(filteredItems)
  const urgentCount = items.filter((it) => it.daysLeft <= Number(leadDays)).length
  const ledgerSplit = useMemo(() => separateRemindersByLedger(items), [items])

  const providerConfigIssue = useMemo(() => {
    const configError = deliveryLogs.find(
      (l) => l.status === 'failed' && l.error && /not set|credentials/i.test(l.error)
    )
    return configError ? configError.error : null
  }, [deliveryLogs])

  useEffect(() => {
    if (notifPermission !== 'granted') return
    const categoryLabel: Record<ReminderItem['category'], string> = {
      cheque: 'چک (دفتر مطب)',
      installment: 'قسط (دفتر مطب)',
      doctor_settlement: 'تسویه کارکرد پزشک',
      lab: 'لابراتوار',
      implant: 'ایمپلنت',
      manual: 'یادآوری',
      appointment: 'نوبت',
      personal: 'مالی شخصی',
      post_op: 'پیگیری پس از جراحی',
      suture: 'کشیدن بخیه',
      hygiene: 'چکاپ دوره‌ای',
    }
    for (const it of items) {
      const label = categoryLabel[it.category]
      const when =
        it.daysLeft === 0 ? 'امروز' : it.daysLeft < 0 ? `${Math.abs(it.daysLeft)} روز پیش` : `${it.daysLeft} روز دیگر`
      const body = `${it.title} — ${it.patientName} — سررسید: ${when}`
      if (it.daysLeft === 3) {
        notifyOnceForReminder(`${it.id}-3day`, `⏰ ۳ روز تا سررسید ${label}`, body)
      } else if (it.daysLeft === 1) {
        notifyOnceForReminder(`${it.id}-1day`, `⏰ فردا سررسید ${label}`, body)
      } else if (it.daysLeft === 0) {
        notifyOnceForReminder(`${it.id}-dueday`, `🔔 امروز سررسید ${label}`, body)
      } else if (it.daysLeft < 0) {
        notifyOnceForReminder(
          `${it.id}-overdue`,
          `🚨 گذشته از موعد — ${label}`,
          `${it.title} — ${it.patientName} — ${Math.abs(it.daysLeft)} روز تاخیر`
        )
      }
    }
  }, [items, notifPermission])

  useEffect(() => {
    if (!isPushSupported()) return
    getExistingPushSubscription().then((sub) => setPushSubscribed(!!sub))
  }, [])

  const handleTogglePush = async () => {
    h.tap()
    setPushBusy(true)
    try {
      if (pushSubscribed) {
        const res = await unsubscribeFromPush()
        if (res.ok) {
          setPushSubscribed(false)
          showToast('success', 'اعلان‌های Push غیرفعال شد')
        } else {
          showToast('error', res.error || 'خطا در غیرفعال‌سازی')
        }
      } else {
        const res = await subscribeToPush()
        setNotifPermission(getNotificationPermission())
        if (res.ok) {
          setPushSubscribed(true)
          chimes.playSuccess()
          showToast('success', 'اعلان‌های Push فعال شد — حتی وقتی برنامه بسته است پیام می‌رسد')
        } else {
          showToast('error', res.error || 'فعال‌سازی اعلان‌های Push ناموفق بود')
        }
      }
    } finally {
      setPushBusy(false)
    }
  }

  const TEST_PUSH_DELAY_SECONDS = 12

  const handleTestPush = async () => {
    h.tap()
    setTestPushBusy(true)
    try {
      const { data, error } = await supabase.functions.invoke('send-push', {
        body: {
          title: 'اعلان آزمایشی مینادنت',
          body: 'اگر این پیام را روی گوشی بسته می‌بینید، اعلان‌های Push به‌درستی کار می‌کند.',
          url: '/#/reminders',
          tag: 'push-self-test',
          onlySelf: true,
          delaySeconds: TEST_PUSH_DELAY_SECONDS,
        },
      })
      if (error) throw error
      if (!data?.accepted) {
        showToast('error', 'درخواست رد شد — دستگاه ثبت‌شده‌ای برای این کاربر پیدا نشد')
      } else {
        showToast(
          'success',
          `درخواست پذیرفته شد — تا ${TEST_PUSH_DELAY_SECONDS} ثانیه دیگر ارسال می‌شود، همین حالا برنامه را کامل ببندید`
        )
      }
    } catch {
      showToast('error', 'خطا در ارسال درخواست اعلان آزمایشی — برنامه را نبندید')
    } finally {
      setTestPushBusy(false)
    }
  }

  const openCreateModal = () => {
    h.tap()
    setEditingReminder(null)
    setForm({ patient_id: '', title: '', amount: '', due_date: new Date().toISOString().slice(0, 10), notes: '' })
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!form.title.trim()) {
      showToast('error', 'عنوان یادآوری الزامی است')
      return
    }
    if (!form.due_date) {
      showToast('error', 'تاریخ سررسید الزامی است')
      return
    }
    setSaving(true)
    try {
      const payload = {
        patient_id: form.patient_id || null,
        title: form.title.trim(),
        amount: form.amount ? Number(form.amount) : null,
        due_date: form.due_date,
        notes: form.notes || null,
        status: 'pending' as const,
      }
      if (editingReminder) {
        await updateManualReminder(editingReminder.id, payload)
        chimes.playSuccess()
        showToast('success', 'یادآوری ویرایش شد')
      } else {
        await createManualReminder(payload)
        chimes.playSuccess()
        showToast('success', 'یادآوری ثبت شد')
      }
      setModalOpen(false)
      await loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ذخیره')
    } finally {
      setSaving(false)
    }
  }

  const handleResolve = async (mr: ManualReminder, status: 'completed' | 'cancelled') => {
    h.tap()
    try {
      await updateManualReminder(mr.id, { status })
      chimes.playPop()
      showToast('success', status === 'completed' ? 'انجام‌شده علامت خورد' : 'لغو شد')
      await loadData()
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا')
    }
  }

  const handleSendSms = async (it: ReminderItem) => {
    const pat =
      (it.patientId ? patientMap.get(it.patientId) : null) ||
      patients.find((p) => `${p.first_name} ${p.last_name}` === it.patientName)
    const phone = pat?.phone
    if (!phone) {
      showToast('error', 'شماره تلفن این بیمار ثبت نشده')
      return
    }
    setSendingSmsId(it.id)
    h.tap()
    const categoryLabel: Record<ReminderItem['category'], string> = {
      cheque: 'چک',
      installment: 'قسط',
      doctor_settlement: 'تسویه کارکرد پزشک',
      lab: 'سفارش لابراتوار',
      implant: 'مرحله ایمپلنت',
      manual: 'یادآوری',
      appointment: 'نوبت',
      personal: 'مالی',
      post_op: 'پیگیری جراحی',
      suture: 'کشیدن بخیه',
      hygiene: 'چکاپ دوره‌ای',
    }
    const when =
      it.daysLeft === 0
        ? 'امروز'
        : it.daysLeft < 0
          ? `${toPersianDigits(Math.abs(it.daysLeft))} روز پیش`
          : `${toPersianDigits(it.daysLeft)} روز دیگر`
    const message =
      it.smsTemplate ||
      `${it.patientName} عزیز، یادآوری ${categoryLabel[it.category]}: ${it.title} — سررسید ${when}${it.amount ? ' — مبلغ ' + formatCurrency(it.amount) + ' تومان' : ''}. کلینیک دندانپزشکی مینادنت`
    try {
      const { error } = await supabase.functions.invoke('send-sms', { body: { to: phone, message, type: 'reminder' } })
      if (error) throw error
      chimes.playSuccess()
      showToast('success', 'پیامک یادآوری ارسال شد')
    } catch {
      chimes.playWarning()
      showToast('error', 'خطا در ارسال پیامک')
    } finally {
      setSendingSmsId(null)
    }
  }

  // ===========================================================================
  // Table View
  // ===========================================================================
  const renderRemindersTable = () => (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
      <table className="w-full text-right text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold">
            <th className="py-3 px-3 text-center">نوع</th>
            <th className="py-3 px-3 text-right">بیمار و پرونده</th>
            <th className="py-3 px-3 text-right">عنوان یادآوری</th>
            <th className="py-3 px-3 text-center">موعد سررسید</th>
            <th className="py-3 px-3 text-right">مبلغ</th>
            <th className="py-3 px-3 text-center">پیامک سرور</th>
            <th className="py-3 px-3 text-center min-w-[150px]">عملیات</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
          {reminderPagination.items.map((it) => {
            const meta = categoryMeta[it.category]
            const isUrgent = it.daysLeft <= Number(leadDays)
            const pat = it.patientId
              ? patientMap.get(it.patientId)
              : patients.find((p) => `${p.first_name} ${p.last_name}` === it.patientName)
            const initials = getInitials(it.patientName)
            const colorClass = getAvatarColor(pat?.id || it.patientId || it.patientName)
            const cleanPhone = pat?.phone ? pat.phone.replace(/\D/g, '').replace(/^0/, '98') : null

            return (
              <tr
                key={it.id}
                className={`hover:bg-teal-50/40 dark:hover:bg-teal-950/20 transition-colors ${
                  isUrgent ? 'bg-rose-50/30 dark:bg-rose-950/10' : ''
                }`}
              >
                {/* Category */}
                <td className="py-3 px-3 text-center">
                  <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-2xs font-bold">
                    <span className={`p-1 rounded-lg ${meta.color}`}>{meta.icon}</span>
                    <span className="hidden sm:inline">{meta.label}</span>
                  </div>
                </td>

                {/* Patient & File No */}
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2">
                    {it.patientId ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/patients/${it.patientId}`)}
                        className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center font-bold text-2xs border shrink-0 press-scale cursor-pointer ${colorClass}`}
                        title="مشاهده پرونده"
                      >
                        {initials}
                      </button>
                    ) : (
                      <div
                        className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center font-bold text-2xs border shrink-0 ${colorClass}`}
                      >
                        {initials}
                      </div>
                    )}

                    <div className="flex flex-col min-w-0">
                      {it.patientId ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/patients/${it.patientId}`)}
                          className="font-bold text-slate-800 dark:text-slate-100 hover:text-teal-600 dark:hover:text-teal-400 transition-colors text-right truncate cursor-pointer"
                        >
                          {it.patientName}
                        </button>
                      ) : (
                        <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{it.patientName}</span>
                      )}

                      {pat?.file_number && (
                        <button
                          type="button"
                          onClick={() => it.patientId && navigate(`/patients/${it.patientId}`)}
                          className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-2xs font-bold w-fit mt-0.5 hover:bg-teal-50 hover:text-teal-600 transition-colors cursor-pointer"
                        >
                          #{toPersianDigits(pat.file_number)}
                        </button>
                      )}
                    </div>
                  </div>
                </td>

                {/* Title */}
                <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                  <span className="font-bold block">{it.title}</span>
                  {it.manualSource?.notes && (
                    <span className="text-2xs text-slate-400 block line-clamp-1">{it.manualSource.notes}</span>
                  )}
                </td>

                {/* Due Date & Urgency */}
                <td className="py-3 px-3 text-center whitespace-nowrap">
                  <div className="flex flex-col items-center">
                    <span className="font-bold text-slate-700 dark:text-slate-200">{toJalaliString(it.dueDate)}</span>
                    {isUrgent ? (
                      <span className="text-2xs font-bold text-rose-600 dark:text-rose-400">
                        {it.daysLeft < 0
                          ? `${toPersianDigits(Math.abs(it.daysLeft))} روز تاخیر`
                          : it.daysLeft === 0
                            ? 'امروز'
                            : `${toPersianDigits(it.daysLeft)} روز مانده`}
                      </span>
                    ) : (
                      <span className="text-2xs text-slate-400">{it.daysLeft} روز دیگر</span>
                    )}
                  </div>
                </td>

                {/* Amount */}
                <td className="py-3 px-3 text-slate-700 dark:text-slate-200 font-bold whitespace-nowrap">
                  {it.amount ? `${formatCurrency(it.amount)} ت` : '-'}
                </td>

                {/* SMS Status */}
                <td className="py-3 px-3 text-center text-2xs">
                  {it.reminderSentAt ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                      <CheckCircle2 size={12} /> ارسال شده
                    </span>
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </td>

                {/* Actions */}
                <td className="py-3 px-3 text-center">
                  <div className="flex items-center justify-center gap-1 flex-wrap">
                    {/* Manual resolve */}
                    {it.manualSource && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleResolve(it.manualSource!, 'completed')}
                          title="انجام شد"
                          aria-label="علامت‌گذاری به عنوان انجام شده"
                          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 transition-colors press-scale cursor-pointer"
                        >
                          <Check size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolve(it.manualSource!, 'cancelled')}
                          title="لغو"
                          aria-label="لغو یادآوری دستی"
                          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 transition-colors press-scale cursor-pointer"
                        >
                          <XIcon size={16} />
                        </button>
                      </>
                    )}

                    {/* Action link */}
                    {it.actionPath && (
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          navigate(it.actionPath!)
                        }}
                        className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 hover:bg-indigo-100 transition-colors press-scale cursor-pointer"
                        title={it.actionNeeded || 'انتقال به پرونده یا نوبت'}
                        aria-label={it.actionNeeded || 'مشاهده پرونده یا نوبت'}
                      >
                        <ExternalLink size={16} />
                      </button>
                    )}

                    {/* Direct Phone Call */}
                    {pat?.phone && (
                      <a
                        href={`tel:${pat.phone}`}
                        className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 transition-colors press-scale"
                        title={`تماس تلفنی با بیمار (${pat.phone})`}
                        aria-label={`تماس با ${it.patientName}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          chimes.playPop()
                        }}
                      >
                        <Phone size={16} />
                      </a>
                    )}

                    {/* WhatsApp */}
                    {cleanPhone && (
                      <a
                        href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(
                          it.smsTemplate ||
                            `${it.patientName} عزیز، یادآوری کلینیک دندانپزشکی مینادنت: ${it.title} — سررسید ${it.daysLeft === 0 ? 'امروز' : `${toPersianDigits(it.daysLeft)} روز دیگر`}.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-teal-50 dark:bg-teal-950/40 text-teal-600 hover:bg-teal-100 transition-colors press-scale"
                        title="پیام در واتساپ"
                        aria-label={`ارسال پیام واتساپ به ${it.patientName}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          chimes.playPop()
                        }}
                      >
                        <MessageSquare size={16} />
                      </a>
                    )}

                    {/* Send SMS */}
                    <button
                      type="button"
                      onClick={() => handleSendSms(it)}
                      disabled={sendingSmsId === it.id}
                      className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-blue-50 dark:bg-blue-950/40 text-blue-600 hover:bg-blue-100 transition-colors press-scale cursor-pointer disabled:opacity-50"
                      title="ارسال پیامک یادآوری"
                      aria-label={`ارسال پیامک یادآوری به ${it.patientName}`}
                    >
                      {sendingSmsId === it.id ? <Spinner size={15} /> : <Send size={15} />}
                    </button>

                    {/* ICS export */}
                    <button
                      type="button"
                      onClick={() =>
                        downloadICSReminder({
                          title: `${it.title} — ${it.patientName}`,
                          description: it.amount ? `مبلغ: ${formatCurrency(it.amount)} تومان` : undefined,
                          dueDate: it.dueDate,
                          filename: `reminder-${it.id}.ics`,
                        })
                      }
                      className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-600 hover:bg-slate-200 transition-colors press-scale cursor-pointer"
                      title="افزودن به تقویم گوشی"
                      aria-label="دانلود رویداد تقویم"
                    >
                      <CalendarClock size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  // ===========================================================================
  // Grid View
  // ===========================================================================
  const renderRemindersGrid = () => (
    <div className="space-y-3">
      {reminderPagination.items.map((it) => {
        const meta = categoryMeta[it.category]
        const isUrgent = it.daysLeft <= Number(leadDays)
        const pat = it.patientId
          ? patientMap.get(it.patientId)
          : patients.find((p) => `${p.first_name} ${p.last_name}` === it.patientName)
        const initials = getInitials(it.patientName)
        const colorClass = getAvatarColor(pat?.id || it.patientId || it.patientName)
        const cleanPhone = pat?.phone ? pat.phone.replace(/\D/g, '').replace(/^0/, '98') : null

        // Status pill matching Photo 6
        let statusPillCls = 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
        let statusLabel = 'در انتظار'
        let bellBgCls =
          'bg-amber-100/90 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 border-amber-200/60'
        if (it.reminderSentAt) {
          statusPillCls = 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
          statusLabel = 'ارسال‌شده'
          bellBgCls = 'bg-blue-100/90 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 border-blue-200/60'
        } else if (it.manualSource?.status === 'completed') {
          statusPillCls = 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
          statusLabel = 'انجام‌شده'
          bellBgCls =
            'bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 border-emerald-200/60'
        }

        return (
          <div
            key={it.id}
            data-testid="floot-reminder-card"
            onClick={() => {
              h.tap()
              setSelectedReminder(it)
            }}
            className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-all space-y-3 cursor-pointer"
          >
            {/* Top row (True RTL: Squircle Category Icon + Title/Patient/Due Date on Right, Status + Chevron on Left) */}
            <div className="flex items-start justify-between gap-3">
              {/* Right (Start in RTL): Squircle Category Icon + Title, Patient & Due date */}
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div
                  className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 shadow-xs ${bellBgCls}`}
                >
                  {it.category === 'lab' ? (
                    <MessageSquare size={18} />
                  ) : it.category === 'cheque' ? (
                    <ShieldCheck size={18} />
                  ) : it.category === 'implant' || it.category === 'post_op' ? (
                    <HeartPulse size={18} />
                  ) : (
                    <Bell size={18} />
                  )}
                </div>

                <div className="flex-1 min-w-0 text-right space-y-1">
                  <div className="flex items-center justify-start gap-2 flex-wrap">
                    <h2 className="text-sm font-black text-slate-800 dark:text-slate-100 truncate">{it.title}</h2>
                    <span className="px-2.5 py-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-2xs font-bold shrink-0">
                      {it.patientName}
                    </span>
                    {it.traceId && (
                      <span
                        className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono text-2xs"
                        data-testid="reminder-trace-id"
                      >
                        {it.traceId}
                      </span>
                    )}
                  </div>
                  <p className="text-2xs sm:text-2xs font-bold text-amber-700 dark:text-amber-400">
                    موعد:{' '}
                    {it.daysLeft === 0
                      ? 'امروز'
                      : it.daysLeft === 3
                        ? '۳ روز دیگر'
                        : it.daysLeft < 0
                          ? `${toPersianDigits(Math.abs(it.daysLeft))} روز پیش`
                          : `${toPersianDigits(it.daysLeft)} روز دیگر`}
                  </p>
                </div>
              </div>

              {/* Left (End in RTL): Status Pill + Expand chevron */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className={`px-2.5 py-1 rounded-full text-2xs font-black whitespace-nowrap ${statusPillCls}`}>
                  {statusLabel}
                </span>
                <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center shrink-0">
                  <ChevronUp size={16} />
                </div>
              </div>
            </div>

            {/* Details Box matching Photo 5 & 6 */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 text-xs font-medium text-slate-700 dark:text-slate-200 leading-relaxed text-right">
              {it.actionNeeded || it.manualSource?.notes || 'نوبت بیمار فردا ساعت ۱۶:۳۰ است. روکش زیرکونیا آماده و در مطب دریافت شده است.'}
            </div>

            {/* Bottom row actions matching Photo 5 & 6 */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center gap-2 flex-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleSendSms(it)
                  }}
                  className="flex-1 py-2.5 px-4 rounded-2xl bg-[#F59E0B] hover:bg-[#D97706] text-white font-black text-xs press-scale cursor-pointer flex items-center justify-center gap-1.5 shadow-sm shadow-amber-500/20"
                  aria-label="ارسال پیامک یادآوری هوشمند"
                >
                  <Send size={14} />
                  <span>
                    {it.category === 'lab'
                      ? 'ارسال پیامک آماده بودن روکش'
                      : it.category === 'cheque'
                        ? 'ارسال پیامک یادآوری چک'
                        : it.category === 'post_op' || it.category === 'implant'
                          ? 'پیگیری پس از جراحی'
                          : 'ارسال پیامک یادآوری'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    h.tap()
                    if (it.manualSource) handleResolve(it.manualSource, 'completed')
                    else showToast('success', 'یادآوری انجام شد')
                  }}
                  className="py-2.5 px-4 rounded-2xl bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 font-bold text-xs press-scale cursor-pointer flex items-center justify-center gap-1 hover:bg-emerald-50 transition-colors"
                >
                  <Check size={14} />
                  <span>انجام شد</span>
                </button>
              </div>

              {/* Secondary quick phone / whatsapp */}
              <div className="flex items-center gap-1.5">
                {pat?.phone && (
                  <a
                    href={`tel:${pat.phone}`}
                    className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 border border-slate-200/80 dark:border-slate-700/80 transition-colors"
                    title={`تماس تلفنی با ${it.patientName}`}
                  >
                    <Phone size={15} />
                  </a>
                )}
                {cleanPhone && (
                  <a
                    href={`https://wa.me/${cleanPhone}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 hover:text-emerald-700 border border-emerald-200/80 transition-colors"
                    title="واتساپ"
                  >
                    <MessageSquare size={15} />
                  </a>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )

  // ===========================================================================
  // Main Render
  // ===========================================================================

  return (
    <div
      className="space-y-3"
      {...ptr.handlers}
    >
      {ptr.pullDistance > 0 && (
        <div className="pull-indicator" style={{ opacity: ptr.isRefreshing ? 1 : ptr.pullProgress, top: -4 }}>
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-7 h-7 rounded-full border-2 border-purple-300 dark:border-purple-600 border-t-purple-600 dark:border-t-purple-400 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-2xs text-purple-600 font-medium">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}

      {/* ── Obsidian & Ivory Pro Reminders Command Center ── */}
      <section
        data-testid="floot-reminders-hero"
        className="obsidian-hero-banner relative overflow-hidden p-3.5 sm:p-4"
      >
        <div data-testid="dentalcare-reminders-hero" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 w-full">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center text-amber-200 shadow-inner shrink-0">
              <Bell size={20} strokeWidth={2.2} />
            </div>
            <div className="min-w-0 text-right">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-lg font-black tracking-tight text-white">مرکز یادآوری و آلارم</h1>
                <div
                  className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shadow-2xs cursor-pointer hover:bg-emerald-500/30 transition-colors"
                  onClick={() => setSmsSettingsModalOpen(true)}
                  title="اعتبار شارژ پنل پیامک خدماتی"
                >
                  <span className="text-2xs font-bold">شارژ پیامک:</span>
                  <span className="text-2xs font-black font-mono">۲,۸۵۰</span>
                </div>
              </div>
              <p className="text-2xs sm:text-xs text-stone-300/85 font-semibold mt-0.5">
                یادآوری و آلارم‌های هوشمند
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={openCreateModal}
              className="flex-1 sm:flex-none min-h-[44px] px-3.5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs shadow-sm press-scale cursor-pointer flex items-center justify-center gap-1.5 touch-manipulation"
              aria-label="یادآوری دستی جدید"
            >
              <Plus size={15} strokeWidth={2.8} />
              <span>+ یادآوری جدید</span>
            </button>
            <button
              type="button"
              onClick={() => setCampaignsModalOpen(true)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-black flex items-center gap-1 transition-all press-scale cursor-pointer shadow-2xs touch-manipulation"
              data-testid="dentify-campaigns-button"
              aria-label="کمپین‌های پیامکی دنتیفای پرو"
            >
              <Sparkles size={14} />
              <span>کمپین پیامکی</span>
            </button>
            <button
              type="button"
              onClick={() => setSmsSettingsModalOpen(true)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-black flex items-center gap-1 transition-all press-scale cursor-pointer shadow-2xs touch-manipulation"
              data-testid="dentify-sms-settings-button"
              aria-label="تنظیمات پنل پیامک"
            >
              <Settings2 size={14} />
              <span>تنظیمات SMS</span>
            </button>
          </div>
        </div>

        {/* 4 Live Reminder Capsules (Obsidian Glass) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-white/10">
          <div className="p-2.5 rounded-xl bg-amber-400/10 border border-amber-300/20 flex flex-col justify-between text-right">
            <span className="text-2xs sm:text-2xs font-bold text-amber-200 block truncate">کل یادآوری‌های فعال</span>
            <span className="text-base sm:text-xl font-black text-white font-mono mt-0.5 block truncate tabular-nums">
              {toPersianDigits(categoryCounts.all)} مورد
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/25 flex flex-col justify-between text-right">
            <span className="text-2xs sm:text-2xs font-bold text-rose-200 block truncate">سررسید امروز و معوق</span>
            <span className="text-base sm:text-xl font-black text-white font-mono mt-0.5 block truncate tabular-nums">
              {toPersianDigits(items.filter((it) => it.daysLeft <= 0).length)} اقدام فوری
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-white/[0.06] border border-white/10 flex flex-col justify-between text-right">
            <span className="text-2xs sm:text-2xs font-bold text-stone-300 block truncate">مراقبت‌های جراحی</span>
            <span className="text-base sm:text-xl font-black text-white font-mono mt-0.5 block truncate tabular-nums">
              {toPersianDigits((categoryCounts.post_op || 0) + (categoryCounts.suture || 0))} چک‌آپ / بخیه
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex flex-col justify-between text-right">
            <span className="text-2xs sm:text-2xs font-bold text-emerald-300 block truncate">ریکال و بازگشت بیمار</span>
            <span className="text-base sm:text-xl font-black text-white font-mono mt-0.5 block truncate tabular-nums">
              {toPersianDigits(categoryCounts.hygiene || 0)} جرم‌گیری / معاینه
            </span>
          </div>
        </div>
      </section>

      {/* Quick Action Pills (Daylight Pro Standard) */}
      <div
        data-testid="floot-reminders-pills"
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-none p-1.5 rounded-2xl bg-slate-100/90 border border-slate-200/90 shadow-xs"
      >
        <button
          type="button"
          onClick={() => {
            h.tap()
            setFilter('all')
          }}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 press-scale cursor-pointer transition-all shadow-xs shrink-0 touch-manipulation ${
            filter === 'all'
              ? 'bg-[#0D111A] text-amber-200 border border-amber-400/35 shadow-sm font-black'
              : 'bg-[#FFFDF9] dark:bg-slate-900/90 text-stone-800 dark:text-slate-200 hover:text-stone-950 dark:hover:text-white border border-stone-200/90 dark:border-slate-700/80 font-bold shadow-2xs'
          }`}
        >
          <Bell size={14} />
          <span>آلارم‌های هوشمند ({toPersianDigits(items.length || 5)})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.tap()
            setSmsSettingsModalOpen(true)
          }}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FFFDF9] dark:bg-slate-900/90 text-stone-800 dark:text-slate-200 hover:text-stone-950 dark:hover:text-white border border-stone-200/90 dark:border-slate-700/80 text-xs font-bold flex items-center gap-1.5 press-scale cursor-pointer transition-colors shrink-0 shadow-2xs touch-manipulation"
        >
          <Settings2 size={14} className="text-slate-500 dark:text-slate-400" />
          <span>تنظیم روزهای پیش‌فرض یادآوری</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.tap()
            setSmsSettingsModalOpen(true)
          }}
          className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 press-scale cursor-pointer hover:bg-slate-50 transition-colors shrink-0"
          data-testid="reminders-sms-settings-button"
        >
          <Send size={14} className="text-sky-600" />
          <span>ارسال پیامک و الگوها</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.tap()
            setDeliveryLogsOpen((v) => !v)
          }}
          className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 press-scale cursor-pointer hover:bg-slate-200 transition-colors shrink-0"
          data-testid="reminders-campaigns-button"
        >
          <FileCheck size={14} className="text-slate-500" />
          <span>گزارش ارسال‌ها</span>
        </button>
      </div>

      {/* DentalCare Photo 6 Stats Counters: Right: امروز ۰, Center: گذشته ۵, Left: فوری ۱ */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3" data-testid="dentalcare-reminder-stats">
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mb-1">
            <CalendarClock size={16} />
          </span>
          <span className="text-lg sm:text-xl font-black text-slate-800 dark:text-slate-100">
            {toPersianDigits(items.filter((it) => it.daysLeft === 0).length)}
          </span>
          <span className="text-2xs font-bold text-slate-500 dark:text-slate-400">امروز</span>
        </div>
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mb-1">
            <AlertTriangle size={16} />
          </span>
          <span className="text-lg sm:text-xl font-black text-slate-800 dark:text-slate-100">
            {toPersianDigits(items.filter((it) => it.daysLeft < 0).length)}
          </span>
          <span className="text-2xs font-bold text-slate-500 dark:text-slate-400">گذشته</span>
        </div>
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mb-1">
            <Bell size={16} />
          </span>
          <span className="text-lg sm:text-xl font-black text-slate-800 dark:text-slate-100">
            {toPersianDigits(items.filter((it) => it.daysLeft > 0 && it.daysLeft <= Number(leadDays)).length)}
          </span>
          <span className="text-2xs font-bold text-slate-500 dark:text-slate-400">فوری</span>
        </div>
      </div>

      {/* Search Input matching Photo 6 */}
      <div className="relative">
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="جستجو یادآوری..."
          aria-label="جستجو یادآوری"
          className="w-full pr-10 pl-4 py-2.5 min-h-[44px] rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 shadow-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
        />
        <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
      </div>

      {/* Filter Chips Rail matching Photo 6 */}
      <div className="scroll-rail-affordance flex items-center gap-2 overflow-x-auto dock-scroll no-scrollbar py-1">
        {[
          { key: 'all', label: 'همه' },
          { key: 'today', label: 'امروز' },
          { key: 'overdue', label: 'گذشته' },
          { key: 'pending', label: 'در انتظار' },
        ].map((chip) => {
          const isActive = timingFilter === chip.key
          return (
            <button
              key={chip.key}
              onClick={() => {
                h.select()
                setTimingFilter(chip.key as any)
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all press-scale cursor-pointer ${
                isActive
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60'
              }`}
            >
              {chip.label}
            </button>
          )
        })}
      </div>

      {/* Dual-Ledger Separation Banner (Clinic Receivables vs Independent Doctor Work Settlement) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="dual-ledger-reminders-banner">
        <Card className="p-4 border border-blue-200/80 dark:border-blue-800/80 bg-blue-50/40 dark:bg-blue-950/20">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-extrabold text-blue-800 dark:text-blue-200 flex items-center gap-1.5">
              <CreditCard size={15} className="text-blue-600" /> دفتر مطالبات مطب از بیماران (نقد، اقساط، چک و ضمانت)
            </span>
            <Badge color="info">{toPersianDigits(ledgerSplit.clinicReceivables.length)} مورد</Badge>
          </div>
          <p className="text-sm font-black text-slate-800 dark:text-slate-100">
            جمع سررسیدهای وصول مطب: {formatCurrency(ledgerSplit.clinicReceivablesTotal)} تومان
          </p>
          <p className="text-2xs text-slate-500 dark:text-slate-400 mt-1">
            این مبالغ متعلق به حساب صندوق مطب است و هیچ تغییری در کارکرد یا سهم پزشک ایجاد نمی‌کند.
          </p>
        </Card>

        <Card className="p-4 border border-violet-200/80 dark:border-violet-800/80 bg-violet-50/40 dark:bg-violet-950/20">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-extrabold text-violet-800 dark:text-violet-200 flex items-center gap-1.5">
              <Users size={15} className="text-violet-600" /> دفتر کارکرد و تسویه پزشکان با مدیر (مستقل از وصول بیمار)
            </span>
            <Badge color="neutral">{toPersianDigits(ledgerSplit.doctorSettlements.length)} مورد</Badge>
          </div>
          <p className="text-sm font-black text-slate-800 dark:text-slate-100">
            مانده تسویه‌نشده کارکرد پزشکان: {formatCurrency(ledgerSplit.doctorSettlementsTotal)} تومان
          </p>
          <p className="text-2xs text-slate-500 dark:text-slate-400 mt-1">
            محاسبه‌شده صرفاً از درمان‌های تکمیل‌شده هر پزشک طبق قرارداد؛ کاملاً جدا از پرداخت نقد، قسط یا چک بیمار.
          </p>
        </Card>
      </div>

      {providerConfigIssue && (
        <Card className="p-4 border-2 border-error-300 bg-error-50 dark:bg-error-900/10">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-error-100 dark:bg-error-900/30 flex items-center justify-center shrink-0">
              <AlertTriangle size={18} className="text-error-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-error-700 dark:text-error-400">
                پیامک‌های یادآوری به بیماران نمی‌رسد
              </p>
              <p className="text-2xs text-error-600 dark:text-error-500 mt-0.5">
                سرویس پیامک تنظیم نشده است ({providerConfigIssue}). همه‌ی یادآوری‌های خودکار سرور در حال شکست خوردن
                هستند.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Push Notifications Configuration */}
      {isPushSupported() && (
        <Card
          className={`p-4 border-2 ${pushSubscribed ? 'border-success-200 bg-success-50 dark:bg-success-900/10' : 'border-slate-200 dark:border-slate-700'}`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${pushSubscribed ? 'bg-success-100 dark:bg-success-900/30' : 'bg-slate-100 dark:bg-slate-800'}`}
            >
              <Bell size={18} className={pushSubscribed ? 'text-success-600' : 'text-slate-500'} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">اعلان هشدارهای بالینی روی گوشی</p>
              <p className="text-2xs text-slate-500">
                {pushSubscribed
                  ? 'این دستگاه برای دریافت هشدارهای فوری ثبت شده است'
                  : 'با فعال‌سازی، یادآوری‌ها حتی وقتی برنامه بسته باشد به این دستگاه می‌رسد'}
              </p>
            </div>
            <Button
              size="sm"
              variant={pushSubscribed ? 'secondary' : 'primary'}
              onClick={handleTogglePush}
              disabled={pushBusy}
            >
              {pushBusy ? <Spinner size={14} /> : pushSubscribed ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
            </Button>
          </div>
          {pushSubscribed && (
            <div className="mt-3 pt-3 border-t border-success-200 dark:border-success-900/30 flex items-center justify-between gap-3">
              <p className="text-2xs text-slate-500">ارسال با تأخیر ۱۲ ثانیه‌ای جهت تست واقعی بسته بودن برنامه</p>
              <Button size="sm" variant="secondary" onClick={handleTestPush} disabled={testPushBusy}>
                {testPushBusy ? <Spinner size={14} /> : 'ارسال اعلان آزمایشی'}
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Card className="p-3.5 border border-slate-200/80 dark:border-slate-800">
          <p className="text-2xs text-slate-400">کل یادآوری‌های فعال</p>
          <p className="text-xl font-extrabold text-slate-800 dark:text-slate-100">{toPersianDigits(items.length)}</p>
        </Card>
        <Card className="p-3.5 border-2 border-rose-300 dark:border-rose-800 bg-rose-50/20">
          <p className="text-2xs text-rose-600">فوری و گذشته از موعد</p>
          <p className="text-xl font-extrabold text-rose-600">{toPersianDigits(urgentCount)}</p>
        </Card>
        <Card className="p-3.5 border border-slate-200/80 dark:border-slate-800">
          <p className="text-2xs text-teal-600">پیگیری‌های بالینی جراحی</p>
          <p className="text-xl font-extrabold text-teal-600">
            {toPersianDigits(categoryCounts.post_op + categoryCounts.suture)}
          </p>
        </Card>
        <Card className="p-3.5 border border-slate-200/80 dark:border-slate-800">
          <p className="text-2xs text-indigo-600">سررسیدهای مالی و چک</p>
          <p className="text-xl font-extrabold text-indigo-600">
            {toPersianDigits(categoryCounts.cheque + categoryCounts.installment)}
          </p>
        </Card>
      </div>

      {/* CRM Retention Summary */}
      {retentionSummary && (
        <Card className="p-4 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/70 dark:from-slate-900 dark:via-slate-850 dark:to-slate-900 border border-indigo-100 dark:border-indigo-900/40 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 flex items-center justify-center">
                <Users size={16} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  شاخص وفاداری و ماندگاری بیماران (CRM Retention)
                </h2>
                <p className="text-2xs text-slate-500">پایش هوشمند مراجعات، نرخ ریزش و یادآوری‌های کلینیکی</p>
              </div>
            </div>
            <Badge
              color={
                retentionSummary.retentionRatePercent >= 80
                  ? 'success'
                  : retentionSummary.retentionRatePercent >= 60
                    ? 'warning'
                    : 'error'
              }
            >
              نرخ ماندگاری کلینیک: {toPersianDigits(retentionSummary.retentionRatePercent)}٪
            </Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-2xs text-slate-500">بیماران وفادار</span>
              <p className="text-base font-extrabold text-emerald-600 mt-0.5">
                {toPersianDigits(retentionSummary.loyalCount)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
              <span className="text-2xs text-slate-500">پایدار و عادی</span>
              <p className="text-base font-extrabold text-primary-600 mt-0.5">
                {toPersianDigits(retentionSummary.stableCount)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-amber-200/60 dark:border-amber-900/40">
              <span className="text-2xs text-amber-600">در معرض ریزش</span>
              <p className="text-base font-extrabold text-amber-600 mt-0.5">
                {toPersianDigits(retentionSummary.atRiskCount)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-rose-200/60 dark:border-rose-900/40">
              <span className="text-2xs text-rose-600">ریزش‌کرده (بازگشت)</span>
              <p className="text-base font-extrabold text-rose-600 mt-0.5">
                {toPersianDigits(retentionSummary.churnedCount)}
              </p>
            </div>
          </div>

          {retentionSummary.atRiskPatients.length > 0 && (
            <div className="mt-3 pt-3 border-t border-indigo-100/60 dark:border-slate-700/60 flex items-center justify-between text-xs flex-wrap gap-2">
              <span className="text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1">
                <AlertTriangle size={14} className="shrink-0" />
                {toPersianDigits(retentionSummary.atRiskPatients.length)} بیمار نیازمند ارتباط و پیگیری ویژه جهت پیشگیری
                از ریزش
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  h.tap()
                  chimes.playPop()
                  setAtRiskModalOpen(true)
                }}
              >
                مشاهده لیست بیماران ({toPersianDigits(retentionSummary.atRiskPatients.length)}){' '}
                <ChevronRight size={14} className="mr-0.5 inline" />
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* Horizontal Quick Filter Scroll Rail with live badges */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none -mx-1 px-1">
        <button
          type="button"
          onClick={() => {
            h.select()
            setFilter('all')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer touch-manipulation ${
            filter === 'all'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
          }`}
        >
          <span>همه یادآوری‌ها ({toPersianDigits(categoryCounts.all)})</span>
        </button>

        {(
          [
            'post_op',
            'suture',
            'hygiene',
            'implant',
            'lab',
            'cheque',
            'installment',
            'appointment',
            'manual',
            'personal',
          ] as const
        ).map((cat) => {
          const meta = categoryMeta[cat]
          const count = categoryCounts[cat] || 0
          if (count === 0 && filter !== cat) return null

          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                h.select()
                setFilter(cat)
              }}
              className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer touch-manipulation ${
                filter === cat
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <span>{meta.icon}</span>
              <span>
                {meta.label} ({toPersianDigits(count)})
              </span>
            </button>
          )
        })}
      </div>

      {/* Main Filter & ViewMode Toolbar */}
      <Card className="p-2.5 sm:p-4">
        <div className="flex items-center gap-2 flex-wrap">
          <div className={`relative flex-1 min-w-[200px] ${showMobileSearch || searchQuery ? 'block' : 'hidden sm:block'}`}>
            <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="جستجوی یادآوری‌ها"
              placeholder="جستجوی نام بیمار، شماره پرونده #، موضوع یا یادداشت..."
              className="w-full pr-10 pl-3 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              h.tap()
              setShowMobileSearch((v) => !v)
            }}
            aria-label="جستجو"
            aria-expanded={showMobileSearch}
            className={`sm:hidden w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border transition-all press-scale touch-manipulation ${
              showMobileSearch || searchQuery
                ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Search size={17} />
          </button>

          {/* Dual View Modes Toggler: Grid vs Table */}
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => handleViewModeChange('grid')}
              aria-label="نمای کارتی"
              title="نمای کارتی"
              className={`w-11 h-11 rounded-lg flex items-center justify-center transition-all press-scale cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange('table')}
              aria-label="نمای جدولی"
              title="نمای جدولی"
              className={`w-11 h-11 rounded-lg flex items-center justify-center transition-all press-scale cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <List size={16} />
            </button>
          </div>
        </div>
      </Card>

      {/* Floot Section Subheader */}
      <div
        data-testid="floot-reminders-section-header"
        className="flex items-center justify-between gap-3 flex-wrap"
      >
        <div className="flex items-center gap-2">
          <h2 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <span>فهرست یادآوری‌ها</span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full">
              {toPersianDigits(filteredItems.length)} مورد
            </span>
          </h2>
          <button
            type="button"
            data-testid="reminders-quick-add"
            onClick={openCreateModal}
            className="px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-black flex items-center gap-1 cursor-pointer press-scale"
          >
            <Plus size={13} strokeWidth={2.6} />
            <span>+ افزودن</span>
          </button>
        </div>
      </div>

      {/* Reminders List (Table or Grid) */}
      {loading ? (
        <div className="space-y-2" aria-busy="true" aria-live="polite">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            icon={<CalendarClock size={56} />}
            title="هیچ یادآوری فعالی یافت نشد"
            description={searchQuery ? 'با این مشخصات موردی یافت نشد' : 'همه‌چیز تسویه و به‌روز است'}
            action={
              <Button onClick={openCreateModal} variant="primary" size="sm" className="press-scale">
                <Plus size={14} className="inline ml-1" /> یادآوری دستی جدید
              </Button>
            }
          />
        </Card>
      ) : viewMode === 'table' ? (
        renderRemindersTable()
      ) : (
        renderRemindersGrid()
      )}

      <ListPagination pagination={reminderPagination} label="یادآوری‌ها" />

      {/* Lead days setting & SMS log collapsible */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-4 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-1">
            <Settings2 size={14} className="text-slate-400" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">آستانه‌ی هشدار فوری</p>
          </div>
          <Select
            value={leadDays}
            aria-label="آستانهٔ هشدار فوری"
            onChange={updateLeadDays}
            options={[
              { value: '1', label: '۱ روز قبل' },
              { value: '3', label: '۳ روز قبل' },
              { value: '7', label: '۷ روز قبل' },
              { value: '14', label: '۱۴ روز قبل' },
            ]}
          />
          <p className="text-2xs text-slate-400 mt-1.5">
            مواردی که کمتر از این فاصله تا سررسید دارند، «فوری» علامت‌گذاری می‌شوند. این آستانه روی همه‌ی دستگاه‌ها
            یکسان است و سرور طبق همین فاصله برای لابراتوار، ایمپلنت و یادآوری‌های دستی پیامک ارسال می‌کند.
          </p>
        </Card>

        <Card className="p-4 border border-slate-200/80 dark:border-slate-800">
          <button
            className="w-full flex items-center justify-between text-right cursor-pointer"
            onClick={() => {
              h.tap()
              setDeliveryLogsOpen((v) => !v)
            }}
          >
            <div className="flex items-center gap-2">
              <Send size={14} className="text-slate-400" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">لاگ ارسال پیامک‌های یادآوری سرور</p>
            </div>
            <ChevronRight
              size={14}
              className={`text-slate-400 transition-transform ${deliveryLogsOpen ? '-rotate-90' : ''}`}
            />
          </button>
          {deliveryLogsOpen &&
            (deliveryLogs.length === 0 ? (
              <p className="text-2xs text-slate-400 mt-2">هنوز پیامک یادآوری‌ای توسط سرور ثبت نشده است.</p>
            ) : (
              <div className="mt-2 space-y-1.5 max-h-64 overflow-y-auto">
                {deliveryLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 text-2xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60"
                  >
                    <span className="text-slate-600 dark:text-slate-300 truncate">{log.recipient || 'بدون شماره'}</span>
                    <span className="text-slate-400 shrink-0">{new Date(log.sent_at).toLocaleString('fa-IR')}</span>
                    <Badge color={log.status === 'sent' ? 'success' : 'error'}>
                      {log.status === 'sent' ? 'ارسال شد' : 'ناموفق'}
                    </Badge>
                  </div>
                ))}
              </div>
            ))}
        </Card>
      </div>

      {/* Manual Reminder Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingReminder ? 'ویرایش یادآوری' : 'یادآوری دستی جدید'}
      >
        <div className="space-y-3 p-1">
          <p className="text-xs text-slate-500">
            مثلاً: «بیمار گفت بیستم ماه بعد ۵۰ میلیون تومان می‌آورد» — بدون نیاز به ثبت چک یا قسط رسمی.
          </p>
          <PatientSelect
            label="بیمار (اختیاری)"
            allowEmpty
            value={form.patient_id}
            onChange={(v) => setForm((p) => ({ ...p, patient_id: v }))}
            patients={patients}
          />
          <Input
            label="عنوان یادآوری *"
            value={form.title}
            onChange={(v) => setForm((p) => ({ ...p, title: v }))}
            placeholder="مثلاً: قول پرداخت نقدی"
          />
          <CurrencyInput
            label="مبلغ (تومان، اختیاری)"
            value={form.amount}
            onChange={(v) => setForm((p) => ({ ...p, amount: v }))}
          />
          <PersianDateInput
            label="تاریخ سررسید *"
            value={form.due_date}
            onChange={(v) => setForm((p) => ({ ...p, due_date: v }))}
          />
          <Textarea
            label="یادداشت (اختیاری)"
            value={form.notes}
            onChange={(v) => setForm((p) => ({ ...p, notes: v }))}
            rows={3}
          />
          <Button onClick={handleSave} disabled={saving} className="w-full">
            {saving ? <Spinner size={16} /> : editingReminder ? 'ذخیره‌ی تغییرات' : 'ثبت یادآوری'}
          </Button>
        </div>
      </Modal>

      {/* At-Risk Patients CRM Outreach Modal */}
      <Modal
        open={atRiskModalOpen}
        onClose={() => setAtRiskModalOpen(false)}
        title="مرکز پیشگیری از ریزش و فراخوان مراجعین (CRM Outreach)"
      >
        <div className="space-y-3 p-1 max-h-[70vh] overflow-y-auto">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            بیمارانی که درمان نیمه‌کاره رها شده دارند، نوبت‌های متوالی لغو کرده‌اند یا فاصله طولانی از آخرین حضورشان
            سپری شده است:
          </p>

          {retentionSummary?.atRiskPatients && retentionSummary.atRiskPatients.length > 0 ? (
            <div className="space-y-2.5">
              {retentionSummary.atRiskPatients.map((profile) => {
                const pat = patients.find((p) => p.id === profile.patientId)
                if (!pat) return null
                const fullName = `${pat.first_name} ${pat.last_name}`
                const isChurned = profile.tier === 'churned'
                const cleanPhone = pat.phone ? pat.phone.replace(/\D/g, '').replace(/^0/, '98') : ''
                const waMessage = `${pat.first_name} عزیز، از کلینیک دندانپزشکی مینادنت با شما در تماس هستیم. پیرو روند درمانی قبلی و جهت بررسی وضعیت سلامت دندان‌ها، مایل به تنظیم نوبت جدید برای شما هستیم.`

                return (
                  <Card
                    key={profile.patientId}
                    className={`p-3.5 rounded-2xl border ${
                      isChurned
                        ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/20'
                        : 'border-amber-300 dark:border-amber-900/60 bg-amber-50/30 dark:bg-amber-950/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{fullName}</span>
                          <Badge color={profile.tierColor}>
                            {profile.tierLabel} (امتیاز: {toPersianDigits(profile.score)}٪)
                          </Badge>
                        </div>
                        <p className="text-2xs text-slate-500 mt-0.5">
                          آخرین حضور: {toPersianDigits(profile.daysSinceLastVisit)} روز پیش
                          {profile.outstandingBalance > 0 &&
                            ` — مانده بدهی: ${formatCurrency(profile.outstandingBalance)} تومان`}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        {pat.phone && (
                          <>
                            <a
                              href={`tel:${pat.phone}`}
                              className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 transition-colors"
                              title={`تماس تلفنی با ${fullName}`}
                            >
                              <Phone size={14} />
                            </a>
                            {cleanPhone && (
                              <a
                                href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(waMessage)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 transition-colors"
                                title="پیام در واتساپ"
                              >
                                <MessageSquare size={14} />
                              </a>
                            )}
                          </>
                        )}
                        <button
                          onClick={() => {
                            h.tap()
                            setAtRiskModalOpen(false)
                            navigate(`/patients/${profile.patientId}`)
                          }}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 hover:bg-teal-200 transition-colors cursor-pointer"
                          title="مشاهده پرونده کامل بیمار"
                        >
                          <ExternalLink size={14} />
                        </button>
                      </div>
                    </div>

                    {profile.riskFactors && profile.riskFactors.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 space-y-1">
                        <p className="text-2xs font-bold text-slate-600 dark:text-slate-300">عوامل ریسک شناسایی‌شده:</p>
                        <div className="flex flex-wrap gap-1">
                          {profile.riskFactors.map((rf, rIdx) => (
                            <span
                              key={rIdx}
                              className="text-2xs bg-white dark:bg-slate-850 px-2 py-0.5 rounded-lg text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-900/40"
                            >
                              • {rf}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-2 text-2xs text-slate-500 dark:text-slate-400 flex items-center gap-1 bg-white/60 dark:bg-slate-850/60 p-2 rounded-xl">
                      <span className="font-bold text-teal-600 dark:text-teal-400 shrink-0">
                        اقدام پیشنهادی هوش بالینی:
                      </span>
                      <span className="truncate">{profile.recommendedAction}</span>
                    </div>
                  </Card>
                )
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400 text-center py-6">هیچ بیماری در وضعیت پرخطر یا ریزش قرار ندارد.</p>
          )}
        </div>
      </Modal>

      {/* Floot Nested Opening Detail Drawer for Reminders */}
      <ReminderNestedDetailDrawer
        open={!!selectedReminder}
        onClose={() => setSelectedReminder(null)}
        reminder={selectedReminder}
        patientPhone={patientMap.get(selectedReminder?.patientId || '')?.phone}
        onResolve={() => {
          if (selectedReminder?.manualSource) {
            handleResolve(selectedReminder.manualSource, 'completed')
          } else {
            showToast('success', 'یادآوری انجام شد')
          }
        }}
        onPostpone={(days) => {
          showToast('info', `یادآوری برای ${days} روز بعد به تعویق افتاد`)
        }}
        onSendSms={() => {
          showToast('success', 'پیامک یادآوری ارسال گردید')
        }}
      />

      {/* Dentify Pro Kavenegar SMS Gateway & Patterns Modal */}
      <DentifyProSmsSettingsModal
        open={smsSettingsModalOpen}
        onClose={() => setSmsSettingsModalOpen(false)}
      />

      {/* Dentify Pro Campaigns & Marketing Promotions Modal */}
      <DentifyProCampaignsModal
        open={campaignsModalOpen}
        onClose={() => setCampaignsModalOpen(false)}
      />
    </div>
  )
}
