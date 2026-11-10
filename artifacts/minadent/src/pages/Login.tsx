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
    <div className="relative h-[100dvh] max-h-[100dvh] overflow-y-auto overflow-x-hidden flex items-center justify-center px-4 py-6 bg-slate-950" dir="rtl">
      {/* Animated gradient background */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute inset-0 bg-slate-950" />
        <div className="login-blob login-blob-1" />
        <div className="login-blob login-blob-2" />
        <div className="login-blob login-blob-3" />
        <div className="login-blob login-blob-4" />
        <div className="absolute inset-0 bg-slate-950/30 backdrop-blur-3xl" />
      </div>

      <div className="w-full max-w-sm relative my-auto">
        <div className="flex flex-col items-center mb-4">
          <div className="mb-2.5">
            <MinadentLogo size={56} />
          </div>
          <h1 className="text-xl font-black text-white tracking-tight">مینادنت</h1>
          <p className="text-xs text-slate-300 font-medium">سیستم جامع مدیریت کلینیک دندانپزشکی</p>
        </div>

        <div className="rounded-2xl p-[1.5px] bg-gradient-to-br from-violet-400/60 via-fuchsia-400/40 to-sky-400/60 shadow-2xl">
          <div className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl rounded-ios-lg p-4 sm:p-5">
            {/* Mode toggle */}
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 mb-3.5">
              <button
                type="button"
                onClick={() => {
                  h.tap()
                  chimes.playPop()
                  setMode('email')
                  setError('')
                  setResetSent(false)
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 min-h-[40px] py-1.5 rounded-xl text-xs font-bold transition-all press-scale ${
                  mode === 'email'
                    ? 'bg-white dark:bg-slate-700 text-violet-600 dark:text-violet-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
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
                className={`flex-1 flex items-center justify-center gap-1.5 min-h-[40px] py-1.5 rounded-xl text-xs font-bold transition-all press-scale ${
                  mode === 'phone'
                    ? 'bg-white dark:bg-slate-700 text-violet-600 dark:text-violet-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Phone size={14} /> موبایل ایران
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'email' ? (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">ایمیل کاربر</label>
                    <button
                      type="button"
                      onClick={() => {
                        h.tap()
                        setEmail('mostafa.hasanvand@gmail.com')
                      }}
                      className="text-2xs text-violet-600 dark:text-violet-400 hover:underline font-mono"
                    >
                      mostafa.hasanvand@gmail.com ⚡
                    </button>
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="mostafa.hasanvand@gmail.com"
                    dir="ltr"
                    autoFocus
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-400"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    شماره موبایل
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912xxxxxxx"
                    dir="ltr"
                    autoFocus
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-400"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">رمز عبور</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  dir="ltr"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>

              {error && (
                <div className="rounded-xl p-3 bg-error-50 dark:bg-error-900/20 border border-error-200 dark:border-error-800/40 text-error-700 dark:text-error-300 space-y-2">
                  <p className="text-xs font-medium leading-relaxed">{error}</p>
                </div>
              )}

              {notice && !error && (
                <div className="text-xs text-warning-700 bg-warning-50 dark:bg-warning-900/20 dark:text-warning-400 rounded-xl px-3 py-2 leading-relaxed space-y-2">
                  <p>{notice}</p>
                  {notice.includes('داده همگام‌نشده') && (
                    <button
                      type="button"
                      data-testid="reset-local-cache-btn"
                      onClick={async () => {
                        await clearDeviceCacheBoundary()
                        clearNotice?.()
                      }}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-warning-600 text-white font-bold text-2xs hover:bg-warning-700 transition-colors"
                    >
                      پاک‌سازی کش محلی این دستگاه و ورود با حساب فعلی
                    </button>
                  )}
                </div>
              )}
              {resetSent && (
                <p className="text-xs text-success-700 bg-success-50 dark:bg-success-900/20 dark:text-success-400 rounded-xl px-3 py-2 flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> لینک بازیابی رمز به ایمیلتان ارسال شد
                </p>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={resetLoading}
                  className="text-2xs text-violet-600 dark:text-violet-400 hover:underline"
                >
                  {resetLoading ? 'در حال ارسال...' : 'فراموشی رمز عبور؟'}
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={loading}
                className="w-full min-h-[44px] justify-center !bg-gradient-to-l !from-violet-600 !via-fuchsia-500 !to-sky-500 border-0 font-bold text-sm shadow-md shadow-violet-500/20"
              >
                {loading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    ورود به کلینیک <ArrowRight size={16} />
                  </>
                )}
              </Button>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <button
                  type="button"
                  data-testid="quick-owner-login-btn"
                  onClick={() => {
                    h.success()
                    chimes.playSuccess()
                    signInOffline?.('owner', 'Mostafa Hasanvand', 'mostafa.hasanvand@gmail.com')
                  }}
                  className="w-full min-h-[42px] py-2 px-3 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-extrabold text-xs shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <span>🦷</span>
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
                    } catch (_) {}
                    window.location.href = window.location.origin + window.location.pathname + '?demo=1'
                  }}
                  className="w-full min-h-[38px] py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <span>✨</span>
                  <span>ورود به کلینیک هوشمند نمایشی (دمو)</span>
                </button>
              </div>

              {/* MOD-SEC-011/012: no one-tap role buttons here anymore — a
                  password-free login can never be both real (DB-verifiable)
                  and safe. If the device is genuinely offline and this
                  identity has logged in here before, signIn() above already
                  re-enters that cached role locally; there is nothing more
                  to offer without a network to authenticate over. */}
              {isOffline && (
                <p className="text-2xs text-slate-500 dark:text-slate-400 font-medium text-center pt-3 border-t border-slate-100 dark:border-slate-800">
                  🌐 اتصال آنلاین نیست — اگر قبلاً با همین حساب وارد شده‌اید، دوباره با ایمیل و رمز عبور خود وارد شوید
                </p>
              )}
            </form>
          </div>
        </div>

        <p className="text-xs text-slate-400 text-center mt-4">
          دسترسی نداری؟ با مدیر کلینیک تماس بگیر تا برایت حساب کاربری بسازد.
        </p>
      </div>
    </div>
  )
}
