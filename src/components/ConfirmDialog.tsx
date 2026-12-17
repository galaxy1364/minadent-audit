import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, X } from 'lucide-react'

export interface ConfirmDialogOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

interface PendingConfirm extends ConfirmDialogOptions {
  resolve: (accepted: boolean) => void
}

type Listener = (pending: PendingConfirm | null) => void

const listeners = new Set<Listener>()
let activeConfirm: PendingConfirm | null = null

function notify(next: PendingConfirm | null) {
  activeConfirm = next
  for (const fn of listeners) fn(next)
}

/**
 * Accessible RTL in-app confirmation modal replacing browser-native `window.confirm` (`DEF-004`).
 */
export function requestConfirm(options: ConfirmDialogOptions): Promise<boolean> {
  if (typeof document === 'undefined') {
    return Promise.resolve(false)
  }
  if (activeConfirm) {
    activeConfirm.resolve(false)
  }
  return new Promise<boolean>((resolve) => {
    notify({ ...options, resolve })
  })
}

export function ConfirmDialogHost() {
  const [dialog, setDialog] = useState<PendingConfirm | null>(activeConfirm)

  useEffect(() => {
    listeners.add(setDialog)
    return () => {
      listeners.delete(setDialog)
    }
  }, [])

  const closeWith = (accepted: boolean) => {
    const current = activeConfirm
    notify(null)
    current?.resolve(accepted)
  }

  useEffect(() => {
    if (!dialog) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWith(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog])

  if (!dialog) return null

  const node = (
    <div
      className="fixed inset-0 z-[600] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeWith(false)
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                dialog.danger
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              <AlertTriangle size={20} />
            </div>
            <h3 id="confirm-dialog-title" className="text-base font-extrabold text-slate-900 dark:text-slate-100">
              {dialog.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => closeWith(false)}
            aria-label="بستن"
            className="min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <p id="confirm-dialog-desc" className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {dialog.message}
        </p>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => closeWith(false)}
            className="min-h-[48px] min-w-[88px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            {dialog.cancelLabel || 'انصراف'}
          </button>
          <button
            type="button"
            onClick={() => closeWith(true)}
            className={`min-h-[48px] min-w-[112px] px-5 rounded-xl text-white text-sm font-extrabold shadow-sm cursor-pointer ${
              dialog.danger
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-teal-600 hover:bg-teal-700'
            }`}
          >
            {dialog.confirmLabel || 'تأیید و اجرا'}
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(node, document.body) : node
}
