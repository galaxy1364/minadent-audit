import { clinicLocalDate } from '../lib/clinicDate'
import { useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import {
  CheckCircle2,
  Calendar,
  Phone,
  User,
  MessageSquare,
  ArrowRight,
  Copy,
  Check,
  Navigation,
  MapPin,
  Clock,
} from 'lucide-react'
import { publicClinicContact } from '../lib/publicClinicContact'
import { MinadentLogo } from '../components/MinadentLogo'
import { PersianCalendar } from '../components/PersianCalendar'
import { DentifyProSelfBookingModal } from '../components/DentifyProSelfBookingModal'
import { secureTrackingCode } from '../lib/secureId'
import { toJalaliStringPretty, toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'

import { DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_ANON_KEY } from '../lib/supabase'

const CLINIC_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
// A separate, minimal client with NO session persistence — this page
// is public and unauthenticated by design, so it must never touch the
// staff app's own login session in localStorage.
const publicClient = createClient(
  DEFAULT_SUPABASE_URL || 'http://localhost:54321',
  DEFAULT_SUPABASE_ANON_KEY || 'missing-key',
  { auth: { persistSession: false } }
)

const contact = publicClinicContact(import.meta.env)
const CLINIC_PHONE = contact.phone
const CLINIC_PHONE_DISPLAY = contact.phone ? toPersianDigits(contact.phone) : ''
const CLINIC_ADDRESS = contact.address
const CLINIC_LAT = contact.coordinates?.lat
const CLINIC_LNG = contact.coordinates?.lng

function normalizePhone(str: string): string {
  return str
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d).toString())
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString())
    .replace(/\s+/g, '')
    .trim()
}

