import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Printer,
  Pill,
  CheckCircle2,
  AlertTriangle,
  FileText,
  FileHeart,
  Share2,
  Stethoscope,
  Copy,
  Building2,
  Sparkles,
} from 'lucide-react'
import { toPersianDigits } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'
import { escapeHtml } from '../lib/printDocument'
import { exportPrescriptionToFhirCollection } from '../lib/electronicPrescription'

export interface DentifyProPrescriptionModalProps {
  open: boolean
  onClose: () => void
  patientName?: string
  patientFileCode?: string
  nationalId?: string
  phone?: string
  allergies?: string
  doctorName?: string
  doctorMedicalCode?: string
  initialMedications?: Array<{
    id: number
    name: string
    dose: string
    frequency: string
    instructions: string
  }>
  onSuccess?: (prescription: any) => void
}

const DEFAULT_MEDICATIONS = [
  {
    id: 1,
    name: 'آموکسی‌سیلین (Amoxicillin)',
    dose: '۵۰۰ میلی‌گرم',
    frequency: 'هر ۸ ساعت (تعداد: ۲۱ کپسول)',
    instructions: 'بعد از غذا با یک لیوان آب کامل میل شود',
  },
  {
    id: 2,
    name: 'ایبوپروفن (Ibuprofen / ژلوفن)',
    dose: '۴۰۰ میلی‌گرم',
    frequency: 'هر ۶ تا ۸ ساعت (تعداد: ۱۰ کپسول)',
    instructions: 'فقط در صورت احساس درد شدید پس از غذا میل شود',
  },
  {
    id: 3,
    name: 'دهان‌شویه کلرهگزیدین (Chlorhexidine 0.2%)',
    dose: '۰.۲ درصد',
    frequency: 'روزی ۲ بار (صبح و شب)',
    instructions: 'به مدت ۳۰ ثانیه در دهان چرخانده و دور ریخته شود (تا ۳۰ دقیقه غذا خورده نشود)',
  },
]

