import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  UserPlus,
  AlertTriangle,
  Shield,
  HeartPulse,
  Activity,
  Check,
  FileText,
} from 'lucide-react'
import { toPersianDigits, toEnglishDigits } from '../lib/persianDate'
import { findDuplicatePatient } from '../lib/patientDuplicateGuard'
import type { Patient } from '../types'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'
import { WheelSelectField } from './ui/WheelPicker'

export interface DentifyProNewPatientModalProps {
  open: boolean
  onClose: () => void
  existingPatients?: Patient[]
  onCreated?: (patientData: {
    fileNumber: string
    fullName: string
    nationalId: string
    phone: string
    age: number
    gender: 'male' | 'female'
    insurance: string
    healthAlerts: string[]
    chiefComplaint: string
  }) => void
}

const SYSTEMIC_HEALTH_ALERTS = [
  { id: 'diabetes', label: 'دیابت قندی', icon: Activity },
  { id: 'hypertension', label: 'فشار خون بالا', icon: HeartPulse },
  { id: 'cardiac', label: 'بیماری‌های قلبی عروقی', icon: HeartPulse },
  { id: 'penicillin', label: 'حساسیت به پنی‌سیلین', icon: AlertTriangle },
  { id: 'anticoagulant', label: 'مصرف داروی ضدانعقاد', icon: Shield },
  { id: 'pregnancy', label: 'بارداری', icon: Activity },
  { id: 'hepatitis', label: 'هپاتیت / بیماری کبدی', icon: AlertTriangle },
  { id: 'osteoporosis', label: 'پوکی استخوان (مصرف بیس‌فسفونات)', icon: Shield },
]

