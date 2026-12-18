import { beforeEach, describe, expect, it } from 'vitest'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { db } from '../lib/db'
import { setActivePrincipal } from '../lib/supabase'
import {
  createPatient,
  updatePatient,
  createLabOrder,
  cancelLabOrder,
  createImplantCase,
  cancelImplantCase,
  fetchDashboardStats,
} from '../lib/api'
import { currentDoctorWorkMonth } from '../lib/doctorWorkPeriod'
import * as workPeriod from '../lib/doctorWorkPeriod'

const CLINIC = 'clinic-phase5-final-test'

async function resetDb() {
  for (const table of db.tables) {
    await table.clear()
  }
  setActivePrincipal({ id: 'owner-p5', clinic_id: CLINIC, role: 'owner' })
}

describe('Phase 5 RED/GREEN — Jalali Reports, DoctorShares Period, Dashboard Stats, Battery & Permissions', () => {
  beforeEach(async () => {
    await resetDb()
  })

  it('MD-TST-G05-CAT46-0015: previousDoctorWorkMonth computes contiguous previous Jalali month (no Gregorian gap)', () => {
    const prevFn = (workPeriod as unknown as { previousDoctorWorkMonth?: (d?: string) => { start: string; end: string } })
      .previousDoctorWorkMonth
    expect(typeof prevFn).toBe('function')
    const curr = currentDoctorWorkMonth('2026-12-12') // Azar 1405: 2026-11-22 .. 2026-12-21
    const prev = prevFn!('2026-12-12') // Aban 1405: 2026-10-23 .. 2026-11-21
    expect(curr.start).toBe('2026-11-22')
    expect(prev.start).toBe('2026-10-23')
    expect(prev.end).toBe('2026-11-21')

    const dsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/DoctorShares.tsx'), 'utf8')
    expect(dsSrc).toContain('previousDoctorWorkMonth')
  })

  it('MD-TST-G05-CAT33-0002: Billing revenueChartData & Reports use true Jalali month boundaries (not Gregorian getMonth)', () => {
    const billingSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Billing.tsx'), 'utf8')
    const reportsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Reports.tsx'), 'utf8')
    expect(billingSrc).not.toContain('persianMonthNames[d.getMonth()]')
    expect(reportsSrc).not.toContain("if (period === 'this_month') {\n        return d.getMonth() === now.getMonth()")
  })

  it('MD-TST-G05-CAT37-0001: fetchDashboardStats uses clinicLocalDate and excludes archived patients/implants & cancelled lab orders; clinicDate avoids 1s interval; vercel allows microphone=(self)', async () => {
    const p1 = await createPatient({
      clinic_id: CLINIC,
      first_name: 'فعال',
      last_name: 'یک',
      phone: '09120000001',
      file_number: 'P5-1',
    })
    const p2 = await createPatient({
      clinic_id: CLINIC,
      first_name: 'بایگانی',
      last_name: 'دو',
      phone: '09120000002',
      file_number: 'P5-2',
    })
    await updatePatient(p2.id, { is_active: false })

    const lo = await createLabOrder({
      clinic_id: CLINIC,
      patient_id: p1.id,
      doctor_id: null,
      treatment_id: null,
      lab_id: null,
      work_type: 'روکش',
      tooth_number: '11',
      shade: 'A1',
      cost: 1_000_000,
      status: 'sent',
      sent_date: '2026-12-12',
      due_date: '2026-12-20',
      notes: null,
    } as never)
    await cancelLabOrder(lo.id)

    const ic = await createImplantCase({
      clinic_id: CLINIC,
      patient_id: p1.id,
      doctor_id: null,
      tooth_number: '36',
      brand: 'Osstem',
      model: null,
      diameter: null,
      length: null,
      surgery_date: '2026-12-12',
      total_cost: 10_000_000,
      paid_amount: 0,
      warranty_years: 5,
      notes: null,
      stage: 'planned',
    })
    await cancelImplantCase(ic.id)

    const stats = await fetchDashboardStats()
    expect(stats.patientCount).toBe(1)
    expect(stats.activeLabOrders).toBe(0)
    expect(stats.implantCount).toBe(0)

    const clinicDateSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/clinicDate.ts'), 'utf8')
    expect(clinicDateSrc).not.toContain('setInterval(tick, 1000)')

    const vercelJson = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')
    expect(vercelJson).toContain('microphone=(self)')

    // CSP hash parity: every inline <script> in index.html must match vercel.json CSP script-src
    const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8')
    const inlineMatches = [...indexHtml.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    expect(inlineMatches.length).toBeGreaterThan(0)
    for (const m of inlineMatches) {
      const hash = crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')
      expect(vercelJson).toContain(`'sha256-${hash}'`)
    }
  })
})
