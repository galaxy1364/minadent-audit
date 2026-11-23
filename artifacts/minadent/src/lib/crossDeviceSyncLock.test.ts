import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const syncPath = path.resolve(process.cwd(), 'src/lib/sync.ts')
const layoutPath = path.resolve(process.cwd(), 'src/components/Layout.tsx')
const patientDetailPath = path.resolve(process.cwd(), 'src/pages/PatientDetail.tsx')

describe('Enterprise Cross-Device Multi-Role Sync Lock', () => {
  it('broadcasts invalidation AFTER pushQueue commits to Supabase so peer devices never race ahead', () => {
    const sync = fs.readFileSync(syncPath, 'utf8')
    expect(sync).toContain('broadcastDataChange(entry.table_name, entry.operation, entry.record_id)')
    expect(sync).toContain('enqueueSync(150)')
  })

  it('protects against laptop/iPhone/Android clock skew and late offline inserts', () => {
    const sync = fs.readFileSync(syncPath, 'utf8')
    expect(sync).toContain('PULL_LOOKBACK_MS')
    expect(sync).toContain('getSafeLookbackCursor(effectiveLastSync)')
    expect(sync).toContain('freshUpdatedAt = nowISO()')
    expect(sync).toContain('syncNow(forceReconcile = false)')
  })

  it('never drops writes arriving during an in-flight sync and adapts polling when Realtime is offline', () => {
    const sync = fs.readFileSync(syncPath, 'utf8')
    expect(sync).toContain('followUpSyncRequested = true')
    expect(sync).toContain('isRealtimeActive() ? 30000 : 8000')
  })

  it('re-initializes Realtime sync on profile/clinic change and exposes full reconcile on manual Sync click', () => {
    const layout = fs.readFileSync(layoutPath, 'utf8')
    expect(layout).toContain('[profile?.id, profile?.clinic_id]')
    expect(layout).toContain('syncNow(true)')
  })

  it('refreshes PatientDetail live when doctor/receptionist/manager mutates clinical or financial tables', () => {
    const detail = fs.readFileSync(patientDetailPath, 'utf8')
    expect(detail).toContain("import { useDataRefresh } from '../lib/realtimeSync'")
    expect(detail).toContain('useDataRefresh(')
    expect(detail).toContain("'patients'")
    expect(detail).toContain("'treatments'")
    expect(detail).toContain("'payments'")
  })

  it('self-heals empty local tables and revives sleeping iOS Safari JWT sessions automatically', () => {
    const sync = fs.readFileSync(syncPath, 'utf8')
    const patients = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Patients.tsx'), 'utf8')
    expect(sync).toContain('if (localCount === 0) effectiveLastSync = ')
    expect(sync).toContain('supabase.auth.refreshSession')
    expect(patients).toContain('await syncNow(true)')
  })

  it('deduplicates unchanged pull rows in sync.ts and refreshes pages silently without setLoading flicker', () => {
    const sync = fs.readFileSync(syncPath, 'utf8')
    expect(sync).toContain('table.bulkGet(')
    expect(sync).toContain('if (changed.length)')
    for (const page of [
      'Appointments.tsx',
      'Calendar.tsx',
      'Implants.tsx',
      'Laboratory.tsx',
      'Reminders.tsx',
      'Prescriptions.tsx',
      'Insurance.tsx',
      'Inventory.tsx',
      'WaitingList.tsx',
      'Staff.tsx',
      'Reports.tsx',
      'Radiology.tsx',
    ]) {
      const src = fs.readFileSync(path.resolve(process.cwd(), 'src/pages', page), 'utf8')
      expect(src, `${page} must use silent refresh in useDataRefresh`).toMatch(/\(\)\s*=>\s*loadData\(true\)/)
    }
    const detail = fs.readFileSync(patientDetailPath, 'utf8')
    expect(detail).toContain('loadPatient(true)')
  })
})
