import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import * as api from './api'
import { setActivePrincipal } from './tenantSession'
import { queueOperation } from './sync'

vi.mock('./sync', () => ({ queueOperation: vi.fn(), enqueueSync: vi.fn() }))

describe('server invariant parity before offline persistence', () => {
  it.each([-1, 0, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid payment amount %s without saving',
    async (amount) => {
      await expect(
        api.createPayment({
          clinic_id: 'clinic-A',
          patient_id: 'patient-A',
          amount,
          payment_date: '2026-10-30',
          payment_method: 'cash',
          status: 'completed',
        } as any)
      ).rejects.toThrow()
      expect(await db.payments.count()).toBe(0)
      expect(queueOperation).not.toHaveBeenCalled()
    }
  )
  it('rejects a reversed appointment before adding it to the offline queue', async () => {
    await expect(
      api.createAppointment({
        clinic_id: 'clinic-A',
        patient_id: 'patient-A',
        date: '2026-10-30',
        start_time: '10:00',
        end_time: '09:00',
      } as any)
    ).rejects.toThrow()
    expect(await db.appointments.count()).toBe(0)
  })
  it('validates merged partial updates without overwriting the existing valid payment', async () => {
    const payment = await api.createPayment({
      clinic_id: 'clinic-A',
      patient_id: 'patient-A',
      amount: 100,
      payment_date: '2026-10-30',
      payment_method: 'cash',
      status: 'completed',
    } as any)
    await expect(api.updatePayment(payment.id, { amount: -10 })).rejects.toThrow()
    expect((await db.payments.get(payment.id))?.amount).toBe(100)
  })
})

beforeEach(async () => {
  vi.mocked(queueOperation).mockReset()
  await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((table) => table.clear())))
  setActivePrincipal({ id: 'owner-A', clinic_id: 'clinic-A', role: 'owner' })
  await db.patients.bulkPut([
    { id: 'patient-A', clinic_id: 'clinic-A', first_name: 'مینا', last_name: 'الف', is_active: true },
    { id: 'patient-B', clinic_id: 'clinic-B', first_name: 'private', last_name: 'B', is_active: true },
  ] as any)
})

