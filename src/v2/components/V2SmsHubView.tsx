import React, { useMemo, useState } from 'react'
import { ChevronRight, MessageSquare, Search, X } from 'lucide-react'
import { calcPatientBalance } from '../../lib/finance'
import { formatCurrency, toPersianDigits } from '../../lib/persianDate'
import type { ImplantCase, Patient, Payment, Treatment } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
} from './V2Primitives'

type SmsMode = 'quick' | 'campaign'
type TemplateId = 'appt' | 'debt' | 'lab' | 'implant' | 'followup'
type CampaignId = 'recall6m' | 'birthday' | 'implantPromo' | 'inactive'

const CAMPAIGN_TEMPLATES: Array<{ id: CampaignId; label: string; body: string }> = [
  {
    id: 'recall6m',
    label: 'چکاپ ۶ ماهه',
    body: 'سلام عزیز، وقت چکاپ دوره‌ای و جرم‌گیری ۶ ماهه شما در مطب دندانپزشکی مینادنت فرا رسیده است. برای رزرو وقت با مطب تماس بگیرید.',
  },
  {
    id: 'birthday',
    label: 'تبریک تولد',
    body: 'تولدتان مبارک! مطب دندانپزشکی مینادنت بهترین آرزوها را برایتان دارد و یک جلسه معاینه و مشاوره رایگان هدیه ما به شماست.',
  },
  {
    id: 'implantPromo',
    label: 'کمپین ایمپلنت و زیبایی',
    body: 'فرصت ویژه کاشت ایمپلنت و لمینت با شرایط اقساطی منعطف در مطب دندانپزشکی مینادنت. جهت مشاوره رایگان تماس بگیرید.',
  },
  {
    id: 'inactive',
    label: 'دعوت بیماران قبلی',
    body: 'دلتنگ لبخند شما هستیم! اگر برای ادامه طرح درمان یا چکاپ نیاز به نوبت دارید، مطب مینادنت در خدمت شماست.',
  },
]

const TEMPLATES: Array<{ id: TemplateId; label: string }> = [
  { id: 'appt', label: 'یادآوری نوبت' },
  { id: 'debt', label: 'یادآوری بدهی' },
  { id: 'lab', label: 'آماده شدن پروتز' },
  { id: 'implant', label: 'کنترل ایمپلنت' },
  { id: 'followup', label: 'پیگیری بعد درمان' },
]

function buildTemplateBody(template: TemplateId, name: string, balance: number): string {
  switch (template) {
    case 'appt':
      return `سلام ${name} عزیز، یادآوری نوبت ویزیت شما در مطب دندانپزشکی مینادنت. در صورت نیاز به جابه‌جایی لطفاً اطلاع دهید.`
    case 'debt':
      return balance > 0
        ? `سلام ${name} عزیز، یادآوری مانده حساب شما به مبلغ ${formatCurrency(balance)} تومان در مطب دندانپزشکی مینادنت.`
        : `سلام ${name} عزیز، وضعیت حساب شما در مطب دندانپزشکی مینادنت تسویه است.`
    case 'lab':
      return `سلام ${name} عزیز، سفارش لابراتوار (روکش/پروتز) شما آماده تحویل است. لطفاً برای تعیین وقت مراجعه تماس بگیرید. مینادنت`
    case 'implant':
      return `سلام ${name} عزیز، یادآوری نوبت کنترل و عکس OPG ایمپلنت در مطب دندانپزشکی مینادنت.`
    case 'followup':
      return `سلام ${name} عزیز، امیدواریم پس از درمان حالتان خوب باشد. در صورت داشتن درد یا سوال با مطب مینادنت تماس بگیرید.`
  }
}

