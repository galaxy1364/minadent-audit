import React, { useMemo, useState } from 'react'
import { Plus, Search, Users, X, ChevronLeft, Download } from 'lucide-react'
import { createPatient } from '../../lib/api'
import { downloadUtf8BomCsv } from '../../lib/csvExport'
import { calcPatientBalance } from '../../lib/finance'
import { formatCurrency, toPersianDigits } from '../../lib/persianDate'
import type { ImplantCase, Patient, Payment, Treatment } from '../../types'
import {
  V2Card,
  V2EmptyState,
  V2PageHeader,
  V2SegmentedTabs,
  V2Sheet,
} from './V2Primitives'

function normalizeSearch(input: string): string {
  return input
    .toLowerCase()
    .replaceAll('ي', 'ی')
    .replaceAll('ك', 'ک')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim()
}

type PatientFilter = 'all' | 'new' | 'active' | 'debtor'

export function V2PatientsView({
  patients,
  treatments,
  payments,
  implantCases,
  onSelectPatient,
  onPatientCreated,
}: {
  patients: Patient[]
  treatments: Treatment[]
  payments: Payment[]
  implantCases: ImplantCase[]
  onSelectPatient: (patient: Patient) => void
  onPatientCreated: (patient: Patient) => void
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<PatientFilter>('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [nationalId, setNationalId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const enriched = useMemo(() => {
    const trtByPatient = new Map<string, Treatment[]>()
    const payByPatient = new Map<string, Payment[]>()
    const implByPatient = new Map<string, ImplantCase[]>()

    for (const t of treatments) {
      if (!t.patient_id) continue
      const list = trtByPatient.get(t.patient_id) || []
      list.push(t)
      trtByPatient.set(t.patient_id, list)
    }
    for (const p of payments) {
      if (!p.patient_id) continue
      const list = payByPatient.get(p.patient_id) || []
      list.push(p)
      payByPatient.set(p.patient_id, list)
    }
    for (const i of implantCases) {
      if (!i.patient_id) continue
      const list = implByPatient.get(i.patient_id) || []
      list.push(i)
      implByPatient.set(i.patient_id, list)
    }

    return patients
      .filter((p) => p.is_active !== false)
      .map((patient) => {
        const pTrts = trtByPatient.get(patient.id) || []
        const pPays = payByPatient.get(patient.id) || []
        const pImpl = implByPatient.get(patient.id) || []
        const bal = calcPatientBalance(pPays, pTrts, pImpl)
        const hasOpenTrt = pTrts.some((t) => t.status !== 'completed' && t.status !== 'cancelled')
        const lifecycle: 'new' | 'active' | 'done' =
          pTrts.length === 0 ? 'new' : hasOpenTrt ? 'active' : 'done'

        return { patient, balance: bal.balance, lifecycle }
      })
  }, [patients, treatments, payments, implantCases])

  const counts = useMemo(
    () => ({
      all: enriched.length,
      new: enriched.filter((e) => e.lifecycle === 'new').length,
      active: enriched.filter((e) => e.lifecycle === 'active').length,
      debtor: enriched.filter((e) => e.balance > 0).length,
    }),
    [enriched],
  )

  const filtered = useMemo(() => {
    const q = normalizeSearch(query)
    return enriched.filter(({ patient, balance, lifecycle }) => {
      if (filter === 'new' && lifecycle !== 'new') return false
      if (filter === 'active' && lifecycle !== 'active') return false
      if (filter === 'debtor' && balance <= 0) return false
      if (!q) return true

      const hay = normalizeSearch(
        `${patient.first_name || ''} ${patient.last_name || ''} ${patient.phone || ''} ${patient.file_number || ''} ${patient.national_id || ''}`,
      )
      return hay.includes(q)
    })
  }, [enriched, filter, query])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!firstName.trim() || !lastName.trim()) {
      setFormError('نام و نام خانوادگی الزامی است.')
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      const created = await createPatient({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: phone.trim() || null,
        national_id: nationalId.trim() || null,
      })
      setFirstName('')
      setLastName('')
      setPhone('')
      setNationalId('')
      setCreateOpen(false)
      onPatientCreated(created)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ثبت بیمار با خطا مواجه شد.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div data-testid="v2-patients-view">
      <V2PageHeader
        title="بیماران"
        subtitle={`${toPersianDigits(counts.all)} پرونده فعال`}
        actions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="خروجی اکسل بیماران"
              onClick={() =>
                downloadUtf8BomCsv(
                  'minadent-patients',
                  ['کد پرونده', 'نام و نام خانوادگی', 'موبایل', 'بیمه', 'حساسیت', 'ضدانعقاد', 'مانده (تومان)'],
                  filtered.map(({ patient, balance }) => [
                    patient.file_number || '',
                    `${patient.first_name || ''} ${patient.last_name || ''}`.trim(),
                    patient.phone || '',
                    patient.insurance_info || '',
                    patient.allergies || '',
                    patient.anticoagulant_use ? 'بله' : '',
                    balance,
                  ]),
                )
              }
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-slate-200/90 text-teal-800 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
            >
              <Download size={18} />
            </button>
            <button
              type="button"
              aria-label="ثبت بیمار جدید"
              onClick={() => {
                setFormError(null)
                setCreateOpen(true)
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
            >
              <Plus size={18} />
              <span>جدید</span>
            </button>
          </div>
        }
      />

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-3">
        {/* Clean Search Input */}
        <div className="relative">
          <Search
            size={18}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی نام، موبایل یا کد پرونده..."
            aria-label="جستجوی بیمار"
            className="w-full min-h-[48px] bg-white border border-slate-200/90 focus:border-teal-600 focus:outline-none rounded-xl pr-11 pl-11 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors"
          />
          {query && (
            <button
              type="button"
              aria-label="پاک کردن جستجو"
              onClick={() => setQuery('')}
              className="absolute left-1 top-1/2 -translate-y-1/2 w-10 h-10 min-w-[44px] min-h-[44px] rounded-full text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Single Unified Visible Filter Bar */}
        <V2SegmentedTabs<PatientFilter>
          ariaLabel="فیلتر بیماران"
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: 'همه', count: counts.all },
            { id: 'new', label: 'جدید', count: counts.new },
            { id: 'active', label: 'جاری', count: counts.active },
            { id: 'debtor', label: 'بدهکار', count: counts.debtor },
          ]}
        />

        {/* Calm Patient List */}
        <V2Card padding="p-0 overflow-hidden">
          {filtered.length === 0 ? (
            <V2EmptyState
              icon={<Users size={24} />}
              title={query ? 'بیماری با این مشخصات یافت نشد' : 'هنوز بیماری ثبت نشده است'}
              description={query ? 'عبارت جستجو را ساده‌تر کنید.' : 'برای شروع، اولین پرونده بیمار را ایجاد کنید.'}
              actionLabel={query ? 'پاک کردن جستجو' : 'ثبت بیمار جدید'}
              onAction={() => {
                if (query) setQuery('')
                else setCreateOpen(true)
              }}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map(({ patient, balance, lifecycle }) => {
                const fullName = `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || 'بیمار'
                const initial = fullName.charAt(0)
                return (
                  <button
                    key={patient.id}
                    type="button"
                    onClick={() => onSelectPatient(patient)}
                    className="w-full min-h-[72px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer text-right touch-manipulation"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-teal-50 text-teal-800 font-extrabold text-sm flex items-center justify-center shrink-0">
                        {initial}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-bold text-slate-900 truncate">{fullName}</span>
                          {lifecycle === 'new' && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700">
                              جدید
                            </span>
                          )}
                          {lifecycle === 'active' && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                              جاری
                            </span>
                          )}
                          {patient.allergies && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700">
                              آلرژی
                            </span>
                          )}
                          {patient.anticoagulant_use && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800">
                              ضدانعقاد
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                          {patient.file_number && (
                            <span dir="ltr" className="font-mono tabular-nums">
                              {patient.file_number}
                            </span>
                          )}
                          {patient.file_number && patient.phone && <span aria-hidden="true">•</span>}
                          {patient.phone && (
                            <span dir="ltr" className="tabular-nums">
                              {toPersianDigits(patient.phone)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {balance > 0 && (
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 tabular-nums">
                          {formatCurrency(balance)}
                        </span>
                      )}
                      <ChevronLeft size={18} className="text-slate-300" />
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </V2Card>
      </main>

      <V2Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ثبت بیمار جدید"
        footer={
          <button
            type="submit"
            form="v2-create-patient-form"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer touch-manipulation"
          >
            {submitting ? 'در حال ثبت...' : 'ذخیره پرونده'}
          </button>
        }
      >
        <form id="v2-create-patient-form" onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700">نام *</span>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold text-slate-700">نام خانوادگی *</span>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm"
              />
            </label>
          </div>
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">شماره موبایل</span>
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09120000000"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm text-left tabular-nums"
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-bold text-slate-700">کد ملی (اختیاری)</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value)}
              placeholder="0012345678"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-base sm:text-sm text-left tabular-nums"
            />
          </label>
        </form>
      </V2Sheet>
    </div>
  )
}
