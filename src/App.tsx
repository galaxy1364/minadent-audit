import React, { useEffect, Component, type ErrorInfo, type ReactNode } from 'react'
import { Layout } from './components/Layout'
import { AuthProvider, useAuth } from './lib/auth'
import { initialSync } from './lib/sync'
import { runAutoBackupIfNeeded } from './lib/autoBackup'
import { DemoBanner } from './components/DemoBanner'
import { ConfirmDialogHost } from './components/ConfirmDialog'
import { logError } from './lib/errorLog'
import { isDemoMode } from './lib/demoMode'
import { initDevicePerformanceMode } from './lib/devicePerformance'
import {
  attachPushSubscriptionChangeListener,
  clearAppNotificationBadge,
  ensureLivePushSubscription,
} from './lib/notifications'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

export class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[App Crash Caught by AppErrorBoundary]:', error, errorInfo)
    logError(error, 'react', errorInfo.componentStack ?? undefined)
  }

  handleFullRecovery = () => {
    if (typeof caches !== 'undefined') {
      caches.keys().then((names) => Promise.all(names.map((n) => caches.delete(n)))).finally(() => {
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistrations().then((regs) => {
            regs.forEach((r) => r.unregister())
            window.location.reload()
          })
        } else {
          window.location.reload()
        }
      })
    } else {
      window.location.reload()
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-[100dvh] flex items-center justify-center p-4 bg-gradient-to-br from-slate-50 via-teal-50/20 to-indigo-50/20 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950"
        >
          <div className="max-w-md w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-3xl p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800 shadow-2xl text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-purple-600 to-teal-500 text-white flex items-center justify-center text-3xl shadow-lg">
              🦷
            </div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100">
              بازیابی و پایداری سامانه مینادنت
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              یک خطای ناخواسته در این بخش ثبت شد. اطلاعات بالینی مطب در امنیت کامل نگهداری می‌شود و می‌توانید با دکمه زیر حافظه موقت را تازه‌سازی کنید.
            </p>
            {this.state.error?.message && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-3xs text-rose-800 dark:text-rose-300 font-mono text-right break-words max-h-24 overflow-y-auto">
                {this.state.error.message}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleFullRecovery}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-extrabold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
              >
                🔄 پاکسازی کش و بارگذاری مجدد
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, error: null })
                  window.location.hash = '#/'
                }}
                className="py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition-all active:scale-95 cursor-pointer"
              >
                صفحه اصلی
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

function SyncOnMount() {
  const { profile } = useAuth()
  useEffect(() => {
    if (!profile) return
    void initialSync().catch((error) => console.warn('[sync] initial refresh failed', error))
    void runAutoBackupIfNeeded()
    clearAppNotificationBadge()
    if (isDemoMode()) return
    void ensureLivePushSubscription()
    const detachPush = attachPushSubscriptionChangeListener()
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        clearAppNotificationBadge()
        void ensureLivePushSubscription()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      detachPush()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [profile])
  return null
}

function DevicePerformanceInit() {
  useEffect(() => {
    return initDevicePerformanceMode()
  }, [])
  return null
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <DevicePerformanceInit />
        <SyncOnMount />
        <DemoBanner />
        <ConfirmDialogHost />
        <Layout />
      </AuthProvider>
    </AppErrorBoundary>
  )
}