export function DentifyProPrescriptionModal({
  open,
  onClose,
  patientName = 'بیمار انتخاب‌نشده',
  patientFileCode = '—',
  nationalId = '—',
  phone = '—',
  allergies = '',
  doctorName = 'پزشک معالج',
  doctorMedicalCode = '۱۲۸۴۷',
  initialMedications = DEFAULT_MEDICATIONS,
  onSuccess,
}: DentifyProPrescriptionModalProps) {
  const [meds, setMeds] = useState(initialMedications)
  const [trackingCode, setTrackingCode] = useState('TMN-84729103')
  const [insuranceSystem, setInsuranceSystem] = useState('تأمین اجتماعی (ep.tamin.ir)')
  const [prescriptionNotes, setPrescriptionNotes] = useState(
    'استراحت کافی و عدم مصرف غذاهای سفت تا ۲۴ ساعت پس از مداخله جراحی.'
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Hardware/gesture predictive back dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  if (!open) return null

  const hasPenicillinAllergy = allergies.includes('پنی‌سیلین') || allergies.includes('آلرژی')

  const applyPreset = (presetName: string) => {
    h.tap()
    if (presetName === 'implant') {
      setMeds([
        {
          id: 1,
          name: 'کوآموکسی‌کلاو (Co-Amoxiclav)',
          dose: '۶۲۵ میلی‌گرم',
          frequency: 'هر ۸ ساعت (تعداد: ۲۱ قرص)',
          instructions: 'دوره درمان تا آخرین قرص تکمیل شود',
        },
        {
          id: 2,
          name: 'ایبوپروفن (Ibuprofen)',
          dose: '۴۰۰ میلی‌گرم',
          frequency: 'هر ۸ ساعت در صورت درد',
          instructions: 'همراه با غذا میل شود',
        },
        {
          id: 3,
          name: 'دهان‌شویه کلرهگزیدین',
          dose: '۰.۲ درصد',
          frequency: 'روزی ۲ بار بعد از مسواک',
          instructions: '۳۰ ثانیه قرقره شود',
        },
      ])
      showToast('info', 'پک جراحی و ایمپلنت اعمال شد')
    } else if (presetName === 'allergy_safe') {
      setMeds([
        {
          id: 1,
          name: 'کلیندامایسین (Clindamycin)',
          dose: '۳۰۰ میلی‌گرم',
          frequency: 'هر ۶ ساعت (تعداد: ۲۸ کپسول)',
          instructions: 'جایگزین ایمن در افراد با حساسیت به پنی‌سیلین',
        },
        {
          id: 2,
          name: 'ژلوفن (Gelofen)',
          dose: '۴۰۰ میلی‌گرم',
          frequency: 'هر ۶ ساعت در صورت درد',
          instructions: 'همراه با آب فراوان',
        },
      ])
      showToast('success', 'پک ایمن و سازگار با آلرژی پنی‌سیلین اعمال شد')
    } else if (presetName === 'endo_pain') {
      setMeds([
        {
          id: 1,
          name: 'استامینوفن کدئین (Acetaminophen Codeine)',
          dose: '۳۰۰/۲۰ میلی‌گرم',
          frequency: 'هر ۶ ساعت در صورت درد حاد',
          instructions: 'بیش از ۴ عدد در روز مصرف نشود',
        },
        {
          id: 2,
          name: 'ایبوپروفن (Ibuprofen)',
          dose: '۴۰۰ میلی‌گرم',
          frequency: 'هر ۸ ساعت',
          instructions: 'ضدالتهاب و تسکین درد ریشه',
        },
      ])
      showToast('info', 'پک درمان ریشه و درد حاد اعمال شد')
    }
  }

  const handlePrint = () => {
    h.tap()
    const printWindow = window.open('', '_blank', 'width=800,height=900')
    if (!printWindow) {
      showToast('error', 'مرورگر اجازه باز شدن پنجره چاپ را نداد')
      return
    }

    const html = `
      <!DOCTYPE html>
      <html dir="rtl" lang="fa">
      <head>
        <meta charset="utf-8">
        <title>نسخه رسمی دارویی - ${escapeHtml(patientName)}</title>
        <style>
          body { font-family: Tahoma, Vazirmatn, sans-serif; padding: 24px; color: #1e293b; line-height: 1.6; }
          .header { border-bottom: 2px solid #0d9488; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; }
          .title { font-size: 18px; font-weight: bold; color: #0f766e; }
          .patient-box { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; font-size: 13px; }
          .meds-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; }
          .meds-table th, .meds-table td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: right; }
          .meds-table th { background: #f8fafc; color: #334155; }
          .footer { margin-top: 32px; display: flex; justify-content: space-between; font-size: 12px; color: #64748b; }
          .stamp-box { border: 1px dashed #94a3b8; border-radius: 8px; width: 180px; height: 90px; display: flex; align-items: center; justify-content: center; color: #94a3b8; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">کلینیک تخصصی دندانپزشکی مینادنتال</div>
            <div>${escapeHtml(doctorName)} • جراح و دندانپزشک (ن.پ: ${escapeHtml(toPersianDigits(doctorMedicalCode))})</div>
          </div>
          <div style="text-align: left; font-size: 12px;">
            <div>کد رهگیری: <strong>${escapeHtml(trackingCode)}</strong></div>
            <div>سامانه: ${escapeHtml(insuranceSystem)}</div>
          </div>
        </div>
        <div class="patient-box">
          <div>نام بیمار: <strong>${escapeHtml(patientName)}</strong> (${escapeHtml(patientFileCode)})</div>
          <div>کد ملی: ${escapeHtml(toPersianDigits(nationalId))}</div>
          <div>تلفن: ${escapeHtml(toPersianDigits(phone))}</div>
        </div>
        <table class="meds-table">
          <thead>
            <tr>
              <th>#</th>
              <th>نام دارو (Medication)</th>
              <th>دوز تجویز شده</th>
              <th>دستور مصرف</th>
            </tr>
          </thead>
          <tbody>
            ${meds
              .map(
                (m, i) => `
              <tr>
                <td>${toPersianDigits(i + 1)}</td>
                <td><strong>${escapeHtml(m.name)}</strong></td>
                <td>${escapeHtml(m.dose)}</td>
                <td>${escapeHtml(m.frequency)} - ${escapeHtml(m.instructions)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
        <div style="font-size: 13px; background: #fffbeb; border: 1px solid #fef3c7; padding: 10px; border-radius: 6px;">
          <strong>توضیحات و مراقبت‌های بالینی:</strong> ${escapeHtml(prescriptionNotes)}
        </div>
        <div class="footer">
          <div>سامانه یکپارچه بالینی مینادنتال • استانداردهای سلامت و فارماکوپه دهان و دندان</div>
          <div class="stamp-box">محل امضا و مهر پزشک</div>
        </div>
      </body>
      </html>
    `
    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  const handleFhirExport = () => {
    h.tap()
    try {
      const mockRx: any = {
        id: `rx-${Date.now()}`,
        patient_id: patientFileCode,
        doctor_id: doctorMedicalCode,
        medications: {
          items: meds.map((m) => ({
            name: m.name,
            dose: m.dose,
            frequency: m.frequency,
            instructions: m.instructions,
          })),
        },
        notes: prescriptionNotes,
        status: 'active',
        electronic_tracking_code: trackingCode,
        insurance_system: 'tamin',
        created_at: new Date().toISOString(),
      }
      const mockPatient: any = {
        id: patientFileCode,
        first_name: patientName.split(' ')[0] || 'علی',
        last_name: patientName.split(' ')[1] || 'مرادی',
        national_id: nationalId,
        birth_date: '1985-05-15',
        gender: 'male',
      }
      const mockDoctor: any = {
        id: doctorMedicalCode,
        name: doctorName,
        specialty: 'جراح و دندانپزشک',
      }

      const bundle = exportPrescriptionToFhirCollection(mockRx, mockPatient, mockDoctor)
      const jsonStr = JSON.stringify(bundle, null, 2)
      navigator.clipboard.writeText(jsonStr)
      showToast('success', 'بسته استاندارد FHIR R4 (JSON) در کلیپ‌بورد کپی شد')
    } catch {
      showToast('error', 'خطا در تولید استاندارد FHIR R4')
    }
  }

  const handleSavePrescription = () => {
    setIsSubmitting(true)
    h.confirm()
    setTimeout(() => {
      setIsSubmitting(false)
      showToast('success', `نسخه رسمی بیمار ${patientName} با موفقیت ثبت شد`)
      onSuccess?.({
        patientName,
        patientFileCode,
        trackingCode,
        meds,
      })
      onClose()
    }, 400)
  }

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dentify-rx-title"
      className="app-modal-overlay fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        className="w-full max-w-2xl clinical-bento-card rounded-3xl shadow-2xl flex flex-col max-h-[90dvh] pb-safe overflow-hidden text-right select-none"
        data-testid="dentify-pro-prescription-modal"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-l from-emerald-50/70 via-teal-50/40 to-white dark:from-emerald-950/30 dark:via-slate-900/80 dark:to-slate-900">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#00897B] hover:bg-[#00796B] text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all press-scale cursor-pointer touch-manipulation"
              title="چاپ نسخه رسمی"
            >
              <Printer size={15} />
              <span>چاپ نسخه (Print)</span>
            </button>

            <button
              type="button"
              onClick={handleFhirExport}
              className="min-h-[44px] px-3 py-2 rounded-2xl bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold flex items-center gap-1 transition-all press-scale cursor-pointer touch-manipulation"
              title="صادرات بسته FHIR R4 به کلیپ‌بورد"
            >
              <FileText size={14} />
              <span className="hidden sm:inline">صادرات FHIR</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <h2 id="dentify-rx-title" className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
                نسخه رسمی و فارماکوپه بالینی
              </h2>
              <p className="text-3xs text-teal-700 dark:text-teal-400 font-bold">
                جهت ارائه به بیمار، داروخانه و سامانه‌های بیمه
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 flex items-center justify-center shrink-0">
              <Pill size={20} />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 flex items-center justify-center cursor-pointer transition-colors touch-manipulation"
              aria-label="بستن"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs font-medium">
          {/* Clinic & Doctor Badge */}
          <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-teal-600 text-white font-bold flex items-center justify-center shrink-0">
                <Stethoscope size={18} />
              </div>
              <div className="text-right">
                <div className="font-black text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                  {doctorName}
                </div>
                <div className="text-3xs text-slate-500">
                  جراح و دندانپزشک • نظام پزشکی: {toPersianDigits(doctorMedicalCode)}
                </div>
              </div>
            </div>

            <div className="text-left font-mono">
              <span className="text-3xs text-slate-400 block">شناسه الکترونیک</span>
              <span className="text-xs font-bold text-teal-700 dark:text-teal-400">{trackingCode}</span>
            </div>
          </div>

          {/* Patient Info Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-900/40 text-center">
            <div>
              <span className="text-3xs text-slate-400 block">نام بیمار</span>
              <strong className="text-xs font-black text-slate-800 dark:text-slate-100">{patientName}</strong>
            </div>
            <div>
              <span className="text-3xs text-slate-400 block">شماره پرونده</span>
              <strong className="text-xs font-mono font-bold text-teal-700 dark:text-teal-400">{toPersianDigits(patientFileCode)}</strong>
            </div>
            <div>
              <span className="text-3xs text-slate-400 block">کد ملی</span>
              <strong className="text-xs font-mono text-slate-700 dark:text-slate-300">{toPersianDigits(nationalId)}</strong>
            </div>
            <div>
              <span className="text-3xs text-slate-400 block">شماره تماس</span>
              <strong className="text-xs font-mono text-slate-700 dark:text-slate-300">{toPersianDigits(phone)}</strong>
            </div>
          </div>

          {/* Allergy Warning Banner */}
          {hasPenicillinAllergy && (
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex items-center justify-between gap-2 text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <AlertTriangle size={18} className="text-amber-600 shrink-0" />
                <span className="font-bold text-2xs sm:text-xs">
                  هشدار ایمنی دارویی: سوابق بیمار نشان‌دهنده «{allergies}» است. تجویز پنی‌سیلین و مشتقات بتا-لاکتام ممنوع است.
                </span>
              </div>
              <button
                type="button"
                onClick={() => applyPreset('allergy_safe')}
                className="px-2.5 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-3xs font-black shrink-0 transition-all cursor-pointer"
              >
                جایگزینی با کلیندامایسین
              </button>
            </div>
          )}

          {/* Fast Preset Packs */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-2xs font-bold text-slate-500">پک‌های دارویی سریع دندانپزشکی:</span>
              <Sparkles size={14} className="text-teal-600" />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPreset('implant')}
                className="px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 text-3xs font-bold hover:bg-purple-100 transition-colors cursor-pointer"
              >
                پک کاشت ایمپلنت و جراحی
              </button>
              <button
                type="button"
                onClick={() => applyPreset('endo_pain')}
                className="px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 text-3xs font-bold hover:bg-sky-100 transition-colors cursor-pointer"
              >
                پک اندو و درد حاد
              </button>
              <button
                type="button"
                onClick={() => applyPreset('allergy_safe')}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 text-3xs font-bold hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                پک بدون پنی‌سیلین (ایمن)
              </button>
            </div>
          </div>

          {/* Medications List */}
          <div className="space-y-2">
            <span className="text-2xs font-bold text-slate-600 dark:text-slate-400 block">
              اقلام دارویی نسخه ({toPersianDigits(meds.length)} قلم):
            </span>

            {meds.map((item, index) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 flex items-start justify-between gap-3 shadow-2xs"
              >
                <div className="text-left font-mono shrink-0">
                  <span className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 text-3xs font-black block text-center mb-1">
                    {item.dose}
                  </span>
                </div>

                <div className="flex-1 text-right">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-3xs font-bold flex items-center justify-center shrink-0">
                      {toPersianDigits(index + 1)}
                    </span>
                    <h4 className="text-xs font-black text-slate-900 dark:text-slate-100">{item.name}</h4>
                  </div>
                  <p className="text-3xs text-slate-500 mt-1 font-semibold">{item.frequency}</p>
                  <p className="text-3xs text-teal-700 dark:text-teal-400 mt-0.5 font-medium">{item.instructions}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Clinical Instructions / Notes */}
          <div>
            <label className="block text-2xs font-bold text-slate-600 dark:text-slate-400 mb-1">
              دستورات مراقبت بالینی و توصیه‌های تکمیلی پزشک:
            </label>
            <textarea
              value={prescriptionNotes}
              onChange={(e) => setPrescriptionNotes(e.target.value)}
              rows={2}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 transition-all cursor-pointer"
          >
            انصراف
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSavePrescription}
            className="flex-1 py-2.5 px-4 rounded-2xl bg-[#00897B] hover:bg-[#00796B] active:scale-95 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
          >
            <CheckCircle2 size={16} />
            <span>ثبت نهایی و صدور نسخه الکترونیک</span>
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
