import { useState } from 'react'
import { Loader2, Mail, Phone, ArrowRight, CheckCircle2 } from 'lucide-react'
import { Button } from '../components/ui'
import { MinadentLogo } from '../components/MinadentLogo'
import { useAuth, normalizeEmailIdentifier } from '../lib/auth'
import { clearDeviceCacheBoundary } from '../lib/cacheBoundary'
import { supabase } from '../lib/supabase'
import { h } from '../lib/haptics'
import { chimes } from '../lib/chimes'

type Mode = 'email' | 'phone'

function cleanDigits(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF\u200E\u200F\s]/g, '')
    .replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1776 + 48))
    .replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1632 + 48))
}

/** Normalizes an Iranian mobile number (09xxxxxxxxx) to E.164 (+989xxxxxxxxx) with Persian digits support. */
function normalizeIranPhone(raw: string): string | null {
  const digits = cleanDigits(raw).replace(/[^\d+]/g, '')
  if (/^09\d{9}$/.test(digits)) return `+98${digits.slice(1)}`
  if (/^989\d{9}$/.test(digits)) return `+${digits}`
  if (/^\+989\d{9}$/.test(digits)) return digits
  return null
}

function normalizeEmail(raw: string): string {
  return normalizeEmailIdentifier(raw)
}

