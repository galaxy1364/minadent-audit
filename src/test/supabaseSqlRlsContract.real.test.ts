import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { evaluateRlsPolicy } from '../lib/supabaseRlsValidator'

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'supabase/migrations')
const RLS_SQL_PATH = path.join(MIGRATIONS_DIR, '202612130001_clinic_rls_policies.sql')
const RPC_SQL_PATH = path.join(MIGRATIONS_DIR, '202612130002_atomic_financial_rpcs.sql')

describe('MD-TST-SQL-RLS-0001: Supabase Postgres RLS & Atomic Financial RPC SQL Contracts', () => {
  it('enforces ENABLE + FORCE ROW LEVEL SECURITY across all 18 core clinic tables and immutable audit_log trigger', () => {
    expect(fs.existsSync(RLS_SQL_PATH)).toBe(true)
    const sql = fs.readFileSync(RLS_SQL_PATH, 'utf8')
    expect(sql.length).toBeGreaterThan(500)

    const requiredTables = [
      'patients',
      'doctors',
      'units',
      'appointments',
      'encounters',
      'treatments',
      'payments',
      'cheques',
      'payment_plans',
      'installments',
      'implant_cases',
      'implant_cost_items',
      'lab_orders',
      'manual_reminders',
      'expenses',
      'staff',
      'cash_register_sessions',
      'audit_log',
    ]
    for (const tbl of requiredTables) {
      expect(sql).toContain(`'${tbl}'`)
    }

    expect(sql).toContain('ENABLE ROW LEVEL SECURITY')
    expect(sql).toContain('FORCE ROW LEVEL SECURITY')
    expect(sql).toContain('SET search_path = public')
    expect(sql).toContain('BEFORE UPDATE OR DELETE ON public.audit_log')
    expect(sql).toContain('prevent_audit_log_mutation')
  })

  it('defines all 3 atomic financial RPCs with FOR UPDATE locking, search_path hardening, and transition guards', () => {
    expect(fs.existsSync(RPC_SQL_PATH)).toBe(true)
    const sql = fs.readFileSync(RPC_SQL_PATH, 'utf8')
    expect(sql.length).toBeGreaterThan(500)

    for (const fnName of [
      'public.record_payment_atomic',
      'public.update_cheque_status_atomic',
      'public.record_bulk_treatments_atomic',
    ]) {
      expect(sql).toContain(fnName)
    }

    expect(sql).toContain('SECURITY DEFINER')
    expect(sql).toContain('SET search_path = public')
    expect(sql).toContain('FOR UPDATE')
    expect(sql).toContain('p_amount <= 0')
    expect(sql).toContain("v_prev_status = 'cancelled' AND p_next_status = 'cleared'")
    expect(sql).toContain('v_discount > v_total')
  })

  it('keeps client RLS validator aligned with SQL tenant, role, and audit immutability rules', () => {
    const rlsSql = fs.readFileSync(RLS_SQL_PATH, 'utf8')

    // Secretary must be denied clinic financial ledgers in validator just as expenses are gated in SQL
    const secExpense = evaluateRlsPolicy(
      { userId: 'u-sec', role: 'secretary', clinicId: 'c1' },
      { table: 'clinic_financial_ledgers', action: 'SELECT', targetClinicId: 'c1' }
    )
    expect(secExpense.allowed).toBe(false)
    expect(secExpense.statusCode).toBe(403)
    expect(rlsSql).toContain("public.current_clinic_role() IN ('owner', 'admin', 'manager', 'accountant')")

    // Audit log DELETE denied in both validator and Postgres BEFORE UPDATE OR DELETE trigger
    const auditDel = evaluateRlsPolicy(
      { userId: 'u-admin', role: 'admin', clinicId: 'c1' },
      { table: 'audit_logs', action: 'DELETE', targetClinicId: 'c1' }
    )
    expect(auditDel.allowed).toBe(false)
    expect(auditDel.statusCode).toBe(403)
  })
})
