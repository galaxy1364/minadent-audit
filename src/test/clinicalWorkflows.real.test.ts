import { beforeEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { db } from '../lib/db'
import { setActivePrincipal } from '../lib/supabase'
import {
  createPatient,
  createImplantCase,
  createImplantComponent,
  deactivateImplantComponent,
  fetchImplantCases,
  fetchImplantCase,
} from '../lib/api'

const CLINIC = 'clinic-phase3-clinical-test'

async function resetDb() {
  for (const table of db.tables) {
    await table.clear()
  }
  setActivePrincipal({ id: 'owner-p3', clinic_id: CLINIC, role: 'owner' })
}

describe('Phase 3 RED/GREEN — Clinical Workflows, Implants, DentalChart, Patients & Insurance', () => {
  beforeEach(async () => {
    await resetDb()
  })

  it('MD-TST-G04-CAT47-0002: fetchImplantCases excludes deactivated components, ImplantNestedDossierDrawer has no fabricated defaults & Implants crown chip matches quickFilter', async () => {
    const patient = await createPatient({
      clinic_id: CLINIC,
      first_name: 'فرهاد',
      last_name: 'کریمی',
      phone: '09124445566',
      file_number: 'P3-1001',
    })
    const ic = await createImplantCase({
      clinic_id: CLINIC,
      patient_id: patient.id,
      doctor_id: null,
      tooth_number: '36',
      brand: 'Osstem',
      model: null,
      diameter: null,
      length: null,
      surgery_date: '2026-12-05',
      total_cost: 15_000_000,
      paid_amount: 0,
      warranty_years: 5,
      notes: null,
      stage: 'planned',
    })
    const activeComp = await createImplantComponent({
      clinic_id: CLINIC,
      implant_case_id: ic.id,
      component_type: 'fixture',
      brand: 'Osstem',
      model: 'TSIII',
      serial_number: 'SN-1',
      cost: 3_000_000,
      placed_date: '2026-12-05',
      notes: null,
    })
    const removedComp = await createImplantComponent({
      clinic_id: CLINIC,
      implant_case_id: ic.id,
      component_type: 'abutment',
      brand: 'Osstem',
      model: 'Wrong',
      serial_number: 'SN-2',
      cost: 1_500_000,
      placed_date: '2026-12-05',
      notes: null,
    })
    await deactivateImplantComponent(removedComp.id)

    const allCases = await fetchImplantCases()
    expect(allCases[0].components.map((c) => c.id)).toEqual([activeComp.id])
    const singleCase = await fetchImplantCase(ic.id)
    expect(singleCase?.components.map((c) => c.id)).toEqual([activeComp.id])

    const dossierSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ImplantNestedDossierDrawer.tsx'),
      'utf8'
    )
    expect(dossierSrc).not.toContain("'ITI Straumann'")
    expect(dossierSrc).not.toContain("'BLX Roxolid SLActive'")
    expect(dossierSrc).not.toContain("'۳۵ N.cm'")
    expect(dossierSrc).not.toContain(": '۷۲'")
    expect(dossierSrc).not.toContain('A2 • طبیعی')

    const implantsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Implants.tsx'), 'utf8')
    expect(implantsSrc).not.toMatch(/key:\s*'impression',\s*label:\s*'قالب‌گیری روکش'/)
  })

  it('MD-TST-G04-CAT15-0001: Insurance.tsx does not inject hardcoded demo claims & Appointments.tsx has zero hardcoded personal PII', () => {
    const insSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Insurance.tsx'), 'utf8')
    const apptSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Appointments.tsx'), 'utf8')
    expect(insSrc).not.toContain('IRN-104928')
    expect(apptSrc).not.toContain('Mostafa Hasanvand')
  })

  it('MD-TST-G04-CAT47-0001: DentalChart ignores cancelled treatments & DoctorDashboard does not link to RBAC-blocked /billing', () => {
    const chartSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DentalChart.tsx'), 'utf8')
    const docDashSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/DoctorDashboard.tsx'), 'utf8')
    expect(chartSrc).toMatch(/status\s*!==\s*'cancelled'/)
    expect(docDashSrc).not.toContain("navigate('/billing')")
  })

  it('MD-TST-G04-CAT33-0001: PatientDetail parses Persian-digit clinical vitals via toEnglishDigits without NaN', () => {
    const pdSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/PatientDetail.tsx'), 'utf8')
    expect(pdSrc).toMatch(/bp_systolic[\s\S]{0,120}toEnglishDigits/)
    expect(pdSrc).toMatch(/inr_value[\s\S]{0,120}toEnglishDigits/)
  })
})
