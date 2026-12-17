import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { secureTrackingCode } from '../lib/secureId'
import {
  X,
  Calendar,
  Clock,
  CheckCircle2,
  Check,
  ChevronLeft,
  ChevronRight,
  User,
  Phone,
  CreditCard,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  Stethoscope,
  Smile,
  Copy,
  Share2,
} from 'lucide-react'
import { toPersianDigits, formatCurrency, toJalaliStringPretty } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'

export interface DentalServiceOption {
  id: string
  title: string
  description: string
  durationMinutes: number
  depositAmount: number
  category: 'general' | 'implant' | 'endo' | 'cosmetic'
}

export const DENTAL_SERVICES: DentalServiceOption[] = [
  {
    id: 'consultation',
    title: 'معاینه و طرح درمان تخصصی',
    description: 'چکاپ کامل با دوربین داخل دهانی و چارت پالمر',
    durationMinutes: 20,
    depositAmount: 200000,
    category: 'general',
  },
  {
    id: 'scaling',
    title: 'جرم‌گیری و بروساژ دو فک',
    description: 'حذف پلاک و جرم دندانی با دستگاه اولتراسونیک',
    durationMinutes: 45,
    depositAmount: 250000,
    category: 'general',
  },
  {
    id: 'composite',
    title: 'ترمیم کامپوزیت همرنگ',
    description: 'ترمیم پوسیدگی با کامپوزیت نانوهیبرید',
    durationMinutes: 45,
    depositAmount: 300000,
    category: 'cosmetic',
  },
  {
    id: 'implant_consult',
    title: 'مشاوره و ارزیابی ایمپلنت',
    description: 'بررسی تصاویر CBCT و اسکن سه‌بعدی استخوان',
    durationMinutes: 20,
    depositAmount: 200000,
    category: 'implant',
  },
  {
    id: 'endo',
    title: 'درمان ریشه تخصصی (اندو)',
    description: 'عصب‌کشی با روتاری دیجیتال و اپکس لوکیتور',
    durationMinutes: 60,
    depositAmount: 350000,
    category: 'endo',
  },
]

export const AVAILABLE_DOCTORS = [
  { id: 'd1', name: 'دکتر مهدی امیری', specialty: 'جراح و فلوشیپ ایمپلنتولوژی' },
  { id: 'd2', name: 'دکتر سارا کاظمی', specialty: 'متخصص اندودانتیکس (عصب‌کشی)' },
  { id: 'd0', name: 'اولین پزشک در دسترس شیفت', specialty: 'تخصصی ترین پزشک حاضر' },
]

export const SAMPLE_TIME_SLOTS = [
  '۰۹:۰۰',
  '۰۹:۴۵',
  '۱۰:۳۰',
  '۱۱:۱۵',
  '۱۶:۰۰',
  '۱۶:۴۵',
  '۱۷:۳۰',
  '۱۸:۱۵',
  '۱۹:۰۰',
]

export interface DentifyProSelfBookingModalProps {
  open: boolean
  onClose: () => void
  onSuccess?: (bookingData: {
    service: DentalServiceOption
    doctor: string
    date: string
    time: string
    patientName: string
    phone: string
    trackingCode: string
    depositPaid: number
  }) => void
}

