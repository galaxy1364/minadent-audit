import React, { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  CreditCard,
  Receipt,
  ArrowRightLeft,
  Banknote,
  CheckCircle2,
  FileCheck,
  Plus,
  Trash2,
  AlertCircle,
  FileText,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Bell,
} from 'lucide-react'
import { toPersianDigits, toEnglishDigits, formatCurrency, toJalaliStringPretty } from '../lib/persianDate'
import { clinicLocalDate } from '../lib/clinicDate'
import { formatDoctorTitle } from '../lib/doctorName'
import { toothLabel, toothSideLabel, toothQuadrantOf } from '../lib/toothLabel'
import { calcAllPatientBalances, calcPatientBalance, checkOverpayment, isPaymentCounted } from '../lib/finance'
import { findDuplicatePayments, duplicateWarning } from '../lib/duplicatePayment'
import { extractToothFromNotes, stripToothTagFromNotes } from '../lib/paymentAttribution'
import {
  fetchDoctors,
  fetchTreatments,
  fetchImplantCases,
  fetchLabOrders,
  fetchPayments,
  createCheque,
  createManualReminder,
} from '../lib/api'
import { useAuth } from '../lib/auth'
import { canEditFinancialPrice, canRecordUnlinkedPayment } from '../lib/permissions'
import {
  validateCanonicalPayment,
  deriveBestPaymentContext,
  parseMoneyInput,
  normalizePaymentMethodToDb,
  normalizePaymentMethodFromDb,
  computePaymentPreview,
  formatToothForPaymentDisplay,
  GENERAL_TOOTH_VALUE,
  type CanonicalUiPaymentMethod,
  type CanonicalDbPaymentMethod,
} from '../lib/unifiedPayment'
import { PersianDateInput } from './PersianDateInput'
import { CurrencyInput } from './CurrencyInput'
import { validateSayadId } from '../lib/chequeValidation'
import { ToothArchSelect } from './ToothArchSelect'
import { PalmerMark } from './PalmerMark'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { useBackDismiss } from '../lib/useBackDismiss'
import { WheelSelectField } from './ui/WheelPicker'
import {
  detectIranianBankByCard,
  validateBankCardNumber,
  validateIranianSheba,
} from '../lib/iranianValidators'
import type { Doctor, ImplantCase, LabOrder, Patient, Payment, Treatment } from '../types'

export interface UnifiedQuickPaymentPayload {
  patientId?: string
  patientName: string
  doctorId: string
  treatmentId?: string
  implantCaseId?: string
  labOrderId?: string
  encounterId?: string
  toothNumber: string
  paymentDate: string
  method: CanonicalUiPaymentMethod
  dbMethod: CanonicalDbPaymentMethod
  status: 'completed' | 'pending' | 'cancelled'
  amount: number
  discountPercent?: number
  discountAmount?: number
  createdChequeId?: string
  referenceNumber: string
  description: string
  editingPaymentId?: string
}

export interface UnifiedPaymentInitialValues {
  amount?: number
  doctorId?: string
  toothNumber?: string
  treatmentId?: string
  implantCaseId?: string
  labOrderId?: string
  encounterId?: string
  paymentDate?: string
  method?: string
  status?: 'completed' | 'pending' | 'cancelled'
  referenceNumber?: string
  description?: string
}

export interface DentifyProPaymentModalProps {
  open: boolean
  onClose: () => void
  patientId?: string
  patientName?: string
  patientFileCode?: string
  currentDebt?: number
  patients?: Patient[]
  patientDebtMap?: Record<string, number>
  patientBalancesMap?: Map<string, { totalCost: number; paid: number; balance: number }>
  payments?: Payment[]
  doctors?: Doctor[]
  treatments?: Treatment[]
  implantCases?: ImplantCase[]
  labOrders?: LabOrder[]
  initialValues?: UnifiedPaymentInitialValues
  editingPayment?: Payment | null
  sourceLabel?: string
  onSendToPos?: (payload: UnifiedQuickPaymentPayload) => void | Promise<void>
  onSuccess?: (payment: UnifiedQuickPaymentPayload) => void | Promise<void>
}

