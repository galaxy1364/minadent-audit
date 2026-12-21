import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  LayoutGrid,
  Users,
  Calendar,
  Wallet,
  Settings,
  Plus,
  Stethoscope,
  FlaskConical,
  Anchor,
  Bell,
  FileCheck2,
  Clock,
  RefreshCw,
} from 'lucide-react'
import {
  fetchAppointments,
  fetchCheques,
  fetchDoctors,
  fetchImplantCases,
  fetchInventoryItems,
  fetchLabOrders,
  fetchPatients,
  fetchPaymentPlans,
  fetchPayments,
  fetchStaff,
  fetchTreatments,
} from '../lib/api'
import { clinicLocalDate } from '../lib/clinicDate'
import { calcAllPatientBalances, isPaymentCounted } from '../lib/finance'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../lib/persianDate'
import { subscribeSync } from '../lib/sync'
import type {
  AppointmentWithRelations,
  Cheque,
  Doctor,
  ImplantCase,
  InventoryItem,
  LabOrder,
  Patient,
  Payment,
  PaymentPlanWithRelations,
  Staff,
  Treatment,
} from '../types'
import {
  V2ActionMenu,
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
  V2StatCard,
  type V2ActionMenuItem,
} from './components/V2Primitives'
import { V2PatientsView } from './components/V2PatientsView'
import { V2PatientProfile } from './components/V2PatientProfile'
import { V2AppointmentsView } from './components/V2AppointmentsView'
import { V2BillingView } from './components/V2BillingView'
import { V2SettingsView } from './components/V2SettingsView'
import { V2TreatmentsView } from './components/V2TreatmentsView'
import { V2LabImplantsView } from './components/V2LabImplantsView'
import { V2ModulesHub, type V2SubViewKey } from './components/V2ModulesHub'
import { V2RemindersView } from './components/V2RemindersView'
import { V2DoctorSharesView } from './components/V2DoctorSharesView'
import { V2SmsHubView } from './components/V2SmsHubView'
import { V2InventoryView } from './components/V2InventoryView'
import { V2JalaliCalendarView } from './components/V2JalaliCalendarView'
import { V2StaffView } from './components/V2StaffView'
import { V2PersonalFinanceView } from './components/V2PersonalFinanceView'
import { V2InsuranceView } from './components/V2InsuranceView'
import { V2Onboarding, V2_ONBOARDING_STORAGE_KEY } from './components/V2Onboarding'

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  scheduled: { text: 'ثبت', cls: 'bg-sky-50 text-sky-700' },
  confirmed: { text: 'تایید', cls: 'bg-emerald-50 text-emerald-700' },
  in_progress: { text: 'صندلی', cls: 'bg-indigo-50 text-indigo-700' },
  completed: { text: 'تکمیل', cls: 'bg-teal-50 text-teal-800' },
  cancelled: { text: 'لغو', cls: 'bg-rose-50 text-rose-700' },
  no_show: { text: 'غیبت', cls: 'bg-amber-50 text-amber-700' },
}

const getApptPatientName = (appt: AppointmentWithRelations) =>
  `${appt.patient?.first_name || ''} ${appt.patient?.last_name || ''}`.trim() || 'بیمار'

const navigateLegacy = (hashRoute: string) => {
  window.location.hash = hashRoute.startsWith('#') ? hashRoute : `#${hashRoute}`
}

type V2Tab = 'home' | 'patients' | 'appointments' | 'billing' | 'settings'

type V2SubView = V2SubViewKey | 'modules' | null