// A shared persistence contract across modules: a guessed record ID must never
// cross clinic boundaries, including edits, history-preserving cancellation,
// and the list that the user sees after saving.
type Contract = [
  string,
  keyof typeof api,
  keyof typeof api,
  keyof typeof api,
  keyof typeof api | null,
  Record<string, unknown>?,
]
const contracts: Contract[] = [
  [
    'appointments',
    'createAppointment',
    'updateAppointment',
    'fetchAppointments',
    'cancelAppointment',
    { date: '2026-10-30', start_time: '10:00', end_time: '10:30' },
  ],
  ['encounters', 'createEncounter', 'updateEncounter', 'fetchEncounters', 'cancelEncounter'],
  [
    'treatments',
    'createTreatment',
    'updateTreatment',
    'fetchTreatments',
    'cancelTreatment',
    { procedure_name: 'ترمیم', status: 'planned' },
  ],
  [
    'payments',
    'createPayment',
    'updatePayment',
    'fetchPayments',
    'cancelPayment',
    { amount: 100, payment_date: '2026-10-30', status: 'completed' },
  ],
  ['doctors', 'createDoctor', 'updateDoctor', 'fetchDoctors', 'deactivateDoctor'],
  ['units', 'createUnit', 'updateUnit', 'fetchUnits', 'deactivateUnit'],
  ['procedures', 'createProcedure', 'updateProcedure', 'fetchProcedures', 'deactivateProcedure'],
  ['laboratories', 'createLab', 'updateLab', 'fetchLabs', 'deactivateLab'],
  ['lab_orders', 'createLabOrder', 'updateLabOrder', 'fetchLabOrders', 'cancelLabOrder'],
  ['prescriptions', 'createPrescription', 'updatePrescription', 'fetchPrescriptions', 'cancelPrescription'],
  ['staff', 'createStaff', 'updateStaff', 'fetchStaff', 'deactivateStaff'],
  ['expenses', 'createExpense', 'updateExpense', 'fetchExpenses', 'deactivateExpense'],
  ['waiting_list', 'createWaitingEntry', 'updateWaitingEntry', 'fetchWaitingList', 'cancelWaitingEntry'],
  [
    'inventory_categories',
    'createInventoryCategory',
    'updateInventoryCategory',
    'fetchInventoryCategories',
    'deactivateInventoryCategory',
  ],
  ['inventory_items', 'createInventoryItem', 'updateInventoryItem', 'fetchInventoryItems', 'deactivateInventoryItem'],
  [
    'insurance_companies',
    'createInsuranceCompany',
    'updateInsuranceCompany',
    'fetchInsuranceCompanies',
    'deactivateInsuranceCompany',
  ],
  ['insurance_claims', 'createInsuranceClaim', 'updateInsuranceClaim', 'fetchInsuranceClaims', 'cancelInsuranceClaim'],
  ['radiology_images', 'createRadiologyImage', 'updateRadiologyImage', 'fetchRadiologyImages', 'cancelRadiologyImage'],
  ['treatment_phases', 'createTreatmentPhase', 'updateTreatmentPhase', 'fetchTreatmentPhases', 'cancelTreatmentPhase'],
  ['sms_templates', 'createSmsTemplate', 'updateSmsTemplate', 'fetchSmsTemplates', 'deactivateSmsTemplate'],
  [
    'treatment_packages',
    'createTreatmentPackage',
    'updateTreatmentPackage',
    'fetchTreatmentPackages',
    'deactivateTreatmentPackage',
  ],
  [
    'consent_forms',
    'createConsentForm',
    'updateConsentForm',
    'fetchConsentForms',
    'cancelConsentForm',
    { treatment_description: 'شرح درمان', signed_by_patient: false },
  ],
  [
    'doctor_schedules',
    'createDoctorSchedule',
    'updateDoctorSchedule',
    'fetchDoctorSchedules',
    'deactivateDoctorSchedule',
    { day_of_week: 2 },
  ],
  [
    'personal_finance_items',
    'createPersonalFinanceItem',
    'updatePersonalFinanceItem',
    'fetchPersonalFinanceItems',
    'cancelPersonalFinanceItem',
  ],
  ['cheques', 'createCheque', 'updateCheque', 'fetchCheques', 'cancelCheque'],
  ['implant_cases', 'createImplantCase', 'updateImplantCase', 'fetchImplantCases', 'cancelImplantCase'],
  ['perio_exams', 'createPerioExam', 'updatePerioExam', 'fetchPerioExams', null, { exam_date: '2026-10-30' }],
  ['ortho_exams', 'createOrthoExam', 'updateOrthoExam', 'fetchOrthoExams', null, { exam_date: '2026-10-30' }],
  ['manual_reminders', 'createManualReminder', 'updateManualReminder', 'fetchManualReminders', null],
]