export function DentifyProPaymentModal({
  open,
  onClose,
  patientId,
  patientName = 'بیمار انتخاب‌نشده',
  patientFileCode = '—',
  currentDebt = 0,
  patients = [],
  patientDebtMap,
  patientBalancesMap,
  payments: paymentsProp,
  doctors: doctorsProp,
  treatments: treatmentsProp,
  implantCases: implantCasesProp,
  labOrders: labOrdersProp,
  initialValues,
  editingPayment = null,
  sourceLabel,
  onSendToPos,
  onSuccess,
}: DentifyProPaymentModalProps) {
  const { profile } = useAuth()
  const canApplyDiscount = canEditFinancialPrice(profile?.role)
  const canUnlinkedOverride = canRecordUnlinkedPayment(profile?.role)
  const submittingRef = useRef(false)
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false)
  const [selectedPatientId, setSelectedPatientId] = useState<string>(patientId || '')
  const [patientSearch, setPatientSearch] = useState<string>('')
  const [selectedMethod, setSelectedMethod] = useState<CanonicalUiPaymentMethod>('pos')
  const [paymentStatus, setPaymentStatus] = useState<'completed' | 'pending' | 'cancelled'>('completed')
  const [amountStr, setAmountStr] = useState<string>('')
  const [discountPercentStr, setDiscountPercentStr] = useState<string>('')
  const [doctorId, setDoctorId] = useState<string>('')
  const [treatmentId, setTreatmentId] = useState<string>('')
  const [implantCaseId, setImplantCaseId] = useState<string>('')
  const [labOrderId, setLabOrderId] = useState<string>('')
  const [encounterId, setEncounterId] = useState<string>('')
  const [toothNumber, setToothNumber] = useState<string>('')
  const [toothPickerOpen, setToothPickerOpen] = useState<boolean>(false)
  const [paymentDate, setPaymentDate] = useState<string>(() => clinicLocalDate())
  const [chequeNumber, setChequeNumber] = useState<string>('')
  const [chequeBankName, setChequeBankName] = useState<string>('')
  const [chequeDueDate, setChequeDueDate] = useState<string>(() => clinicLocalDate())
  const [chequeSayadId, setChequeSayadId] = useState<string>('')
  const [chequePurpose, setChequePurpose] = useState<'payment' | 'guarantee'>('payment')
  const [referenceNumber, setReferenceNumber] = useState<string>('')
  const [description, setDescription] = useState<string>('تسویه درمان / بیعانه')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [splitMode, setSplitMode] = useState(false)
  const [splitRows, setSplitRows] = useState<
    Array<{ id: string; method: 'pos' | 'card_to_card' | 'cash'; amountStr: string; ref: string }>
  >([
    { id: 'sp-1', method: 'card_to_card', amountStr: '', ref: '' },
    { id: 'sp-2', method: 'pos', amountStr: '', ref: '' },
  ])
  const [setFollowUpReminder, setSetFollowUpReminder] = useState(false)
  const [reminderTitle, setReminderTitle] = useState('')
  const [reminderDueDate, setReminderDueDate] = useState('')

  const [loadedDoctors, setLoadedDoctors] = useState<Doctor[]>([])
  const [loadedTreatments, setLoadedTreatments] = useState<Treatment[]>([])
  const [loadedImplants, setLoadedImplants] = useState<ImplantCase[]>([])
  const [loadedLabs, setLoadedLabs] = useState<LabOrder[]>([])
  const [loadedPayments, setLoadedPayments] = useState<Payment[]>([])

  useBackDismiss(open, onClose)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        h.cancel()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase()
    if (!q) return patients
    return patients.filter((p) => {
      const full = `${p.first_name} ${p.last_name}`.toLowerCase()
      const file = (p.file_number || '').toLowerCase()
      const phone = (p.phone || '').toLowerCase()
      return full.includes(q) || file.includes(q) || phone.includes(q) || p.id === selectedPatientId
    })
  }, [patients, patientSearch, selectedPatientId])

  const activePatient =
    patients.length > 0
      ? patients.find((p) => p.id === (selectedPatientId || patientId)) || patients[0]
      : undefined
  const resolvedPatientId = activePatient?.id || patientId || ''

  const doctorsList = doctorsProp ?? loadedDoctors
  const allTreatments = treatmentsProp ?? loadedTreatments
  const allImplants = implantCasesProp ?? loadedImplants
  const allLabs = labOrdersProp ?? loadedLabs
  const allPayments = paymentsProp ?? loadedPayments

  const patientTreatments = useMemo(
    () =>
      allTreatments.filter(
        (t) => (!resolvedPatientId || t.patient_id === resolvedPatientId) && t.status !== 'cancelled'
      ),
    [allTreatments, resolvedPatientId]
  )
  const patientImplants = useMemo(
    () =>
      allImplants.filter(
        (c) => (!resolvedPatientId || c.patient_id === resolvedPatientId) && c.is_active !== false
      ),
    [allImplants, resolvedPatientId]
  )
  const patientLabs = useMemo(
    () =>
      allLabs.filter(
        (o) => (!resolvedPatientId || o.patient_id === resolvedPatientId) && o.status !== 'cancelled'
      ),
    [allLabs, resolvedPatientId]
  )
  const patientPayments = useMemo(
    () => allPayments.filter((p) => !resolvedPatientId || p.patient_id === resolvedPatientId),
    [allPayments, resolvedPatientId]
  )

  // Reset form state whenever modal opens or target editing/initial values change
  useEffect(() => {
    if (!open) return
    setPatientSearch('')
    if (editingPayment) {
      setSelectedPatientId(editingPayment.patient_id || patientId || '')
      setSelectedMethod(normalizePaymentMethodFromDb(editingPayment.payment_method))
      setPaymentStatus(
        editingPayment.status === 'pending' || editingPayment.status === 'cancelled'
          ? editingPayment.status
          : 'completed'
      )
      setAmountStr(editingPayment.amount ? String(editingPayment.amount) : '')
      setDiscountPercentStr('')
      setDoctorId(editingPayment.doctor_id || '')
      setTreatmentId(editingPayment.treatment_id || '')
      setImplantCaseId(editingPayment.implant_case_id || '')
      setLabOrderId(initialValues?.labOrderId || '')
      setEncounterId(editingPayment.encounter_id || '')
      const extractedTooth =
        extractToothFromNotes(editingPayment.notes) || initialValues?.toothNumber || ''
      setToothNumber(extractedTooth)
      setToothPickerOpen(!extractedTooth)
      setPaymentDate(editingPayment.payment_date || clinicLocalDate())
      setReferenceNumber(editingPayment.pos_rrn || editingPayment.reference || '')
      setDescription(stripToothTagFromNotes(editingPayment.notes) || '')
      setSplitMode(false)
      return
    }

    const defaultPid = patientId || patients[0]?.id || ''
    setSelectedPatientId(defaultPid)
    setSelectedMethod(initialValues?.method ? normalizePaymentMethodFromDb(initialValues.method) : 'pos')
    setPaymentStatus(initialValues?.status || 'completed')
    setAmountStr(initialValues?.amount ? String(initialValues.amount) : '')
    setDiscountPercentStr('')
    setDoctorId(initialValues?.doctorId || '')
    setTreatmentId(initialValues?.treatmentId || '')
    setImplantCaseId(initialValues?.implantCaseId || '')
    setLabOrderId(initialValues?.labOrderId || '')
    setEncounterId(initialValues?.encounterId || '')
    const initTooth = initialValues?.toothNumber || ''
    setToothNumber(initTooth)
    setToothPickerOpen(false)
    setPaymentDate(initialValues?.paymentDate || clinicLocalDate())
    setChequeNumber('')
    setChequeBankName('')
    setChequeDueDate(initialValues?.paymentDate || clinicLocalDate())
    setChequeSayadId('')
    setChequePurpose('payment')
    setReferenceNumber(initialValues?.referenceNumber || '')
    setDescription(initialValues?.description || 'تسویه درمان / بیعانه')
    setSplitMode(false)
    setDuplicateConfirmed(false)
    setSetFollowUpReminder(false)
    setReminderTitle('')
    const plus7 = new Date(Date.now() + 7 * 86400000)
    setReminderDueDate(clinicLocalDate(plus7))
  }, [open, patientId, editingPayment, initialValues, patients])

  // Hydrate missing clinical & financial records for complete parity in every entry point
  useEffect(() => {
    if (!open) return
    let cancelled = false
    const hydrate = async () => {
      try {
        if (!doctorsProp) {
          const docs = await fetchDoctors()
          if (!cancelled) setLoadedDoctors(docs.filter((d) => d.is_active !== false))
        }
        if (resolvedPatientId) {
          if (!treatmentsProp) {
            const treats = await fetchTreatments(undefined, resolvedPatientId)
            if (!cancelled) setLoadedTreatments(treats)
          }
          if (!implantCasesProp) {
            const imps = await fetchImplantCases()
            if (!cancelled) setLoadedImplants(imps)
          }
          if (!labOrdersProp) {
            const labs = await fetchLabOrders()
            if (!cancelled) setLoadedLabs(labs)
          }
          if (!paymentsProp) {
            const pays = await fetchPayments(resolvedPatientId)
            if (!cancelled) setLoadedPayments(pays)
          }
        }
      } catch {
        // Offline or isolated test fallback
      }
    }
    void hydrate()
    return () => {
      cancelled = true
    }
  }, [
    open,
    resolvedPatientId,
    doctorsProp,
    treatmentsProp,
    implantCasesProp,
    labOrdersProp,
    paymentsProp,
  ])

  // Auto-fill doctor, tooth number, and linked context from patient clinical history
  useEffect(() => {
    if (!open || !resolvedPatientId || editingPayment) return
    const ctx = deriveBestPaymentContext({
      patientId: resolvedPatientId,
      treatments: patientTreatments,
      implantCases: patientImplants,
      labOrders: patientLabs,
      primaryDoctorId: activePatient?.primary_doctor_id,
      fallbackDoctorId: doctorsList[0]?.id,
    })
    if (!doctorId && ctx.doctor_id) setDoctorId(ctx.doctor_id)
    if (!toothNumber && ctx.tooth_number) setToothNumber(ctx.tooth_number)
    if (!treatmentId && !implantCaseId && !labOrderId) {
      if (ctx.treatment_id) setTreatmentId(ctx.treatment_id)
      else if (ctx.implant_case_id) setImplantCaseId(ctx.implant_case_id)
    }
  }, [
    open,
    editingPayment,
    resolvedPatientId,
    doctorId,
    toothNumber,
    treatmentId,
    implantCaseId,
    labOrderId,
    activePatient,
    patientTreatments,
    patientImplants,
    patientLabs,
    doctorsList,
  ])

  const resolvedFinance = useMemo(() => {
    if (resolvedPatientId && patientBalancesMap && patientBalancesMap.has(resolvedPatientId)) {
      return patientBalancesMap.get(resolvedPatientId)!
    }
    if (
      resolvedPatientId &&
      (patientPayments.length > 0 || patientTreatments.length > 0 || patientImplants.length > 0)
    ) {
      if (allPayments === paymentsProp && allTreatments === treatmentsProp) {
        const computed = calcAllPatientBalances(patientPayments, patientTreatments, patientImplants)
        const entry = computed.byPatient.get(resolvedPatientId)
        if (entry) return entry
      }
      return calcPatientBalance(patientPayments, patientTreatments, patientImplants)
    }
    if (resolvedPatientId && patientDebtMap && resolvedPatientId in patientDebtMap) {
      const debt = patientDebtMap[resolvedPatientId]
      return { totalCost: Math.max(0, debt), paid: 0, balance: debt }
    }
    return { totalCost: Math.max(0, currentDebt), paid: 0, balance: currentDebt }
  }, [
    resolvedPatientId,
    patientBalancesMap,
    patientDebtMap,
    patientPayments,
    patientTreatments,
    patientImplants,
    allPayments,
    paymentsProp,
    allTreatments,
    treatmentsProp,
    currentDebt,
  ])

  const amountNumber = parseMoneyInput(amountStr)
  const discountPercent = canApplyDiscount ? Math.min(100, Math.max(0, parseFloat(discountPercentStr) || 0)) : 0
  const splitTotal = splitRows.reduce((sum, r) => sum + parseMoneyInput(r.amountStr), 0)
  const effectiveEnteredAmount = splitMode ? splitTotal : amountNumber

  const alreadyPaidForPreview = editingPayment
    ? Math.max(0, resolvedFinance.paid - (Number(editingPayment.amount) || 0))
    : resolvedFinance.paid

  const preview = useMemo(
    () =>
      computePaymentPreview({
        totalCost: resolvedFinance.totalCost,
        alreadyPaid: alreadyPaidForPreview,
        enteredAmount: effectiveEnteredAmount,
        discountPercent,
      }),
    [resolvedFinance.totalCost, alreadyPaidForPreview, effectiveEnteredAmount, discountPercent]
  )

  const hasLinkedPerformance = Boolean(treatmentId || implantCaseId || labOrderId || editingPayment)

  const linkedPerformanceRemaining = useMemo<number | null>(() => {
    if (treatmentId) {
      const selT = patientTreatments.find((x) => x.id === treatmentId)
      if (!selT) return null
      const fee = Number(selT.patient_share ?? selT.total_price ?? 0)
      const paid = patientPayments
        .filter((p) => isPaymentCounted(p) && p.treatment_id === selT.id)
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
      return Math.max(0, fee - paid)
    }
    if (implantCaseId) {
      const selI = patientImplants.find((x) => x.id === implantCaseId)
      if (!selI) return null
      const fee = Number(selI.total_cost ?? 0)
      const paidFromRows = patientPayments
        .filter((p) => isPaymentCounted(p) && p.implant_case_id === selI.id)
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
      const paid = Math.max(paidFromRows, Number(selI.paid_amount ?? 0))
      return Math.max(0, fee - paid)
    }
    return null
  }, [treatmentId, implantCaseId, patientTreatments, patientImplants, patientPayments])

  const duplicateMsg = useMemo(() => {
    if (editingPayment || !resolvedPatientId || effectiveEnteredAmount <= 0 || allPayments.length === 0) {
      return null
    }
    const matches = findDuplicatePayments(
      {
        patient_id: resolvedPatientId,
        amount: effectiveEnteredAmount,
        payment_date: paymentDate,
      },
      allPayments as never
    )
    return duplicateWarning(matches)
  }, [editingPayment, resolvedPatientId, effectiveEnteredAmount, paymentDate, allPayments])

  if (!open) return null

  const resolvedPatientName = activePatient
    ? `${activePatient.first_name} ${activePatient.last_name}`.trim()
    : patientName
  const resolvedFileCode = activePatient?.file_number || patientFileCode
  const palmerValid = Boolean(toothQuadrantOf(toothNumber))
  const toothBadgeText = formatToothForPaymentDisplay(toothNumber)

  const buildPayload = (
    uiMethod: CanonicalUiPaymentMethod,
    normalizedAmount: number,
    normalizedTooth: string,
    ref: string,
    notesText: string
  ): UnifiedQuickPaymentPayload => ({
    patientId: resolvedPatientId || undefined,
    patientName: resolvedPatientName,
    doctorId,
    treatmentId: treatmentId || undefined,
    implantCaseId: implantCaseId || undefined,
    labOrderId: labOrderId || undefined,
    encounterId: encounterId || undefined,
    toothNumber: normalizedTooth,
    paymentDate,
    method: uiMethod,
    dbMethod: normalizePaymentMethodToDb(uiMethod),
    status: paymentStatus,
    amount: normalizedAmount,
    discountPercent: canApplyDiscount && discountPercent > 0 ? discountPercent : undefined,
    discountAmount: canApplyDiscount && preview.discountAmount > 0 ? preview.discountAmount : undefined,
    referenceNumber: ref,
    description: notesText,
    editingPaymentId: editingPayment?.id,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current) return

    if (duplicateMsg && !duplicateConfirmed) {
      h.error()
      showToast('error', 'برای جلوگیری از پرداخت تکراری، ابتدا تیک تأیید غیرتکراری‌بودن را بزنید.')
      return
    }

    if (splitMode && !editingPayment) {
      const validRows = splitRows
        .map((r) => ({ ...r, num: parseMoneyInput(r.amountStr) }))
        .filter((r) => r.num > 0)

      if (validRows.length === 0) {
        h.error()
        showToast('error', 'لطفاً حداقل یک ردیف با مبلغ معتبر در پرداخت ترکیبی وارد کنید')
        return
      }

      const splitSum = validRows.reduce((s, r) => s + r.num, 0)
      if (
        hasLinkedPerformance &&
        linkedPerformanceRemaining != null &&
        splitSum > linkedPerformanceRemaining &&
        !canUnlinkedOverride
      ) {
        h.error()
        showToast(
          'error',
          'جمع پرداخت ترکیبی بیشتر از مانده این عملکرد پزشک است. ثبت مبلغ اضافه فقط توسط مدیر مجاز است.'
        )
        return
      }

      for (const row of validRows) {
        const rowCheck = validateCanonicalPayment({
          patient_id: resolvedPatientId || (patients.length === 0 ? 'direct-patient' : ''),
          doctor_id: doctorId,
          tooth_number: toothNumber,
          payment_date: paymentDate,
          amount: row.num,
          payment_method: row.method,
          hasLinkedPerformance,
          allowUnlinkedOverride: canUnlinkedOverride,
          linkedPerformanceRemaining,
        })
        if (!rowCheck.ok) {
          h.error()
          showToast('error', rowCheck.error)
          return
        }
      }

      h.success()
      submittingRef.current = true
      setIsSubmitting(true)
      try {
        if (onSuccess) {
          for (let i = 0; i < validRows.length; i++) {
            const row = validRows[i]
            const rowCheck = validateCanonicalPayment({
              patient_id: resolvedPatientId || (patients.length === 0 ? 'direct-patient' : ''),
              doctor_id: doctorId,
              tooth_number: toothNumber,
              payment_date: paymentDate,
              amount: row.num,
              payment_method: row.method,
              hasLinkedPerformance,
              allowUnlinkedOverride: canUnlinkedOverride,
            })
            if (!rowCheck.ok) continue
            await onSuccess(
              buildPayload(
                row.method,
                rowCheck.normalizedAmount,
                rowCheck.normalizedTooth,
                row.ref || referenceNumber,
                `${description} (پرداخت چندتکه ${toPersianDigits(i + 1)}/${toPersianDigits(validRows.length)})`
              )
            )
          }
        }
        showToast(
          'success',
          `پرداخت ترکیبی ${toPersianDigits(formatCurrency(splitTotal))} تومانی در ${toPersianDigits(validRows.length)} ردیف ثبت شد`
        )
        setSplitRows([
          { id: 'sp-1', method: 'card_to_card', amountStr: '', ref: '' },
          { id: 'sp-2', method: 'pos', amountStr: '', ref: '' },
        ])
        setSplitMode(false)
        setDuplicateConfirmed(false)
        setTreatmentId('')
        setImplantCaseId('')
        setLabOrderId('')
        setToothNumber('')
        onClose()
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'خطا در ثبت پرداخت ترکیبی')
      } finally {
        submittingRef.current = false
        setIsSubmitting(false)
      }
      return
    }

    const check = validateCanonicalPayment({
      patient_id: resolvedPatientId || (patients.length === 0 ? 'direct-patient' : ''),
      doctor_id: doctorId,
      tooth_number: toothNumber,
      payment_date: paymentDate,
      amount: amountNumber,
      payment_method: selectedMethod,
      hasLinkedPerformance,
      allowUnlinkedOverride: canUnlinkedOverride,
      linkedPerformanceRemaining,
    })
    if (!check.ok) {
      h.error()
      showToast('error', check.error)
      return
    }

    h.success()
    submittingRef.current = true
    setIsSubmitting(true)
    try {
      if (!editingPayment && selectedMethod === 'cheque') {
        if (!resolvedPatientId) {
          h.error()
          showToast('error', 'برای ثبت چک صیادی انتخاب بیمار الزامی است')
          setIsSubmitting(false)
          return
        }
        if (!chequeNumber.trim() || !chequeDueDate) {
          h.error()
          showToast('error', 'شماره چک و تاریخ سررسید برای ثبت چک الزامی است')
          setIsSubmitting(false)
          return
        }
        const trimmedSayad = toEnglishDigits(chequeSayadId).replace(/\s|-/g, '').trim()
        if (trimmedSayad) {
          const sayadCheck = validateSayadId(trimmedSayad)
          if (!sayadCheck.isValid) {
            h.error()
            showToast('error', sayadCheck.error || 'شناسه صیاد باید دقیقاً ۱۶ رقم باشد')
            setIsSubmitting(false)
            return
          }
        }
        const createdCheque = await createCheque({
          patient_id: resolvedPatientId,
          amount: check.normalizedAmount,
          bank_name: chequeBankName.trim() || null,
          branch: null,
          cheque_number: chequeNumber.trim(),
          account_number: null,
          issue_date: paymentDate || clinicLocalDate(),
          due_date: chequeDueDate,
          payee_name: null,
          sayad_id: trimmedSayad || null,
          notes: description || null,
          purpose: chequePurpose,
          status: 'pending',
          created_by: profile?.id || null,
        })
        if (onSuccess) {
          await onSuccess({
            ...buildPayload(
              'cheque',
              check.normalizedAmount,
              check.normalizedTooth,
              chequeNumber.trim(),
              description
            ),
            status: 'pending',
            createdChequeId: createdCheque.id,
          })
        }
        if (!editingPayment && setFollowUpReminder && reminderDueDate) {
          await createManualReminder({
            patient_id: resolvedPatientId || null,
            title:
              reminderTitle.trim() ||
              (preview.remainingAfterPayment > 0
                ? `یادآوری پرداخت مابقی مانده (${formatCurrency(preview.remainingAfterPayment)} ت)`
                : 'یادآوری پیگیری درمان'),
            amount: preview.remainingAfterPayment > 0 ? preview.remainingAfterPayment : null,
            due_date: reminderDueDate,
            notes: description || null,
            status: 'pending',
          }).catch(() => {})
        }
        showToast(
          'success',
          `چک صیادی در وضعیت در انتظار وصول ثبت شد${setFollowUpReminder ? ' و یادآوری پیگیری نیز تنظیم گردید' : ' (پس از پاس شدن از مانده کسر می‌شود)'}`
        )
        setAmountStr('')
        setChequeNumber('')
        setChequeBankName('')
        setChequeSayadId('')
        onClose()
        return
      }
      if (onSuccess) {
        await onSuccess(
          buildPayload(
            selectedMethod,
            check.normalizedAmount,
            check.normalizedTooth,
            referenceNumber,
            description
          )
        )
      }
      if (!editingPayment && setFollowUpReminder && reminderDueDate) {
        await createManualReminder({
          patient_id: resolvedPatientId || null,
          title:
            reminderTitle.trim() ||
            (preview.remainingAfterPayment > 0
              ? `یادآوری پرداخت مابقی مانده (${formatCurrency(preview.remainingAfterPayment)} ت)`
              : 'یادآوری پیگیری درمان'),
          amount: preview.remainingAfterPayment > 0 ? preview.remainingAfterPayment : null,
          due_date: reminderDueDate,
          notes: description || null,
          status: 'pending',
        }).catch(() => {})
      }
      showToast(
        'success',
        editingPayment
          ? 'تغییرات پرداخت با موفقیت در سیستم ذخیره شد'
          : `تراکنش ${toPersianDigits(formatCurrency(check.normalizedAmount))} تومانی ثبت شد${setFollowUpReminder ? ' + یادآوری پیگیری ذخیره شد' : ''}`
      )
      setAmountStr('')
      setReferenceNumber('')
      setTreatmentId('')
      setImplantCaseId('')
      setLabOrderId('')
      setToothNumber('')
      onClose()
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'خطا در ثبت پرداخت')
    } finally {
      setIsSubmitting(false)
      submittingRef.current = false
    }
  }

  const handlePosTrigger = async () => {
    const check = validateCanonicalPayment({
      patient_id: resolvedPatientId || (patients.length === 0 ? 'direct-patient' : ''),
      doctor_id: doctorId,
      tooth_number: toothNumber,
      payment_date: paymentDate,
      amount: amountNumber,
      payment_method: 'pos',
    })
    if (!check.ok) {
      h.error()
      showToast('error', check.error)
      return
    }
    if (!onSendToPos) return
    setIsSubmitting(true)
    try {
      await onSendToPos(
        buildPayload('pos', check.normalizedAmount, check.normalizedTooth, referenceNumber, description)
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const paymentMethodOptions: Array<{
    key: CanonicalUiPaymentMethod
    label: string
    icon: React.ReactNode
  }> = [
    { key: 'pos', label: 'دستگاه POS', icon: <CreditCard size={14} /> },
    { key: 'card_to_card', label: 'کارت به کارت', icon: <ArrowRightLeft size={14} /> },
    { key: 'cash', label: 'وجه نقد', icon: <Banknote size={14} /> },
    { key: 'cheque', label: 'چک', icon: <FileText size={14} /> },
    { key: 'insurance', label: 'بیمه', icon: <ShieldCheck size={14} /> },
  ]

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pos-payment-modal-title"
      data-testid="dentify-pro-payment-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          h.cancel()
          onClose()
        }
      }}
    >
      <div
        className="w-full max-w-lg clinical-bento-card rounded-none sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col h-[100dvh] sm:h-auto sm:max-h-[92dvh] pb-safe transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* Unified Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-l from-emerald-50/75 via-white to-transparent dark:from-emerald-950/30 dark:via-slate-900/80 dark:to-transparent shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shadow-sm shrink-0">
              <Receipt size={22} />
            </div>
            <div className="text-right min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="pos-payment-modal-title"
                  className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 truncate"
                >
                  {editingPayment ? 'ویرایش پرداخت و جزئیات مالی' : 'ثبت دریافت وجه / پرداخت جدید'}
                </h2>
                {sourceLabel && (
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 text-2xs font-bold shrink-0">
                    {sourceLabel}
                  </span>
                )}
              </div>
              <p className="text-2xs sm:text-xs text-emerald-700 dark:text-emerald-400 font-bold mt-0.5 truncate">
                درگاه یکپارچه مالی — ثبت همگام در صندوق، پرونده بیمار و محاسبه مانده
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              h.cancel()
              onClose()
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors press-scale cursor-pointer touch-manipulation shrink-0"
            aria-label="بستن پنجره"
          >
            <X size={20} />
          </button>
        </div>

        {/* Unified Canonical Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 flex-1 overflow-y-auto overflow-x-hidden space-y-4">
          {/* 1. Patient Selector + Real-Time Financial Calculation Card */}
          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 text-right">
                بیمار *
              </label>
              {preview.netPayable > 0 && !splitMode && (
                <button
                  type="button"
                  onClick={() => {
                    h.select()
                    setAmountStr(String(preview.netPayable))
                  }}
                  className="min-h-[44px] text-xs font-black text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 hover:bg-rose-100 cursor-pointer touch-manipulation"
                >
                  پر کردن کل مانده: {toPersianDigits(formatCurrency(preview.netPayable))} ت
                </button>
              )}
            </div>

            {patients.length > 0 && !editingPayment ? (
              <div className="space-y-2">
                {patients.length > 6 && (
                  <input
                    type="text"
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    placeholder={`جستجو در ${toPersianDigits(patients.length)} بیمار (نام، شماره پرونده، موبایل)...`}
                    className="w-full min-h-[44px] h-11 px-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                )}
                <WheelSelectField
                  label=""
                  value={resolvedPatientId}
                  onChange={(val) => {
                    setSelectedPatientId(val)
                    setTreatmentId('')
                    setImplantCaseId('')
                    setLabOrderId('')
                    setDoctorId('')
                    setToothNumber('')
                  }}
                  accentColor="#059669"
                  placeholder="انتخاب بیمار..."
                  options={filteredPatients.map((p) => ({
                    value: p.id,
                    label: `${p.first_name} ${p.last_name}${p.file_number ? ` (${p.file_number})` : ''}`,
                  }))}
                />
              </div>
            ) : (
              <div className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-black text-slate-900 dark:text-slate-100 flex items-center justify-between gap-2">
                <span className="truncate">{resolvedPatientName}</span>
                <span className="text-2xs font-mono text-slate-500 shrink-0" dir="ltr">
                  {resolvedFileCode}
                </span>
              </div>
            )}

            {/* Complete Financial Calculation Preview */}
            {resolvedPatientId && (
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">کل هزینه پرونده:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                    {toPersianDigits(formatCurrency(preview.totalCost))} تومان
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">پرداخت‌شده قبلی:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {toPersianDigits(formatCurrency(preview.alreadyPaid))} تومان
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80 dark:border-slate-700">
                  <span className="font-bold text-slate-700 dark:text-slate-200">مانده فعلی:</span>
                  <span
                    className={`font-black tabular-nums ${
                      preview.currentBalance > 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {toPersianDigits(formatCurrency(Math.abs(preview.currentBalance)))} تومان{' '}
                    {preview.currentBalance > 0 ? '(بدهکار)' : preview.currentBalance < 0 ? '(بستانکار)' : '(تسویه)'}
                  </span>
                </div>
                {(preview.enteredAmount > 0 || preview.discountAmount > 0) && (
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-dashed border-slate-200 dark:border-slate-700">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      مانده پس از این پرداخت{preview.discountAmount > 0 ? ' و تخفیف' : ''}:
                    </span>
                    <span
                      className={`font-black tabular-nums ${
                        preview.statusAfterPayment === 'debt'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {preview.statusAfterPayment === 'settled'
                        ? '۰ تومان (تسویه کامل)'
                        : `${toPersianDigits(formatCurrency(Math.abs(preview.remainingAfterPayment)))} تومان (${
                            preview.statusAfterPayment === 'debt' ? 'باقی‌مانده' : 'بستانکار'
                          })`}
                    </span>
                  </div>
                )}

                {(() => {
                  if (editingPayment) return null
                  const over = checkOverpayment(preview.enteredAmount, preview.currentBalance)
                  if (over.excess > 0) {
                    return (
                      <div className="flex items-start gap-1.5 mt-1 text-2xs text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1.5 rounded-xl border border-sky-200/80 dark:border-sky-800/60 leading-relaxed">
                        <AlertCircle size={13} className="shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
                        <span>
                          {over.message} ({toPersianDigits(formatCurrency(over.excess))} تومان اعتبار بستانکار در پرونده ذخیره می‌شود).
                        </span>
                      </div>
                    )
                  }
                  if (preview.currentBalance <= 0) {
                    return (
                      <div className="flex items-center gap-1.5 mt-1 text-2xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-xl border border-amber-200/70 dark:border-amber-800/50">
                        <AlertCircle size={13} className="shrink-0" />
                        <span>این بیمار بدهی باز ندارد — هر مبلغی ثبت شود به عنوان اعتبار (بستانکار) در پرونده ذخیره می‌شود.</span>
                      </div>
                    )
                  }
                  return null
                })()}

                {duplicateMsg && (
                  <div className="space-y-1.5 mt-1 text-2xs text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-2 rounded-xl border border-rose-200/80 dark:border-rose-800/50">
                    <div className="flex items-start gap-1.5">
                      <AlertCircle size={13} className="shrink-0 mt-0.5" />
                      <span className="font-bold">{duplicateMsg}</span>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer pt-1 text-rose-900 dark:text-rose-100 font-bold">
                      <input
                        type="checkbox"
                        checked={duplicateConfirmed}
                        onChange={(e) => setDuplicateConfirmed(e.target.checked)}
                        className="w-4 h-4 accent-rose-600 rounded"
                      />
                      <span>تأیید می‌کنم این پرداخت تکراری نیست و دریافتی جداگانه‌ای است</span>
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Linked Treatment / Implant / Lab Order + Role Enforcement Banner */}
          {!editingPayment && !hasLinkedPerformance && (
            <div
              role="alert"
              data-testid="payment-performance-guard"
              className={`p-2.5 rounded-2xl border text-2xs font-bold flex items-start gap-2 ${
                canUnlinkedOverride
                  ? 'bg-sky-50/90 dark:bg-sky-950/40 border-sky-200/80 dark:border-sky-800/60 text-sky-900 dark:text-sky-200'
                  : 'bg-rose-50/95 dark:bg-rose-950/45 border-rose-200/90 dark:border-rose-800/70 text-rose-800 dark:text-rose-200'
              }`}
            >
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>
                {canUnlinkedOverride
                  ? 'مجوز مدیر فعال است: در صورت عدم انتخاب عملکرد پزشک، این مبلغ به‌عنوان بیعانه / پیش‌پرداخت در پرونده ذخیره می‌شود.'
                  : 'برای جلوگیری از خطای مالی، لطفاً ابتدا عملکرد پزشک (درمان، ایمپلنت یا سفارش لابراتوار) را انتخاب کنید. ثبت مبلغ بدون عملکرد (بیعانه یا پیش‌پرداخت) فقط توسط مدیر کلینیک مجاز است.'}
              </span>
            </div>
          )}
          {(patientTreatments.length > 0 || patientImplants.length > 0 || patientLabs.length > 0) && (
            <WheelSelectField
              label="بابت درمان / ایمپلنت / لابراتوار (تکمیل خودکار پزشک و دندان)"
              value={
                treatmentId
                  ? `t:${treatmentId}`
                  : implantCaseId
                    ? `i:${implantCaseId}`
                    : labOrderId
                      ? `l:${labOrderId}`
                      : ''
              }
              onChange={(val) => {
                if (val.startsWith('t:')) {
                  const tid = val.slice(2)
                  const t = patientTreatments.find((x) => x.id === tid)
                  setTreatmentId(tid)
                  setImplantCaseId('')
                  setLabOrderId('')
                  if (t?.doctor_id) setDoctorId(t.doctor_id)
                  if (t?.tooth_number) setToothNumber(t.tooth_number)
                } else if (val.startsWith('i:')) {
                  const iid = val.slice(2)
                  const c = patientImplants.find((x) => x.id === iid)
                  setImplantCaseId(iid)
                  setTreatmentId('')
                  setLabOrderId('')
                  const doc = c?.doctor_id || c?.prosthesis_doctor_id
                  if (doc) setDoctorId(doc)
                  if (c?.tooth_number) setToothNumber(c.tooth_number)
                } else if (val.startsWith('l:')) {
                  const lid = val.slice(2)
                  const o = patientLabs.find((x) => x.id === lid)
                  setLabOrderId(lid)
                  setTreatmentId('')
                  setImplantCaseId('')
                  if (o?.doctor_id) setDoctorId(o.doctor_id)
                  if (o?.tooth_number) setToothNumber(o.tooth_number)
                  if (o?.work_type) setDescription(`بابت لابراتوار: ${o.work_type}`)
                } else {
                  setTreatmentId('')
                  setImplantCaseId('')
                  setLabOrderId('')
                }
              }}
              accentColor="#059669"
              options={[
                { value: '', label: 'پرداخت روی پرونده (انتخاب پزشک و دندان)' },
                ...patientTreatments.map((t) => {
                  const rawD = String(t.completed_at || t.created_at || '').slice(0, 10)
                  const jDate = rawD ? toJalaliStringPretty(rawD) : ''
                  const payable = t.patient_share ?? t.total_price ?? 0
                  const hasInsuranceSplit = t.patient_share != null && t.total_price != null && t.patient_share < t.total_price
                  return {
                    value: `t:${t.id}`,
                    label: `${t.procedure_name || 'درمان'}${t.tooth_number ? ` — دندان ${toothLabel(t.tooth_number)}` : ''}${jDate ? ` (${jDate})` : ''} — ${formatCurrency(payable)} ت${hasInsuranceSplit ? ' (سهم بیمار)' : ''}`,
                  }
                }),
                ...patientImplants.map((c) => {
                  const rawD = String(c.surgery_date || c.created_at || '').slice(0, 10)
                  const jDate = rawD ? toJalaliStringPretty(rawD) : ''
                  return {
                    value: `i:${c.id}`,
                    label: `ایمپلنت ${c.brand || ''}${c.tooth_number ? ` — دندان ${toothLabel(c.tooth_number)}` : ''}${jDate ? ` (${jDate})` : ''} — ${formatCurrency(c.total_cost || 0)} ت`,
                  }
                }),
                ...patientLabs.map((o) => {
                  const rawD = String(o.created_at || '').slice(0, 10)
                  const jDate = rawD ? toJalaliStringPretty(rawD) : ''
                  return {
                    value: `l:${o.id}`,
                    label: `لابراتوار: ${o.work_type || 'سفارش'}${o.tooth_number ? ` — دندان ${toothLabel(o.tooth_number)}` : ''}${jDate ? ` (${jDate})` : ''}${o.cost ? ` — ${formatCurrency(o.cost)} ت` : ''}`,
                  }
                }),
              ]}
            />
          )}

          {/* Selected Treatment Inline History & Financial Breakdown */}
          {treatmentId && (() => {
            const selT = patientTreatments.find((x) => x.id === treatmentId)
            if (!selT) return null
            const rawD = String(selT.completed_at || selT.created_at || '').slice(0, 10)
            const tFee = Number(selT.patient_share ?? selT.total_price ?? 0)
            const tPaid = patientPayments
              .filter((p) => isPaymentCounted(p) && p.treatment_id === selT.id)
              .reduce((s, p) => s + (Number(p.amount) || 0), 0)
            const tRem = Math.max(0, tFee - tPaid)
            return (
              <div className="p-2.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/50 text-[11px] flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-indigo-900 dark:text-indigo-200">
                  تاریخ کار: {rawD ? toJalaliStringPretty(rawD) : 'ثبت‌نشده'}
                  {selT.discount && selT.discount > 0 ? ` · تخفیف: ${formatCurrency(selT.discount)} ت` : ''}
                </span>
                <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                  تعرفه: {formatCurrency(tFee)} ت · پرداخت‌شده: {formatCurrency(tPaid)} ت · مانده این کار: {formatCurrency(tRem)} ت
                </span>
              </div>
            )
          })()}

          {/* 3. Required Treating Doctor + Payment Date — Perfectly Aligned Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div className="space-y-1.5 min-w-0">
              <label className="block text-xs font-bold leading-5 text-slate-700 dark:text-slate-300 text-right">
                پزشک معالج *
              </label>
              <WheelSelectField
                label=""
                value={doctorId}
                onChange={setDoctorId}
                accentColor="#059669"
                placeholder="انتخاب پزشک معالج (الزامی)..."
                options={[
                  { value: '', label: 'انتخاب پزشک معالج (الزامی)...' },
                  ...doctorsList.map((d) => ({
                    value: d.id,
                    label: formatDoctorTitle(d.name || d.specialty, 'پزشک'),
                  })),
                ]}
              />
              {!doctorId && (
                <p className="text-2xs font-bold text-amber-700 dark:text-amber-300">
                  انتخاب پزشک معالج برای ثبت پرداخت ضروری است.
                </p>
              )}
            </div>

            <div className="space-y-1.5 min-w-0">
              <label className="block text-xs font-bold leading-5 text-slate-700 dark:text-slate-300 text-right">
                تاریخ پرداخت *
              </label>
              <PersianDateInput value={paymentDate} onChange={setPaymentDate} />
            </div>
          </div>

          {/* 4. Dedicated Full-Width Palmer Tooth Selector */}
          <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                شماره دندان (پالمر) *
              </label>
              {toothNumber ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800 text-xs font-black text-indigo-800 dark:text-indigo-200">
                  {palmerValid ? (
                    <>
                      <PalmerMark fdi={toothNumber} size={20} />
                      <span>{toothSideLabel(toothNumber)}</span>
                    </>
                  ) : (
                    <span>{toothBadgeText}</span>
                  )}
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800 text-2xs font-bold text-amber-800 dark:text-amber-200">
                  دندانی انتخاب نشده (الزامی)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="payment-palmer-picker-toggle"
                onClick={() => {
                  h.tap()
                  setToothPickerOpen((prev) => !prev)
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer touch-manipulation border ${
                  toothPickerOpen || palmerValid
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>انتخاب دندان (پالمر)</span>
                {toothPickerOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              <button
                type="button"
                data-testid="payment-general-arch-btn"
                onClick={() => {
                  h.select()
                  setToothNumber(GENERAL_TOOTH_VALUE)
                  setToothPickerOpen(false)
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer touch-manipulation border ${
                  toothNumber === GENERAL_TOOTH_VALUE
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
                }`}
              >
                عمومی / کل فک
              </button>
            </div>

            {(toothPickerOpen || !toothNumber) && (
              <div className="pt-1 min-w-0">
                <ToothArchSelect
                  label=""
                  value={toothNumber === GENERAL_TOOTH_VALUE ? '' : toothNumber}
                  onChange={(fdi) => {
                    setToothNumber(fdi)
                    if (fdi) setToothPickerOpen(false)
                  }}
                  allowPrimary
                />
              </div>
            )}
          </div>

          {/* 5. Split Mode Switcher (only for new payment) */}
          {!editingPayment && (
            <div className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/60">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 px-1">نحوه پرداخت</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    h.select()
                    setSplitMode(false)
                  }}
                  className={`min-h-[40px] px-3 py-1 rounded-xl text-xs font-black transition-all cursor-pointer touch-manipulation ${
                    !splitMode
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/60'
                  }`}
                >
                  تک‌روشی
                </button>
                <button
                  type="button"
                  data-testid="payment-split-mode-toggle"
                  onClick={() => {
                    h.select()
                    setSplitMode(true)
                  }}
                  className={`min-h-[40px] px-3 py-1 rounded-xl text-xs font-black transition-all cursor-pointer touch-manipulation ${
                    splitMode
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/60'
                  }`}
                >
                  پرداخت ترکیبی
                </button>
              </div>
            </div>
          )}

          {/* 6. Payment Method & Amount / Split Rows */}
          {splitMode && !editingPayment ? (
            <div className="space-y-2.5 p-3 rounded-2xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-800/50">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-teal-800 dark:text-teal-200">
                  ردیف‌های پرداخت ترکیبی (کارت‌به‌کارت + پوز + نقد)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    setSplitRows((prev) => [
                      ...prev,
                      { id: `sp-${Date.now()}`, method: 'cash', amountStr: '', ref: '' },
                    ])
                  }}
                  className="min-h-[40px] px-2.5 py-1 rounded-xl bg-teal-700 text-white text-2xs font-black flex items-center gap-1 cursor-pointer touch-manipulation shrink-0"
                >
                  <Plus size={12} /> افزودن ردیف
                </button>
              </div>
              {splitRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-2xs font-bold text-slate-500">ردیف {toPersianDigits(idx + 1)}</span>
                    <div className="flex flex-wrap items-center gap-1">
                      {(['card_to_card', 'pos', 'cash'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            setSplitRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, method: m } : r))
                            )
                          }
                          className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer touch-manipulation ${
                            row.method === m
                              ? 'bg-emerald-700 text-white'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {m === 'card_to_card' ? 'کارت‌به‌کارت' : m === 'pos' ? 'POS' : 'نقد'}
                        </button>
                      ))}
                      {splitRows.length > 1 && (
                        <button
                          type="button"
                          aria-label="حذف ردیف"
                          onClick={() => setSplitRows((prev) => prev.filter((r) => r.id !== row.id))}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer touch-manipulation"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="مبلغ (تومان)"
                      value={row.amountStr}
                      onChange={(e) =>
                        setSplitRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, amountStr: e.target.value } : r))
                        )
                      }
                      dir="ltr"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-left font-mono text-base sm:text-sm font-black text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      placeholder="پیگیری / RRN"
                      value={row.ref}
                      onChange={(e) =>
                        setSplitRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, ref: e.target.value } : r))
                        )
                      }
                      dir="ltr"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-left font-mono text-base sm:text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between pt-1 text-xs font-black">
                <span className="text-slate-600 dark:text-slate-300">جمع کل پرداخت ترکیبی:</span>
                <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {toPersianDigits(formatCurrency(splitTotal))} تومان
                </span>
              </div>
            </div>
          ) : (
            <>
              {/* Payment Method Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 text-right">
                  روش پرداخت *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {paymentMethodOptions.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        h.select()
                        setSelectedMethod(opt.key)
                      }}
                      className={`min-h-[44px] py-2 px-2.5 rounded-2xl text-xs font-black transition-all press-scale flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${
                        selectedMethod === opt.key
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount Input + Discount (%) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                <div className="sm:col-span-2 min-w-0">
                  <label className="block text-xs font-bold leading-5 text-slate-700 dark:text-slate-300 mb-1.5 text-right">
                    مبلغ پرداختی (تومان) *
                  </label>
                  <CurrencyInput
                    value={amountStr}
                    onChange={setAmountStr}
                    placeholder="۰"
                  />
                  <p className="text-2xs sm:text-xs text-emerald-700 dark:text-emerald-400 font-bold mt-1 text-right">
                    معادل: {toPersianDigits(formatCurrency(amountNumber))} تومان
                  </p>
                </div>

                <div className="min-w-0">
                  <label className="block text-xs font-bold leading-5 text-slate-700 dark:text-slate-300 mb-1.5 text-right">
                    تخفیف (٪)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    disabled={!canApplyDiscount}
                    title={canApplyDiscount ? undefined : 'اعمال تخفیف فقط با مجوز مدیریت مجاز است'}
                    aria-label="تخفیف (٪)"
                    value={canApplyDiscount ? discountPercentStr : ''}
                    onChange={(e) => {
                      if (!canApplyDiscount) return
                      const val = toEnglishDigits(e.target.value).replace(/[^\d.]/g, '')
                      setDiscountPercentStr(val)
                      const pct = Math.min(100, Math.max(0, parseFloat(val) || 0))
                      if (pct > 0 && resolvedFinance.balance > 0) {
                        setAmountStr(String(Math.round(resolvedFinance.balance * (1 - pct / 100))))
                      }
                    }}
                    placeholder={canApplyDiscount ? '۰' : 'نیازمند مجوز مدیر'}
                    dir="ltr"
                    className="w-full min-h-[44px] h-11 px-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left font-mono text-base sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
                  />
                  {canApplyDiscount && preview.discountAmount > 0 && (
                    <p className="text-2xs font-bold text-indigo-700 dark:text-indigo-300 mt-1">
                      کسر تخفیف: {toPersianDigits(formatCurrency(preview.discountAmount))} ت
                    </p>
                  )}
                </div>
              </div>

              {!editingPayment && selectedMethod === 'cheque' && (
                <div className="p-3 rounded-2xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800/50 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      مشخصات چک صیادی (ثبت در دفتر چک‌های در انتظار وصول)
                    </p>
                    <div className="flex items-center gap-1 rounded-xl bg-white/80 dark:bg-slate-800 p-0.5 border border-amber-200/80 dark:border-amber-800/60">
                      {([
                        { id: 'payment', label: 'چک پرداخت' },
                        { id: 'guarantee', label: 'چک ضمانت' },
                      ] as const).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setChequePurpose(opt.id)}
                          className={`min-h-[34px] px-2.5 py-1 rounded-lg text-2xs font-bold cursor-pointer ${
                            chequePurpose === opt.id
                              ? 'bg-amber-600 text-white'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300 mb-1">شماره چک *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={chequeNumber}
                        onChange={(e) => setChequeNumber(e.target.value)}
                        placeholder="شماره سریال چک"
                        dir="ltr"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300 mb-1">تاریخ سررسید *</label>
                      <PersianDateInput value={chequeDueDate} onChange={setChequeDueDate} />
                    </div>
                    <div>
                      <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300 mb-1">نام بانک</label>
                      <input
                        type="text"
                        value={chequeBankName}
                        onChange={(e) => setChequeBankName(e.target.value)}
                        placeholder="مثال: ملت / ملی"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-2xs font-bold text-slate-700 dark:text-slate-300 mb-1">شناسه صیاد (۱۶ رقمی)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={chequeSayadId}
                        onChange={(e) => setChequeSayadId(e.target.value)}
                        placeholder="۱۶ رقمی"
                        dir="ltr"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left font-mono text-sm"
                      />
                      {(() => {
                        const clean = toEnglishDigits(chequeSayadId).replace(/\s|-/g, '').trim()
                        if (!clean) return null
                        const res = validateSayadId(clean)
                        return !res.isValid ? (
                          <p className="text-2xs font-bold text-rose-600 dark:text-rose-400 mt-1">
                            {res.error || 'شناسه صیاد باید ۱۶ رقم باشد'} ({toPersianDigits(clean.length)}/۱۶)
                          </p>
                        ) : (
                          <p className="text-2xs font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                            شناسه صیاد ۱۶ رقمی معتبر
                          </p>
                        )
                      })()}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* 7. Status (when editing) & Reference Number */}
          <div className={`grid grid-cols-1 ${editingPayment ? 'sm:grid-cols-2' : ''} gap-3 items-start`}>
            {editingPayment && (
              <div className="min-w-0">
                <label className="block text-xs font-bold leading-5 text-slate-700 dark:text-slate-300 mb-1.5 text-right">
                  وضعیت پرداخت
                </label>
                <WheelSelectField
                  label=""
                  value={paymentStatus}
                  onChange={(v) =>
                    setPaymentStatus(
                      v === 'pending' || v === 'cancelled' ? v : 'completed'
                    )
                  }
                  accentColor="#059669"
                  options={[
                    { value: 'completed', label: 'تکمیل شده' },
                    { value: 'pending', label: 'در انتظار' },
                    { value: 'cancelled', label: 'لغو شده' },
                  ]}
                />
              </div>
            )}

            <div className="min-w-0">
              <label className="block text-xs font-bold leading-5 text-slate-700 dark:text-slate-300 mb-1.5 text-right">
                شماره پیگیری / RRN
              </label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="کد پیگیری کارتخوان، شماره کارت یا شبا (IR)"
                dir="ltr"
                className="w-full min-h-[44px] h-11 px-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              {(() => {
                const raw = referenceNumber.trim()
                if (!raw) return null
                const normalizedUpper = raw.toUpperCase()
                if (normalizedUpper.startsWith('IR') || /^\d{24}$/.test(raw.replace(/\s+/g, ''))) {
                  const sheba = validateIranianSheba(raw)
                  return (
                    <p
                      className={`mt-1 text-2xs font-bold ${sheba.isValid ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}
                    >
                      {sheba.isValid
                        ? `شبا معتبر ✓${sheba.bankName ? ` — ${sheba.bankName}` : ''}`
                        : sheba.reasonFa}
                    </p>
                  )
                }
                const digitsOnly = raw.replace(/\D/g, '')
                if (
                  digitsOnly.length >= 6 &&
                  (selectedMethod === 'card_to_card' || selectedMethod === 'pos' || digitsOnly.length === 16)
                ) {
                  const cardCheck = validateBankCardNumber(digitsOnly)
                  const detectedBank = cardCheck.bankName || detectIranianBankByCard(digitsOnly)
                  if (digitsOnly.length === 16) {
                    return (
                      <p
                        className={`mt-1 text-2xs font-bold ${cardCheck.isValid ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}
                      >
                        {cardCheck.isValid
                          ? `کارت معتبر ✓${detectedBank ? ` (${detectedBank})` : ''}`
                          : `${cardCheck.reasonFa}${detectedBank ? ` — ${detectedBank}` : ''}`}
                      </p>
                    )
                  }
                  if (detectedBank) {
                    return <p className="mt-1 text-2xs font-bold text-teal-700 dark:text-teal-300">بانک شناسایی‌شده: {detectedBank}</p>
                  }
                }
                return null
              })()}
            </div>
          </div>

          {/* 8. Notes / Description */}
          <div className="min-w-0">
            <label className="block text-xs font-bold leading-5 text-slate-700 dark:text-slate-300 mb-1.5 text-right">
              توضیحات و بابت پرداخت
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثلاً: بیعانه درمان روکش، تسویه ایمپلنت، پرداخت کارتخوان مطب..."
              className="w-full min-h-[44px] h-11 px-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-medium text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* 9. Optional Follow-Up Reminder right inside Payment Collection */}
          {!editingPayment && !splitMode && (
            <div className="p-3 rounded-2xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/50 dark:bg-amber-950/20 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={setFollowUpReminder}
                    onChange={(e) => {
                      const next = e.target.checked
                      setSetFollowUpReminder(next)
                      if (next && !reminderTitle.trim()) {
                        setReminderTitle(
                          preview.remainingAfterPayment > 0
                            ? `یادآوری پرداخت مابقی مانده (${formatCurrency(preview.remainingAfterPayment)} ت)`
                            : 'یادآوری پیگیری درمان'
                        )
                      }
                    }}
                    className="w-4 h-4 accent-amber-600 rounded"
                  />
                  <Bell size={14} className="text-amber-600 shrink-0" />
                  <span>تنظیم یادآوری پیگیری / مابقی مانده</span>
                </label>
                {preview.remainingAfterPayment > 0 && !setFollowUpReminder && (
                  <button
                    type="button"
                    onClick={() => {
                      setSetFollowUpReminder(true)
                      setReminderTitle(`یادآوری پرداخت مابقی مانده (${formatCurrency(preview.remainingAfterPayment)} ت)`)
                    }}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 cursor-pointer"
                  >
                    یادآوری مانده
                  </button>
                )}
              </div>

              {setFollowUpReminder && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { label: '+۷ روز', days: 7 },
                      { label: '+۱۴ روز', days: 14 },
                      { label: '+۳۰ روز', days: 30 },
                    ].map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() => setReminderDueDate(clinicLocalDate(new Date(Date.now() + preset.days * 86400000)))}
                        className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-700 text-amber-800 dark:text-amber-200 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={reminderTitle}
                      onChange={(e) => setReminderTitle(e.target.value)}
                      placeholder="عنوان یادآوری..."
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-amber-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100"
                    />
                    <PersianDateInput
                      label=""
                      value={reminderDueDate}
                      onChange={setReminderDueDate}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Submit Bar */}
          <div className="pt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800">
            {onSendToPos && !editingPayment && !splitMode && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handlePosTrigger}
                className="min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer touch-manipulation"
              >
                <CreditCard size={15} />
                <span>ارسال به کارتخوان</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                h.cancel()
                onClose()
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer touch-manipulation"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 min-h-[48px] px-4 py-3 rounded-2xl bg-gradient-to-l from-emerald-700 to-teal-700 hover:opacity-95 text-white font-black text-sm shadow-md flex items-center justify-center gap-2 press-scale cursor-pointer disabled:opacity-60 touch-manipulation"
            >
              {isSubmitting ? (
                <FileCheck size={18} className="animate-pulse" />
              ) : (
                <CheckCircle2 size={18} />
              )}
              <span>
                {isSubmitting
                  ? 'در حال ثبت...'
                  : editingPayment
                    ? 'ذخیره تغییرات پرداخت'
                    : 'ثبت پرداخت و اعمال در مالی'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