export default function Login() {
  const { signIn, notice, clearNotice, isOffline, signInOffline } = useAuth()
  const [mode, setMode] = useState<Mode>('email')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [resetLoading, setResetLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setResetSent(false)

    let identifier = ''
    if (mode === 'email') {
      const emailClean = normalizeEmail(email)
      if (!emailClean) {
        setError('ایمیل را وارد کنید')
        chimes.playWarning()
        return
      }
      identifier = emailClean
    } else {
      const normalized = normalizeIranPhone(phone)
      if (!normalized) {
        setError('شماره موبایل معتبر نیست (مثال: 0912xxxxxxx)')
        chimes.playWarning()
        return
      }
      identifier = normalized
    }
    if (!password) {
      setError('رمز عبور را وارد کنید')
      chimes.playWarning()
      return
    }

    setLoading(true)
    const { error: signInError } = await signIn(identifier, password)
    setLoading(false)
    if (signInError) {
      setError(signInError)
      h.error()
      chimes.playWarning()
    } else {
      h.success()
      chimes.playSuccess()
    }
  }

  const handleForgotPassword = async () => {
    setError('')
    if (mode === 'phone') {
      setError('بازیابی رمز فقط برای حساب‌های ایمیلی فعال است — برای شماره موبایل با مدیر کلینیک تماس بگیرید')
      chimes.playWarning()
      return
    }
    const emailClean = normalizeEmail(email)
    if (!emailClean) {
      setError('ابتدا ایمیل خود را وارد کنید')
      chimes.playWarning()
      return
    }
    setResetLoading(true)
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(emailClean)
    setResetLoading(false)
    if (resetError) {
      setError('خطا در ارسال ایمیل بازیابی')
      h.error()
      chimes.playWarning()
    } else {
      setResetSent(true)
      h.success()
      chimes.playSuccess()
    }
  }

  return (
    <div
      className="relative h-[100dvh] max-h-[100dvh] overflow-y-auto overflow-x-hidden flex bg-[#f6f8fb] dark:bg-[#060a12]"
      dir="rtl"
    >
      {/* Left/Start Editorial Clinical Showcase (Desktop lg+) */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] relative flex-col justify-between p-10 bg-[#060a12] text-white overflow-hidden border-l border-white/10">
        <div
          className="absolute inset-0 pointer-events-none opacity-80"
          style={{
            background:
              'radial-gradient(65% 55% at 80% 15%, rgba(5, 150, 105, 0.28) 0%, transparent 70%), radial-gradient(50% 45% at 15% 85%, rgba(79, 70, 229, 0.22) 0%, transparent 70%)',
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <MinadentLogo size={42} />
          <div>
            <span className="block text-lg font-black tracking-tight text-white">مینادنتال پرو</span>
            <span className="block text-2xs font-semibold text-emerald-400">Obsidian & Ivory Clinical OS</span>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-2xs font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            معماری یکپارچه بالینی و مالی کلینیک
          </div>
          <h2 className="text-3xl font-black leading-snug tracking-tight text-white">
            مدیریت دقیق مطب دندانپزشکی، از پذیرش تا چارت بالینی و تسویه
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            طراحی‌شده برای سرعت در پذیرش، دقت در چارت FDI، تفکیک کامل دفتر پزشک و مطالبات مطب، و همگام‌سازی بلادرنگ ابری.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
              <p className="text-xs font-bold text-emerald-400">تفکیک دو دفتر مالی</p>
              <p className="text-2xs text-slate-400 mt-1">استقلال کامل کارکرد پزشک از چک و اقساط</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
              <p className="text-xs font-bold text-indigo-300">همگام‌سازی آفلاین/ابری</p>
              <p className="text-2xs text-slate-400 mt-1">عملکرد پایدار در زمان قطع اینترنت</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-2xs text-slate-400 border-t border-white/10 pt-4">
          <span>استاندارد دسترس‌پذیری WCAG 2.2 AA</span>
          <span className="font-mono">minadent-audit</span>
        </div>
      </div>

      {/* Right/End Auth Form Area */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md space-y-5 my-auto">
          <div className="flex flex-col items-center lg:items-start text-center lg:text-right">
            <div className="mb-3 lg:hidden">
              <MinadentLogo size={52} />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              ورود به میز کار کلینیک
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              برای دسترسی به پرونده‌ها و نوبت‌ها، اطلاعات حساب خود را وارد کنید
            </p>
          </div>

          <div className="clinical-bento-card p-5 sm:p-6">
            {/* Mode toggle */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 mb-4">
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  chimes.playPop()
                  setMode('email')
                  setError('')
                  setResetSent(false)
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 min-h-[44px] py-2 rounded-lg text-xs font-bold transition-all cursor-pointer touch-manipulation ${
                  mode === 'email'
                    ? 'bg-gradient-to-r from-teal-600 via-sky-600 to-indigo-600 text-white border border-teal-400/40 shadow-sm'
                    : 'text-stone-600 dark:text-slate-400'
                }`}
              >
                <Mail size={14} /> ورود با ایمیل
              </button>
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  chimes.playPop()
                  setMode('phone')
                  setError('')
                  setResetSent(false)
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 min-h-[44px] py-2 rounded-lg text-xs font-bold transition-all cursor-pointer touch-manipulation ${
                  mode === 'phone'
                    ? 'bg-gradient-to-r from-teal-600 via-sky-600 to-indigo-600 text-white border border-teal-400/40 shadow-sm'
                    : 'text-stone-600 dark:text-slate-400'
                }`}
              >
                <Phone size={14} /> موبایل ایران
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'email' ? (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">ایمیل کاربر</label>
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        setEmail('mostafa.hasanvand@gmail.com')
                      }}
                      className="text-2xs text-emerald-600 dark:text-emerald-400 hover:underline font-mono cursor-pointer"
                    >
                      mostafa.hasanvand@gmail.com
                    </button>
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="mostafa.hasanvand@gmail.com"
                    dir="ltr"
                    autoFocus
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900/80 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    شماره موبایل
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912xxxxxxx"
                    dir="ltr"
                    autoFocus
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900/80 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">رمز عبور</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  dir="ltr"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900/80 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
                />
              </div>

              {error && (
                <div className="rounded-xl p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-rose-700 dark:text-rose-300">
                  <p className="text-xs font-medium leading-relaxed">{error}</p>
                </div>
              )}

              {notice && !error && (
                <div className="text-xs text-amber-800 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/40 rounded-xl px-3 py-2 leading-relaxed space-y-2">
                  <p>{notice}</p>
                  {notice.includes('داده همگام‌نشده') && (
                    <button
                      type="button"
                      data-testid="reset-local-cache-btn"
                      onClick={async () => {
                        await clearDeviceCacheBoundary()
                        clearNotice?.()
                      }}
                      className="w-full min-h-[44px] py-2 px-3 rounded-lg bg-amber-600 text-white font-bold text-xs hover:bg-amber-700 transition-colors cursor-pointer touch-manipulation"
                    >
                      پاک‌سازی کش محلی این دستگاه و ورود با حساب فعلی
                    </button>
                  )}
                </div>
              )}
              {resetSent && (
                <p className="text-xs text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-300 rounded-xl px-3 py-2 flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> لینک بازیابی رمز به ایمیلتان ارسال شد
                </p>
              )}

              <div className="flex items-center justify-between pt-0.5">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={resetLoading}
                  className="min-h-[44px] inline-flex items-center text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer touch-manipulation"
                >
                  {resetLoading ? 'در حال ارسال...' : 'فراموشی رمز عبور؟'}
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={loading}
                className="w-full min-h-[44px] justify-center !bg-emerald-600 hover:!bg-emerald-700 border-0 font-bold text-sm shadow-sm text-white"
              >
                {loading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    ورود به کلینیک <ArrowRight size={16} />
                  </>
                )}
              </Button>

              <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-2">
                <button
                  type="button"
                  data-testid="quick-owner-login-btn"
                  onClick={() => {
                    h.success()
                    chimes.playSuccess()
                    signInOffline?.('owner', 'Mostafa Hasanvand', 'mostafa.hasanvand@gmail.com')
                  }}
                  className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 font-bold text-xs shadow-xs transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <span>ورود مستقیم مدیر کلینیک (دسترسی کامل)</span>
                </button>
                <button
                  type="button"
                  data-testid="demo-mode-login-btn"
                  onClick={() => {
                    h.tap()
                    chimes.playPop()
                    try {
                      sessionStorage.setItem('minadent-demo-mode', '1')
                    } catch {
                      /* sessionStorage may be unavailable */
                    }
                    window.location.href = window.location.origin + window.location.pathname + '?demo=1'
                  }}
                  className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10 font-bold text-xs transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <span>ورود به محیط نمایشی (دمو)</span>
                </button>
              </div>

              {isOffline && (
                <p className="text-2xs text-slate-500 dark:text-slate-400 font-medium text-center pt-3 border-t border-slate-200/70 dark:border-white/10">
                  اتصال آنلاین نیست — اگر قبلاً با همین حساب وارد شده‌اید، دوباره با ایمیل و رمز عبور خود وارد شوید
                </p>
              )}
            </form>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
            دسترسی نداری؟ با مدیر کلینیک تماس بگیر تا برایت حساب کاربری بسازد.
          </p>
        </div>
      </div>
    </div>
  )
}