describe.each(contracts)(
  '%s persistence and isolation',
  (tableName, createName, updateName, listName, cancelName, fields = {}) => {
    const call = (name: keyof typeof api, ...args: any[]) => (api[name] as (...values: any[]) => Promise<any>)(...args)

    it('rolls back creation if its queue entry cannot be persisted', async () => {
      const before = await db.table(tableName).toArray()
      vi.mocked(queueOperation).mockRejectedValue(new Error('injected queue failure'))
      await expect(
        call(createName, { name: 'آیتم الف', patient_id: 'patient-A', is_active: true, notes: 'initial', ...fields })
      ).rejects.toThrow('injected queue failure')
      expect(await db.table(tableName).toArray()).toEqual(before)
    })

    it('retains the original record if an edit cannot be queued', async () => {
      const row = await call(createName, {
        name: 'آیتم الف',
        patient_id: 'patient-A',
        is_active: true,
        notes: 'initial',
        ...fields,
      })
      const before = await db.table(tableName).get(row.id)
      vi.mocked(queueOperation).mockRejectedValue(new Error('injected queue failure'))
      await expect(call(updateName, row.id, { notes: 'must roll back' })).rejects.toThrow('injected queue failure')
      expect(await db.table(tableName).get(row.id)).toEqual(before)
    })

    it('retains clinical history through edits and cancellation and hides foreign records', async () => {
      const row = await call(createName, {
        name: 'آیتم الف',
        patient_id: 'patient-A',
        is_active: true,
        notes: 'initial',
        ...fields,
      })
      const table = db.table(tableName)
      await table.put({ ...row, id: 'foreign-row', clinic_id: 'clinic-B', notes: 'private' })
      await call(updateName, row.id, { notes: 'corrected' })
      expect(await table.get(row.id)).toMatchObject({ clinic_id: 'clinic-A', notes: 'corrected' })
      const listed = await call(listName)
      expect(listed.some((item: any) => item.id === row.id)).toBe(true)
      expect(listed.some((item: any) => item.id === 'foreign-row')).toBe(false)
      await expect(call(updateName, 'foreign-row', { notes: 'attack' })).rejects.toThrow()
      await expect(call(updateName, row.id, { clinic_id: 'clinic-B' })).rejects.toThrow()
      await expect(call(updateName, row.id, { id: 'foreign-row' })).rejects.toThrow()
      if (cancelName) {
        await expect(call(cancelName, 'foreign-row')).rejects.toThrow()
        await call(cancelName, row.id)
        const retained = await table.get(row.id)
        expect(retained).toBeDefined()
        expect(retained.status === 'cancelled' || retained.is_active === false).toBe(true)
      }
      expect(await table.get('foreign-row')).toMatchObject({ clinic_id: 'clinic-B', notes: 'private' })
      expect(vi.mocked(queueOperation).mock.calls.every(([, , id]) => id !== 'foreign-row')).toBe(true)
      setActivePrincipal(null)
      await expect(call(createName, { ...fields, name: 'unauthenticated' })).rejects.toThrow()
    })
  }
)