export default function PublicBooking() {
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [trackingCode, setTrackingCode] = useState('')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [selfBookingModalOpen, setSelfBookingModalOpen] = useState(false)

  const timeSlots = ['۰۹:۰۰', '۱۰:۰۰', '۱۱:۰۰', '۱۲:۰۰', '۱۵:۰۰', '۱۶:۰۰', '۱۷:۰۰', '۱۸:۰۰']

  const handleCopyTrackingCode = () => {
    if (!trackingCode) return
    navigator.clipboard?.writeText(trackingCode)
    setCopied(true)
    h.tap()
    chimes.playSuccess()
    setTimeout(() => setCopied(false), 2500)
  }

  const handleSubmit = async () => {
    setError('')
    const cleanPhone = normalizePhone(phone)
    if (!fullName.trim() || !cleanPhone) {
      chimes.playWarning()
      setError('نام و شماره تماس الزامی است')
      return
    }
    if (!/^09\d{9}$/.test(cleanPhone)) {
      chimes.playWarning()
      setError('شماره موبایل نامعتبر است (مثال: ۰۹۱۲۳۴۵۶۷۸۹)')
      return
    }
    setSubmitting(true)
    // تولید کد پیگیری منحصربه‌فرد برای مراجع
    const generatedCode = secureTrackingCode('MN', 5)
    try {
      const { error: insertError } = await publicClient.from('online_booking_requests').insert({
        clinic_id: CLINIC_ID,
        full_name: fullName.trim(),
        phone: cleanPhone,
        preferred_date: date || null,
        preferred_time: time || null,
        reason: reason.trim() ? `${reason.trim()} [کد پیگیری: ${generatedCode}]` : `[کد پیگیری: ${generatedCode}]`,
        status: 'pending',
      })
      if (insertError) throw insertError
      h.success()
      chimes.playSuccess()
      setTrackingCode(generatedCode)
      setDone(true)
    } catch {
      chimes.playWarning()
      setError('خطا در ثبت درخواست — لطفاً دوباره تلاش کنید یا با مطب تماس بگیرید')
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    h.tap()
    setFullName('')
    setPhone('')
    setDate('')
    setTime('')
    setReason('')
    setTrackingCode('')
    setDone(false)
    setError('')
  }

  if (done) {
    return (
      <div
        className="h-[100dvh] overflow-y-auto pt-safe pb-safe flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 sm:p-6"
        dir="rtl"
      >
        <div className="clinical-bento-card max-w-md w-full p-6 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400 shadow-sm animate-bounce">
            <CheckCircle2 size={32} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white mb-1">درخواست شما با موفقیت ثبت شد</h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              همکاران ما در کلینیک دندانپزشکی مینا به‌زودی جهت هماهنگی نهایی با شماره{' '}
              <span dir="ltr" className="font-mono font-bold text-primary-600 inline-block">
                {toPersianDigits(normalizePhone(phone))}
              </span>{' '}
              تماس خواهند گرفت.
            </p>
          </div>

          {/* کارت کد رهگیری */}
          <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-3 flex items-center justify-between">
            <div className="text-right">
              <span className="text-2xs text-slate-500 dark:text-slate-400 block">کد رهگیری نوبت:</span>
              <span className="font-mono font-black text-slate-900 dark:text-slate-100 text-base tracking-wider">{trackingCode}</span>
            </div>
            <button
              onClick={handleCopyTrackingCode}
              type="button"
              aria-label={copied ? 'کد رهگیری کپی شد' : 'کپی کد رهگیری نوبت'}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 transition-colors shadow-xs touch-manipulation"
            >
              {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              <span>{copied ? 'کپی شد' : 'کپی کد'}</span>
            </button>
          </div>

          {/* تماس سریع و ساعت کاری */}
          <div className="bg-primary-50/70 border border-primary-100 rounded-2xl p-3.5 text-right space-y-2 text-xs text-slate-700">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-primary-900">
                <Phone size={14} className="text-primary-600" />
                تلفن پذیرش کلینیک:
              </span>
              {CLINIC_PHONE ? (
                <a
                  href={`tel:${CLINIC_PHONE}`}
                  dir="ltr"
                  className="font-mono font-bold text-primary-700 hover:text-primary-800 underline"
                >
                  {CLINIC_PHONE_DISPLAY}
                </a>
              ) : (
                <span>تلفن پذیرش هنوز ثبت نشده است</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-slate-600 text-2xs">
              <Clock size={14} className="text-slate-400" />
              <span>{contact.hours || 'ساعت کاری هنوز ثبت نشده است'}</span>
            </div>
            <div className="flex items-start gap-1.5 text-slate-600 text-2xs pt-1 border-t border-primary-100/60">
              <MapPin size={14} className="text-slate-400 shrink-0 mt-0.5" />
              <span>{CLINIC_ADDRESS || 'نشانی مطب هنوز ثبت نشده است'}</span>
            </div>
          </div>

          {/* دکمه‌های مسیریابی هوشمند */}
          {contact.coordinates && (
            <div className="pt-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                <Navigation size={14} className="text-primary-600" />
                <span>مسیریابی سریع به کلینیک:</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <a
                  href={`https://nshn.ir/?lat=${CLINIC_LAT}&lng=${CLINIC_LNG}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 px-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors text-center border border-blue-200/60"
                >
                  نقشه نشان
                </a>
                <a
                  href={`https://balad.ir/location?latitude=${CLINIC_LAT}&longitude=${CLINIC_LNG}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 px-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-colors text-center border border-emerald-200/60"
                >
                  نقشه بلد
                </a>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${CLINIC_LAT},${CLINIC_LNG}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 px-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors text-center border border-slate-200"
                >
                  گوگل مپ
                </a>
              </div>
            </div>
          )}
          <button
            onClick={resetForm}
            className="w-full py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
          >
            <span>ثبت درخواست نوبت جدید</span>
            <ArrowRight size={14} className="rotate-180" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-[100dvh] overflow-y-auto pt-safe pb-safe bg-[#F7F4EE] dark:bg-[#080A0F]" dir="rtl">
      <div className="max-w-md mx-auto px-5 py-8">
        <div className="flex flex-col items-center mb-6">
          <MinadentLogo size={56} />
          <h1 className="text-lg font-extrabold text-stone-900 dark:text-white mt-3">درخواست نوبت آنلاین</h1>
          <p className="text-xs text-stone-500 dark:text-slate-400 mt-1">فرم زیر را پر کنید تا همکاران ما با شما تماس بگیرند</p>
        </div>

        {/* ── Bolt Dental Care Patient Self-Booking Portal Launcher ── */}
        <div className="mb-4 p-4 glass-card space-y-3">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded-full bg-teal-600/15 dark:bg-teal-500/20 text-teal-800 dark:text-teal-200 border border-teal-300/60 dark:border-teal-600/40 text-2xs font-mono font-bold">
              Self-Booking
            </span>
            <span className="text-xs font-black text-slate-800 dark:text-slate-100">رزرو ۲۴ ساعته</span>
          </div>
          <div>
            <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">پورتال نوبت‌دهی آنلاین مستقیم کلینیک</h2>
            <p className="text-2xs text-slate-600 dark:text-slate-300 mt-0.5">
              ثبت مستقیم درخواست در سامانه پذیرش کلینیک با دریافت کد رهگیری معتبر
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              h.select()
              const formEl = document.getElementById('public-booking-form')
              formEl?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              ;(formEl?.querySelector('input') as HTMLInputElement | null)?.focus()
            }}
            className="w-full min-h-[44px] py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white active:scale-98 font-black text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5 touch-manipulation"
            data-testid="public-booking-self-booking-btn"
          >
            <span>شروع ثبت نوبت آنلاین</span>
            <ArrowRight size={14} className="rotate-180 text-white" />
          </button>
        </div>

        <div id="public-booking-form" className="clinical-bento-card rounded-2xl p-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <User size={14} /> نام و نام خانوادگی *
            </label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="نام کامل"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-base focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 flex items-center gap-1.5">
              <Phone size={14} /> شماره تماس *
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09xxxxxxxxx"
              dir="ltr"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-base text-left focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 flex items-center gap-1.5">
              <Calendar size={14} /> تاریخ ترجیحی (اختیاری)
            </label>
            <PersianCalendar selectedDate={date || clinicLocalDate()} onDateSelect={setDate} />
            {date && <p className="text-xs text-primary-600 mt-1.5">انتخاب‌شده: {toJalaliStringPretty(date)}</p>}
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5">بازه‌ی ساعت ترجیحی (اختیاری)</label>
            <div className="grid grid-cols-4 gap-1.5">
              {timeSlots.map((t) => (
                <button
                  key={t}
                  onClick={() => setTime(t)}
                  className={`py-2 rounded-xl text-xs font-bold ${time === t ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-600'}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 mb-1.5 flex items-center gap-1.5">
              <MessageSquare size={14} /> دلیل مراجعه (اختیاری)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="مثلاً: درد دندان، مشاوره ایمپلنت..."
              className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>

          {error && <p className="text-xs text-error-600 bg-error-50 p-2.5 rounded-xl">{error}</p>}

          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full py-3 rounded-2xl bg-primary-700 text-white font-bold text-sm disabled:opacity-60 hover:bg-primary-700 transition-colors shadow-sm"
          >
            {submitting ? 'در حال ارسال...' : 'ثبت درخواست نوبت'}
          </button>
          <p className="text-2xs text-slate-400 text-center">
            این یک درخواست است، نوبت شما پس از تماس همکاران ما نهایی می‌شود.
          </p>
        </div>

        {/* اطلاعات تماس پذیرش در پایین صفحه */}
        <div className="mt-4 text-center space-y-1 text-xs text-slate-500">
          <p>
            نیاز به راهنمایی فوری دارید؟{' '}
            <a href={`tel:${CLINIC_PHONE}`} className="font-bold text-primary-600 hover:text-primary-700 underline">
              تماس با پذیرش کلینیک ({CLINIC_PHONE_DISPLAY})
            </a>
          </p>
          <p className="text-2xs text-slate-400">ساعات پاسخگویی: شنبه تا چهارشنبه ۹ الی ۲۰ — پنجشنبه ۹ الی ۱۴</p>
        </div>
      </div>

      <DentifyProSelfBookingModal
        open={selfBookingModalOpen}
        onClose={() => setSelfBookingModalOpen(false)}
        onSuccess={(data) => {
          setFullName(data.patientName)
          setPhone(data.phone)
          setTrackingCode(data.trackingCode)
          setDone(true)
        }}
      />
    </div>
  )
}
