// Minadent - Offline-first API layer
// All reads come from local IndexedDB (instant). All writes go to local DB + sync queue.
import { toJalaliDisplay } from './persianDate'
import { clinicLocalDate } from './clinicDate'
import { toothLabel } from './toothLabel'
import { supabase, CLINIC_ID, getActivePrincipal } from './supabase'
import { isDemoMode } from './demoMode'
import { assertConsentSignatureIntegrity } from './signatureSecurity'
import { validateConsentModification } from './consentValidation'
import Dexie, { type Table } from 'dexie'
import { db } from './db'
import { isVerifiedBillingPatientReference } from './billingPatientDirectory'
import type { PatientPolicy } from './insurance'
import { DOCTOR_COLOR_PALETTE } from './doctorColors'
import { queueOperation } from './sync'
import { isPaymentCounted } from './finance'
import { setPermissionOverrides } from './permissions'
import { findDuplicatePatient } from './patientDuplicateGuard'
import { secureUuid } from './secureId'
import {
  assertChequeWritePayload,
  assertImplantCaseWritePayload,
  assertLabOrderWritePayload,
  assertManualReminderWritePayload,
  normalizePatientWriteFields,
} from './schemas'
import {
  Patient,
  PatientInput,
  Doctor,
  Unit,
  Appointment,
  AppointmentInput,
  AppointmentWithRelations,
  Encounter,
  EncounterInput,
  EncounterWithRelations,
  Treatment,
  TreatmentInput,
  TreatmentWithRelations,
  Payment,
  PaymentInput,
  Procedure,
  ProcedureInput,
  Laboratory,
  LaboratoryInput,
  LabOrder,
  LabOrderInput,
  LabOrderWithRelations,
  InsuranceCompany,
  InsuranceCompanyInput,
  InsuranceClaim,
  InsuranceClaimInput,
  InsuranceClaimWithRelations,
  Prescription,
  PrescriptionInput,
  PrescriptionWithRelations,
  RadiologyImage,
  RadiologyImageInput,
  TreatmentPhase,
  TreatmentPhaseInput,
  PatientTimeline,
  WaitingListEntry,
  WaitingListEntryInput,
  WaitingListEntryWithRelations,
  Staff,
  StaffInput,
  Expense,
  ExpenseInput,
  ToothRecord,
  ToothRecordInput,
  InventoryItem,
  InventoryItemInput,
  InventoryItemWithRelations,
  InventoryCategory,
  InventoryCategoryInput,
  PaymentPlan,
  PaymentPlanInput,
  PaymentPlanWithRelations,
  Installment,
  InstallmentInput,
  Cheque,
  ChequeInput,
  ImplantCase,
  ImplantCaseInput,
  ImplantCaseWithRelations,
  ImplantComponent,
  ImplantComponentInput,
  SmsTemplate,
  SmsTemplateInput,
  DoctorSchedule,
  DoctorScheduleInput,
  TreatmentPackage,
  TreatmentPackageInput,
  ConsentForm,
  PersonalFinanceItem,
  PersonalFinanceItemInput,
  CashRegisterSession,
  ConsentFormInput,
  DashboardStats,
  DoctorInput,
  UnitInput,
  RolePermission,
  CustomRole,
  ManualReminder,
  ManualReminderInput,
  ImplantCostItem,
  ImplantCostItemInput,
  PerioExam,
  PerioExamInput,
  OrthoExam,
  OrthoExamInput,
  SmileDesignCase,
  SmileDesignCaseInput,
  PerioPlasticCase,
  PerioPlasticCaseInput,
  TScanRecording,
  TScanRecordingInput,
} from '../types'

function requireClinicId(): string {
  if (!CLINIC_ID) throw new Error('نشست معتبر کلینیک لازم است')
  return CLINIC_ID
}

async function tenantGet<T extends { clinic_id: string }>(table: Table<T, string>, id: string): Promise<T | undefined> {
  const clinicId = requireClinicId()
  const row = await table.get(id)
  return row?.clinic_id === clinicId ? row : undefined
}

async function assertTenantReferences(
  input: unknown,
  expectedId?: string,
  allowFinancialIdentity = false
): Promise<void> {
  requireClinicId()
  if (Array.isArray(input)) {
    for (const item of input) await assertTenantReferences(item, undefined, allowFinancialIdentity)
    return
  }
  if (!input || typeof input !== 'object') return
  const values = input as Record<string, unknown>
  if (values.clinic_id && values.clinic_id !== CLINIC_ID) throw new Error('شناسه کلینیک با نشست فعال مطابقت ندارد')
  if (expectedId && values.id && values.id !== expectedId) throw new Error('شناسه رکورد قابل تغییر نیست')
  const references = {
    patient_id: db.patients,
    doctor_id: db.doctors,
    unit_id: db.units,
    encounter_id: db.encounters,
    treatment_id: db.treatments,
    implant_case_id: db.implant_cases,
    inventory_item_id: db.inventory_items,
    payment_plan_id: db.payment_plans,
    staff_id: db.staff,
    lab_id: db.laboratories,
    company_id: db.insurance_companies,
    category_id: db.inventory_categories,
  }
  for (const [key, table] of Object.entries(references)) {
    const id = values[key]
    if (typeof id !== 'string' || !id.trim()) continue
    const linked = await table.get(id)
    if (!linked && key === 'patient_id' && allowFinancialIdentity && isVerifiedBillingPatientReference(id)) continue
    if (!linked || linked.clinic_id !== CLINIC_ID) throw new Error('رکورد مرتبط متعلق به کلینیک فعال نیست: ' + key)
  }
}

function uid(): string {
  return secureUuid()
}

function nowISO(): string {
  return new Date().toISOString()
}

// ── File Number ──────────────────────────────────────────────
export async function generateFileNumber(manual?: string): Promise<string> {
  requireClinicId()
  if (manual) {
    const cleanManual = manual.trim()
    const clinicPatients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
    if (clinicPatients.some((p) => (p.file_number || '').trim() === cleanManual)) {
      throw new Error('شماره پرونده تکراری است')
    }
    return cleanManual
  }
  // Scan all patients and find the maximum numeric suffix (including manually entered numbers)
  const all = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
  let maxNum = 999
  for (const p of all) {
    if (!p.file_number) continue
    const match = p.file_number.match(/(\d+)$/)
    if (match) {
      const n = parseInt(match[1])
      if (n > maxNum) maxNum = n
    }
  }
  const next = maxNum + 1
  return `MD-${String(next).padStart(4, '0')}`
}

// Preview the next auto file number without creating a patient
export async function peekNextFileNumber(): Promise<string> {
  requireClinicId()
  return generateFileNumber()
}

// ── Patients ─────────────────────────────────────────────────
export interface PatientsCursorPageRequest {
  /** 0-based page offset or cursor offset in IndexedDB */
  offset?: number
  /** Page size (default 50, max 500 to protect mobile RAM on 500,000-record datasets) */
  limit?: number
  /** Optional search string (name, phone, national_id, file_number) */
  search?: string
  /** Optional active-only filter (default true) */
  onlyActive?: boolean
}

export interface PatientsCursorPageResult {
  items: Patient[]
  total: number
  offset: number
  limit: number
  hasMore: boolean
  nextOffset: number | null
}

/**
 * Memory-safe IndexedDB cursor pagination for up to 500,000+ patient records on mobile RAM.
 * Uses Dexie's indexed collection `.offset(offset).limit(limit)` instead of materializing
 * the entire 500,000-row table via `.toArray()` when no full-text filter is active,
 * and streams a bounded matching window when `search` is provided.
 */
