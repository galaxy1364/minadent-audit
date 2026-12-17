import { useState, useEffect, useMemo } from 'react'
import { FileText, Plus, Trash2, CheckCircle2, XCircle, User } from 'lucide-react'
import { clinicLocalDate } from '../lib/clinicDate'
import { formatCurrency, toJalaliStringPretty, toPersianDigits } from '../lib/persianDate'
import { Modal, Button, Input, Select, EmptyState, showToast } from './ui'
import { CurrencyInput } from './CurrencyInput'
import { PersianDateInput } from './PersianDateInput'
import { h } from '../lib/haptics'
import { CLINIC_ID } from '../lib/supabase'
import { securePrefixedId } from '../lib/secureId'

export interface SaftehRecord {
  id: string
  safteh_number: string
  patient_id: string
  guarantor_name?: string
  guarantor_phone?: string
  amount: number
  due_date: string
  status: 'pending' | 'cleared' | 'bounced'
  notes?: string
  created_at: string
}

const STORAGE_KEY = `minadent-safteh-v1:${CLINIC_ID}`

function loadSafteh(): SaftehRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveSafteh(items: SaftehRecord[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // ignore quota errors
  }
}

export function BoltSaftehTab({
  patients,
  scopedPatientId,
}: {
  patients: { id: string; first_name?: string | null; last_name?: string | null }[]
  scopedPatientId?: string
}) {
  const [allItems, setAllItems] = useState<SaftehRecord[]>(() => loadSafteh())
  const [modalOpen, setModalOpen] = useState(false)
  const [patientId, setPatientId] = useState(scopedPatientId || '')
  const [saftehNumber, setSaftehNumber] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState(() => clinicLocalDate())
  const [guarantorName, setGuarantorName] = useState('')
  const [guarantorPhone, setGuarantorPhone] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    saveSafteh(allItems)
  }, [allItems])

  useEffect(() => {
    if (scopedPatientId) setPatientId(scopedPatientId)
  }, [scopedPatientId])

  const items = useMemo(
    () => (scopedPatientId ? allItems.filter((s) => s.patient_id === scopedPatientId) : allItems),
    [allItems, scopedPatientId]
  )

  const todayStr = clinicLocalDate()
  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients])

  const pendingItems = useMemo(() => items.filter((s) => s.status === 'pending'), [items])
  const pendingTotal = useMemo(() => pendingItems.reduce((sum, s) => sum + Number(s.amount || 0), 0), [pendingItems])
  const overdueCount = useMemo(
    () => pendingItems.filter((s) => s.due_date && s.due_date < todayStr).length,
    [pendingItems, todayStr]
  )

  const handleAdd = () => {
    const effectivePatientId = scopedPatientId || patientId
    const numericAmount = Number(amount)
    if (!effectivePatientId || !numericAmount || numericAmount <= 0) {
      showToast('error', 'لطفاً بیمار و مبلغ معتبر سفته را وارد کنید')
      return
    }
    const nextNum = saftehNumber.trim() || `SF-${String(allItems.length + 1).padStart(4, '0')}`
    const rec: SaftehRecord = {
      id: securePrefixedId('sf'),
      safteh_number: nextNum,
      patient_id: effectivePatientId,
      guarantor_name: guarantorName.trim() || undefined,
      guarantor_phone: guarantorPhone.trim() || undefined,
      amount: numericAmount,
      due_date: dueDate || todayStr,
      status: 'pending',
      notes: notes.trim() || undefined,
      created_at: new Date().toISOString(),
    }
    h.success()
    setAllItems((prev) => [rec, ...prev])
    setModalOpen(false)
    if (!scopedPatientId) setPatientId('')
    setSaftehNumber('')
    setAmount('')
    setGuarantorName('')
    setGuarantorPhone('')
    setNotes('')
    showToast('success', 'سفته با موفقیت ثبت شد')
  }

  const updateStatus = (id: string, status: SaftehRecord['status']) => {
    h.confirm()
    setAllItems((prev) => prev.map((it) => (it.id === id ? { ...it, status } : it)))
    showToast('success', status === 'cleared' ? 'سفته تسویه شد' : 'وضعیت سفته به برگشتی تغییر یافت')
  }

  const removeItem = (id: string) => {
    h.delete()
    setAllItems((prev) => prev.filter((it) => it.id !== id))
    showToast('info', 'سفته حذف شد')
  }

  const statusMeta: Record<SaftehRecord['status'], { label: string; cls: string }> = {
    pending: { label: 'در جریان', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
    cleared: { label: 'تسویه‌شده', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
    bounced: { label: 'برگشتی', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' },
  }

  return (
    <div className="space-y-3 pb-24 lg:pb-6" data-testid="bolt-safteh-tab">
      {/* Exact Bolt Top-Accent Indigo Summary Card */}
      <div className="glass-card dt-top-accent-indigo p-4 flex items-center justify-between gap-3">
        <div className="text-right min-w-0">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">سفته‌های در جریان</p>
          <p className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5 truncate">
            {formatCurrency(pendingTotal)} ت
          </p>
        </div>
        <div className="text-left shrink-0 space-y-1">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
            تعداد: {toPersianDigits(pendingItems.length)}
          </p>
          {overdueCount > 0 && (
            <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              {toPersianDigits(overdueCount)} سررسید گذشته
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between px-1">
        <h3 className="text-sm font-bold text-slate-200">سفته‌های دریافتی</h3>
        <button
          type="button"
          onClick={() => {
            h.tap()
            setModalOpen(true)
          }}
          aria-label="ثبت سفته جدید"
          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl bg-indigo-500 hover:bg-indigo-600 text-white flex items-center justify-center shadow-lg press-scale cursor-pointer touch-manipulation"
        >
          <Plus size={20} />
        </button>
      </div>

      {items.length === 0 ? (
        <div className="glass-card p-6">
          <EmptyState
            icon={<FileText size={40} />}
            title="سفته‌ای ثبت نشده است"
            description="برای ثبت سفته دریافتی جدید روی دکمه + بزنید"
            action={
              <Button size="sm" onClick={() => setModalOpen(true)}>
                <Plus size={16} /> ثبت سفته
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const pat = patientMap.get(item.patient_id)
            const patName = pat ? `${pat.first_name} ${pat.last_name}`.trim() : 'بیمار'
            const isOverdue = item.status === 'pending' && item.due_date < todayStr
            const st = statusMeta[item.status]
            return (
              <div
                key={item.id}
                className={`glass-card p-3.5 space-y-2.5 ${isOverdue ? 'border-r-[3.5px] border-r-rose-500' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                      <FileText size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-900 dark:text-slate-100 truncate">{patName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        سفته #{item.safteh_number} · سررسید: {toJalaliStringPretty(item.due_date)}
                      </p>
                      {item.guarantor_name && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                          <User size={11} /> ضامن: {item.guarantor_name}
                          {item.guarantor_phone ? ` (${toPersianDigits(item.guarantor_phone)})` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${st.cls}`}>{st.label}</span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-base font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {formatCurrency(item.amount)} ت
                  </span>
                  <div className="flex items-center gap-1.5">
                    {item.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateStatus(item.id, 'cleared')}
                          className="min-h-[40px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 press-scale cursor-pointer touch-manipulation"
                        >
                          <CheckCircle2 size={14} /> تسویه
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(item.id, 'bounced')}
                          className="min-h-[40px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-1 press-scale cursor-pointer touch-manipulation"
                        >
                          <XCircle size={14} /> برگشت
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="حذف سفته"
                      className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600 flex items-center justify-center press-scale cursor-pointer touch-manipulation"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="ثبت سفته جدید" size="md" accentColor="#6366F1" icon={<FileText size={20} />}>
        <div className="space-y-3 p-1">
          {!scopedPatientId && (
            <Select
              label="بیمار *"
              value={patientId}
              onChange={setPatientId}
              options={patients.map((p) => ({ value: p.id, label: `${p.first_name} ${p.last_name}`.trim() }))}
              placeholder="انتخاب بیمار..."
            />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="شماره سفته" value={saftehNumber} onChange={setSaftehNumber} placeholder="مثلاً SF-0001" />
            <CurrencyInput label="مبلغ سفته (تومان) *" value={amount} onChange={setAmount} />
          </div>
          <PersianDateInput label="تاریخ سررسید *" value={dueDate} onChange={setDueDate} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="نام ضامن" value={guarantorName} onChange={setGuarantorName} placeholder="نام ضامن (اختیاری)" />
            <Input label="تلفن ضامن" type="tel" value={guarantorPhone} onChange={setGuarantorPhone} placeholder="09..." />
          </div>
          <Input label="یادداشت" value={notes} onChange={setNotes} placeholder="یادداشت..." />
          <Button onClick={handleAdd} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white">
            ثبت سفته
          </Button>
        </div>
      </Modal>
    </div>
  )
}