export function DentifyProSelfBookingModal({
  open,
  onClose,
  onSuccess,
}: DentifyProSelfBookingModalProps) {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1)
  const [selectedServiceId, setSelectedServiceId] = useState<string>('consultation')
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('d0')
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('۱۰:۳۰')
  const [selectedDate, setSelectedDate] = useState<string>('فردا (شنبه)')

  // Patient Info Form (Step 3)
  const [patientName, setPatientName] = useState('')
  const [patientPhone, setPatientPhone] = useState('')
  const [nationalId, setNationalId] = useState('')
  const [hasPenicillinAllergy, setHasPenicillinAllergy] = useState(false)
  const [hasCardiacPressure, setHasCardiacPressure] = useState(false)
  const [hasDiabetes, setHasDiabetes] = useState(false)
  const [isPregnant, setIsPregnant] = useState(false)

  // Booking result state
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmedBooking, setConfirmedBooking] = useState<{
    trackingCode: string
    depositAmount: number
  } | null>(null)

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const selectedService =
    DENTAL_SERVICES.find((s) => s.id === selectedServiceId) || DENTAL_SERVICES[0]
  const selectedDoctor =
    AVAILABLE_DOCTORS.find((d) => d.id === selectedDoctorId) || AVAILABLE_DOCTORS[0]

  const handleNextStep = () => {
    h.select()
    if (currentStep === 1) {
      setCurrentStep(2)
    } else if (currentStep === 2) {
      setCurrentStep(3)
    } else if (currentStep === 3) {
      handleFinalizeBooking()
    }
  }

  const handlePrevStep = () => {
    h.tap()
    if (currentStep === 3) setCurrentStep(2)
    else if (currentStep === 2) setCurrentStep(1)
    else onClose()
  }

  const handleFinalizeBooking = () => {
    if (!patientName.trim() || !patientPhone.trim()) {
      showToast('error', 'لطفاً نام بیمار و شماره موبایل را وارد نمایید')
      h.warning()
      return
    }

    setIsSubmitting(true)
    h.confirm()

    setTimeout(() => {
      const trackingCode = secureTrackingCode('MN', 5)
      setConfirmedBooking({
        trackingCode,
        depositAmount: selectedService.depositAmount,
      })
      setIsSubmitting(false)
      h.success()
      showToast('success', `رزرو نوبت قطعی شد. کد پیگیری: ${trackingCode}`)

      if (onSuccess) {
        onSuccess({
          service: selectedService,
          doctor: selectedDoctor.name,
          date: selectedDate,
          time: selectedTimeSlot,
          patientName,
          phone: patientPhone,
          trackingCode,
          depositPaid: selectedService.depositAmount,
        })
      }
    }, 600)
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="self-booking-title"
      data-testid="dentify-pro-self-booking-modal"
    >
      <div
        className="w-full max-w-xl clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[90dvh] pb-safe transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* ── Top Header Banner (Matching Image 4) ────────────────────────── */}
        <div className="p-4 sm:p-5 border-b border-emerald-500/30 flex items-center justify-between gap-3 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white shadow-md">
          {/* Close button & Self-booking badge */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                h.cancel()
                onClose()
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-white/20 text-white transition-colors cursor-pointer touch-manipulation"
              aria-label="بستن پورتال"
            >
              <X size={20} />
            </button>
            <span className="px-2.5 py-1 rounded-xl bg-white/20 text-white text-3xs font-mono font-black tracking-wide border border-white/20">
              Self-Booking
            </span>
          </div>

          {/* Title & Subtitle */}
          <div className="text-right flex-1 min-w-0 pr-1">
            <h2 id="self-booking-title" className="text-sm sm:text-base font-black truncate">
              پورتال نوبت‌دهی آنلاین اختصاصی بیمار
            </h2>
            <p className="text-3xs sm:text-2xs opacity-90 mt-0.5 font-medium">
              کلینیک دندانپزشکی مینادنتال • رزرو سریع ۲۴ ساعته
            </p>
          </div>

          {/* Calendar Check Icon Squircle */}
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 shadow-xs">
            <Calendar size={22} strokeWidth={2.4} />
          </div>
        </div>

        {/* ── Step Progress Indicator (1. خدمت و پزشک | 2. زمان نوبت | 3. سوابق سلامت و بیعانه) ── */}
        {!confirmedBooking && (
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-1 text-3xs font-extrabold text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className={`flex items-center gap-1.5 cursor-pointer transition-colors ${
                currentStep === 1
                  ? 'text-emerald-700 dark:text-emerald-400 font-black'
                  : currentStep > 1
                    ? 'text-slate-800 dark:text-slate-200'
                    : ''
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono ${
                  currentStep === 1
                    ? 'bg-emerald-600 text-white'
                    : currentStep > 1
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600'
                }`}
              >
                {currentStep > 1 ? <Check size={12} strokeWidth={3} /> : '۱'}
              </span>
              <span>خدمت و پزشک</span>
            </button>

            <span className="text-slate-300 dark:text-slate-600">┈┈</span>

            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className={`flex items-center gap-1.5 cursor-pointer transition-colors ${
                currentStep === 2
                  ? 'text-emerald-700 dark:text-emerald-400 font-black'
                  : currentStep > 2
                    ? 'text-slate-800 dark:text-slate-200'
                    : ''
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono ${
                  currentStep === 2
                    ? 'bg-emerald-600 text-white'
                    : currentStep > 2
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600'
                }`}
              >
                {currentStep > 2 ? <Check size={12} strokeWidth={3} /> : '۲'}
              </span>
              <span>زمان نوبت</span>
            </button>

            <span className="text-slate-300 dark:text-slate-600">┈┈</span>

            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className={`flex items-center gap-1.5 cursor-pointer transition-colors ${
                currentStep === 3 ? 'text-emerald-700 dark:text-emerald-400 font-black' : ''
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono ${
                  currentStep === 3
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600'
                }`}
              >
                ۳
              </span>
              <span>سوابق سلامت و بیعانه</span>
            </button>
          </div>
        )}

        {/* ── Modal Body Content ────────────────────────────────────────── */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4">
          {/* Confirmed Booking View */}
          {confirmedBooking ? (
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-4 animate-scale-in">
              <div className="w-16 h-16 rounded-3xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <CheckCircle2 size={36} strokeWidth={2.6} />
              </div>

              <div>
                <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-black border border-emerald-200">
                  رزرو اینترنتی با موفقیت ثبت شد
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100 mt-2">
                  نوبت شما در کلینیک مینادنتال قطعی گردید
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  پیامک تأییدیه همراه با لوکیشن مسیریاب برای شماره {toPersianDigits(patientPhone)} ارسال گردید.
                </p>
              </div>

              {/* Booking Summary Box */}
              <div className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-right space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">کد رهگیری نوبت:</span>
                  <span className="font-mono font-black text-emerald-700 dark:text-emerald-400 text-sm">
                    {confirmedBooking.trackingCode}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">بیمار:</span>
                  <span className="font-black text-slate-800 dark:text-slate-200">{patientName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">خدمت انتخابی:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">{selectedService.title}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">پزشک معالج:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">{selectedDoctor.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">زمان و تاریخ:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {selectedDate} — ساعت {selectedTimeSlot}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500">بیعانه واریزی:</span>
                  <span className="font-black text-emerald-600">
                    {formatCurrency(confirmedBooking.depositAmount)} تومان
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  h.tap()
                  onClose()
                }}
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md shadow-emerald-600/20 press-scale cursor-pointer"
              >
                بازگشت به برنامه
              </button>
            </div>
          ) : currentStep === 1 ? (
            /* ── STEP 1: انتخاب نوع خدمت درمانی (Matching Image 4) ────────── */
            <div className="space-y-3.5">
              <h3 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 flex items-center justify-between">
                <span>۱. انتخاب نوع خدمت درمانی:</span>
                <span className="text-3xs font-normal text-slate-400">یک مورد را انتخاب کنید</span>
              </h3>

              <div className="space-y-2.5">
                {DENTAL_SERVICES.map((srv) => {
                  const isSelected = selectedServiceId === srv.id
                  return (
                    <div
                      key={srv.id}
                      onClick={() => {
                        h.tap()
                        setSelectedServiceId(srv.id)
                      }}
                      className={`p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer relative flex flex-col gap-2 ${
                        isSelected
                          ? 'border-2 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-sm'
                          : 'border-slate-200/80 dark:border-slate-800 hover:border-emerald-300/60 bg-white dark:bg-slate-900 shadow-2xs'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-right flex-1 min-w-0">
                          <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100">
                            {srv.title}
                          </h4>
                          <p className="text-3xs sm:text-2xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {srv.description}
                          </p>
                        </div>

                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <Check size={13} strokeWidth={3} />
                          </div>
                        )}
                      </div>

                      {/* Badges: Duration & Deposit Amount */}
                      <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800/60 text-3xs">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          بیعانه: {formatCurrency(srv.depositAmount)} تومان
                        </span>
                        <span className="text-slate-400 dark:text-slate-500 flex items-center gap-1 font-medium">
                          <Clock size={12} />
                          <span>{toPersianDigits(srv.durationMinutes)} دقیقه</span>
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Doctor Selector */}
              <div className="pt-2">
                <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1.5">
                  پزشک معالج:
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {AVAILABLE_DOCTORS.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => {
                        h.tap()
                        setSelectedDoctorId(doc.id)
                      }}
                      className={`p-2.5 rounded-xl border text-right text-xs transition-colors flex items-center justify-between cursor-pointer ${
                        selectedDoctorId === doc.id
                          ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200 font-bold'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="truncate">{doc.name}</span>
                      <span className="text-3xs text-slate-400 font-normal">{doc.specialty}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : currentStep === 2 ? (
            /* ── STEP 2: انتخاب روز و ساعت ─────────────────────────────── */
            <div className="space-y-4">
              <h3 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100">
                ۲. انتخاب روز و ساعت نوبت:
              </h3>

              {/* Date Selector Pills */}
              <div>
                <label className="block text-2xs font-bold text-slate-500 dark:text-slate-400 mb-2">
                  روزهای فعال کلینیک:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    'فردا (شنبه)',
                    'یکشنبه',
                    'دوشنبه',
                    'سه‌شنبه',
                    'چهارشنبه',
                    'پنجشنبه',
                  ].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        h.tap()
                        setSelectedDate(d)
                      }}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all text-center cursor-pointer ${
                        selectedDate === d
                          ? 'border-emerald-500 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Time Slots Grid */}
              <div>
                <label className="block text-2xs font-bold text-slate-500 dark:text-slate-400 mb-2">
                  ساعت‌های قابل رزرو (اسلات خالی):
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {SAMPLE_TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        h.tap()
                        setSelectedTimeSlot(slot)
                      }}
                      className={`py-2 px-2 rounded-xl border text-xs font-mono font-bold transition-all text-center cursor-pointer ${
                        selectedTimeSlot === slot
                          ? 'border-emerald-500 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-emerald-300'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              {/* Chosen summary */}
              <div className="p-3 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
                <span>زمان انتخابی شما:</span>
                <span className="font-black">
                  {selectedDate} — ساعت {selectedTimeSlot}
                </span>
              </div>
            </div>
          ) : (
            /* ── STEP 3: سوابق سلامت و بیعانه ──────────────────────────── */
            <div className="space-y-4">
              <h3 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100">
                ۳. اطلاعات تماس و سوابق پزشکی:
              </h3>

              <div className="space-y-3">
                <div>
                  <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                    نام و نام خانوادگی بیمار:
                  </label>
                  <input
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="مثال: علی مرادی"
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      شماره موبایل (جهت ارسال پیامک):
                    </label>
                    <input
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                      dir="ltr"
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-mono font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      کد ملی:
                    </label>
                    <input
                      value={nationalId}
                      onChange={(e) => setNationalId(e.target.value)}
                      placeholder="۰۰۱۸۳۷۴۶۲۱"
                      dir="ltr"
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-xs font-mono font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {/* Health Questionnaire Toggles */}
                <div className="p-3 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 space-y-2">
                  <span className="text-3xs font-black text-amber-800 dark:text-amber-300 flex items-center gap-1">
                    <AlertTriangle size={13} /> سوابق پزشکی و هشدارهای بالینی (اختیاری):
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-3xs font-bold text-slate-700 dark:text-slate-300">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasPenicillinAllergy}
                        onChange={(e) => setHasPenicillinAllergy(e.target.checked)}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>حساسیت دارویی (پنی‌سیلین)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasCardiacPressure}
                        onChange={(e) => setHasCardiacPressure(e.target.checked)}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>فشار خون یا بیماری قلبی</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasDiabetes}
                        onChange={(e) => setHasDiabetes(e.target.checked)}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>دیابت یا قند خون بالا</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isPregnant}
                        onChange={(e) => setIsPregnant(e.target.checked)}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>بارداری یا شیردهی</span>
                    </label>
                  </div>
                </div>

                {/* Deposit Payment Card */}
                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
                  <div className="text-right">
                    <span className="text-3xs text-emerald-700 dark:text-emerald-400 font-bold">
                      مبلغ بیعانه جهت تثبیت نوبت:
                    </span>
                    <p className="text-sm font-black text-emerald-900 dark:text-emerald-100">
                      {formatCurrency(selectedService.depositAmount)} تومان
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-3xs font-bold flex items-center gap-1">
                    <CreditCard size={13} />
                    <span>پرداخت اینترنتی امن</span>
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Bottom Action Bar (Matching Image 4) ──────────────────────── */}
        {!confirmedBooking && (
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePrevStep}
              className="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer"
            >
              {currentStep === 1 ? 'انصراف' : 'مرحله قبل'}
            </button>

            <button
              type="button"
              onClick={handleNextStep}
              disabled={isSubmitting}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-black text-xs shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 touch-manipulation"
            >
              {isSubmitting ? (
                <span>در حال ثبت...</span>
              ) : currentStep === 1 ? (
                <>
                  <span>مرحله بعد: انتخاب روز و ساعت</span>
                  <ChevronLeft size={16} />
                </>
              ) : currentStep === 2 ? (
                <>
                  <span>مرحله بعد: سوابق سلامت و بیعانه</span>
                  <ChevronLeft size={16} />
                </>
              ) : (
                <>
                  <span>تأیید نهایی و پرداخت بیعانه</span>
                  <Check size={16} strokeWidth={2.6} />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
