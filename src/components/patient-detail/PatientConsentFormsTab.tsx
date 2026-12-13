import React from 'react'
import { FileSignature, Plus, Printer } from 'lucide-react'
import { Badge, Button, Card, EmptyState } from '../ui'
import { toJalaliStringPretty, toPersianDigits } from '../../lib/persianDate'
import {
  consentDocumentContent,
  parseStoredSignature,
  verifyDocumentSignature,
} from '../../lib/signatureSecurity'
import type { ConsentForm, Doctor } from '../../types'

export interface PatientConsentFormsTabProps {
  consentForms: ConsentForm[]
  doctors: Doctor[]
  onCreateConsent: () => void
  onPrintConsent: (consent: ConsentForm) => void
  onEditConsent: (consent: ConsentForm) => void
  onDeleteConsent: (consent: ConsentForm) => void
}

/** Consent forms sub-view extracted from PatientDetail. */
export const PatientConsentFormsTab: React.FC<PatientConsentFormsTabProps> = ({
  consentForms,
  doctors,
  onCreateConsent,
  onPrintConsent,
  onEditConsent,
  onDeleteConsent,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">فرم‌های رضایت‌نامه</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {consentForms.length > 0
              ? `${toPersianDigits(consentForms.filter((c) => c.signed_by_patient).length)} از ${toPersianDigits(
                  consentForms.length
                )} امضا شده`
              : 'هنوز فرمی ثبت نشده'}
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={onCreateConsent}>
          <Plus size={14} className="inline ml-1" /> فرم جدید
        </Button>
      </div>

      {consentForms.length === 0 ? (
        <EmptyState
          icon={<FileSignature size={56} />}
          title="فرم رضایت‌نامه ثبت نشده"
          description="پیش از درمان‌های جراحی یا پرخطر (ایمپلنت، کشیدن، جراحی) رضایت آگاهانه‌ی بیمار را اینجا ثبت و چاپ کنید"
        />
      ) : (
        <div className="space-y-2">
          {consentForms.map((c) => {
            const doc = doctors.find((d) => d.id === c.doctor_id)
            const signature = parseStoredSignature(c.signature_data)
            const integrity = signature.envelope
              ? verifyDocumentSignature(signature.envelope, consentDocumentContent(c))
              : null
            return (
              <Card key={c.id} className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                      {c.treatment_description}
                    </p>
                    <p className="text-2xs text-slate-400 mt-0.5">
                      {doc ? `دکتر ${doc.name || doc.specialty}` : 'بدون پزشک'} — {toJalaliStringPretty(c.created_at)}
                    </p>
                    {signature.image && (
                      <div className="mt-2 inline-flex items-center gap-2 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <img src={signature.image} alt="امضا" className="h-6 max-w-[80px] object-contain" />
                        <span className="text-2xs text-slate-600 dark:text-slate-300 font-bold">
                          {integrity ? integrity.statusMessageFa : 'تصویر امضا بدون اثر انگشت ثبت‌شده'}
                        </span>
                      </div>
                    )}
                  </div>
                  <Badge color={c.signed_by_patient || c.signature_data ? 'success' : 'warning'}>
                    {c.signed_by_patient || c.signature_data ? 'امضا شده' : 'امضا نشده'}
                  </Badge>
                </div>
                <div className="flex gap-2 mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-700">
                  <button
                    onClick={() => onPrintConsent(c)}
                    className="flex items-center gap-1 text-xs text-primary-600 hover:underline"
                  >
                    <Printer size={12} /> چاپ
                  </button>
                  <button onClick={() => onEditConsent(c)} className="text-xs text-slate-500 hover:underline">
                    ویرایش
                  </button>
                  <button onClick={() => onDeleteConsent(c)} className="text-xs text-error-500 hover:underline">
                    آرشیو
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