describe('patient care and financial workflows', () => {
  it('does not leave a patient behind when its queue insert fails', async () => {
    vi.mocked(queueOperation).mockRejectedValue(new Error('injected queue failure'))
    await expect(
      api.createPatient({ first_name: 'آزمایشی', last_name: 'ثبت ناموفق', phone: '09000000000' } as any)
    ).rejects.toThrow('injected queue failure')
    expect(await db.patients.count()).toBe(2)
    expect(await db.patient_timeline.count()).toBe(0)
  })
  it('retains patient details when an edit cannot be queued', async () => {
    const before = await db.patients.get('patient-A')
    vi.mocked(queueOperation).mockRejectedValue(new Error('injected queue failure'))
    await expect(api.updatePatient('patient-A', { first_name: 'must roll back' })).rejects.toThrow(
      'injected queue failure'
    )
    expect(await db.patients.get('patient-A')).toEqual(before)
  })
  it('rolls back an edited payment and its parent totals when queue persistence fails', async () => {
    const encounter = await api.createEncounter({ patient_id: 'patient-A', paid_amount: 0 } as any)
    const payment = await api.createPayment({
      patient_id: 'patient-A',
      encounter_id: encounter.id,
      amount: 100,
      status: 'completed',
      payment_method: 'cash',
      payment_date: '2026-10-30',
    } as any)
    vi.mocked(queueOperation).mockImplementation(async (table) => {
      if (table === 'payments') throw new Error('queue unavailable')
    })
    await expect(api.updatePayment(payment.id, { amount: 200 })).rejects.toThrow('queue unavailable')
    expect((await db.payments.get(payment.id))?.amount).toBe(100)
    expect((await db.encounters.get(encounter.id))?.paid_amount).toBe(100)
  })
  it('rolls back the whole installment plan when any child cannot be queued', async () => {
    vi.mocked(queueOperation).mockImplementation(async (table) => {
      if (table === 'installments') throw new Error('queue unavailable')
    })
    await expect(
      api.createPaymentPlan(
        { patient_id: 'patient-A', total_amount: 300, installment_count: 2, start_date: '2026-10-30' } as any,
        [
          { amount: 100, due_date: '2026-11-30' },
          { amount: 200, due_date: '2026-12-30' },
        ] as any,
        { patient_id: 'patient-A', due_date: '2026-12-30' } as any
      )
    ).rejects.toThrow('queue unavailable')
    expect(await db.payment_plans.count()).toBe(0)
    expect(await db.installments.count()).toBe(0)
    expect(await db.cheques.count()).toBe(0)
  })
  it('queues each payment and rolls back its ledger effects when queue persistence fails', async () => {
    const encounter = await api.createEncounter({ patient_id: 'patient-A', paid_amount: 0 } as any)
    const payment = await api.createPayment({
      patient_id: 'patient-A',
      encounter_id: encounter.id,
      amount: 120,
      status: 'completed',
      payment_method: 'cash',
      payment_date: '2026-10-30',
    } as any)
    expect(queueOperation).toHaveBeenCalledWith(
      'payments',
      'insert',
      payment.id,
      expect.objectContaining({ amount: 120 })
    )
    expect((await db.encounters.get(encounter.id))?.paid_amount).toBe(120)
    vi.mocked(queueOperation).mockImplementation(async (table) => {
      if (table === 'payments') throw new Error('queue unavailable')
    })
    await expect(
      api.createPayment({
        patient_id: 'patient-A',
        encounter_id: encounter.id,
        amount: 80,
        status: 'completed',
        payment_method: 'cash',
      } as any)
    ).rejects.toThrow('queue unavailable')
    expect(await db.payments.count()).toBe(1)
    expect((await db.encounters.get(encounter.id))?.paid_amount).toBe(120)
  })
  it('joins only this clinics patient, doctor, unit, laboratory and insurance relations', async () => {
    const doctor = await api.createDoctor({ full_name: 'دکتر الف', is_active: true } as any)
    const unit = await api.createUnit({ name: 'یونیت یک', is_active: true } as any)
    const lab = await api.createLab({ name: 'لابراتوار الف', is_active: true } as any)
    const company = await api.createInsuranceCompany({ name: 'بیمه الف', is_active: true } as any)
    const base = { patient_id: 'patient-A', doctor_id: doctor.id }
    const appointment = await api.createAppointment({
      ...base,
      unit_id: unit.id,
      date: '2026-10-30',
      start_time: '10:00',
      end_time: '10:30',
    } as any)
    await api.createLabOrder({ ...base, lab_id: lab.id } as any)
    await api.createInsuranceClaim({ ...base, company_id: company.id } as any)
    expect((await api.fetchAppointments())[0]).toMatchObject({
      id: appointment.id,
      patient: { id: 'patient-A' },
      doctor: { id: doctor.id },
      unit: { id: unit.id },
    })
    expect((await api.fetchLabOrders())[0]).toMatchObject({ lab: { id: lab.id }, patient: { id: 'patient-A' } })
    expect((await api.fetchInsuranceClaims())[0]).toMatchObject({
      company: { id: company.id },
      patient: { id: 'patient-A' },
    })
    await expect(api.createLabOrder({ ...base, patient_id: 'patient-B', lab_id: lab.id } as any)).rejects.toThrow()
    await api.addTimelineEntry('patient-A', 'note', 'یادداشت', 'test')
    expect((await api.fetchTimeline('patient-A')).length).toBeGreaterThan(0)
    expect((await api.fetchActivityFeed()).every((row) => row.clinic_id === 'clinic-A')).toBe(true)
    expect((await api.fetchDoctorsForFilter()).map((row) => row.id)).toContain(doctor.id)
  })

  it('creates a plan with linked installments and a full-amount guarantee while preserving cancellation history', async () => {
    const plan = await api.createPaymentPlan(
      { patient_id: 'patient-A', total_amount: 300, status: 'active' } as any,
      [
        { amount: 100, due_date: '2026-11-01' },
        { amount: 200, due_date: '2026-12-01' },
      ] as any,
      { patient_id: 'patient-A', cheque_number: '123', due_date: '2026-12-01' } as any
    )
    const installments = await api.fetchAllInstallments()
    expect(installments).toHaveLength(2)
    expect(installments.map((row) => row.payment_plan_id)).toEqual([plan.id, plan.id])
    expect((await api.fetchCheques('patient-A'))[0]).toMatchObject({
      purpose: 'guarantee',
      amount: 300,
      payment_plan_id: plan.id,
    })
    await api.updateInstallment(installments[0].id, { status: 'paid' } as any)
    expect((await api.fetchPaymentPlans('patient-A'))[0].installments).toHaveLength(2)
    await api.updatePaymentPlan(plan.id, { notes: 'reviewed' } as any)
    await api.cancelPaymentPlan(plan.id)
    expect(await db.payment_plans.get(plan.id)).toMatchObject({ status: 'cancelled' })
    expect(await db.installments.count()).toBe(2)
  })

  it('consumes inventory only on treatment completion and records implant stock reversal', async () => {
    const item = await api.createInventoryItem({ name: 'مواد', quantity: 10 } as any)
    const treatment = await api.createTreatment({
      patient_id: 'patient-A',
      status: 'planned',
      materials_used: [{ item_id: item.id, quantity: 3 }],
    } as any)
    await api.updateTreatment(treatment.id, { status: 'completed' } as any)
    await api.updateTreatment(treatment.id, { notes: 'reopened to check' } as any)
    expect((await db.inventory_items.get(item.id))?.quantity).toBe(7)
    const implant = await api.createImplantCase({ patient_id: 'patient-A', tooth_number: 11 } as any)
    const component = await api.createImplantComponent({
      implant_case_id: implant.id,
      inventory_item_id: item.id,
      is_active: true,
    } as any)
    expect((await api.fetchImplantCase(implant.id))?.components.map((row) => row.id)).toContain(component.id)
    expect((await db.inventory_items.get(item.id))?.quantity).toBe(6)
    await api.updateImplantComponent(component.id, { notes: 'mistaken component' } as any)
    await api.deactivateImplantComponent(component.id)
    expect((await db.inventory_items.get(item.id))?.quantity).toBe(7)
    const cost = await api.createImplantCostItem({ implant_case_id: implant.id, kind: 'component', amount: 100 } as any)
    await api.updateImplantCostItem(cost.id, { amount: 125 } as any)
    expect((await api.fetchImplantCostItems(implant.id))[0]).toMatchObject({ amount: 125 })
    await api.deactivateImplantCostItem(cost.id)
    expect(await db.implant_cost_items.get(cost.id)).toMatchObject({ is_active: false })
  })

  it('preserves examination and tooth history and filters patient-specific clinical tools', async () => {
    const tooth = await api.createToothRecord({ patient_id: 'patient-A', tooth_number: 11, condition: 'caries' } as any)
    await api.updateToothRecord(tooth.id, { condition: 'filled' } as any)
    await api.resetToothRecord(tooth.id)
    expect((await api.fetchToothRecords('patient-A'))[0]).toMatchObject({ condition: 'healthy', is_missing: false })
    for (const [create, fetch] of [
      [api.createSmileDesignCase, api.fetchSmileDesignCases],
      [api.createPerioPlasticCase, api.fetchPerioPlasticCases],
      [api.createTScanRecording, api.fetchTScanRecordings],
    ] as const) {
      const row = await create({
        patient_id: 'patient-A',
        exam_date: '2026-10-30',
        recording_date: '2026-10-30',
      } as any)
      expect((await fetch('patient-A')).map((item) => item.id)).toContain(row.id)
      expect(await fetch('patient-B')).toEqual([])
    }
    const policy = await api.createPatientPolicy({ patient_id: 'patient-A', policy_number: '123' } as any)
    await api.updatePatientPolicy(policy.id, { policy_number: '124' } as any)
    expect((await api.fetchPatientPolicies('patient-A'))[0]).toMatchObject({ policy_number: '124' })
    await api.archivePatientPolicy(policy.id)
    expect(await db.patient_policies.get(policy.id)).toMatchObject({ is_active: false })
  })

  it('allows one cash session and records the actual counted discrepancy on close', async () => {
    const session = await api.openCashRegisterSession(100)
    await expect(api.openCashRegisterSession(100)).rejects.toThrow()
    expect((await api.getOpenCashRegisterSession())?.id).toBe(session.id)
    await api.closeCashRegisterSession(session.id, 350, 325, 'counted')
    expect(await api.getOpenCashRegisterSession()).toBeNull()
    expect((await api.fetchCashRegisterSessions())[0]).toMatchObject({ status: 'closed', discrepancy: -25 })
    expect((await api.fetchDashboardStats()).patientCount).toBe(1)
  })
})
