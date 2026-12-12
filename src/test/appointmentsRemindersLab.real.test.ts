import { beforeEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { db } from '../lib/db'
import { setActivePrincipal } from '../lib/supabase'
import { createPatient, createWaitingEntry, fetchWaitingList } from '../lib/api'

const CLINIC = 'clinic-phase3-sched-rem-lab'

async function resetDb() {
  for (const table of db.tables) {
    await table.clear()
  }
  setActivePrincipal({ id: 'owner-p3', clinic_id: CLINIC, role: 'owner' })
}

describe('Phase 3 RED/GREEN — Appointments, Calendar, WaitingList, Reminders & Lab', () => {
  beforeEach(async () => {
    await resetDb()
  })

  it('MD-TST-G04-CAT09-0001: PersianCalendar highlights Friday (index 6) & merges highlightDates; fetchWaitingList sorts priority numerically', async () => {
    const calSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PersianCalendar.tsx'), 'utf8')
    // Friday is index 6 (جمعه), NOT index 5 (پنجشنبه)
    expect(calSrc).not.toContain("i === 5 ? 'text-error-500'")
    expect(calSrc).toContain("i === 6 ? 'text-error-500'")
    expect(calSrc).not.toContain('highlightDates: _highlightDates')

    const p1 = await createPatient({
      clinic_id: CLINIC,
      first_name: 'بیمار',
      last_name: 'یک',
      phone: '09121000001',
      file_number: 'P3-W1',
    })
    await createWaitingEntry({
      clinic_id: CLINIC,
      patient_id: p1.id,
      doctor_id: null,
      preferred_date: '2026-12-12',
      priority: 2,
      status: 'waiting',
      notes: 'priority-2',
    } as never)
    await createWaitingEntry({
      clinic_id: CLINIC,
      patient_id: p1.id,
      doctor_id: null,
      preferred_date: '2026-12-12',
      priority: 10,
      status: 'waiting',
      notes: 'priority-10',
    } as never)
    await createWaitingEntry({
      clinic_id: CLINIC,
      patient_id: p1.id,
      doctor_id: null,
      preferred_date: '2026-12-12',
      priority: 1,
      status: 'waiting',
      notes: 'priority-1',
    } as never)

    const list = await fetchWaitingList()
    const priorities = list.map((w) => Number(w.priority))
    // Must be sorted numerically descending (10, 2, 1) or ascending (1, 2, 10) — never lexicographically ('10', '2', '1' vs '1', '10', '2')
    const isNumAsc = priorities.every((v, idx) => idx === 0 || priorities[idx - 1] <= v)
    const isNumDesc = priorities.every((v, idx) => idx === 0 || priorities[idx - 1] >= v)
    expect(isNumAsc || isNumDesc).toBe(true)
  })

  it('MD-TST-G04-CAT15-0004: Reminders includes timingFilter in useMemo deps, has zero /lab-orders or /implant-workflow 404 routes & notifications uses clinicLocalDate', () => {
    const remSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Reminders.tsx'), 'utf8')
    const notifSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/notifications.ts'), 'utf8')
    expect(remSrc).not.toContain("'/lab-orders'")
    expect(remSrc).not.toContain("'/implant-workflow'")
    expect(remSrc).toMatch(/\[items,\s*filter,\s*timingFilter,\s*searchQuery,\s*patientMap\]/)
    expect(notifSrc).not.toContain('toISOString().slice(0, 10)')
    expect(notifSrc).toContain('clinicLocalDate')
  })

  it('MD-TST-G04-CAT15-0002 & 0003: WaitingRoomDisplay avoids double doctor title & Laboratory preserves encounter_id on edit', () => {
    const wrSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/WaitingRoomDisplay.tsx'), 'utf8')
    const labSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Laboratory.tsx'), 'utf8')
    expect(wrSrc).toContain('formatDoctorTitle')
    expect(wrSrc).not.toMatch(/`دکتر \$\{[^}]*doctor[^}]*\}`/)
    expect(labSrc).not.toMatch(/encounter_id:\s*null,[\s\S]{0,120}editingOrder/)
  })
})