export function DentifyProNewPatientModal({
  open,
  onClose,
  existingPatients = [],
  onCreated,
}: DentifyProNewPatientModalProps) {
  const [fileNumber, setFileNumber] = useState<string>('D-1054')
  const [fullName, setFullName] = useState<string>('')
  const [nationalId, setNationalId] = useState<string>('')
  const [phone, setPhone] = useState<string>('')
  const [age, setAge] = useState<number>(35)
  const [gender, setGender] = useState<'male' | 'female'>('male')
  const [insurance, setInsurance] = useState<string>('بیمه دانا (تکمیلی)')
  const [selectedAlerts, setSelectedAlerts] = useState<string[]>(['diabetes', 'penicillin'])
  const [chiefComplaint, setChiefComplaint] = useState<string>('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const toggleAlert = (id: string) => {
    h.select()
    setSelectedAlerts((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim() || !phone.trim()) {
      showToast('error', 'لطفاً نام بیمار و شماره تماس را وارد فرمایید')
      return
    }
    const nameParts = fullName.trim().split(/\s+/)
    const first = nameParts[0] || ''
    const last = nameParts.slice(1).join(' ') || nameParts[0] || ''
    const dupMatch = findDuplicatePatient(
      {
        first_name: first,
        last_name: last,
        national_id: nationalId,
        phone,
        file_number: fileNumber,
      },
      existingPatients
    )
    if (dupMatch) {
      h.error()
      showToast('error', dupMatch.message)
      return
    }

    h.success()
    setIsSubmitting(true)
    setTimeout(() => {
      setIsSubmitting(false)
      const mappedAlerts = selectedAlerts
        .map((id) => SYSTEMIC_HEALTH_ALERTS.find((a) => a.id === id)?.label)
        .filter(Boolean) as string[]

      if (onCreated) {
        onCreated({
          fileNumber,
          fullName,
          nationalId,
          phone,
          age,
          gender,
          insurance,
          healthAlerts: mappedAlerts,
          chiefComplaint,
        })
      }

      showToast('success', `پرونده بیمار ${fullName} با شناسه ${fileNumber} با موفقیت تشکیل شد`)
      onClose()
    }, 450)
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-patient-modal-title"
      data-testid="dentify-pro-new-patient-modal"
    >
      <div
        className="w-full max-w-xl clinical-bento-card rounded-none sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col h-[100dvh] sm:h-auto sm:max-h-[92dvh] transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* Header matching Photo 3 */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-l from-emerald-50/70 via-teal-50/40 to-transparent dark:from-emerald-950/30 dark:via-slate-900/80 dark:to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#0D9467] text-white flex items-center justify-center shadow-sm">
              <UserPlus size={22} />
            </div>
            <div className="text-right">
              <h2
                id="new-patient-modal-title"
                className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100"
              >
                تشکیل پرونده بیمار جدید
              </h2>
              <p className="text-2xs sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                ثبت آنی و افتتاح پرونده بالینی و مالی
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              h.cancel()
              onClose()
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors press-scale cursor-pointer touch-manipulation"
            aria-label="بستن پنجره"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-4">
          {/* File Number & Full Name */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 text-right">
                شماره پرونده
              </label>
              <input
                type="text"
                value={fileNumber}
                onChange={(e) => setFileNumber(e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-center text-xs font-black text-emerald-700 dark:text-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 text-right">
                نام و نام خانوادگی بیمار <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: رضا شاکری"
                className="w-full h-11 px-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* National ID & Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 text-right">
                کد ملی (۱۰ رقمی)
              </label>
              <input
                type="text"
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                placeholder="۰۰۱۲۸۴۷۵۹۱"
                maxLength={10}
                className="w-full h-11 px-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-left"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 text-right">
                شماره موبایل <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                maxLength={11}
                className="w-full h-11 px-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-left"
                dir="ltr"
              />
            </div>
          </div>

          {/* Age, Gender & Insurance */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 text-right">
                سن
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={age}
                onChange={(e) => {
                  const digits = toEnglishDigits(e.target.value).replace(/\D/g, '')
                  const parsed = digits ? Math.min(120, Math.max(1, parseInt(digits, 10))) : 30
                  setAge(parsed)
                }}
                className="w-full h-11 px-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-center text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <WheelSelectField
              label="جنسیت"
              value={gender}
              onChange={(val) => setGender(val as 'male' | 'female')}
              accentColor="#10B981"
              options={[
                { value: 'male', label: 'مرد' },
                { value: 'female', label: 'زن' },
              ]}
            />
            <WheelSelectField
              label="بیمه"
              value={insurance}
              onChange={setInsurance}
              accentColor="#10B981"
              options={[
                { value: 'بیمه دانا (تکمیلی)', label: 'بیمه دانا' },
                { value: 'بیمه ایران', label: 'بیمه ایران' },
                { value: 'تأمین اجتماعی', label: 'تأمین اجتماعی' },
                { value: 'خدمات درمانی', label: 'خدمات درمانی' },
                { value: 'بدون بیمه (آزاد)', label: 'آزاد' },
              ]}
            />
          </div>

          {/* 8 Systemic Health Alert Chips (Photo 3 Match) */}
          <div className="space-y-2">
            <label className="block text-xs font-black text-slate-800 dark:text-slate-200 text-right">
              هشدارهای پزشکی و بیماری‌های سیستمیک
            </label>
            <div className="flex flex-wrap gap-2">
              {SYSTEMIC_HEALTH_ALERTS.map((alert) => {
                const isSelected = selectedAlerts.includes(alert.id)
                return (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => toggleAlert(alert.id)}
                    className={`px-3 py-1.5 rounded-full text-2xs font-black transition-all press-scale cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-rose-500 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    <span>{isSelected ? '✓' : '+'}</span>
                    <span>{alert.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Chief Complaint */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 text-right">
              شکایت اصلی و علت مراجعه بیمار
            </label>
            <textarea
              rows={2}
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="مثال: درد شدید در دندان‌های خلفی فک بالا سمت راست و نیاز به ترمیم و جرم‌گیری..."
              className="w-full p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 h-12 rounded-2xl bg-[#0D9467] hover:bg-[#0b8058] active:scale-98 text-white font-black text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Check size={18} strokeWidth={2.5} />
              <span>{isSubmitting ? 'در حال صدور پرونده...' : 'تشکیل پرونده و صدور شماره'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                h.cancel()
                onClose()
              }}
              className="px-6 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm transition-all press-scale cursor-pointer"
            >
              انصراف
            </button>
          </div>
        </form>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