export default function V2App() {
  const [activeTab, setActiveTab] = useState<V2Tab>('home')
  const [subView, setSubView] = useState<V2SubView>(null)
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null)
  const [patients, setPatients] = useState<Patient[]>([])
  const [appointments, setAppointments] = useState<AppointmentWithRelations[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [treatments, setTreatments] = useState<Treatment[]>([])
  const [implantCases, setImplantCases] = useState<ImplantCase[]>([])
  const [cheques, setCheques] = useState<Cheque[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [staff, setStaff] = useState<Staff[]>([])
  const [paymentPlans, setPaymentPlans] = useState<PaymentPlanWithRelations[]>([])
  const [labOrders, setLabOrders] = useState<LabOrder[]>([])
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [outstanding, setOutstanding] = useState(0)
  const [loading, setLoading] = useState(true)
  const [queueTab, setQueueTab] = useState<'all' | 'pending' | 'completed'>('all')
  const [selectedAppt, setSelectedAppt] = useState<AppointmentWithRelations | null>(null)
  const [showOnboarding, setShowOnboarding] = useState(() => {
    try {
      return typeof window !== 'undefined' && !window.localStorage.getItem(V2_ONBOARDING_STORAGE_KEY)
    } catch {
      return false
    }
  })

  const todayStr = useMemo(() => clinicLocalDate(), [])
  const todayLabel = useMemo(() => toJalaliStringPretty(todayStr), [todayStr])

  const loadData = useCallback(async () => {
    try {
      const [p, a, pay, trt, impl, labs, chq, plans, docs, stf, inv] = await Promise.all([
        fetchPatients(),
        fetchAppointments(),
        fetchPayments(),
        fetchTreatments(),
        fetchImplantCases(),
        fetchLabOrders(),
        fetchCheques(),
        fetchPaymentPlans().catch((): PaymentPlanWithRelations[] => []),
        fetchDoctors().catch((): Doctor[] => []),
        fetchStaff().catch((): Staff[] => []),
        fetchInventoryItems().catch((): InventoryItem[] => []),
      ])
      setPatients(p)
      setAppointments(a)
      setPayments(pay)
      setTreatments(trt)
      setImplantCases(impl)
      setLabOrders(labs)
      setCheques(chq)
      setPaymentPlans(plans)
      setDoctors(docs)
      setStaff(stf)
      setInventoryItems(inv)
      setOutstanding(calcAllPatientBalances(pay, trt, impl).totalOutstanding)
    } catch (err) {
      console.error('[v2] Failed to load dashboard data:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    let last = ''
    return subscribeSync((status) => {
      if (last === 'syncing' && status !== 'syncing') {
        void loadData()
      }
      last = status
    })
  }, [loadData])

  const todayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => ((a as { appointment_date?: string }).appointment_date || a.date) === todayStr)
        .sort((x, y) => (x.start_time || '').localeCompare(y.start_time || '')),
    [appointments, todayStr],
  )

  const filteredQueue = useMemo(() => {
    if (queueTab === 'pending') {
      return todayAppointments.filter(
        (a) => a.status === 'scheduled' || a.status === 'confirmed' || a.status === 'in_progress',
      )
    }
    if (queueTab === 'completed') {
      return todayAppointments.filter((a) => a.status === 'completed')
    }
    return todayAppointments
  }, [todayAppointments, queueTab])

  const todayRevenue = useMemo(
    () =>
      payments
        .filter((p) => (p.payment_date || '').slice(0, 10) === todayStr && isPaymentCounted(p))
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [payments, todayStr],
  )

  const pendingCheques = useMemo(
    () => cheques.filter((c) => (c.purpose || 'payment') !== 'guarantee' && (c.status === 'pending' || c.status === 'bounced')).length,
    [cheques],
  )

  const activeLabs = useMemo(
    () => labOrders.filter((l) => l.status !== 'delivered' && l.status !== 'received' && l.status !== 'cancelled').length,
    [labOrders],
  )

  const lowStockCount = useMemo(
    () => inventoryItems.filter((i) => i.is_active !== false && (Number(i.quantity) || 0) <= (Number(i.min_quantity) || 0)).length,
    [inventoryItems],
  )

  const menuItems: V2ActionMenuItem[] = useMemo(
    () => [
      { id: 'modules', label: 'همه بخش‌ها', icon: <LayoutGrid size={18} className="text-teal-700" />, onSelect: () => setSubView('modules') },
      { id: 'cheques', label: `چک‌ها (${toPersianDigits(pendingCheques)})`, icon: <FileCheck2 size={18} className="text-amber-600" />, onSelect: () => { setSubView(null); setActiveTab('billing') } },
      { id: 'lab', label: `لابراتوار (${toPersianDigits(activeLabs)})`, icon: <FlaskConical size={18} className="text-pink-600" />, onSelect: () => setSubView('lab') },
      { id: 'implants', label: 'ایمپلنت', icon: <Anchor size={18} className="text-cyan-600" />, onSelect: () => setSubView('implants') },
      { id: 'reminders', label: 'یادآوری‌ها', icon: <Bell size={18} className="text-orange-600" />, onSelect: () => setSubView('reminders') },
    ],
    [pendingCheques, activeLabs],
  )

  const dockItems = [
    {
      id: 'home',
      label: 'پیشخوان',
      icon: <LayoutGrid size={20} />,
      active: activeTab === 'home',
      onClick: () => {
        setSelectedPatient(null)
        setActiveTab('home')
      },
    },
    {
      id: 'patients',
      label: 'بیماران',
      icon: <Users size={20} />,
      active: activeTab === 'patients',
      onClick: () => {
        setSelectedPatient(null)
        setActiveTab('patients')
      },
    },
    {
      id: 'appointments',
      label: 'نوبت‌ها',
      icon: <Calendar size={20} />,
      active: activeTab === 'appointments',
      onClick: () => {
        setSelectedPatient(null)
        setActiveTab('appointments')
      },
    },
    {
      id: 'billing',
      label: 'مالی',
      icon: <Wallet size={20} />,
      active: activeTab === 'billing',
      onClick: () => {
        setSelectedPatient(null)
        setActiveTab('billing')
      },
    },
    {
      id: 'settings',
      label: 'بخش‌ها',
      icon: <LayoutGrid size={20} />,
      active: subView === 'modules',
      onClick: () => {
        setSelectedPatient(null)
        setSubView('modules')
      },
    },
  ]

  return (
    <div dir="rtl" className="min-h-[100dvh] bg-[#F4F7F6] text-slate-900 font-sans pb-24" data-testid="v2-app-shell">
      {showOnboarding && <V2Onboarding onDone={() => setShowOnboarding(false)} />}
      {subView === 'modules' ? (
        <V2ModulesHub
          pendingLabs={activeLabs}
          pendingCheques={pendingCheques}
          lowStockCount={lowStockCount}
          onBack={() => setSubView(null)}
          onOpenV2SubView={(view) => {
            if (view === 'settings') {
              setSubView(null)
              setActiveTab('settings')
            } else {
              setSubView(view)
            }
          }}
          onOpenLegacyRoute={navigateLegacy}
        />
      ) : subView === 'inventory' ? (
        <V2InventoryView
          items={inventoryItems}
          onBack={() => setSubView(null)}
          onReload={loadData}
        />
      ) : subView === 'jalali-calendar' ? (
        <V2JalaliCalendarView
          appointments={appointments}
          patients={patients}
          onBack={() => setSubView(null)}
          onOpenPatient={(pt) => {
            setSubView(null)
            setSelectedPatient(pt)
            setActiveTab('patients')
          }}
        />
      ) : subView === 'insurance' ? (
        <V2InsuranceView
          patients={patients}
          onBack={() => setSubView(null)}
          onOpenPatient={(pt) => {
            setSubView(null)
            setSelectedPatient(pt)
            setActiveTab('patients')
          }}
        />
      ) : subView === 'personal-finance' ? (
        <V2PersonalFinanceView onBack={() => setSubView(null)} />
      ) : subView === 'staff' ? (
        <V2StaffView
          staff={staff}
          doctors={doctors}
          onBack={() => setSubView(null)}
        />
      ) : subView === 'sms' ? (
        <V2SmsHubView
          patients={patients}
          payments={payments}
          treatments={treatments}
          implantCases={implantCases}
          onBack={() => setSubView(null)}
        />
      ) : subView === 'doctor-shares' ? (
        <V2DoctorSharesView
          doctors={doctors}
          treatments={treatments}
          implantCases={implantCases}
          patients={patients}
          onBack={() => setSubView(null)}
        />
      ) : subView === 'reminders' ? (
        <V2RemindersView
          patients={patients}
          cheques={cheques}
          paymentPlans={paymentPlans}
          implantCases={implantCases}
          labOrders={labOrders}
          onBack={() => setSubView(null)}
          onOpenPatient={(pt) => {
            setSubView(null)
            setSelectedPatient(pt)
            setActiveTab('patients')
          }}
        />
      ) : subView === 'treatments' ? (
        <V2TreatmentsView
          treatments={treatments}
          patients={patients}
          doctors={doctors}
          onBack={() => setSubView(null)}
          onReload={loadData}
          onOpenPatient={(pt) => {
            setSubView(null)
            setSelectedPatient(pt)
            setActiveTab('patients')
          }}
        />
      ) : subView === 'lab' || subView === 'implants' ? (
        <V2LabImplantsView
          initialTab={subView}
          labOrders={labOrders}
          implantCases={implantCases}
          patients={patients}
          onBack={() => setSubView(null)}
          onReload={loadData}
          onOpenPatient={(pt) => {
            setSubView(null)
            setSelectedPatient(pt)
            setActiveTab('patients')
          }}
        />
      ) : activeTab === 'patients' && selectedPatient ? (
        <V2PatientProfile
          patient={selectedPatient}
          treatments={treatments}
          payments={payments}
          cheques={cheques}
          labOrders={labOrders}
          implantCases={implantCases}
          doctors={doctors}
          onBack={() => setSelectedPatient(null)}
          onOpenLegacyRoute={navigateLegacy}
          onOpenV2Target={(target) => {
            setSelectedPatient(null)
            if (target === 'appointments') {
              setSubView(null)
              setActiveTab('appointments')
            } else {
              setSubView(target)
            }
          }}
          onReload={loadData}
        />
      ) : activeTab === 'patients' ? (
        <V2PatientsView
          patients={patients}
          treatments={treatments}
          payments={payments}
          implantCases={implantCases}
          onSelectPatient={setSelectedPatient}
          onPatientCreated={(created) => {
            setPatients((prev) => [created, ...prev])
            setSelectedPatient(created)
          }}
        />
      ) : activeTab === 'appointments' ? (
        <V2AppointmentsView
          appointments={appointments}
          patients={patients}
          onReload={loadData}
          onOpenPatient={(pid) => {
            const match = patients.find((p) => p.id === pid)
            if (match) {
              setSelectedPatient(match)
              setActiveTab('patients')
            } else {
              navigateLegacy(`/patients/${pid}`)
            }
          }}
        />
      ) : activeTab === 'billing' ? (
        <V2BillingView
          patients={patients}
          payments={payments}
          treatments={treatments}
          implantCases={implantCases}
          cheques={cheques}
          paymentPlans={paymentPlans}
          outstanding={outstanding}
          onReload={loadData}
          onOpenPatient={(pt) => {
            setSelectedPatient(pt)
            setActiveTab('patients')
          }}
        />
      ) : activeTab === 'settings' ? (
        <V2SettingsView
          pendingLabs={activeLabs}
          pendingCheques={pendingCheques}
          onOpenLegacyRoute={navigateLegacy}
          onOpenV2SubView={(view) => setSubView(view)}
          onOpenOnboarding={() => setShowOnboarding(true)}
        />
      ) : (
        <>
          <V2PageHeader
            title="پیشخوان"
            subtitle={todayLabel}
            actions={
              <>
                <button
                  type="button"
                  aria-label="تنظیمات"
                  onClick={() => {
                    setSubView(null)
                    setActiveTab('settings')
                  }}
                  className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full text-slate-600 hover:bg-slate-200/60 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
                >
                  <Settings size={20} />
                </button>
                <button
                  type="button"
                  aria-label="به‌روزرسانی"
                  onClick={() => void loadData()}
                  className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full text-slate-600 hover:bg-slate-200/60 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
                >
                  <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                </button>
                <V2ActionMenu items={menuItems} ariaLabel="بخش‌های بیشتر" />
              </>
            }
          />

          <main className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3.5">
            {/* Calm Primary Action Banner */}
            <div className="bg-teal-900 text-white rounded-2xl p-5 flex items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-teal-200">مدیریت مطب مینادنت</p>
                <p className="text-lg font-extrabold truncate">
                  {toPersianDigits(todayAppointments.length)} نوبت امروز
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('appointments')}
                className="shrink-0 min-h-[44px] px-4 rounded-xl bg-white text-teal-900 hover:bg-teal-50 text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
              >
                <Plus size={18} />
                <span>نوبت جدید</span>
              </button>
            </div>

            {/* 4 Calm Quick-Create Actions */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'new-patient', label: 'بیمار', icon: <Users size={19} />, onClick: () => setActiveTab('patients') },
                { id: 'new-appt', label: 'نوبت', icon: <Calendar size={19} />, onClick: () => setActiveTab('appointments') },
                { id: 'new-trt', label: 'درمان', icon: <Stethoscope size={19} />, onClick: () => setSubView('treatments') },
                { id: 'new-pay', label: 'پرداخت', icon: <Wallet size={19} />, onClick: () => setActiveTab('billing') },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="bg-white border border-slate-200/90 hover:border-teal-300 rounded-2xl py-3 px-2 min-h-[76px] flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer touch-manipulation"
                >
                  <span className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                    {item.icon}
                  </span>
                  <span className="text-xs font-bold text-slate-700">{item.label}</span>
                </button>
              ))}
            </div>

            {/* Calm 2×2 KPI Grid */}
            <div className="grid grid-cols-2 gap-3">
              <V2StatCard
                label="پرونده بیماران"
                value={`${toPersianDigits(patients.length)} نفر`}
                hint={`${toPersianDigits(treatments.length)} درمان`}
                icon={<Users size={18} />}
                tone="teal"
                onClick={() => setActiveTab('patients')}
              />
              <V2StatCard
                label="صف امروز"
                value={`${toPersianDigits(todayAppointments.length)} نوبت`}
                hint={`${toPersianDigits(pendingCheques)} چک در جریان`}
                icon={<Clock size={18} />}
                tone="amber"
                onClick={() => setActiveTab('appointments')}
              />
              <V2StatCard
                label="دریافتی امروز"
                value={formatCurrency(todayRevenue)}
                hint="تومان"
                icon={<Wallet size={18} />}
                tone="slate"
                onClick={() => setActiveTab('billing')}
              />
              <V2StatCard
                label="مطالبات باز"
                value={formatCurrency(outstanding)}
                hint="تومان"
                icon={<FileCheck2 size={18} />}
                tone={outstanding > 0 ? 'rose' : 'teal'}
                onClick={() => setActiveTab('billing')}
              />
            </div>

            {/* Today's Queue */}
            <V2Card padding="p-0 overflow-hidden">
              <div className="p-4 space-y-3 border-b border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-extrabold text-slate-900">صف ویزیت امروز</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('appointments')}
                    className="min-h-[44px] px-2 text-xs font-bold text-teal-700 hover:text-teal-900 cursor-pointer touch-manipulation"
                  >
                    مشاهده همه
                  </button>
                </div>
                <V2SegmentedTabs<'all' | 'pending' | 'completed'>
                  ariaLabel="فیلتر صف امروز"
                  value={queueTab}
                  onChange={setQueueTab}
                  options={[
                    { id: 'all', label: 'همه', count: todayAppointments.length },
                    {
                      id: 'pending',
                      label: 'انتظار',
                      count: todayAppointments.filter(
                        (a) => a.status === 'scheduled' || a.status === 'confirmed' || a.status === 'in_progress',
                      ).length,
                    },
                    {
                      id: 'completed',
                      label: 'تکمیل',
                      count: todayAppointments.filter((a) => a.status === 'completed').length,
                    },
                  ]}
                />
              </div>

              {filteredQueue.length === 0 ? (
                <V2EmptyState
                  icon={<Calendar size={24} />}
                  title="نوبتی در این بخش نیست"
                  description="برای شروع پذیرش، اولین نوبت امروز را ثبت کنید."
                  actionLabel="ثبت نوبت جدید"
                  onAction={() => setActiveTab('appointments')}
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredQueue.map((appt) => {
                    const st = STATUS_LABEL[appt.status] || { text: 'ثبت', cls: 'bg-slate-100 text-slate-700' }
                    const patientName = getApptPatientName(appt)
                    return (
                      <button
                        key={appt.id}
                        type="button"
                        onClick={() => setSelectedAppt(appt)}
                        className="w-full min-h-[64px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{patientName}</p>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {toPersianDigits((appt.start_time || '').slice(0, 5) || '--:--')}
                            {appt.type ? ` • ${appt.type}` : ''}
                          </p>
                        </div>
                        <span className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}`}>
                          {st.text}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </V2Card>
          </main>
        </>
      )}

      {/* Single Unified Bottom Navigation (5 Calm Items) */}
      <nav
        aria-label="ناوبری اصلی"
        className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200/90 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-3xl mx-auto px-2 h-16 grid grid-cols-5 gap-1">
          {dockItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-1 min-h-[44px] cursor-pointer touch-manipulation"
            >
              <span
                className={`px-4 py-1 rounded-full transition-colors ${
                  item.active ? 'bg-teal-50 text-teal-800' : 'text-slate-500'
                }`}
              >
                {item.icon}
              </span>
              <span
                className={`text-xs font-bold leading-none ${
                  item.active ? 'text-teal-800' : 'text-slate-500'
                }`}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </nav>

      {/* Single Unified Sheet for Appointment Details */}
      <V2Sheet
        open={!!selectedAppt}
        onClose={() => setSelectedAppt(null)}
        title="جزئیات نوبت"
        footer={
          selectedAppt?.patient_id ? (
            <button
              type="button"
              onClick={() => {
                const match = patients.find((p) => p.id === selectedAppt.patient_id)
                setSelectedAppt(null)
                if (match) {
                  setSelectedPatient(match)
                  setActiveTab('patients')
                } else {
                  navigateLegacy(`/patients/${selectedAppt.patient_id}`)
                }
              }}
              className="w-full min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
            >
              باز کردن پرونده بیمار
            </button>
          ) : undefined
        }
      >
        {selectedAppt && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">بیمار</span>
              <span className="font-bold text-slate-900">{getApptPatientName(selectedAppt)}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">ساعت</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {toPersianDigits((selectedAppt.start_time || '').slice(0, 5) || '--:--')}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">خدمت</span>
              <span className="font-bold text-slate-900">{selectedAppt.type || '—'}</span>
            </div>
            {selectedAppt.notes && (
              <div className="pt-2">
                <p className="text-xs font-semibold text-slate-500 mb-1">یادداشت</p>
                <p className="text-sm text-slate-700 bg-slate-50 rounded-xl p-3">{selectedAppt.notes}</p>
              </div>
            )}
          </div>
        )}
      </V2Sheet>
    </div>
  )
}