export async function fetchPatientsCursorPage(req: PatientsCursorPageRequest = {}): Promise<PatientsCursorPageResult> {
  requireClinicId()
  const offset = Math.max(0, Math.floor(req.offset ?? 0))
  const limit = Math.max(1, Math.min(500, Math.floor(req.limit ?? 50)))
  const onlyActive = req.onlyActive ?? true
  const rawSearch = (req.search ?? '').trim().toLowerCase()

  const baseCollection = db.patients.where('clinic_id').equals(CLINIC_ID)

  if (!rawSearch && !onlyActive) {
    const [total, items] = await Promise.all([
      db.patients.where('clinic_id').equals(CLINIC_ID).count(),
      db.patients.where('clinic_id').equals(CLINIC_ID).offset(offset).limit(limit).toArray(),
    ])
    const hasMore = offset + items.length < total
    return {
      items,
      total,
      offset,
      limit,
      hasMore,
      nextOffset: hasMore ? offset + items.length : null,
    }
  }

  // Stream through cursor without allocating a 500,000-element array in RAM
  const items: Patient[] = []
  let matchedCount = 0

  await baseCollection.each((p) => {
    if (onlyActive && p.is_active === false) return
    if (rawSearch) {
      const fullName = `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase()
      const hit =
        fullName.includes(rawSearch) ||
        (p.phone && p.phone.includes(rawSearch)) ||
        (p.national_id && p.national_id.includes(rawSearch)) ||
        (p.file_number && p.file_number.toLowerCase().includes(rawSearch))
      if (!hit) return
    }
    if (matchedCount >= offset && items.length < limit) {
      items.push(p)
    }
    matchedCount++
  })

  const hasMore = offset + items.length < matchedCount
  return {
    items,
    total: matchedCount,
    offset,
    limit,
    hasMore,
    nextOffset: hasMore ? offset + items.length : null,
  }
}

export async function fetchPatients(search?: string): Promise<Patient[]> {
  requireClinicId()
  const collection = db.patients.where('clinic_id').equals(CLINIC_ID)
  let items = await collection.toArray()
  if (search) {
    const s = search.toLowerCase()
    items = items.filter(
      (p) =>
        `${p.first_name} ${p.last_name}`.toLowerCase().includes(s) ||
        p.phone?.includes(s) ||
        p.national_id?.includes(s) ||
        p.file_number?.toLowerCase().includes(s)
    )
  }
  return items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
}

export async function fetchPatient(id: string): Promise<Patient | null> {
  requireClinicId()
  let patient = await tenantGet(db.patients, id)
  if (!patient && isDemoMode() && (id === '1' || id === 'demo-patient-1')) {
    patient = (await tenantGet(db.patients, 'demo-patient-1')) || (await tenantGet(db.patients, '1'))
    if (!patient) {
      const all = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
      if (all.length > 0) patient = all[0]
    }
  }
  return patient ?? null
}

export async function createPatient(p: PatientInput): Promise<Patient> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createPatient(p))

  requireClinicId()
  const safePatientInput = normalizePatientWriteFields(p)
  await assertTenantReferences(safePatientInput)
  const existingClinicPatients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
  const dupMatch = findDuplicatePatient(safePatientInput, existingClinicPatients, {
    allowSharedFamilyPhone: Boolean(safePatientInput.family_head_id),
  })
  if (dupMatch) {
    throw new Error(dupMatch.message)
  }
  const fileNumber = await generateFileNumber(safePatientInput.file_number || undefined)
  const { clinic_id, file_number_manual, file_number, ...rest } = safePatientInput
  const id = uid()
  const patient: Patient = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    file_number: fileNumber,
    file_number_manual: file_number_manual ?? false,
    file_number_assigned_at: nowISO(),
    is_active: true,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as Patient
  await db.patients.put(patient)
  await queueOperation('patients', 'insert', id, patient)
  await addTimelineEntry(
    id,
    'patient_created',
    'ثبت بیمار جدید',
    `بیمار ${patient.first_name} ${patient.last_name} ثبت شد`
  )
  return patient
}

export async function updatePatient(id: string, updates: Partial<PatientInput>): Promise<Patient> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updatePatient(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.patients, id)
  if (!existing) throw new Error('بیمار یافت نشد')
  const { clinic_id, file_number, file_number_manual, ...rest } = updates
  // Never overwrite file_number via update — it's assigned once at creation
  void file_number
  void file_number_manual
  const updated: Patient = { ...existing, ...rest, updated_at: nowISO() }
  if (
    rest.national_id !== undefined ||
    rest.phone !== undefined ||
    rest.first_name !== undefined ||
    rest.last_name !== undefined
  ) {
    const existingClinicPatients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
    const dupMatch = findDuplicatePatient(updated, existingClinicPatients, {
      excludeId: id,
      allowSharedFamilyPhone: Boolean(updated.family_head_id),
    })
    if (dupMatch) {
      throw new Error(dupMatch.message)
    }
  }
  await db.patients.put(updated)
  await queueOperation('patients', 'update', id, updated)
  return updated
}

// ── Doctors & Units ──────────────────────────────────────────
export async function fetchDoctors(): Promise<Doctor[]> {
  requireClinicId()
  const items = await db.doctors.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))
}

export async function fetchUnits(): Promise<Unit[]> {
  requireClinicId()
  const items = await db.units.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
}

// ── Appointments ─────────────────────────────────────────────
export async function fetchAppointments(startDate?: string, endDate?: string): Promise<AppointmentWithRelations[]> {
  requireClinicId()
  let items = await db.appointments.where('clinic_id').equals(CLINIC_ID).toArray()
  if (startDate) items = items.filter((a) => a.date >= startDate)
  if (endDate) items = items.filter((a) => a.date <= endDate)
  items.sort(
    (a, b) => (a.date || '').localeCompare(b.date || '') || (a.start_time || '').localeCompare(b.start_time || '')
  )
  const patients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
  const doctors = await db.doctors.where('clinic_id').equals(CLINIC_ID).toArray()
  const units = await db.units.where('clinic_id').equals(CLINIC_ID).toArray()
  const pMap = new Map(patients.map((p) => [p.id, p]))
  const dMap = new Map(doctors.map((d) => [d.id, d]))
  const uMap = new Map(units.map((u) => [u.id, u]))
  return items.map((a) => ({
    ...a,
    patient: pMap.get(a.patient_id as string) ?? null,
    doctor: dMap.get(a.doctor_id as string) ?? null,
    unit: uMap.get(a.unit_id as string) ?? null,
  }))
}

function assertPositivePayment(amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('مبلغ پرداخت باید عدد مثبت و معتبر باشد')
}

function assertValidTreatmentFinancials(t: {
  quantity?: number | null
  unit_price?: number | null
  discount?: number | null
  total_price?: number | null
  patient_share?: number | null
}) {
  if (t.total_price != null && (!Number.isFinite(t.total_price) || t.total_price < 0)) {
    throw new Error('مبلغ نهایی درمان نمی‌تواند منفی باشد')
  }
  if (t.patient_share != null && (!Number.isFinite(t.patient_share) || t.patient_share < 0)) {
    throw new Error('سهم بیمار نمی‌تواند منفی باشد')
  }
  if (t.discount != null && (!Number.isFinite(t.discount) || t.discount < 0)) {
    throw new Error('تخفیف درمان نمی‌تواند منفی باشد')
  }
  if (
    t.unit_price != null &&
    t.discount != null &&
    Number.isFinite(t.unit_price) &&
    Number.isFinite(t.discount)
  ) {
    const qty = Math.max(1, Number(t.quantity) || 1)
    if (t.discount > t.unit_price * qty) {
      throw new Error('مبلغ تخفیف نمی‌تواند از جمع کل هزینه بیشتر باشد')
    }
  }
}

function assertAppointmentTimeOrder(start: string, end: string) {
  const seconds = (value: string) => {
    const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value || '')
    if (!match) return Number.NaN
    const [, h, m, s = '0'] = match
    if (+h > 24 || +m > 59 || +s > 59 || (+h === 24 && (+m !== 0 || +s !== 0))) return Number.NaN
    return +h * 3600 + +m * 60 + +s
  }
  if (!(seconds(end) > seconds(start))) throw new Error('ساعت پایان نوبت باید پس از ساعت شروع باشد')
}

export async function createAppointment(a: AppointmentInput): Promise<Appointment> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createAppointment(a))

  requireClinicId()
  assertAppointmentTimeOrder(a.start_time, a.end_time)
  await assertTenantReferences(a)
  const { clinic_id, ...rest } = a
  const id = uid()
  const appt: Appointment = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
    reminder_sent: false,
    reminder_count: 0,
    reminder_enabled: a.reminder_enabled ?? true,
  } as Appointment
  await db.appointments.put(appt)
  await queueOperation('appointments', 'insert', id, appt)
  await logToTimeline(
    appt.patient_id,
    'appointment_created',
    'نوبت جدید',
    `نوبت ${toJalaliDisplay(appt.date)} ساعت ${appt.start_time || '-'}`,
    id
  )
  return appt
}

export async function updateAppointment(id: string, updates: Partial<AppointmentInput>): Promise<Appointment> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateAppointment(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.appointments, id)
  if (!existing) throw new Error('نوبت یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Appointment = { ...existing, ...rest, updated_at: nowISO() }
  assertAppointmentTimeOrder(updated.start_time, updated.end_time)
  await db.appointments.put(updated)
  await queueOperation('appointments', 'update', id, updated)
  return updated
}

/**
 * Archives a patient. There is no way to delete one.
 *
 * This function used to cascade-delete fifteen tables — appointments,
 * encounters, treatments, payments, cheques, payment plans, lab orders,
 * implant cases, consent forms and the rest — and then remove the patient
 * row, queueing a `delete` for each one so the server was wiped too.
 *
 * That contradicted the project's first absolute prohibition, and it
 * destroyed the financial chain: a patient's cheques and instalments went
 * with the file, so the clinic lost the record of money it was owed.
 *
 * Migration 023 removed DELETE from the record tables' RLS policies, so
 * the server would now refuse those operations. Leaving the function as
 * it was would have wiped the LOCAL copy and then filled the sync queue
 * with rejections — the worst outcome, because the data would look gone
 * to the user while the failure hid in the queue.
 *
 * Archiving is an update: the file stays whole and stays findable in
 * Archive, and every related record is left exactly where it is.
 */
export async function archivePatient(id: string): Promise<void> {
  requireClinicId()
  await updatePatient(id, { is_active: false })
}

/**
 * Cancels an appointment. Nothing is destroyed.
 *
 * A cancelled slot is clinical history — it is how a clinic sees that a
 * patient repeatedly books and does not come. Deleting the row erased
 * that, and after migration 023 the server refuses the delete anyway.
 */
export async function cancelAppointment(id: string): Promise<void> {
  requireClinicId()
  await updateAppointment(id, { status: 'cancelled' })
}

/**
 * Checks BOTH kinds of real scheduling conflict a clinic can hit:
 *  - Same doctor double-booked (they can't see two patients at once)
 *  - Same physical unit/chair double-booked (even with two different
 *    doctors — a clinic with more doctors than chairs is common, and
 *    the previous version only checked doctor_id, silently allowing two
 *    different doctors to be booked into the same chair at once).
 */
export async function checkConflict(
  doctorId: string,
  date: string,
  startTime: string,
  endTime: string,
  excludeId?: string,
  unitId?: string | null
): Promise<'doctor' | 'unit' | null> {
  requireClinicId()
  const items = await db.appointments
    .where('clinic_id')
    .equals(CLINIC_ID)
    .and((a) => a.date === date && a.status !== 'cancelled' && a.id !== excludeId)
    .toArray()

  const overlaps = (a: Appointment) => a.start_time < endTime && a.end_time > startTime

  if (items.some((a) => a.doctor_id === doctorId && overlaps(a))) return 'doctor'
  if (unitId && items.some((a) => a.unit_id === unitId && overlaps(a))) return 'unit'
  return null
}

// ── Encounters ───────────────────────────────────────────────
export async function fetchEncounters(patientId?: string): Promise<EncounterWithRelations[]> {
  requireClinicId()
  let items = await db.encounters.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((e) => e.patient_id === patientId)
  items.sort((a, b) => (b.encounter_date || '').localeCompare(a.encounter_date || ''))
  const patients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
  const doctors = await db.doctors.where('clinic_id').equals(CLINIC_ID).toArray()
  const allTreatments = await db.treatments.where('clinic_id').equals(CLINIC_ID).toArray()
  const pMap = new Map(patients.map((p) => [p.id, p]))
  const dMap = new Map(doctors.map((d) => [d.id, d]))
  const tMap = new Map<string, Treatment[]>()
  for (const t of allTreatments) {
    if (!t.encounter_id) continue
    const list = tMap.get(t.encounter_id)
    if (list) list.push(t)
    else tMap.set(t.encounter_id, [t])
  }
  return items.map((e) => ({
    ...e,
    patient: pMap.get(e.patient_id as string) ?? null,
    doctor: dMap.get(e.doctor_id as string) ?? null,
    treatments: tMap.get(e.id) ?? [],
  }))
}

export async function createEncounter(e: EncounterInput): Promise<Encounter> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createEncounter(e))

  requireClinicId()
  await assertTenantReferences(e)
  const { clinic_id, ...rest } = e
  const id = uid()
  const enc: Encounter = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as Encounter
  await db.encounters.put(enc)
  await queueOperation('encounters', 'insert', id, enc)
  await logToTimeline(
    enc.patient_id,
    'encounter_created',
    'ویزیت',
    enc.chief_complaint ? `ویزیت باز شد — ${enc.chief_complaint}` : 'ویزیت باز شد',
    id
  )
  return enc
}

export async function updateEncounter(id: string, updates: Partial<EncounterInput>): Promise<Encounter> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateEncounter(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.encounters, id)
  if (!existing) throw new Error('ویزیت یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Encounter = { ...existing, ...rest, updated_at: nowISO() }
  await db.encounters.put(updated)
  await queueOperation('encounters', 'update', id, rest)

  // Atomic doctor transfer: if encounter's doctor changed, propagate to child treatments
  // that had no doctor or still pointed to the encounter's previous doctor so Doctor Shares
  // and clinical records never drift out of sync.
  if (updates.doctor_id !== undefined && updates.doctor_id !== existing.doctor_id) {
    const childTreatments = await db.treatments.where('encounter_id').equals(id).toArray()
    for (const ct of childTreatments) {
      if (ct.clinic_id !== CLINIC_ID || ct.status === 'cancelled') continue
      if (!ct.doctor_id || ct.doctor_id === existing.doctor_id) {
        const nextChild: Treatment = { ...ct, doctor_id: updated.doctor_id ?? null, updated_at: nowISO() }
        await db.treatments.put(nextChild)
        await queueOperation('treatments', 'update', ct.id, nextChild)
      }
    }
  }
  return updated
}

// ── Treatments ───────────────────────────────────────────────
export async function fetchTreatments(encounterId?: string, patientId?: string): Promise<TreatmentWithRelations[]> {
  requireClinicId()
  let items = await db.treatments.where('clinic_id').equals(CLINIC_ID).toArray()
  if (encounterId) items = items.filter((t) => t.encounter_id === encounterId)
  if (patientId) items = items.filter((t) => t.patient_id === patientId)
  items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  const doctors = await db.doctors.where('clinic_id').equals(CLINIC_ID).toArray()
  const dMap = new Map(doctors.map((d) => [d.id, d]))
  return items.map((t) => ({ ...t, doctor: dMap.get(t.doctor_id as string) ?? null }))
}

async function recomputeEncounterTotalAmount(encounterId: string | null | undefined): Promise<void> {
  if (!encounterId) return
  const enc = await tenantGet(db.encounters, encounterId)
  if (!enc) return
  const rows = await db.treatments.where('encounter_id').equals(encounterId).toArray()
  const activeRows = rows.filter((r) => r.clinic_id === CLINIC_ID && r.status !== 'cancelled')
  const nextTotal = activeRows.reduce((sum, r) => sum + (Number(r.total_price) || 0), 0)
  if (nextTotal !== (Number(enc.total_amount) || 0)) {
    const nextEnc: Encounter = { ...enc, total_amount: nextTotal, updated_at: nowISO() }
    await db.encounters.put(nextEnc)
    await queueOperation('encounters', 'update', enc.id, { total_amount: nextTotal })
  }
}

export async function createTreatment(t: TreatmentInput): Promise<Treatment> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createTreatment(t))

  requireClinicId()
  assertValidTreatmentFinancials(t)
  await assertTenantReferences(t)
  const { clinic_id, ...rest } = t
  const id = uid()
  const ts = nowISO()
  const treatment: Treatment = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    ...(rest.status === 'completed' && !(rest as { completed_at?: string | null }).completed_at
      ? { completed_at: ts }
      : {}),
    created_at: ts,
    updated_at: ts,
    sync_version: 1,
  } as Treatment

  // Auto-deplete inventory if treatment is completed and has materials
  if (treatment.status === 'completed' && treatment.materials_used && treatment.materials_used.length > 0) {
    for (const mat of treatment.materials_used) {
      const inv = await tenantGet(db.inventory_items, mat.item_id)
      if (inv && (inv.quantity || 0) >= mat.quantity) {
        await updateInventoryItem(inv.id, { quantity: (inv.quantity || 0) - mat.quantity })
      }
    }
  }

  await db.treatments.put(treatment)
  await queueOperation('treatments', 'insert', id, treatment)
  await recomputeEncounterTotalAmount(treatment.encounter_id)
  await logToTimeline(
    treatment.patient_id,
    'treatment_created',
    'درمان ثبت شد',
    `${treatment.procedure_name || 'رویه'}${treatment.tooth_number ? ` — دندان ${toothLabel(treatment.tooth_number)}` : ''}`,
    id
  )
  return treatment
}

export async function updateTreatment(id: string, updates: Partial<TreatmentInput>): Promise<Treatment> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateTreatment(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.treatments, id)
  if (!existing) throw new Error('درمان یافت نشد')
  const { clinic_id, ...rest } = updates
  const ts = nowISO()
  const transitioningToCompleted = existing.status !== 'completed' && rest.status === 'completed'
  const existingCompletedAt = (existing as Treatment & { completed_at?: string | null }).completed_at
  const updated: Treatment = {
    ...existing,
    ...rest,
    ...(transitioningToCompleted && !existingCompletedAt ? { completed_at: ts } : {}),
    updated_at: ts,
  } as Treatment
  assertValidTreatmentFinancials(updated)

  // Auto-deplete inventory if changing to completed with materials (simple one-way depletion for phase 4)
  if (
    existing.status !== 'completed' &&
    updated.status === 'completed' &&
    updated.materials_used &&
    updated.materials_used.length > 0
  ) {
    for (const mat of updated.materials_used) {
      const inv = await tenantGet(db.inventory_items, mat.item_id)
      if (inv && (inv.quantity || 0) >= mat.quantity) {
        await updateInventoryItem(inv.id, { quantity: (inv.quantity || 0) - mat.quantity })
      }
    }
  }

  await db.treatments.put(updated)
  await queueOperation('treatments', 'update', id, updated)
  await recomputeEncounterTotalAmount(updated.encounter_id)
  if (existing.encounter_id && existing.encounter_id !== updated.encounter_id) {
    await recomputeEncounterTotalAmount(existing.encounter_id)
  }
  return updated
}

// ── Payments ─────────────────────────────────────────────────
export async function fetchPayments(patientId?: string): Promise<Payment[]> {
  requireClinicId()
  let items = await db.payments.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((p) => p.patient_id === patientId)
  return items.sort((a, b) => (b.payment_date || '').localeCompare(a.payment_date || ''))
}

export async function createPayment(p: PaymentInput): Promise<Payment> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createPayment(p))

  requireClinicId()
  assertPositivePayment(p.amount)
  await assertTenantReferences(p, undefined, true)
  const { clinic_id, ...rest } = p
  const id = uid()
  const payment: Payment = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_by: rest.created_by || getActivePrincipal()?.id || null,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as Payment

  // MOD-MONEY-001 | The write and its queue entry become one atomic operation,
  // and the denormalised totals are recomputed from the ledger instead of
  // incremented.
  //
  // What was wrong, in three separate ways:
  //
  // 1. `await db.payments.put(payment)` then `await queueOperation(...)` were
  //    two independent writes. If the second threw — IndexedDB quota, a
  //    sanitiseDates error, a Supabase failure — the payment was already
  //    committed locally while the UI showed "خطا در ثبت" (Billing.tsx:496,
  //    a generic catch). The user pressed ثبت again and got a second,
  //    identical payment. There was no transaction, no unique constraint, and
  //    no "already processed" guard; checkDuplicatePayment is only an advisory
  //    warning drawn inside the confirm dialog, computed from possibly-stale
  //    state, so it could not prevent anything.
  //
  // 2. `paid_amount: (enc.paid_amount ?? 0) + (payment.amount ?? 0)` is a
  //    read-modify-write with no transaction. Two concurrent payments on the
  //    same encounter both read 0, both write 1_000_000, and the encounter
  //    reads 1,000,000 instead of 2,000,000 — permanently, because line 351
  //    then queued that wrong absolute value to the cloud, overwriting the
  //    correct server figure.
  //
  // 3. Incrementing a cached counter compounds any drift that already exists.
  //    Recomputing from the payment ledger cannot drift: the sum of the
  //    payments for the encounter IS the answer, and a cancelled or failed
  //    payment drops out automatically.
  //
  // Dexie's `transaction()` gives us atomicity and serialisation, so the
  // read-modify-write in (2) is now safe, and if the queue write in (1) fails
  // the whole thing rolls back and nothing is half-committed.
  await db.transaction('rw', db.payments, db.encounters, db.implant_cases, db.sync_queue, async () => {
    await db.payments.put(payment)
    await queueOperation('payments', 'insert', id, payment)

    if (payment.encounter_id && isPaymentCounted(payment)) {
      const enc = await tenantGet(db.encounters, payment.encounter_id)
      if (enc) {
        // Recompute from the ledger, do not increment. Same exclusion rule as
        // calcPatientBalance (finance.ts): implant-linked payments are counted
        // through implant_cases.paid_amount, so counting them on the encounter
        // too would double-count the same money.
        const ledger = await db.payments.where('encounter_id').equals(payment.encounter_id).toArray()
        const paid = ledger
          .filter((x) => isPaymentCounted(x) && !x.implant_case_id)
          .reduce((sum, x) => sum + (Number(x.amount) || 0), 0)

        const updatedEnc = { ...enc, paid_amount: paid, updated_at: nowISO() }
        await db.encounters.put(updatedEnc)
        await queueOperation('encounters', 'update', enc.id, { paid_amount: paid })
      }
    }

    if (payment.implant_case_id && isPaymentCounted(payment)) {
      const implantCase = await tenantGet(db.implant_cases, payment.implant_case_id)
      if (implantCase) {
        const ledger = await db.payments.where('implant_case_id').equals(payment.implant_case_id).toArray()
        const paid = ledger.filter((x) => isPaymentCounted(x)).reduce((sum, x) => sum + (Number(x.amount) || 0), 0)

        const updatedCase = { ...implantCase, paid_amount: paid, updated_at: nowISO() }
        await db.implant_cases.put(updatedCase)
        await queueOperation('implant_cases', 'update', implantCase.id, { paid_amount: paid })
      }
    }
  })

  return payment
}

// ── Procedures ───────────────────────────────────────────────
export async function fetchProcedures(): Promise<Procedure[]> {
  requireClinicId()
  const items = await db.procedures.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
}

// ── Laboratories & Lab Orders ────────────────────────────────
export async function fetchLabs(): Promise<Laboratory[]> {
  requireClinicId()
  const items = await db.laboratories.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
}

export async function createLab(l: LaboratoryInput): Promise<Laboratory> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createLab(l))

  requireClinicId()
  await assertTenantReferences(l)
  const { clinic_id, ...rest } = l
  const id = uid()
  const lab: Laboratory = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as Laboratory
  await db.laboratories.put(lab)
  await queueOperation('laboratories', 'insert', id, lab)
  return lab
}

export async function fetchLabOrders(): Promise<LabOrderWithRelations[]> {
  requireClinicId()
  const items = await db.lab_orders.where('clinic_id').equals(CLINIC_ID).toArray()
  items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  const labs = await db.laboratories.where('clinic_id').equals(CLINIC_ID).toArray()
  const patients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
  const doctors = await db.doctors.where('clinic_id').equals(CLINIC_ID).toArray()
  const lMap = new Map(labs.map((l) => [l.id, l]))
  const pMap = new Map(patients.map((p) => [p.id, p]))
  const dMap = new Map(doctors.map((d) => [d.id, d]))
  return items.map((o) => ({
    ...o,
    lab: lMap.get(o.lab_id as string) ?? null,
    patient: pMap.get(o.patient_id as string) ?? null,
    doctor: dMap.get(o.doctor_id as string) ?? null,
  }))
}

export async function createLabOrder(l: LabOrderInput): Promise<LabOrder> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createLabOrder(l))

  requireClinicId()
  assertLabOrderWritePayload(l)
  await assertTenantReferences(l)
  const { clinic_id, ...rest } = l
  const id = uid()
  const order: LabOrder = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as LabOrder
  await db.lab_orders.put(order)
  await queueOperation('lab_orders', 'insert', id, order)
  await logToTimeline(
    order.patient_id,
    'lab_order_created',
    'سفارش لابراتوار',
    `${order.work_type || 'سفارش'}${order.tooth_number ? ` — دندان ${toothLabel(order.tooth_number)}` : ''}`,
    id
  )
  return order
}

export async function updateLabOrder(id: string, updates: Partial<LabOrderInput>): Promise<LabOrder> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateLabOrder(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.lab_orders, id)
  if (!existing) throw new Error('سفارش یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: LabOrder = { ...existing, ...rest, updated_at: nowISO() }
  await db.lab_orders.put(updated)
  await queueOperation('lab_orders', 'update', id, rest)
  return updated
}

// ── Insurance ────────────────────────────────────────────────
export async function fetchInsuranceCompanies(): Promise<InsuranceCompany[]> {
  requireClinicId()
  const items = await db.insurance_companies.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
}

export async function fetchInsuranceClaims(): Promise<InsuranceClaimWithRelations[]> {
  requireClinicId()
  const items = await db.insurance_claims.where('clinic_id').equals(CLINIC_ID).toArray()
  items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  const patients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
  const companies = await db.insurance_companies.where('clinic_id').equals(CLINIC_ID).toArray()
  const pMap = new Map(patients.map((p) => [p.id, p]))
  const cMap = new Map(companies.map((c) => [c.id, c]))
  return items.map((c) => ({
    ...c,
    patient: pMap.get(c.patient_id as string) ?? null,
    company: cMap.get(c.company_id as string) ?? null,
  }))
}

// ── Prescriptions ────────────────────────────────────────────
export async function fetchPrescriptions(patientId?: string): Promise<PrescriptionWithRelations[]> {
  requireClinicId()
  let items = await db.prescriptions.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((p) => p.patient_id === patientId)
  items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  const doctors = await db.doctors.where('clinic_id').equals(CLINIC_ID).toArray()
  const dMap = new Map(doctors.map((d) => [d.id, d]))
  return items.map((p) => ({ ...p, doctor: dMap.get(p.doctor_id as string) ?? null }))
}

export async function createPrescription(p: PrescriptionInput): Promise<Prescription> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createPrescription(p))

  requireClinicId()
  await assertTenantReferences(p)
  const { clinic_id, ...rest } = p
  const id = uid()
  const rx: Prescription = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as Prescription
  await db.prescriptions.put(rx)
  await queueOperation('prescriptions', 'insert', id, rx)
  return rx
}

// ── Radiology ────────────────────────────────────────────────
export async function fetchRadiologyImages(patientId?: string): Promise<RadiologyImage[]> {
  requireClinicId()
  let items = await db.radiology_images.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((r) => r.patient_id === patientId)
  return items.sort((a, b) => (b.taken_at || '').localeCompare(a.taken_at || ''))
}

// ── Treatment Phases ─────────────────────────────────────────
export async function fetchTreatmentPhases(patientId?: string): Promise<TreatmentPhase[]> {
  requireClinicId()
  let items = await db.treatment_phases.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((t) => t.patient_id === patientId)
  return items.sort((a, b) => (a.phase_number ?? 0) - (b.phase_number ?? 0))
}

// ── Patient Timeline ─────────────────────────────────────────
export async function fetchTimeline(patientId: string): Promise<PatientTimeline[]> {
  requireClinicId()
  const items = await db.patient_timeline
    .where('patient_id')
    .equals(patientId)
    .and((row) => row.clinic_id === CLINIC_ID)
    .toArray()
  return items.sort((a, b) => (b.event_date || '').localeCompare(a.event_date || ''))
}

export async function addTimelineEntry(
  patientId: string,
  eventType: string,
  title: string,
  description?: string,
  referenceId?: string | null
): Promise<PatientTimeline> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () =>
      addTimelineEntry(patientId, eventType, title, description, referenceId)
    )

  requireClinicId()
  const id = uid()
  const entry: PatientTimeline = {
    id,
    clinic_id: CLINIC_ID,
    patient_id: patientId,
    event_type: eventType,
    title,
    description: description ?? null,
    reference_id: referenceId ?? null,
    metadata: null,
    event_date: nowISO(),
    created_at: nowISO(),
  }
  await db.patient_timeline.put(entry)
  await queueOperation('patient_timeline', 'insert', id, entry)
  return entry
}

/**
 * MOD-FEAT-019 | نوشتن رویداد روی تایم‌لاین بیمار
 *
 * Until now addTimelineEntry had exactly one caller — patient
 * registration — so every timeline showed one line and then nothing,
 * forever. Appointments, visits, treatments, lab cases and implants all
 * happened without leaving a trace on the one screen that is meant to be
 * the patient's history.
 *
 * These hooks sit here rather than in the pages deliberately. A page is a
 * path, and a path can be forgotten — that is exactly how the visit total
 * drifted (MOD-FIX-008) and how editing a treatment stopped reaching the
 * lab (MOD-FIX-007). Every route into these records already passes
 * through these functions, so a future screen gets the timeline for free.
 *
 * A timeline entry is a record OF something, never the thing itself, so
 * failing to write one must not take the real record down with it.
 * Losing a history line is bad; losing the treatment it describes is not
 * acceptable. Hence the swallow.
 */
async function logToTimeline(
  patientId: string | null | undefined,
  eventType: string,
  title: string,
  description: string,
  referenceId: string
): Promise<void> {
  if (!patientId) return
  try {
    await addTimelineEntry(patientId, eventType, title, description, referenceId)
  } catch {
    /* intentionally swallowed — see the note above */
  }
}

// ── Waiting List ─────────────────────────────────────────────
export async function fetchWaitingList(): Promise<WaitingListEntryWithRelations[]> {
  requireClinicId()
  const items = await db.waiting_list.where('clinic_id').equals(CLINIC_ID).toArray()
  const priorityOrder: Record<string, number> = { urgent: 3, high: 2, normal: 1, low: 0 }
  const rank = (raw: unknown): number => {
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw
    if (typeof raw === 'string') {
      const trimmed = raw.trim()
      if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed)
      return priorityOrder[trimmed] ?? 1
    }
    return 1
  }
  items.sort((a, b) => rank(b.priority) - rank(a.priority))
  const patients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
  const doctors = await db.doctors.where('clinic_id').equals(CLINIC_ID).toArray()
  const pMap = new Map(patients.map((p) => [p.id, p]))
  const dMap = new Map(doctors.map((d) => [d.id, d]))
  return items.map((w) => ({
    ...w,
    patient: pMap.get(w.patient_id as string) ?? null,
    doctor: dMap.get(w.doctor_id as string) ?? null,
  }))
}

export async function createWaitingEntry(w: WaitingListEntryInput): Promise<WaitingListEntry> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createWaitingEntry(w))

  requireClinicId()
  await assertTenantReferences(w)
  const { clinic_id, ...rest } = w
  const id = uid()
  const entry: WaitingListEntry = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as WaitingListEntry
  await db.waiting_list.put(entry)
  await queueOperation('waiting_list', 'insert', id, entry)
  return entry
}

export async function updateWaitingEntry(
  id: string,
  updates: Partial<WaitingListEntryInput>
): Promise<WaitingListEntry> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateWaitingEntry(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.waiting_list, id)
  if (!existing) throw new Error('رکورد یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: WaitingListEntry = { ...existing, ...rest, updated_at: nowISO() }
  await db.waiting_list.put(updated)
  await queueOperation('waiting_list', 'update', id, rest)
  return updated
}

// ── Staff ────────────────────────────────────────────────────
export async function fetchStaff(): Promise<Staff[]> {
  requireClinicId()
  const items = await db.staff.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''))
}

export async function createStaff(s: StaffInput): Promise<Staff> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createStaff(s))

  requireClinicId()
  await assertTenantReferences(s)
  const { clinic_id, ...rest } = s
  const id = uid()
  const staff: Staff = { ...rest, id, clinic_id: CLINIC_ID, created_at: nowISO(), updated_at: nowISO(), sync_version: 1 }
  await db.staff.put(staff)
  await queueOperation('staff', 'insert', id, staff)
  await syncDoctorRecordForStaff(staff)
  return staff
}

/**
 * Keeps the `doctors` table (what Appointments/Treatments/Implants
 * actually query for scheduling) in sync with `staff` (HR/commission).
 * Adding/editing someone in پرسنل with is_doctor checked was
 * previously invisible everywhere else in the app — this closes that
 * gap for every future create/update, not just a one-time backfill.
 */
async function syncDoctorRecordForStaff(staff: Staff): Promise<void> {
  let existing = await db.doctors
    .where('staff_id')
    .equals(staff.id)
    .and((row) => row.clinic_id === CLINIC_ID)
    .first()

  if (!existing) {
    const cleanTarget = (staff.full_name || '')
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/ة/g, 'ه')
      .replace(/\u200c/g, ' ')
      .trim()
      .replace(/^(دکتر\s+)+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (cleanTarget) {
      const clinicDocs = await db.doctors.where('clinic_id').equals(CLINIC_ID).toArray()
      existing = clinicDocs.find((row) => {
        if (row.staff_id && row.staff_id !== staff.id) return false
        const rowClean = (row.name || '')
          .replace(/ي/g, 'ی')
          .replace(/ك/g, 'ک')
          .replace(/ة/g, 'ه')
          .replace(/\u200c/g, ' ')
          .trim()
          .replace(/^(دکتر\s+)+/g, '')
          .replace(/\s+/g, ' ')
          .trim()
        return rowClean === cleanTarget
      })
    }
  }

  const isDoctorStaff = Boolean(staff.is_doctor || staff.role === 'doctor')
  if (isDoctorStaff) {
    if (existing) {
      const updated: Doctor = {
        ...existing,
        staff_id: staff.id,
        name: staff.full_name,
        specialty: staff.specialty ?? existing.specialty,
        license_number: staff.license_number ?? existing.license_number,
        is_active: staff.is_active,
        updated_at: nowISO(),
      }
      await db.doctors.put(updated)
      await queueOperation('doctors', 'update', existing.id, {
        staff_id: staff.id,
        name: updated.name,
        specialty: updated.specialty,
        license_number: updated.license_number,
        is_active: updated.is_active,
      })
    } else {
      const docId = uid()
      const existingCount = await db.doctors.where('clinic_id').equals(CLINIC_ID).count()
      const doc: Doctor = {
        id: docId,
        user_id: null,
        clinic_id: CLINIC_ID,
        staff_id: staff.id,
        name: staff.full_name,
        specialty: staff.specialty ?? null,
        license_number: staff.license_number ?? null,
        color: DOCTOR_COLOR_PALETTE[existingCount % DOCTOR_COLOR_PALETTE.length],
        is_active: staff.is_active,
        created_at: nowISO(),
        updated_at: nowISO(),
        sync_version: 1,
      } as Doctor
      await db.doctors.put(doc)
      await queueOperation('doctors', 'insert', docId, doc)
    }
  } else if (existing && existing.is_active) {
    // is_doctor was unchecked — deactivate the linked doctor record
    // rather than deleting it (appointments/treatments may already
    // reference it historically).
    const updated: Doctor = { ...existing, is_active: false, updated_at: nowISO() }
    await db.doctors.put(updated)
    await queueOperation('doctors', 'update', existing.id, { is_active: false })
  }
}

// ── Expenses ─────────────────────────────────────────────────
export async function fetchExpenses(): Promise<Expense[]> {
  requireClinicId()
  const items = await db.expenses.where('clinic_id').equals(CLINIC_ID).toArray()
  return items
    .filter((e) => e.is_active !== false)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
}

export async function createExpense(e: ExpenseInput): Promise<Expense> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createExpense(e))

  requireClinicId()
  await assertTenantReferences(e)
  const { clinic_id, ...rest } = e
  const id = uid()
  const expense: Expense = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as Expense
  await db.expenses.put(expense)
  await queueOperation('expenses', 'insert', id, expense)
  return expense
}

// ── Tooth Records ────────────────────────────────────────────
export async function fetchToothRecords(patientId: string): Promise<ToothRecord[]> {
  requireClinicId()
  const items = await db.tooth_records
    .where('patient_id')
    .equals(patientId)
    .and((row) => row.clinic_id === CLINIC_ID)
    .toArray()
  return items.sort((a, b) => (parseInt(String(a.tooth_number)) || 0) - (parseInt(String(b.tooth_number)) || 0))
}

export async function createToothRecord(t: ToothRecordInput): Promise<ToothRecord> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createToothRecord(t))

  requireClinicId()
  await assertTenantReferences(t)
  const { clinic_id, ...rest } = t
  const id = uid()
  const record: ToothRecord = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as ToothRecord
  await db.tooth_records.put(record)
  await queueOperation('tooth_records', 'insert', id, record)
  return record
}

export async function updateToothRecord(id: string, updates: Partial<ToothRecordInput>): Promise<ToothRecord> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateToothRecord(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.tooth_records, id)
  if (!existing) throw new Error('رکورد یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: ToothRecord = { ...existing, ...rest, updated_at: nowISO() }
  await db.tooth_records.put(updated)
  await queueOperation('tooth_records', 'update', id, rest)
  return updated
}

// ── Inventory ────────────────────────────────────────────────
export async function fetchInventoryItems(): Promise<InventoryItemWithRelations[]> {
  requireClinicId()
  const items = await db.inventory_items.where('clinic_id').equals(CLINIC_ID).toArray()
  items.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
  const cats = await db.inventory_categories.where('clinic_id').equals(CLINIC_ID).toArray()
  const cMap = new Map(cats.map((c) => [c.id, c]))
  return items.map((i) => ({ ...i, category: cMap.get(i.category_id ?? '') ?? null }))
}

export async function fetchInventoryCategories(): Promise<InventoryCategory[]> {
  requireClinicId()
  const items = await db.inventory_categories.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
}

export async function createInventoryItem(i: InventoryItemInput): Promise<InventoryItem> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createInventoryItem(i))

  requireClinicId()
  await assertTenantReferences(i)
  const { clinic_id, ...rest } = i
  const id = uid()
  const item: InventoryItem = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as InventoryItem
  await db.inventory_items.put(item)
  await queueOperation('inventory_items', 'insert', id, item)
  return item
}

export async function updateInventoryItem(id: string, updates: Partial<InventoryItemInput>): Promise<InventoryItem> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateInventoryItem(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.inventory_items, id)
  if (!existing) throw new Error('آیتم یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: InventoryItem = { ...existing, ...rest, updated_at: nowISO() }
  await db.inventory_items.put(updated)
  await queueOperation('inventory_items', 'update', id, rest)
  return updated
}

// ── Payment Plans & Installments ─────────────────────────────
export async function fetchPaymentPlans(patientId?: string): Promise<PaymentPlanWithRelations[]> {
  requireClinicId()
  let plans = await db.payment_plans.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) plans = plans.filter((p) => p.patient_id === patientId)
  plans.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  const allInstallments = await db.installments.where('clinic_id').equals(CLINIC_ID).toArray()
  const byPlan = new Map<string, Installment[]>()
  for (const installment of allInstallments) {
    const group = byPlan.get(installment.payment_plan_id)
    if (group) group.push(installment)
    else byPlan.set(installment.payment_plan_id, [installment])
  }
  return plans.map((p) => ({
    ...p,
    installments: (byPlan.get(p.id) || []).sort((a, b) => (a.installment_number ?? 0) - (b.installment_number ?? 0)),
  }))
}

/** All installments for the clinic, flat (not grouped by plan) — used by the dashboard's due/overdue reminders. */
export async function fetchAllInstallments(): Promise<Installment[]> {
  requireClinicId()
  return db.installments.where('clinic_id').equals(CLINIC_ID).toArray()
}

export async function createPaymentPlan(
  p: PaymentPlanInput,
  installments: InstallmentInput[],
  guaranteeCheque?: Omit<ChequeInput, 'purpose' | 'payment_plan_id' | 'amount'>
): Promise<PaymentPlan> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createPaymentPlan(p, installments, guaranteeCheque))

  requireClinicId()
  await assertTenantReferences(p, undefined, true)
  await assertTenantReferences(installments, undefined, true)
  await assertTenantReferences(guaranteeCheque, undefined, true)
  return db.transaction('rw', db.payment_plans, db.installments, db.cheques, db.sync_queue, async () => {
    const { clinic_id, ...rest } = p
    const planId = uid()
    const plan: PaymentPlan = {
      ...rest,
      id: planId,
      clinic_id: CLINIC_ID,
      created_at: nowISO(),
      updated_at: nowISO(),
      sync_version: 1,
    } as PaymentPlan
    await db.payment_plans.put(plan)
    await queueOperation('payment_plans', 'insert', planId, plan)
    for (let idx = 0; idx < installments.length; idx++) {
      const { clinic_id: _ci, ...instRest } = installments[idx]
      const instId = uid()
      const inst: Installment = {
        ...instRest,
        id: instId,
        clinic_id: CLINIC_ID,
        payment_plan_id: planId,
        installment_number: instRest.installment_number ?? idx + 1,
        created_at: nowISO(),
        updated_at: nowISO(),
        sync_version: 1,
      } as Installment
      await db.installments.put(inst)
      await queueOperation('installments', 'insert', instId, inst)
    }
    // A payment plan always requires a guarantee cheque covering the full
    // plan amount — collateral held separately from the (cash-only) monthly
    // installments, not a scheduled deposit itself. Created atomically with
    // the plan so a plan can never exist without one.
    if (guaranteeCheque) {
      const { clinic_id: _ci2, ...chequeRest } = guaranteeCheque
      const chequeId = uid()
      const cheque: Cheque = {
        ...chequeRest,
        amount: plan.total_amount,
        purpose: 'guarantee',
        payment_plan_id: planId,
        id: chequeId,
        clinic_id: CLINIC_ID,
        created_at: nowISO(),
        updated_at: nowISO(),
        sync_version: 1,
      } as Cheque
      await db.cheques.put(cheque)
      await queueOperation('cheques', 'insert', chequeId, cheque)
    }
    return plan
  })
}

export async function updateInstallment(id: string, updates: Partial<InstallmentInput>): Promise<Installment> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateInstallment(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.installments, id)
  if (!existing) throw new Error('قسط یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Installment = { ...existing, ...rest, updated_at: nowISO() }
  await db.installments.put(updated)
  await queueOperation('installments', 'update', id, rest)
  return updated
}

// ── Cheques ──────────────────────────────────────────────────
export async function fetchCheques(patientId?: string): Promise<Cheque[]> {
  requireClinicId()
  let items = await db.cheques.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((c) => c.patient_id === patientId)
  return items.sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))
}

export async function createCheque(c: ChequeInput): Promise<Cheque> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createCheque(c))

  requireClinicId()
  assertChequeWritePayload(c)
  await assertTenantReferences(c, undefined, true)
  const { clinic_id, ...rest } = c
  const id = uid()
  const cheque: Cheque = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_by: rest.created_by || getActivePrincipal()?.id || null,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as Cheque
  await db.cheques.put(cheque)
  await queueOperation('cheques', 'insert', id, cheque)
  return cheque
}

export async function updateCheque(id: string, updates: Partial<ChequeInput>): Promise<Cheque> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateCheque(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id, true)
  const existing = await tenantGet(db.cheques, id)
  if (!existing) throw new Error('چک یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Cheque = { ...existing, ...rest, updated_at: nowISO() }
  await db.cheques.put(updated)
  await queueOperation('cheques', 'update', id, rest)
  return updated
}

// ── Implant Cases & Components ───────────────────────────────
export async function fetchImplantCases(): Promise<ImplantCaseWithRelations[]> {
  requireClinicId()
  const items = await db.implant_cases.where('clinic_id').equals(CLINIC_ID).toArray()
  items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  const patients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
  const doctors = await db.doctors.where('clinic_id').equals(CLINIC_ID).toArray()
  const components = (await db.implant_components.where('clinic_id').equals(CLINIC_ID).toArray()).filter(
    (c) => (c as ImplantComponent & { is_active?: boolean }).is_active !== false
  )
  const byCase = new Map<string, ImplantComponent[]>()
  for (const component of components) {
    const group = byCase.get(component.implant_case_id)
    if (group) group.push(component)
    else byCase.set(component.implant_case_id, [component])
  }
  const pMap = new Map(patients.map((p) => [p.id, p]))
  const dMap = new Map(doctors.map((d) => [d.id, d]))
  return items.map((c) => ({
    ...c,
    patient: pMap.get(c.patient_id as string) ?? null,
    doctor: dMap.get(c.doctor_id as string) ?? null,
    components: byCase.get(c.id) || [],
  }))
}

export async function fetchImplantCase(id: string): Promise<ImplantCaseWithRelations | null> {
  requireClinicId()
  const item = await tenantGet(db.implant_cases, id)
  if (!item) return null
  const patients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
  const doctors = await db.doctors.where('clinic_id').equals(CLINIC_ID).toArray()
  const components = (
    await db.implant_components
      .where('implant_case_id')
      .equals(id)
      .and((row) => row.clinic_id === CLINIC_ID)
      .toArray()
  ).filter((c) => (c as ImplantComponent & { is_active?: boolean }).is_active !== false)
  return {
    ...item,
    patient: patients.find((p) => p.id === item.patient_id) ?? null,
    doctor: doctors.find((d) => d.id === item.doctor_id) ?? null,
    components,
  }
}

// ── MOD-FEAT-040: اقلام هزینه‌ی ایمپلنت ────────────────────────────────
// One line per priced thing. Replaced six booleans and two cost columns
// that could not carry a price, "and the rest", or whose fee it was.

export async function fetchImplantCostItems(implantCaseId?: string): Promise<ImplantCostItem[]> {
  requireClinicId()
  const q = db.implant_cost_items.where('clinic_id').equals(CLINIC_ID)
  const all = await q.toArray()
  return all.filter((i) => i.is_active !== false && (!implantCaseId || i.implant_case_id === implantCaseId))
}

export async function createImplantCostItem(item: ImplantCostItemInput): Promise<ImplantCostItem> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createImplantCostItem(item))

  requireClinicId()
  await assertTenantReferences(item)
  const { clinic_id, ...rest } = item
  const id = uid()
  const row: ImplantCostItem = {
    ...rest,
    is_active: rest.is_active ?? true,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  }
  await db.implant_cost_items.put(row)
  await queueOperation('implant_cost_items', 'insert', id, row)
  return row
}

export async function updateImplantCostItem(id: string, patch: Partial<ImplantCostItem>): Promise<void> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateImplantCostItem(id, patch))

  requireClinicId()
  await assertTenantReferences(patch, id)
  const existing = await tenantGet(db.implant_cost_items, id)
  if (!existing) return
  const row = { ...existing, ...patch, clinic_id: CLINIC_ID, id, updated_at: nowISO() }
  await db.implant_cost_items.put(row)
  await queueOperation('implant_cost_items', 'update', id, row)
}

/** Soft: the line is deactivated, never deleted — same rule as every table. */
export async function deactivateImplantCostItem(id: string): Promise<void> {
  requireClinicId()
  await updateImplantCostItem(id, { is_active: false })
}

export async function createImplantCase(c: ImplantCaseInput): Promise<ImplantCase> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createImplantCase(c))

  requireClinicId()
  assertImplantCaseWritePayload(c)
  await assertTenantReferences(c)
  const { clinic_id, ...rest } = c
  const id = uid()
  const ic: ImplantCase = {
    ...rest,
    is_active: rest.is_active ?? true,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as ImplantCase
  await db.implant_cases.put(ic)
  await queueOperation('implant_cases', 'insert', id, ic)
  await logToTimeline(
    ic.patient_id,
    'implant_case_created',
    'مورد ایمپلنت',
    `ایمپلنت${ic.tooth_number ? ` دندان ${toothLabel(ic.tooth_number)}` : ''} ثبت شد`,
    id
  )
  return ic
}

export async function updateImplantCase(id: string, updates: Partial<ImplantCaseInput>): Promise<ImplantCase> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateImplantCase(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.implant_cases, id)
  if (!existing) throw new Error('مورد ایمپلنت یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: ImplantCase = { ...existing, ...rest, updated_at: nowISO() }
  await db.implant_cases.put(updated)
  await queueOperation('implant_cases', 'update', id, rest)
  return updated
}

export async function createImplantComponent(c: ImplantComponentInput): Promise<ImplantComponent> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createImplantComponent(c))

  requireClinicId()
  await assertTenantReferences(c)
  const { clinic_id, ...rest } = c
  const id = uid()
  const comp: ImplantComponent = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as ImplantComponent
  await db.implant_components.put(comp)
  await queueOperation('implant_components', 'insert', id, comp)
  // Placing a component drawn from tracked inventory decrements that
  // item's stock by 1 — this is the connection that was previously
  // completely missing, letting inventory counts silently drift from
  // reality the moment implant work actually consumed real stock.
  if (comp.inventory_item_id) {
    const item = await tenantGet(db.inventory_items, comp.inventory_item_id)
    if (item) {
      const updated = { ...item, quantity: Math.max(0, (item.quantity ?? 0) - 1), updated_at: nowISO() }
      await db.inventory_items.put(updated)
      await queueOperation('inventory_items', 'update', item.id, { quantity: updated.quantity })
    }
  }
  return comp
}

export async function updateImplantComponent(
  id: string,
  updates: Partial<ImplantComponentInput>
): Promise<ImplantComponent> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateImplantComponent(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.implant_components, id)
  if (!existing) throw new Error('قطعه یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: ImplantComponent = { ...existing, ...rest, updated_at: nowISO() }
  await db.implant_components.put(updated)
  await queueOperation('implant_components', 'update', id, rest)
  return updated
}

// ── Delete functions for all entities ────────────────────────
/** Cancels this record. Migration 023 removed DELETE from
 * public.treatments, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelTreatment(id: string): Promise<void> {
  requireClinicId()
  await updateTreatment(id, { status: 'cancelled' } as never)
}
/** Cancels this record. Migration 023 removed DELETE from
 * public.encounters, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelEncounter(id: string): Promise<void> {
  requireClinicId()
  await updateEncounter(id, { status: 'cancelled' } as never)
}
/** Cancels this record. Migration 023 removed DELETE from
 * public.payments, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelPayment(id: string): Promise<void> {
  requireClinicId()
  await updatePayment(id, { status: 'cancelled' } as never)
}
/** Cancels this record. Migration 023 removed DELETE from
 * public.lab_orders, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelLabOrder(id: string): Promise<void> {
  requireClinicId()
  await updateLabOrder(id, { status: 'cancelled' } as never)
}
/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.laboratories.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateLab(id: string): Promise<void> {
  requireClinicId()
  await updateLab(id, { is_active: false } as never)
}
/** Cancels this record. Migration 023 removed DELETE from
 * public.implant_cases, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelImplantCase(id: string): Promise<void> {
  requireClinicId()
  await updateImplantCase(id, { status: 'cancelled' } as never)
}
export async function deactivateImplantComponent(id: string): Promise<void> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => deactivateImplantComponent(id))

  requireClinicId()
  // Reverse the inventory deduction — removing a mistakenly-added
  // component (or one entered by mistake) shouldn't leave stock
  // permanently short.
  const comp = await tenantGet(db.implant_components, id)
  if (comp?.inventory_item_id) {
    const item = await tenantGet(db.inventory_items, comp.inventory_item_id)
    if (item) {
      const updated = { ...item, quantity: (item.quantity ?? 0) + 1, updated_at: nowISO() }
      await db.inventory_items.put(updated)
      await queueOperation('inventory_items', 'update', item.id, { quantity: updated.quantity })
    }
  }
  // Deactivated, not deleted — see migration 028. Deleting locally
  // while the server keeps the row is the divergence case.
  await updateImplantComponent(id, { is_active: false } as never)
}
/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.inventory_items.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateInventoryItem(id: string): Promise<void> {
  requireClinicId()
  await updateInventoryItem(id, { is_active: false } as never)
}
/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.staff.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateStaff(id: string): Promise<void> {
  requireClinicId()
  await updateStaff(id, { is_active: false } as never)
}
/** Cancels this record. Migration 023 removed DELETE from
 * public.waiting_list, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelWaitingEntry(id: string): Promise<void> {
  requireClinicId()
  await updateWaitingEntry(id, { status: 'cancelled' } as never)
}
export async function updatePrescription(id: string, updates: Partial<PrescriptionInput>): Promise<Prescription> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updatePrescription(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.prescriptions, id)
  if (!existing) throw new Error('نسخه یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Prescription = { ...existing, ...rest, updated_at: nowISO() }
  await db.prescriptions.put(updated)
  await queueOperation('prescriptions', 'update', id, rest)
  return updated
}

/** Cancels this record. Migration 023 removed DELETE from
 * public.prescriptions, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelPrescription(id: string): Promise<void> {
  requireClinicId()
  await updatePrescription(id, { status: 'cancelled' } as never)
}
/** Cancels this record. Migration 023 removed DELETE from
 * public.cheques, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelCheque(id: string): Promise<void> {
  requireClinicId()
  await updateCheque(id, { status: 'cancelled' } as never)
}
export async function updatePaymentPlan(id: string, updates: Partial<PaymentPlanInput>): Promise<PaymentPlan> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updatePaymentPlan(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id, true)
  const existing = await tenantGet(db.payment_plans, id)
  if (!existing) throw new Error('طرح قسطی یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: PaymentPlan = { ...existing, ...rest, updated_at: nowISO() }
  await db.payment_plans.put(updated)
  await queueOperation('payment_plans', 'update', id, rest)
  return updated
}

/** Cancels this record. Migration 023 removed DELETE from
 * public.payment_plans, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelPaymentPlan(id: string): Promise<void> {
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => cancelPaymentPlan(id))

  requireClinicId()
  await updatePaymentPlan(id, { status: 'cancelled' } as never)
  const insts = await db.installments
    .where('payment_plan_id')
    .equals(id)
    .and((row) => row.clinic_id === CLINIC_ID)
    .toArray()
  for (const inst of insts) {
    if (inst.status !== 'paid' && inst.status !== 'cancelled') {
      await updateInstallment(inst.id, { status: 'cancelled' } as never)
    }
  }
}
/** Resets a tooth to healthy rather than removing its row.
 *
 * The old version deleted only the LOCAL row while migration 023 had
 * already stopped the server doing the same — the divergence case, which
 * is worse than either behaviour alone: the record vanishes on this
 * device, survives on the server, and the next sync pull brings it back,
 * so the user believes the app ignored them.
 *
 * A tooth always exists; what is being undone is the finding recorded on
 * it, so clearing the finding is the honest operation. */
export async function resetToothRecord(id: string): Promise<void> {
  requireClinicId()
  await updateToothRecord(id, {
    condition: 'healthy',
    surfaces: '[]',
    is_missing: false,
    is_implant: false,
  } as never)
}

// ── SMS Templates ────────────────────────────────────────────
export async function fetchSmsTemplates(): Promise<SmsTemplate[]> {
  requireClinicId()
  const items = await db.sms_templates.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
}

// ── Doctor Schedules ─────────────────────────────────────────
export async function fetchDoctorSchedules(): Promise<DoctorSchedule[]> {
  requireClinicId()
  const items = await db.doctor_schedules.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.day_of_week ?? 0) - (b.day_of_week ?? 0))
}

// ── Treatment Packages ───────────────────────────────────────
export async function fetchTreatmentPackages(): Promise<TreatmentPackage[]> {
  requireClinicId()
  const items = await db.treatment_packages.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
}

// ── Consent Forms ────────────────────────────────────────────
export async function fetchConsentForms(patientId?: string): Promise<ConsentForm[]> {
  requireClinicId()
  let items = await db.consent_forms.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((c) => c.patient_id === patientId)
  return items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
}

// ── Periodontal Examinations ─────────────────────────────────
export async function fetchPerioExams(patientId?: string): Promise<PerioExam[]> {
  requireClinicId()
  let items = await db.perio_exams.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((p) => p.patient_id === patientId)
  return items.sort((a, b) => (b.exam_date || '').localeCompare(a.exam_date || ''))
}

export async function createPerioExam(input: PerioExamInput): Promise<PerioExam> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createPerioExam(input))

  requireClinicId()
  await assertTenantReferences(input)
  const { clinic_id, ...rest } = input
  const id = uid()
  const exam: PerioExam = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  }
  await db.perio_exams.put(exam)
  await queueOperation('perio_exams', 'insert', id, exam)
  return exam
}

export async function updatePerioExam(id: string, updates: Partial<PerioExamInput>): Promise<PerioExam> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updatePerioExam(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.perio_exams, id)
  if (!existing) throw new Error('آزمون پریودنتال یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: PerioExam = {
    ...existing,
    ...rest,
    updated_at: nowISO(),
  }
  await db.perio_exams.put(updated)
  await queueOperation('perio_exams', 'update', id, rest)
  return updated
}

// ── Orthodontic & Occlusal Bite Examinations ────────────────
export async function fetchOrthoExams(patientId?: string): Promise<OrthoExam[]> {
  requireClinicId()
  let items = await db.ortho_exams.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((p) => p.patient_id === patientId)
  return items.sort((a, b) => (b.exam_date || '').localeCompare(a.exam_date || ''))
}

export async function createOrthoExam(input: OrthoExamInput): Promise<OrthoExam> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createOrthoExam(input))

  requireClinicId()
  await assertTenantReferences(input)
  const { clinic_id, ...rest } = input
  const id = uid()
  const exam: OrthoExam = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  }
  await db.ortho_exams.put(exam)
  await queueOperation('ortho_exams', 'insert', id, exam)
  return exam
}

export async function updateOrthoExam(id: string, updates: Partial<OrthoExamInput>): Promise<OrthoExam> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateOrthoExam(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.ortho_exams, id)
  if (!existing) throw new Error('آزمون ارتودنسی یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: OrthoExam = {
    ...existing,
    ...rest,
    updated_at: nowISO(),
  }
  await db.ortho_exams.put(updated)
  await queueOperation('ortho_exams', 'update', id, rest)
  return updated
}

// ── Smile Design Cases (Item 1) ──────────────────────────────
export async function fetchSmileDesignCases(patientId?: string): Promise<SmileDesignCase[]> {
  requireClinicId()
  let items = await db.smile_design_cases.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((p) => p.patient_id === patientId)
  return items.sort((a, b) => (b.exam_date || '').localeCompare(a.exam_date || ''))
}

export async function createSmileDesignCase(input: SmileDesignCaseInput): Promise<SmileDesignCase> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createSmileDesignCase(input))

  requireClinicId()
  await assertTenantReferences(input)
  const { clinic_id, ...rest } = input
  const id = uid()
  const record: SmileDesignCase = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as SmileDesignCase
  await db.smile_design_cases.put(record)
  await queueOperation('smile_design_cases', 'insert', id, record)
  return record
}

// ── Periodontal Plastic Cases (Item 5) ───────────────────────
export async function fetchPerioPlasticCases(patientId?: string): Promise<PerioPlasticCase[]> {
  requireClinicId()
  let items = await db.perio_plastic_cases.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((p) => p.patient_id === patientId)
  return items.sort((a, b) => (b.exam_date || '').localeCompare(a.exam_date || ''))
}

export async function createPerioPlasticCase(input: PerioPlasticCaseInput): Promise<PerioPlasticCase> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createPerioPlasticCase(input))

  requireClinicId()
  await assertTenantReferences(input)
  const { clinic_id, ...rest } = input
  const id = uid()
  const record: PerioPlasticCase = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as PerioPlasticCase
  await db.perio_plastic_cases.put(record)
  await queueOperation('perio_plastic_cases', 'insert', id, record)
  return record
}

// ── T-Scan Occlusion Recordings (Item 6) ─────────────────────
export async function fetchTScanRecordings(patientId?: string): Promise<TScanRecording[]> {
  requireClinicId()
  let items = await db.tscan_recordings.where('clinic_id').equals(CLINIC_ID).toArray()
  if (patientId) items = items.filter((p) => p.patient_id === patientId)
  return items.sort((a, b) => (b.recording_date || '').localeCompare(a.recording_date || ''))
}

export async function createTScanRecording(input: TScanRecordingInput): Promise<TScanRecording> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createTScanRecording(input))

  requireClinicId()
  await assertTenantReferences(input)
  const { clinic_id, ...rest } = input
  const id = uid()
  const record: TScanRecording = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as TScanRecording
  await db.tscan_recordings.put(record)
  await queueOperation('tscan_recordings', 'insert', id, record)
  return record
}

// ── Dashboard Stats ──────────────────────────────────────────
export async function fetchDashboardStats(): Promise<DashboardStats> {
  requireClinicId()
  const today = clinicLocalDate()
  const [patients, appts, encounters, payments, labOrders, implants] = await Promise.all([
    db.patients
      .where('clinic_id')
      .equals(CLINIC_ID)
      .and((p) => p.is_active !== false)
      .count(),
    db.appointments
      .where('clinic_id')
      .equals(CLINIC_ID)
      .and((a) => a.date === today && a.status !== 'cancelled')
      .count(),
    db.encounters
      .where('clinic_id')
      .equals(CLINIC_ID)
      .and((e) => e.status !== 'cancelled')
      .count(),
    // MOD-MONEY-003 | Realised revenue, so it reads the canonical predicate.
    db.payments.where('clinic_id').equals(CLINIC_ID).filter(isPaymentCounted).toArray(),
    db.lab_orders
      .where('clinic_id')
      .equals(CLINIC_ID)
      .and((l) => l.status !== 'delivered' && l.status !== 'cancelled')
      .count(),
    db.implant_cases
      .where('clinic_id')
      .equals(CLINIC_ID)
      .and((ic) => ic.is_active !== false && (ic as ImplantCase & { status?: string }).status !== 'cancelled')
      .count(),
  ])
  const totalRevenue = payments.reduce((sum, p) => sum + (p.amount ?? 0), 0)
  return {
    patientCount: patients,
    todayAppointments: appts,
    encounterCount: encounters,
    totalRevenue,
    activeLabOrders: labOrders,
    implantCount: implants,
  }
}

// ── Activity Feed (cross-patient timeline) ───────────────────
export async function fetchActivityFeed(limit = 20): Promise<(PatientTimeline & { patient_name: string | null })[]> {
  requireClinicId()
  const items = await db.patient_timeline.where('clinic_id').equals(CLINIC_ID).toArray()
  items.sort((a, b) => (b.event_date || '').localeCompare(a.event_date || ''))
  const top = items.slice(0, limit)
  const patients = await db.patients.where('clinic_id').equals(CLINIC_ID).toArray()
  const pMap = new Map(patients.map((p) => [p.id, p]))
  return top.map((t) => ({
    ...t,
    patient_name: pMap.get(t.patient_id as string)
      ? `${pMap.get(t.patient_id)!.first_name} ${pMap.get(t.patient_id)!.last_name}`
      : null,
  }))
}

// ── Doctors for filter dropdown ──────────────────────────────
export async function fetchDoctorsForFilter(): Promise<Doctor[]> {
  requireClinicId()
  return fetchDoctors()
}

// ── Doctors CRUD ─────────────────────────────────────────────
export async function createDoctor(d: DoctorInput): Promise<Doctor> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createDoctor(d))

  requireClinicId()
  await assertTenantReferences(d)
  const { clinic_id, ...rest } = d
  const id = uid()
  const doctor: Doctor = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as Doctor
  await db.doctors.put(doctor)
  await queueOperation('doctors', 'insert', id, doctor)
  return doctor
}

export async function updateDoctor(id: string, updates: Partial<DoctorInput>): Promise<Doctor> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateDoctor(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.doctors, id)
  if (!existing) throw new Error('پزشک یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Doctor = { ...existing, ...rest, updated_at: nowISO() }
  await db.doctors.put(updated)
  await queueOperation('doctors', 'update', id, rest)
  return updated
}

/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.doctors.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateDoctor(id: string): Promise<void> {
  requireClinicId()
  await updateDoctor(id, { is_active: false } as never)
}

// ── Units CRUD ───────────────────────────────────────────────
export async function createUnit(u: UnitInput): Promise<Unit> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createUnit(u))

  requireClinicId()
  await assertTenantReferences(u)
  const { clinic_id, ...rest } = u
  const id = uid()
  const unit: Unit = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as Unit
  await db.units.put(unit)
  await queueOperation('units', 'insert', id, unit)
  return unit
}

export async function updateUnit(id: string, updates: Partial<UnitInput>): Promise<Unit> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateUnit(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.units, id)
  if (!existing) throw new Error('یونیت یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Unit = { ...existing, ...rest, updated_at: nowISO() }
  await db.units.put(updated)
  await queueOperation('units', 'update', id, rest)
  return updated
}

/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.units.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateUnit(id: string): Promise<void> {
  requireClinicId()
  await updateUnit(id, { is_active: false } as never)
}

// ── Procedures CRUD ──────────────────────────────────────────
export async function createProcedure(p: ProcedureInput): Promise<Procedure> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createProcedure(p))

  requireClinicId()
  await assertTenantReferences(p)
  const { clinic_id, ...rest } = p
  const id = uid()
  const proc: Procedure = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  }
  await db.procedures.put(proc)
  await queueOperation('procedures', 'insert', id, proc)
  return proc
}

export async function updateProcedure(id: string, updates: Partial<ProcedureInput>): Promise<Procedure> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateProcedure(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.procedures, id)
  if (!existing) throw new Error('رویه یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Procedure = { ...existing, ...rest, updated_at: nowISO() }
  await db.procedures.put(updated)
  await queueOperation('procedures', 'update', id, rest)
  return updated
}

/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.procedures.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateProcedure(id: string): Promise<void> {
  requireClinicId()
  await updateProcedure(id, { is_active: false } as never)
}

// ── Payment Update ───────────────────────────────────────────
export async function updatePayment(id: string, updates: Partial<PaymentInput>): Promise<Payment> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updatePayment(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id, true)
  return db.transaction('rw', db.payments, db.encounters, db.implant_cases, db.sync_queue, async () => {
    const existing = await tenantGet(db.payments, id)
    if (!existing) throw new Error('پرداخت یافت نشد')
    const { clinic_id, ...rest } = updates
    const updated: Payment = { ...existing, ...rest, updated_at: nowISO() }
    assertPositivePayment(updated.amount)
    await db.payments.put(updated)
    await queueOperation('payments', 'update', id, rest)

    // MOD-MONEY-004 | Recompute every parent whose total could have moved, not
    // just the one the payment points at now.
    //
    // The old guard read `updated.encounter_id` / `updated.implant_case_id` —
    // the NEW values. Re-assigning a payment from encounter A to encounter B
    // therefore recomputed B and never A, leaving A's paid_amount inflated by
    // the full amount for good, with no way to notice except by manually
    // totalling the ledger. Same bug for implant_case_id.
    //
    // So the affected parents are collected from BOTH the old and the new row,
    // and the trigger is "something that affects a total changed", which
    // includes the re-assignment itself and not only amount/status.
    const parents = new Set<string>()
    const implantParents = new Set<string>()

    if (existing.encounter_id) parents.add(existing.encounter_id)
    if (updated.encounter_id) parents.add(updated.encounter_id)
    if (existing.implant_case_id) implantParents.add(existing.implant_case_id)
    if (updated.implant_case_id) implantParents.add(updated.implant_case_id)

    const totalChanged =
      rest.amount !== undefined ||
      rest.status !== undefined ||
      rest.encounter_id !== undefined ||
      rest.implant_case_id !== undefined

    if (totalChanged) {
      for (const encounterId of parents) {
        const ledger = await db.payments.where('encounter_id').equals(encounterId).toArray()
        const totalPaid = ledger
          .filter((p) => isPaymentCounted(p) && !p.implant_case_id)
          .reduce((sum, p) => sum + (p.amount ?? 0), 0)
        const enc = await tenantGet(db.encounters, encounterId)
        if (enc) {
          const updatedEnc = { ...enc, paid_amount: totalPaid, updated_at: nowISO() }
          await db.encounters.put(updatedEnc)
          await queueOperation('encounters', 'update', enc.id, { paid_amount: totalPaid })
        }
      }

      for (const caseId of implantParents) {
        const ledger = await db.payments
          .where('implant_case_id')
          .equals(caseId)
          .and((row) => row.clinic_id === CLINIC_ID)
          .toArray()
        const totalPaid = ledger.filter((p) => isPaymentCounted(p)).reduce((sum, p) => sum + (p.amount ?? 0), 0)
        const implantCase = await tenantGet(db.implant_cases, caseId)
        if (implantCase) {
          const updatedCase = { ...implantCase, paid_amount: totalPaid, updated_at: nowISO() }
          await db.implant_cases.put(updatedCase)
          await queueOperation('implant_cases', 'update', implantCase.id, { paid_amount: totalPaid })
        }
      }
    }

    return updated
  })
}

// ── Lab Update ───────────────────────────────────────────────
export async function updateLab(id: string, updates: Partial<LaboratoryInput>): Promise<Laboratory> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateLab(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.laboratories, id)
  if (!existing) throw new Error('آزمایشگاه یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Laboratory = { ...existing, ...rest, updated_at: nowISO() }
  await db.laboratories.put(updated)
  await queueOperation('laboratories', 'update', id, rest)
  return updated
}

// ── Staff Update ─────────────────────────────────────────────
export async function updateStaff(id: string, updates: Partial<StaffInput>): Promise<Staff> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateStaff(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.staff, id)
  if (!existing) throw new Error('پرسنل یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Staff = { ...existing, ...rest, updated_at: nowISO() }
  await db.staff.put(updated)
  await queueOperation('staff', 'update', id, rest)
  await syncDoctorRecordForStaff(updated)
  return updated
}

// ── Expenses Update & Delete ─────────────────────────────────
export async function updateExpense(id: string, updates: Partial<ExpenseInput>): Promise<Expense> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateExpense(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.expenses, id)
  if (!existing) throw new Error('هزینه یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: Expense = { ...existing, ...rest, updated_at: nowISO() }
  await db.expenses.put(updated)
  await queueOperation('expenses', 'update', id, rest)
  return updated
}

/** Deactivates. expenses is one of the tables migration 023 closed
 * DELETE on, and it had no status column at all — migration 027 added
 * is_active so a mistaken expense can still be retired. */
export async function deactivateExpense(id: string): Promise<void> {
  requireClinicId()
  await updateExpense(id, { is_active: false } as never)
}

// ── Insurance Companies CRUD ─────────────────────────────────
export async function createInsuranceCompany(c: InsuranceCompanyInput): Promise<InsuranceCompany> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createInsuranceCompany(c))

  requireClinicId()
  await assertTenantReferences(c)
  const { clinic_id, ...rest } = c
  const id = uid()
  const company: InsuranceCompany = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as InsuranceCompany
  await db.insurance_companies.put(company)
  await queueOperation('insurance_companies', 'insert', id, company)
  return company
}

export async function updateInsuranceCompany(
  id: string,
  updates: Partial<InsuranceCompanyInput>
): Promise<InsuranceCompany> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateInsuranceCompany(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.insurance_companies, id)
  if (!existing) throw new Error('شرکت بیمه یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: InsuranceCompany = { ...existing, ...rest, updated_at: nowISO() }
  await db.insurance_companies.put(updated)
  await queueOperation('insurance_companies', 'update', id, rest)
  return updated
}

/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.insurance_companies.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateInsuranceCompany(id: string): Promise<void> {
  requireClinicId()
  await updateInsuranceCompany(id, { is_active: false } as never)
}

// ── Insurance Claims CRUD ────────────────────────────────────
export async function createInsuranceClaim(c: InsuranceClaimInput): Promise<InsuranceClaim> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createInsuranceClaim(c))

  requireClinicId()
  await assertTenantReferences(c)
  const { clinic_id, ...rest } = c
  const id = uid()
  const claim: InsuranceClaim = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as InsuranceClaim
  await db.insurance_claims.put(claim)
  await queueOperation('insurance_claims', 'insert', id, claim)
  return claim
}

export async function updateInsuranceClaim(id: string, updates: Partial<InsuranceClaimInput>): Promise<InsuranceClaim> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateInsuranceClaim(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.insurance_claims, id)
  if (!existing) throw new Error('ادعا یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: InsuranceClaim = { ...existing, ...rest, updated_at: nowISO() }
  await db.insurance_claims.put(updated)
  await queueOperation('insurance_claims', 'update', id, rest)
  return updated
}

/** Cancels this record. Migration 023 removed DELETE from
 * public.insurance_claims, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelInsuranceClaim(id: string): Promise<void> {
  requireClinicId()
  await updateInsuranceClaim(id, { status: 'cancelled' } as never)
}

// ── Radiology Images CRUD ────────────────────────────────────
export async function createRadiologyImage(r: RadiologyImageInput): Promise<RadiologyImage> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createRadiologyImage(r))

  requireClinicId()
  await assertTenantReferences(r)
  const { clinic_id, ...rest } = r
  const id = uid()
  const img: RadiologyImage = {
    ...rest,
    is_active: rest.is_active ?? true,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as RadiologyImage
  await db.radiology_images.put(img)
  await queueOperation('radiology_images', 'insert', id, img)
  return img
}

export async function updateRadiologyImage(id: string, updates: Partial<RadiologyImageInput>): Promise<RadiologyImage> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateRadiologyImage(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.radiology_images, id)
  if (!existing) throw new Error('تصویر یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: RadiologyImage = { ...existing, ...rest, updated_at: nowISO() }
  await db.radiology_images.put(updated)
  await queueOperation('radiology_images', 'update', id, rest)
  return updated
}

/** Cancels this record. Migration 023 removed DELETE from
 * public.radiology_images, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelRadiologyImage(id: string): Promise<void> {
  requireClinicId()
  await updateRadiologyImage(id, { is_active: false } as never)
}

// ── Treatment Phases CRUD ────────────────────────────────────
export async function createTreatmentPhase(t: TreatmentPhaseInput): Promise<TreatmentPhase> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createTreatmentPhase(t))

  requireClinicId()
  await assertTenantReferences(t)
  const { clinic_id, ...rest } = t
  const id = uid()
  const phase: TreatmentPhase = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as TreatmentPhase
  await db.treatment_phases.put(phase)
  await queueOperation('treatment_phases', 'insert', id, phase)
  return phase
}

export async function updateTreatmentPhase(id: string, updates: Partial<TreatmentPhaseInput>): Promise<TreatmentPhase> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateTreatmentPhase(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.treatment_phases, id)
  if (!existing) throw new Error('فاز درمانی یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: TreatmentPhase = { ...existing, ...rest, updated_at: nowISO() }
  await db.treatment_phases.put(updated)
  await queueOperation('treatment_phases', 'update', id, rest)
  return updated
}

/** Cancels this record. Migration 023 removed DELETE from
 * public.treatment_phases, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelTreatmentPhase(id: string): Promise<void> {
  requireClinicId()
  await updateTreatmentPhase(id, { status: 'cancelled' } as never)
}

// ── SMS Templates CRUD ───────────────────────────────────────
export async function createSmsTemplate(t: SmsTemplateInput): Promise<SmsTemplate> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createSmsTemplate(t))

  requireClinicId()
  await assertTenantReferences(t)
  const { clinic_id, ...rest } = t
  const id = uid()
  const tpl: SmsTemplate = { ...rest, id, clinic_id: CLINIC_ID, created_at: nowISO(), updated_at: nowISO(), sync_version: 1 }
  await db.sms_templates.put(tpl)
  await queueOperation('sms_templates', 'insert', id, tpl)
  return tpl
}

export async function updateSmsTemplate(id: string, updates: Partial<SmsTemplateInput>): Promise<SmsTemplate> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateSmsTemplate(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.sms_templates, id)
  if (!existing) throw new Error('قالب پیامک یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: SmsTemplate = { ...existing, ...rest, updated_at: nowISO() }
  await db.sms_templates.put(updated)
  await queueOperation('sms_templates', 'update', id, rest)
  return updated
}

/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.sms_templates.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateSmsTemplate(id: string): Promise<void> {
  requireClinicId()
  await updateSmsTemplate(id, { is_active: false } as never)
}

// ── Treatment Packages CRUD ──────────────────────────────────
export async function createTreatmentPackage(t: TreatmentPackageInput): Promise<TreatmentPackage> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createTreatmentPackage(t))

  requireClinicId()
  assertValidTreatmentFinancials(t)
  await assertTenantReferences(t)
  const { clinic_id, ...rest } = t
  const id = uid()
  const pkg: TreatmentPackage = { ...rest, id, clinic_id: CLINIC_ID, created_at: nowISO(), updated_at: nowISO(), sync_version: 1 }
  await db.treatment_packages.put(pkg)
  await queueOperation('treatment_packages', 'insert', id, pkg)
  return pkg
}

export async function updateTreatmentPackage(
  id: string,
  updates: Partial<TreatmentPackageInput>
): Promise<TreatmentPackage> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateTreatmentPackage(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.treatment_packages, id)
  if (!existing) throw new Error('پکیج درمانی یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: TreatmentPackage = { ...existing, ...rest, updated_at: nowISO() }
  await db.treatment_packages.put(updated)
  await queueOperation('treatment_packages', 'update', id, rest)
  return updated
}

/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.treatment_packages.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateTreatmentPackage(id: string): Promise<void> {
  requireClinicId()
  await updateTreatmentPackage(id, { is_active: false } as never)
}

// ── Inventory Categories CRUD ────────────────────────────────
export async function createInventoryCategory(c: InventoryCategoryInput): Promise<InventoryCategory> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createInventoryCategory(c))

  requireClinicId()
  await assertTenantReferences(c)
  const { clinic_id, ...rest } = c
  const id = uid()
  const cat: InventoryCategory = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as InventoryCategory
  await db.inventory_categories.put(cat)
  await queueOperation('inventory_categories', 'insert', id, cat)
  return cat
}

export async function updateInventoryCategory(
  id: string,
  updates: Partial<InventoryCategoryInput>
): Promise<InventoryCategory> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateInventoryCategory(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.inventory_categories, id)
  if (!existing) throw new Error('دسته‌بندی یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: InventoryCategory = { ...existing, ...rest, updated_at: nowISO() }
  await db.inventory_categories.put(updated)
  await queueOperation('inventory_categories', 'update', id, rest)
  return updated
}

/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.inventory_categories.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateInventoryCategory(id: string): Promise<void> {
  requireClinicId()
  await updateInventoryCategory(id, { is_active: false } as never)
}

// ── Consent Forms CRUD ───────────────────────────────────────
export async function createConsentForm(c: ConsentFormInput): Promise<ConsentForm> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createConsentForm(c))

  requireClinicId()
  await assertTenantReferences(c)
  assertConsentSignatureIntegrity(c)
  const { clinic_id, ...rest } = c
  const id = uid()
  const form: ConsentForm = {
    ...rest,
    is_active: rest.is_active ?? true,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    sync_version: 1,
  } as ConsentForm
  await db.consent_forms.put(form)
  await queueOperation('consent_forms', 'insert', id, form)
  return form
}

export async function updateConsentForm(id: string, updates: Partial<ConsentFormInput>): Promise<ConsentForm> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateConsentForm(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.consent_forms, id)
  if (!existing) throw new Error('فرم رضایت یافت نشد')
  const validation = validateConsentModification(existing, updates)
  if (!validation.valid) throw new Error(validation.error)
  const { clinic_id, ...rest } = updates
  const updated: ConsentForm = { ...existing, ...rest }
  assertConsentSignatureIntegrity(updated)
  await db.consent_forms.put(updated)
  await queueOperation('consent_forms', 'update', id, rest)
  return updated
}

/** Cancels this record. Migration 023 removed DELETE from
 * public.consent_forms, so destroying it is no longer possible — and the row
 * is history the clinic may need to explain a number later. */
export async function cancelConsentForm(id: string): Promise<void> {
  requireClinicId()
  await updateConsentForm(id, { status: 'cancelled' } as never)
}

// ── Doctor Schedules CRUD ────────────────────────────────────
export async function createDoctorSchedule(s: DoctorScheduleInput): Promise<DoctorSchedule> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createDoctorSchedule(s))

  requireClinicId()
  await assertTenantReferences(s)
  const { clinic_id, ...rest } = s
  const id = uid()
  const sched: DoctorSchedule = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  } as DoctorSchedule
  await db.doctor_schedules.put(sched)
  await queueOperation('doctor_schedules', 'insert', id, sched)
  return sched
}

export async function updateDoctorSchedule(id: string, updates: Partial<DoctorScheduleInput>): Promise<DoctorSchedule> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateDoctorSchedule(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.doctor_schedules, id)
  if (!existing) throw new Error('زمان‌بندی یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: DoctorSchedule = { ...existing, ...rest, updated_at: nowISO() }
  await db.doctor_schedules.put(updated)
  await queueOperation('doctor_schedules', 'update', id, rest)
  return updated
}

/** Deactivates instead of deleting. Migration 026 removed DELETE from
 * public.doctor_schedules.
 *
 * The reason is not tidiness: treatments, appointments and lab orders
 * that already happened still point at these rows. Deleting one does not
 * delete the history referencing it — it makes that history unreadable,
 * so last year's invoice can no longer say what was done or who did it. */
export async function deactivateDoctorSchedule(id: string): Promise<void> {
  requireClinicId()
  await updateDoctorSchedule(id, { is_active: false } as never)
}

// ── Personal Finance (loans, rent, personal cheques, debts) ─────────
export async function fetchPersonalFinanceItems(): Promise<PersonalFinanceItem[]> {
  requireClinicId()
  const items = await db.personal_finance_items.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'))
}

export async function createPersonalFinanceItem(item: PersonalFinanceItemInput): Promise<PersonalFinanceItem> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createPersonalFinanceItem(item))

  requireClinicId()
  await assertTenantReferences(item)
  const { clinic_id, ...rest } = item
  const id = uid()
  const record: PersonalFinanceItem = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  }
  await db.personal_finance_items.put(record)
  await queueOperation('personal_finance_items', 'insert', id, record)
  return record
}

export async function updatePersonalFinanceItem(
  id: string,
  updates: Partial<PersonalFinanceItemInput>
): Promise<PersonalFinanceItem> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updatePersonalFinanceItem(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.personal_finance_items, id)
  if (!existing) throw new Error('مورد مالی یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: PersonalFinanceItem = { ...existing, ...rest, updated_at: nowISO() }
  await db.personal_finance_items.put(updated)
  await queueOperation('personal_finance_items', 'update', id, rest)
  return updated
}

/** Cancels. personal_finance_items already has a status column, so it
 * needed no migration — only stopping the delete the server refuses. */
export async function cancelPersonalFinanceItem(id: string): Promise<void> {
  requireClinicId()
  await updatePersonalFinanceItem(id, { status: 'cancelled' } as never)
}

// ── Smart Cash Register (صندوق‌داری هوشمند) ──────────────────────
export async function fetchCashRegisterSessions(): Promise<CashRegisterSession[]> {
  requireClinicId()
  const items = await db.cash_register_sessions.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => b.opened_at.localeCompare(a.opened_at))
}

export async function getOpenCashRegisterSession(): Promise<CashRegisterSession | null> {
  requireClinicId()
  const items = await db.cash_register_sessions.where({ clinic_id: CLINIC_ID, status: 'open' }).toArray()
  return items[0] || null
}

export async function openCashRegisterSession(openingBalance: number): Promise<CashRegisterSession> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => openCashRegisterSession(openingBalance))

  requireClinicId()
  // Defense in depth: the UI already hides the "open" form while a
  // session is open, but that alone doesn't stop it — e.g. two browser
  // tabs open at once, or a stale UI state after a slow sync. Two
  // concurrently open sessions would corrupt expectedCashInDrawer (which
  // assumes a single open session) and make the physical reconciliation
  // meaningless, so the API layer refuses this regardless of what the UI
  // currently shows.
  const alreadyOpen = await getOpenCashRegisterSession()
  if (alreadyOpen) throw new Error('یک صندوق از قبل باز است — ابتدا آن را ببندید')
  const id = uid()
  const session: CashRegisterSession = {
    id,
    clinic_id: CLINIC_ID,
    opened_at: nowISO(),
    closed_at: null,
    opening_balance: openingBalance,
    expected_closing_balance: null,
    counted_closing_balance: null,
    discrepancy: null,
    opened_by: null,
    closed_by: null,
    status: 'open',
    notes: null,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  }
  await db.cash_register_sessions.put(session)
  await queueOperation('cash_register_sessions', 'insert', id, session)
  return session
}

export async function closeCashRegisterSession(
  id: string,
  expectedBalance: number,
  countedBalance: number,
  notes: string | null
): Promise<CashRegisterSession> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () =>
      closeCashRegisterSession(id, expectedBalance, countedBalance, notes)
    )

  requireClinicId()
  const existing = await tenantGet(db.cash_register_sessions, id)
  if (!existing) throw new Error('صندوق یافت نشد')
  const updated: CashRegisterSession = {
    ...existing,
    closed_at: nowISO(),
    expected_closing_balance: expectedBalance,
    counted_closing_balance: countedBalance,
    discrepancy: countedBalance - expectedBalance,
    status: 'closed',
    notes,
    updated_at: nowISO(),
  }
  await db.cash_register_sessions.put(updated)
  await queueOperation('cash_register_sessions', 'update', id, updated)
  return updated
}

// ── Staff login access (suspend/reactivate a login without deleting it) ──
export async function fetchStaffLoginStatuses(): Promise<Map<string, { userId: string; isActive: boolean }>> {
  requireClinicId()
  const { data, error } = await supabase
    .from('users')
    .select('id, staff_id, is_active')
    .eq('clinic_id', CLINIC_ID)
    .not('staff_id', 'is', null)
  const map = new Map<string, { userId: string; isActive: boolean }>()
  if (error || !data) return map
  for (const row of data) {
    if (row.staff_id) map.set(row.staff_id, { userId: row.id, isActive: row.is_active !== false })
  }
  return map
}

export async function setStaffLoginActive(userId: string, isActive: boolean): Promise<void> {
  requireClinicId()
  const { error } = await supabase
    .from('users')
    .update({ is_active: isActive })
    .eq('id', userId)
    .eq('clinic_id', CLINIC_ID)
  if (error) throw new Error(error.message)
}

// ── Online Booking Requests (نوبت‌دهی آنلاین) ─────────────────────
export async function fetchOnlineBookingRequests(): Promise<any[]> {
  requireClinicId()
  const { data, error } = await supabase
    .from('online_booking_requests')
    .select('*')
    .eq('clinic_id', CLINIC_ID)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data || []
}

export async function rejectBookingRequest(id: string): Promise<void> {
  requireClinicId()
  const { error } = await supabase
    .from('online_booking_requests')
    .update({ status: 'rejected', reviewed_at: nowISO() })
    .eq('id', id)
    .eq('clinic_id', CLINIC_ID)
  if (error) throw new Error(error.message)
}

export async function convertBookingRequestToAppointment(
  request: {
    id: string
    full_name: string
    phone: string
    preferred_date: string | null
    preferred_time: string | null
    reason: string | null
  },
  patientId: string,
  doctorId: string,
  date: string,
  startTime: string,
  endTime: string
): Promise<Appointment> {
  requireClinicId()
  const appt = await createAppointment({
    patient_id: patientId,
    doctor_id: doctorId,
    unit_id: null,
    date,
    start_time: startTime,
    end_time: endTime,
    type: 'consultation',
    status: 'scheduled',
    notes: request.reason ? `از نوبت‌دهی آنلاین: ${request.reason}` : 'ثبت‌شده از نوبت‌دهی آنلاین',
    estimated_fee: null,
    duration_minutes: null,
    reminder_sent: false,
    created_by: null,
    last_reminder_sent: null,
    reminder_count: 0,
    reminder_enabled: true,
    booking_source: 'online',
    confirmed_at: null,
    confirmed_by: null,
  })
  const { error } = await supabase
    .from('online_booking_requests')
    .update({ status: 'converted', converted_appointment_id: appt.id, reviewed_at: nowISO() })
    .eq('id', request.id)
    .eq('clinic_id', CLINIC_ID)
  if (error) throw new Error(error.message)
  return appt
}

// ── Editable RBAC (role_permissions + custom_roles) ─────────────────────
export async function fetchRolePermissions(): Promise<RolePermission[]> {
  requireClinicId()
  return db.role_permissions.where('clinic_id').equals(CLINIC_ID).toArray()
}

export async function fetchCustomRoles(): Promise<CustomRole[]> {
  requireClinicId()
  return db.custom_roles.where('clinic_id').equals(CLINIC_ID).toArray()
}

/** Toggles (or creates, if this role/module pair has never been saved
 * before — e.g. a brand-new custom role) a single permission cell. */
export async function setRolePermission(roleKey: string, modulePath: string, allowed: boolean): Promise<void> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => setRolePermission(roleKey, modulePath, allowed))

  requireClinicId()
  const all = await db.role_permissions.where('clinic_id').equals(CLINIC_ID).toArray()
  const existing = all.find((r) => r.role_key === roleKey && r.module_path === modulePath)
  if (existing) {
    const updated: RolePermission = { ...existing, allowed, updated_at: nowISO() }
    await db.role_permissions.put(updated)
    await queueOperation('role_permissions', 'update', existing.id, { allowed, updated_at: updated.updated_at })
  } else {
    const id = uid()
    const row: RolePermission = {
      id,
      clinic_id: CLINIC_ID,
      role_key: roleKey,
      module_path: modulePath,
      allowed,
      created_at: nowISO(),
      updated_at: nowISO(),
      sync_version: 1,
    }
    await db.role_permissions.put(row)
    await queueOperation('role_permissions', 'insert', id, row)
  }
}

/** Creates a new custom role plus one role_permissions row per known
 * module, all defaulting to false ('/' is intentionally NOT force-allowed
 * here — a brand-new role starts fully locked down; the admin opts modules
 * in explicitly, which is the safer default for a just-created role). */
export async function createCustomRole(roleKey: string, label: string, modulePaths: string[]): Promise<CustomRole> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createCustomRole(roleKey, label, modulePaths))

  requireClinicId()
  const id = uid()
  const role: CustomRole = {
    id,
    clinic_id: CLINIC_ID,
    role_key: roleKey,
    label,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  }
  await db.custom_roles.put(role)
  await queueOperation('custom_roles', 'insert', id, role)
  for (const modulePath of modulePaths) {
    const permId = uid()
    const perm: RolePermission = {
      id: permId,
      clinic_id: CLINIC_ID,
      role_key: roleKey,
      module_path: modulePath,
      allowed: false,
      created_at: nowISO(),
      updated_at: nowISO(),
      sync_version: 1,
    }
    await db.role_permissions.put(perm)
    await queueOperation('role_permissions', 'insert', permId, perm)
  }
  return role
}

/** Deletes a custom role and every permission row it owns. Built-in
 * (system) roles aren't rows in custom_roles at all, so they can never be
 * passed to this function by construction — the UI only offers delete on
 * roles that came from fetchCustomRoles(). */
export async function deactivateCustomRole(roleKey: string): Promise<void> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => deactivateCustomRole(roleKey))

  requireClinicId()
  const role = (await db.custom_roles.where('clinic_id').equals(CLINIC_ID).toArray()).find(
    (r) => r.role_key === roleKey
  )
  if (!role) return
  const updated = { ...role, is_active: false, updated_at: nowISO() }
  await db.custom_roles.put(updated)
  await queueOperation('custom_roles', 'update', role.id, { is_active: false })
  // The role's permission rows are left alone. They are meaningless
  // while the role is inactive, and keeping them means reactivating a
  // role restores exactly what it could do before rather than silently
  // coming back with no access.
}

/** Builds the { role_key: allowedPaths[] } map that permissions.ts'
 * canAccess() reads synchronously, and installs it via
 * setPermissionOverrides(). Call once on app boot (Layout.tsx) and again
 * after any RBAC edit in Settings so the change takes effect immediately
 * without a full reload. */
export async function loadRolePermissionOverrides(): Promise<void> {
  requireClinicId()
  const rows = await fetchRolePermissions()
  const map: Record<string, string[]> = {}
  for (const row of rows) {
    if (!map[row.role_key]) map[row.role_key] = []
    if (row.allowed) map[row.role_key].push(row.module_path)
  }
  setPermissionOverrides(map)
}

// ── Manual (editable, patient-linked) reminders ─────────────────────────
export async function fetchManualReminders(): Promise<ManualReminder[]> {
  requireClinicId()
  const items = await db.manual_reminders.where('clinic_id').equals(CLINIC_ID).toArray()
  return items.sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))
}

export async function createManualReminder(r: ManualReminderInput): Promise<ManualReminder> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createManualReminder(r))

  requireClinicId()
  assertManualReminderWritePayload(r)
  await assertTenantReferences(r)
  const { clinic_id, ...rest } = r
  const id = uid()
  const reminder: ManualReminder = {
    ...rest,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  }
  await db.manual_reminders.put(reminder)
  await queueOperation('manual_reminders', 'insert', id, reminder)
  return reminder
}

export async function updateManualReminder(id: string, updates: Partial<ManualReminderInput>): Promise<ManualReminder> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updateManualReminder(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.manual_reminders, id)
  if (!existing) throw new Error('یادآوری یافت نشد')
  const { clinic_id, ...rest } = updates
  const updated: ManualReminder = { ...existing, ...rest, updated_at: nowISO() }
  await db.manual_reminders.put(updated)
  await queueOperation('manual_reminders', 'update', id, rest)
  return updated
}

// ── Per-patient insurance policies (MOD-FEAT-005) ───────────────────────
export async function fetchPatientPolicies(patientId: string): Promise<PatientPolicy[]> {
  requireClinicId()
  const rows = await db.patient_policies
    .where('patient_id')
    .equals(patientId)
    .and((row) => row.clinic_id === CLINIC_ID)
    .toArray()
  return rows.filter((p) => p.clinic_id === CLINIC_ID)
}

export type PatientPolicyInput = Omit<PatientPolicy, 'id' | 'clinic_id' | 'created_at' | 'updated_at'>

export async function createPatientPolicy(p: PatientPolicyInput): Promise<PatientPolicy> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => createPatientPolicy(p))

  requireClinicId()
  await assertTenantReferences(p)
  const id = uid()
  const row: PatientPolicy = {
    ...p,
    id,
    clinic_id: CLINIC_ID,
    created_at: nowISO(),
    updated_at: nowISO(),
    sync_version: 1,
  }
  await db.patient_policies.put(row)
  await queueOperation('patient_policies', 'insert', id, row)
  return row
}

export async function updatePatientPolicy(id: string, updates: Partial<PatientPolicyInput>): Promise<PatientPolicy> {
  // Keep the local record and every dependent queue write in one commit.
  if (!Dexie.currentTransaction?.active || Dexie.currentTransaction.db !== db)
    return db.transaction('rw', db.tables, async () => updatePatientPolicy(id, updates))

  requireClinicId()
  await assertTenantReferences(updates, id)
  const existing = await tenantGet(db.patient_policies, id)
  if (!existing) throw new Error('بیمه یافت نشد')
  const updated: PatientPolicy = { ...existing, ...updates, updated_at: nowISO() }
  await db.patient_policies.put(updated)
  await queueOperation('patient_policies', 'update', id, updates)
  return updated
}

/** Soft-deactivate — a lapsed policy stays on file for past treatments. */
export async function archivePatientPolicy(id: string): Promise<void> {
  requireClinicId()
  await updatePatientPolicy(id, { is_active: false })
}
