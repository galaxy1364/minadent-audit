import { describe, it, expect } from 'vitest'
import { clearAuditLog } from '../lib/auditLog'
import {
  ROLES,
  canHardDeleteRecord,
  canArchiveRecord,
  canEditAnyFinancialOrDuplicateRecord,
  type Role,
} from '../lib/permissions'
import { classifyStorageUsage, checkBrowserStorageHealth } from '../lib/storageHealth'

describe('Phase 28 — Zero Hard Delete Lock, Manager-Only Full Edit RBAC & Storage Quota Health', () => {
  it('blocks clearAuditLog() permanently so local audit records can never be wiped', async () => {
    await expect(clearAuditLog()).rejects.toThrow('غیرقابل حذف')
  })

  it('enforces zero hard delete for all roles and restricts archive / duplicate / price edits strictly to owner & manager', () => {
    expect(canHardDeleteRecord()).toBe(false)
    for (const role of Object.keys(ROLES) as Role[]) {
      const isManager = role === 'owner' || role === 'manager'
      expect(canArchiveRecord(role)).toBe(isManager)
      expect(canEditAnyFinancialOrDuplicateRecord(role)).toBe(isManager)
    }
    expect(canEditAnyFinancialOrDuplicateRecord(null)).toBe(false)
    expect(canEditAnyFinancialOrDuplicateRecord(undefined)).toBe(false)
  })

  it('classifies browser storage usage accurately across ok, warning, critical, and unknown states', async () => {
    expect(classifyStorageUsage(100, 1000).status).toBe('ok')
    expect(classifyStorageUsage(750, 1000).status).toBe('warning')
    expect(classifyStorageUsage(920, 1000).status).toBe('critical')
    expect(classifyStorageUsage(0, 0).status).toBe('unknown')
    const report = await checkBrowserStorageHealth()
    expect(['ok', 'warning', 'critical', 'unknown']).toContain(report.status)
  })
})