export function V2SmsHubView({
  patients,
  payments,
  treatments,
  implantCases,
  onBack,
}: {
  patients: Patient[]
  payments: Payment[]
  treatments: Treatment[]
  implantCases: ImplantCase[]
  onBack: () => void
}) {
  const [mode, setMode] = useState<SmsMode>('quick')
  const [campaignId, setCampaignId] = useState<CampaignId>('recall6m')
  const [template, setTemplate] = useState<TemplateId>('appt')
  const [query, setQuery] = useState('')
  const [selectedPatientId, setSelectedPatientId] = useState<string>('')
  const [customBody, setCustomBody] = useState<string | null>(null)

  const patientsWithPhone = useMemo(
    () => patients.filter((p) => p.is_active !== false && Boolean(p.phone?.trim())),
    [patients],
  )

  const filteredPatients = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return patientsWithPhone.slice(0, 30)
    return patientsWithPhone.filter((p) => {
      const full = `${p.first_name || ''} ${p.last_name || ''} ${p.phone || ''}`.toLowerCase()
      return full.includes(q)
    })
  }, [patientsWithPhone, query])

  const selectedPatient = useMemo(
    () => patientsWithPhone.find((p) => p.id === selectedPatientId) || filteredPatients[0] || null,
    [patientsWithPhone, filteredPatients, selectedPatientId],
  )

  const selectedBalance = useMemo(() => {
    if (!selectedPatient) return 0
    return calcPatientBalance(
      payments.filter((p) => p.patient_id === selectedPatient.id),
      treatments.filter((t) => t.patient_id === selectedPatient.id),
      implantCases.filter((i) => i.patient_id === selectedPatient.id),
    ).balance
  }, [selectedPatient, payments, treatments, implantCases])

  const selectedName = selectedPatient
    ? `${selectedPatient.first_name || ''} ${selectedPatient.last_name || ''}`.trim() || 'مراجع'
    : 'مراجع'

  const effectiveBody = customBody ?? buildTemplateBody(template, selectedName, selectedBalance)

  const handleSelectTemplate = (id: TemplateId) => {
    setTemplate(id)
    setCustomBody(null)
  }

  return (
    <div data-testid="v2-sms-hub-view">
      <V2PageHeader
        title="پیام و تبلیغات"
        subtitle="پیامک سریع و کمپین‌های اطلاع‌رسانی"
        leading={
          <button
            type="button"
            aria-label="بازگشت"
            onClick={onBack}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
          >
            <ChevronRight size={20} />
          </button>
        }
      />

      <main className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3">
        <V2SegmentedTabs<SmsMode>
          ariaLabel="نوع پیام"
          value={mode}
          onChange={setMode}
          options={[
            { id: 'quick', label: 'پیامک سریع' },
            { id: 'campaign', label: 'تبلیغات و کمپین' },
          ]}
        />

        {mode === 'campaign' ? (
          <V2Card className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {CAMPAIGN_TEMPLATES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCampaignId(c.id)}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer touch-manipulation ${
                    campaignId === c.id
                      ? 'bg-teal-900 text-white border-teal-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <p className="text-sm text-slate-800 bg-slate-50 border border-slate-200/80 rounded-xl p-3 leading-relaxed">
              {CAMPAIGN_TEMPLATES.find((c) => c.id === campaignId)?.body}
            </p>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>مخاطبان دارای موبایل</span>
              <span className="text-teal-800 tabular-nums">{toPersianDigits(patientsWithPhone.length)} نفر</span>
            </div>
            {patientsWithPhone[0]?.phone && (
              <a
                href={`sms:${patientsWithPhone.slice(0, 20).map((p) => p.phone).join(',')}?body=${encodeURIComponent(
                  CAMPAIGN_TEMPLATES.find((c) => c.id === campaignId)?.body || '',
                )}`}
                className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center justify-center gap-2 touch-manipulation"
              >
                <MessageSquare size={18} />
                <span>ارسال گروهی کمپین (حداکثر ۲۰ نفر)</span>
              </a>
            )}
          </V2Card>
        ) : (
        <>
        <div className="flex flex-wrap gap-1.5">
          {TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleSelectTemplate(tpl.id)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer touch-manipulation ${
                template === tpl.id
                  ? 'bg-teal-900 text-white border-teal-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <V2Card className="space-y-3">
          <div className="relative">
            <Search size={17} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی نام یا موبایل بیمار..."
              aria-label="جستجوی گیرنده"
              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-10 text-base sm:text-sm focus:border-teal-600 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="پاک کردن"
                onClick={() => setQuery('')}
                className="absolute left-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {filteredPatients.length === 0 ? (
            <V2EmptyState icon={<MessageSquare size={22} />} title="بیماری با شماره موبایل یافت نشد" />
          ) : (
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl">
              {filteredPatients.map((p) => {
                const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'بیمار'
                const active = selectedPatient?.id === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPatientId(p.id)
                      setCustomBody(null)
                    }}
                    className={`w-full px-3 py-2.5 min-h-[48px] flex items-center justify-between text-right cursor-pointer transition-colors ${
                      active ? 'bg-teal-50 text-teal-900' : 'hover:bg-slate-50 text-slate-900'
                    }`}
                  >
                    <span className="text-sm font-bold truncate">{name}</span>
                    <span dir="ltr" className="text-xs text-slate-500 tabular-nums">
                      {toPersianDigits(p.phone || '')}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </V2Card>

        <V2Card className="space-y-3">
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">متن پیامک ({selectedName})</span>
            <textarea
              rows={4}
              value={effectiveBody}
              onChange={(e) => setCustomBody(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm leading-relaxed"
            />
          </label>
          {selectedPatient?.phone ? (
            <a
              href={`sms:${selectedPatient.phone}?body=${encodeURIComponent(effectiveBody)}`}
              className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center justify-center gap-2 touch-manipulation"
            >
              <MessageSquare size={18} />
              <span>ارسال پیامک به {selectedName}</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="w-full min-h-[48px] rounded-xl bg-slate-100 text-slate-400 text-sm font-bold"
            >
              گیرنده‌ای با شماره موبایل انتخاب نشده
            </button>
          )}
        </V2Card>
        </>
        )}
      </main>
    </div>
  )
}
