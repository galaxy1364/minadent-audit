import React, { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  Check,
  X,
  AlertTriangle,
  Loader2,
  Edit2,
  Plus,
  Eye,
  ChevronLeft,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react'
import { h, startContinuousHaptic, stopContinuousHaptic } from '../lib/haptics'
import { chimes } from '../lib/chimes'
import { useBackDismiss } from '../lib/useBackDismiss'

// ─────────────────────────────────────────────────────────────────
// Enterprise Multi-Step Wizard System
// Flow: 1. Preview → 2. Confirm (hold-to-commit) → 3. Executing → 4. Done
// iOS 27 liquid-glass aesthetic with morphing transitions
// ─────────────────────────────────────────────────────────────────

// MOD-UI-011: there is deliberately no 'delete' variant. The project
// permanently deletes nothing — src/lib/api.ts contains zero delete
// calls — so a dialog that shows a red bin and promises a permanent
// operation was describing something the app cannot do. Removing the
// variant makes that lie unrepresentable rather than merely corrected.
export type ConfirmActionType = 'create' | 'edit' | 'status'

export interface PreviewField {
  label: string
  value: string | React.ReactNode
  icon?: React.ReactNode
  highlight?: boolean
}

export interface ConfirmActionConfig {
  type: ConfirmActionType
  title: string
  fields: PreviewField[]
  onConfirm: () => Promise<void>
  confirmLabel?: string
  warning?: string
}

const typeMeta = {
  create: {
    icon: <Plus size={28} />,
    color: 'from-teal-500 to-teal-700',
    bg: 'bg-teal-50 dark:bg-teal-950/40',
    text: 'text-teal-700 dark:text-teal-300',
    ring: 'ring-teal-200 dark:ring-teal-800',
    label: 'ثبت جدید',
  },
  edit: {
    icon: <Edit2 size={28} />,
    color: 'from-sky-500 to-sky-700',
    bg: 'bg-sky-50 dark:bg-sky-950/40',
    text: 'text-sky-700 dark:text-sky-300',
    ring: 'ring-sky-200 dark:ring-sky-800',
    label: 'ویرایش',
  },
  status: {
    icon: <Check size={28} />,
    color: 'from-emerald-500 to-emerald-700',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    text: 'text-emerald-700 dark:text-emerald-300',
    ring: 'ring-emerald-200 dark:ring-emerald-800',
    label: 'تغییر وضعیت',
  },
}

type WizardStep = 'preview' | 'confirm' | 'executing' | 'done'

const stepOrder: WizardStep[] = ['preview', 'confirm', 'executing', 'done']
const stepLabels = ['پیش‌نمایش', 'تایید', 'اجرا', 'اتمام']

export function ConfirmAction({ config, onClose }: { config: ConfirmActionConfig | null; onClose: () => void }) {
  const [step, setStep] = useState<WizardStep>('preview')
  const [executing, setExecuting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [holdProgress, setHoldProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const holdDone = useRef(false)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!config) return
    const previous = document.activeElement as HTMLElement | null
    panelRef.current?.focus()
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [config])

  useEffect(() => {
    if (holdTimer.current) clearInterval(holdTimer.current)
    holdTimer.current = null
    stopContinuousHaptic()
    if (config) {
      setStep('preview')
      setExecuting(false)
      setProgress(0)
      setHoldProgress(0)
      setError(null)
      holdDone.current = false
    }
  }, [config])

  // Escape closes the confirmation (unless mid-execution, to avoid
  // interrupting a save that's already running).
  useEffect(() => {
    if (!config) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && step !== 'executing') {
        h.cancel()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [config, step, onClose])

  // iOS edge-swipe-back / Android back gesture closes the dialog instead of
  // navigating the page underneath it away, unless a save is mid-flight.
  useBackDismiss(!!config, () => {
    if (step !== 'executing') onClose()
  })

  // ── Progress bar animation during execution ──
  useEffect(() => {
    if (step === 'executing') {
      setProgress(0)
      const t = setInterval(() => setProgress((p) => Math.min(p + 4, 90)), 50)
      return () => clearInterval(t)
    }
    return undefined
  }, [step])

  const goToConfirm = useCallback(() => {
    h.transition()
    chimes.playPop()
    setStep('confirm')
  }, [])

  const goBackToPreview = useCallback(() => {
    h.cancel()
    chimes.playPop()
    setStep('preview')
  }, [])

  const handleExecute = useCallback(async () => {
    if (!config || holdDone.current) return
    holdDone.current = true
    h.confirm()
    setStep('executing')
    setExecuting(true)
    try {
      await config.onConfirm()
      setProgress(100)
      h.success()
      chimes.playSuccess()
      setStep('done')
      setTimeout(() => {
        h.release()
        onClose()
      }, 1100)
    } catch (err: any) {
      h.error()
      chimes.playWarning()
      setError(err?.message || 'خطای ناشناخته')
      setStep('preview')
      setExecuting(false)
      holdDone.current = false
    }
  }, [config, onClose])

  // ── Hold-to-commit gesture (iOS 27 "prepared" haptic) ──
  const startHold = useCallback(() => {
    if (!config || holdDone.current || holdTimer.current) return
    holdDone.current = false
    setHoldProgress(0)
    startContinuousHaptic('soft', 60)
    let p = 0
    holdTimer.current = setInterval(() => {
      p += 4
      setHoldProgress(p)
      if (p >= 100) {
        if (holdTimer.current) clearInterval(holdTimer.current)
        holdTimer.current = null
        stopContinuousHaptic()
        h.confirm()
        handleExecute()
      }
    }, 22)
  }, [config, handleExecute])

  const cancelHold = useCallback(() => {
    if (holdTimer.current) {
      clearInterval(holdTimer.current)
      holdTimer.current = null
    }
    if (!holdDone.current) {
      stopContinuousHaptic()
      h.cancel()
      setHoldProgress(0)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (holdTimer.current) clearInterval(holdTimer.current)
      stopContinuousHaptic()
    }
  }, [])

  if (!config) return null
  const meta = typeMeta[config.type]
  const currentStepIdx = stepOrder.indexOf(step)

  return createPortal(
    <div
      className="app-modal-overlay fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={executing ? undefined : onClose}
    >
      <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-md" aria-hidden="true" onClick={executing ? undefined : onClose} />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`تأیید ${config.title}`}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return
          const panel = panelRef.current
          if (!panel) return
          const items = panel.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
          if (!items.length) {
            event.preventDefault()
            panel.focus()
            return
          }
          const first = items[0],
            last = items[items.length - 1]
          if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }}
        className="relative w-full sm:max-w-md h-[92dvh] sm:h-auto sm:max-h-[90dvh] flex flex-col clinical-bento-card rounded-t-dialog sm:rounded-dialog shadow-2xl overflow-hidden wizard-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header with gradient + glass (Compact iOS 27) ── */}
        <div className={`relative px-4 pt-3.5 pb-3 sm:px-6 sm:pt-5 sm:pb-4 shrink-0 ${meta.bg} overflow-hidden`}>
          {/* Decorative blur orbs */}
          <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-white/30 dark:bg-white/10 blur-2xl" />
          <div className="absolute -bottom-4 -left-4 w-24 h-24 rounded-full bg-white/20 dark:bg-white/5 blur-xl" />

          <div className="relative flex items-center gap-3">
            <div
              className={`w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-gradient-to-br ${meta.color} flex items-center justify-center text-white shadow-lg press-scale-lg ring-4 ring-white/50 dark:ring-white/20 shrink-0`}
            >
              {step === 'done' ? (
                <Check size={24} />
              ) : step === 'executing' ? (
                <Loader2 size={24} className="animate-spin" />
              ) : (
                meta.icon
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-3xs font-bold uppercase tracking-wider ${meta.text}`}>{meta.label}</p>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-100 leading-tight truncate">
                {config.title}
              </h3>
            </div>
            {!executing && step !== 'done' && (
              <button
                onClick={() => {
                  h.cancel()
                  chimes.playPop()
                  onClose()
                }}
                aria-label="بستن"
                className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/70 dark:bg-slate-800/70 text-slate-500 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-all press-scale touch-manipulation shrink-0"
              >
                <X size={18} strokeWidth={2.4} />
              </button>
            )}
          </div>

          {/* ── Step progress dots ── */}
          {step !== 'done' && (
            <div className="relative flex items-center gap-1.5 mt-2.5 sm:mt-3.5">
              {stepOrder.slice(0, 3).map((s, i) => {
                const idx = i
                const isCurrent = idx === currentStepIdx
                const isDone = idx < currentStepIdx
                return (
                  <React.Fragment key={s}>
                    <div
                      className={`h-1.5 rounded-full transition-all-spring ${isCurrent ? 'w-8 bg-slate-700 dark:bg-slate-300' : isDone ? 'w-4 bg-slate-400 dark:bg-slate-500' : 'w-4 bg-slate-300/60 dark:bg-slate-700'}`}
                    />
                  </React.Fragment>
                )
              })}
              <span className="text-3xs font-bold text-slate-500 dark:text-slate-400 mr-auto">
                {stepLabels[currentStepIdx]}
              </span>
            </div>
          )}
        </div>

        {/* ── Error banner ── */}
        {error && (
          <div className="mx-4 sm:mx-6 mt-3 shrink-0 flex items-center gap-2 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 wizard-slide-up">
            <AlertTriangle size={16} className="text-rose-600 dark:text-rose-400 flex-shrink-0" />
            <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{error}</p>
          </div>
        )}

        {/* ── Step: Preview (Zero-scroll 2-column compact summary + sticky footer) ── */}
        {step === 'preview' && (
          <div className="flex flex-col flex-1 min-h-0 wizard-slide-up">
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 sm:px-6 sm:py-4">
              <div className="flex items-center gap-1.5 mb-2.5">
                <Eye size={14} className="text-slate-400" />
                <p className="text-2xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  پیش‌نمایش اطلاعات
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {config.fields.map((f, i) => {
                  const isWide = Boolean(f.highlight) || (typeof f.value === 'string' && f.value.length > 26)
                  return (
                    <div
                      key={i}
                      className={`flex items-center gap-2.5 p-2.5 sm:p-3 rounded-2xl field-stagger ${isWide ? 'col-span-2' : 'col-span-1'} ${f.highlight ? `${meta.bg} border ${meta.ring} ring-1` : 'bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800'}`}
                      style={{ animationDelay: `${i * 40}ms` }}
                    >
                      {f.icon && (
                        <div className={`flex-shrink-0 ${f.highlight ? meta.text : 'text-slate-400 dark:text-slate-500'}`}>
                          {f.icon}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-3xs text-slate-500 dark:text-slate-400 font-medium leading-tight">{f.label}</p>
                        <p
                          className={`text-xs sm:text-sm font-bold ${f.highlight ? 'text-slate-800 dark:text-slate-100' : 'text-slate-700 dark:text-slate-200'} truncate mt-0.5`}
                        >
                          {f.value}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>

              {config.warning && (
                <div
                  className="flex items-start gap-2 mt-2.5 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 wizard-slide-up"
                  style={{ animationDelay: `${config.fields.length * 40}ms` }}
                >
                  <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">{config.warning}</p>
                </div>
              )}
            </div>

            <div className="shrink-0 flex gap-2 px-4 py-3 sm:px-6 sm:py-4 pb-safe border-t border-slate-200/70 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
              <button
                onClick={() => {
                  h.cancel()
                  chimes.playPop()
                  onClose()
                }}
                className="flex-1 min-h-[46px] py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition-all-smooth press-scale touch-manipulation"
              >
                انصراف
              </button>
              <button
                onClick={goToConfirm}
                className={`flex-1 min-h-[46px] py-3 rounded-2xl font-bold text-sm text-white transition-all-smooth press-scale bg-gradient-to-br ${meta.color} shadow-lg touch-manipulation`}
              >
                ادامه و تایید
              </button>
            </div>
          </div>
        )}

        {/* ── Step: Confirm (hold-to-commit — always centered & visible without scroll) ── */}
        {step === 'confirm' && (
          <div className="flex flex-col flex-1 justify-between px-4 py-4 sm:px-6 sm:py-5 pb-safe wizard-slide-up overflow-y-auto">
            <div className="my-auto">
              <div className="flex flex-col items-center text-center mb-4">
                <div
                  className={`w-14 h-14 rounded-full ${meta.bg} flex items-center justify-center mb-2.5 ring-4 ring-white dark:ring-slate-800 shadow-lg`}
                >
                  <ShieldCheck size={26} className={meta.text} />
                </div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">تایید نهایی</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-[260px]">
                  برای ثبت قطعی، دکمه زیر را فشار داده و نگه دارید
                </p>
              </div>

              {/* Mini summary */}
              <div className="flex flex-wrap gap-1.5 mb-5 justify-center">
                {config.fields.slice(0, 4).map((f, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-3xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60"
                  >
                    {f.label}: {typeof f.value === 'string' ? f.value : '...'}
                  </span>
                ))}
              </div>
            </div>

            {/* Hold-to-commit button */}
            <div className="relative shrink-0">
              <button
                type="button"
                onPointerDown={startHold}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onBlur={cancelHold}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  if (!event.repeat) startHold()
                }}
                onKeyUp={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  cancelHold()
                }}
                className={`relative w-full py-4 rounded-2xl font-bold text-sm text-white overflow-hidden transition-all-smooth bg-gradient-to-br ${meta.color} shadow-lg select-none touch-none ${holdProgress > 0 ? 'scale-[0.98]' : 'press-scale'}`}
              >
                {/* Fill overlay */}
                <div
                  className={`absolute inset-0 bg-white/25 transition-none`}
                  style={{ clipPath: `inset(0 ${100 - holdProgress}% 0 0)` }}
                />
                <div className="relative flex items-center justify-center gap-2">
                  {holdProgress > 0 ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>در حال آماده‌سازی... {Math.round(holdProgress)}%</span>
                    </>
                  ) : (
                    <>
                      <Zap size={16} />
                      <span>{config.confirmLabel || 'تایید و اجرا'} — نگه دارید</span>
                    </>
                  )}
                </div>
              </button>

              {/* Progress ring around button during hold */}
              {holdProgress > 0 && holdProgress < 100 && (
                <div className="absolute -inset-1 rounded-dialog pointer-events-none">
                  <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <rect
                      x="2"
                      y="2"
                      width="96"
                      height="96"
                      rx="18"
                      ry="18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1"
                      className={meta.text}
                      strokeDasharray={`${holdProgress * 3.84} 384`}
                      strokeLinecap="round"
                      opacity="0.3"
                    />
                  </svg>
                </div>
              )}
            </div>

            <button
              onClick={goBackToPreview}
              className="w-full mt-3 py-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center gap-1 press-scale touch-manipulation"
            >
              <ChevronLeft size={14} />
              بازگشت به پیش‌نمایش
            </button>
          </div>
        )}

        {/* ── Step: Executing ── */}
        {step === 'executing' && (
          <div className="px-6 py-10 flex flex-col items-center">
            {/* Circular progress */}
            <div className="relative w-24 h-24 mb-4">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  className={meta.text}
                  strokeDasharray={`${progress * 2.76} 276`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dasharray 0.1s linear' }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 size={28} className={`animate-spin ${meta.text}`} />
              </div>
            </div>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">در حال اجرای عملیات...</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{Math.round(progress)}%</p>
          </div>
        )}

        {/* ── Step: Done ── */}
        {step === 'done' && (
          <div className="px-6 py-12 flex flex-col items-center wizard-done-pop">
            <div
              className={`w-20 h-20 rounded-full bg-gradient-to-br ${meta.color} flex items-center justify-center mb-4 shadow-xl ring-4 ring-white dark:ring-slate-800`}
            >
              <Check size={32} className="text-white" />
            </div>
            <div className="flex items-center gap-1.5 mb-1">
              <Sparkles size={14} className={meta.text} />
              <p className="text-base font-extrabold text-slate-800 dark:text-slate-100">با موفقیت انجام شد</p>
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500">عملیات تکمیل شد</p>

            {/* Confetti sparkles */}
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 rounded-full"
                style={{
                  background: ['#0d9488', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6'][i],
                  top: `${20 + Math.random() * 40}%`,
                  left: `${15 + Math.random() * 70}%`,
                  animation: `sparkle-out 0.8s ${i * 0.06}s ease-out both`,
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}

// ── Hook ─────────────────────────────────────────────────────────

export function useConfirmAction() {
  const [config, setConfig] = useState<ConfirmActionConfig | null>(null)

  const confirmAction = useCallback((cfg: ConfirmActionConfig) => {
    h.impact()
    chimes.playPop()
    setConfig(cfg)
  }, [])

  const close = useCallback(() => setConfig(null), [])

  return { config, confirmAction, close, ConfirmActionModal: <ConfirmAction config={config} onClose={close} /> }
}
