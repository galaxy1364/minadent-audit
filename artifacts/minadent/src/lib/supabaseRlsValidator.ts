/**
 * supabaseRlsValidator.ts — Supabase Row-Level Security (RLS) Policy Penetration Testing & Validator
 *
 * Simulates server-side RLS enforcement according to HIPAA & clinic security matrices:
 * 1. Secretary / Receptionist cannot read sensitive financial ledgers, clinic profit-loss, or doctor payrolls.
 * 2. Doctors cannot inspect other doctors' commission payroll or global clinic ledger.
 * 3. Cross-tenant queries (mismatched clinic_id) are strictly denied for all roles.
 * 4. Audit log modifications or deletions are permanently forbidden (append-only).
 */

export type ClinicRole = 'admin' | 'doctor' | 'secretary' | 'anonymous'

export interface RlsUserContext {
  userId: string
  role: ClinicRole
  clinicId: string
  doctorId?: string
}

export interface RlsAccessRequest {
  table:
    | 'clinic_financial_ledgers'
    | 'doctor_commission_payroll'
    | 'clinic_profit_loss'
    | 'patients'
    | 'treatments'
    | 'audit_logs'
  action: 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE'
  targetClinicId: string
  targetDoctorId?: string
  recordId?: string
}

export interface RlsPolicyDecision {
  allowed: boolean
  statusCode: 200 | 401 | 403
  policyName: string
  reason?: string
}

/**
 * Evaluates Supabase RLS policies for a given database request.
 */
export function evaluateRlsPolicy(
  ctx: RlsUserContext,
  req: RlsAccessRequest
): RlsPolicyDecision {
  // 1. Anonymous access is strictly rejected
  if (ctx.role === 'anonymous' || !ctx.userId) {
    return {
      allowed: false,
      statusCode: 401,
      policyName: 'anon_access_denied',
      reason: 'عدم احراز هویت: توکن نامعتبر یا کاربر ناشناس.',
    }
  }

  // 2. Cross-tenant isolation hard-stop
  if (ctx.clinicId !== req.targetClinicId) {
    return {
      allowed: false,
      statusCode: 403,
      policyName: 'tenant_isolation_policy',
      reason: 'مسدودسازی دسترسی بین‌کلینیکی (Cross-Tenant): شناسه کلینیک کاربر با منبع هدف مطابقت ندارد.',
    }
  }

  // 3. Audit Logs are strictly append-only (No UPDATE or DELETE)
  if (req.table === 'audit_logs') {
    if (req.action === 'UPDATE' || req.action === 'DELETE') {
      return {
        allowed: false,
        statusCode: 403,
        policyName: 'audit_log_immutable_policy',
        reason: 'سیاست امنیتی لاگ‌ها: رکوردهای ممیزی بالینی تغییرناپذیر و غیرقابل حذف هستند.',
      }
    }
    return {
      allowed: true,
      statusCode: 200,
      policyName: 'audit_log_access_policy',
    }
  }

  // 4. Financial ledgers and profit-loss protection
  if (req.table === 'clinic_financial_ledgers' || req.table === 'clinic_profit_loss') {
    if (ctx.role === 'secretary') {
      return {
        allowed: false,
        statusCode: 403,
        policyName: 'protect_clinic_financials_from_secretary',
        reason: 'عدم دسترسی منشی به گزارش‌های سود و زیان و تراز مالی کلینیک طبق سیاست RLS.',
      }
    }
    if (ctx.role === 'doctor') {
      return {
        allowed: false,
        statusCode: 403,
        policyName: 'protect_clinic_financials_from_doctor',
        reason: 'عدم دسترسی پزشک به سود و زیان کلی کلینیک طبق سیاست RLS.',
      }
    }
    return {
      allowed: true,
      statusCode: 200,
      policyName: 'admin_financial_access_policy',
    }
  }

  // 5. Doctor payroll & commission privacy
  if (req.table === 'doctor_commission_payroll') {
    if (ctx.role === 'secretary') {
      return {
        allowed: false,
        statusCode: 403,
        policyName: 'protect_payroll_from_secretary',
        reason: 'عدم دسترسی منشی به مبالغ کمیسیون و حقوق پزشکان طبق سیاست RLS.',
      }
    }
    if (ctx.role === 'doctor') {
      if (req.targetDoctorId && req.targetDoctorId !== ctx.doctorId) {
        return {
          allowed: false,
          statusCode: 403,
          policyName: 'doctor_own_payroll_only',
          reason: 'پزشک تنها مجاز به مشاهده کارکرد و درصد کمیسیون خود است.',
        }
      }
    }
    return {
      allowed: true,
      statusCode: 200,
      policyName: 'doctor_payroll_authorized',
    }
  }

  // 6. Clinical records (patients & treatments)
  if (req.table === 'patients' || req.table === 'treatments') {
    return {
      allowed: true,
      statusCode: 200,
      policyName: 'clinical_care_access_policy',
    }
  }

  return {
    allowed: true,
    statusCode: 200,
    policyName: 'default_allow_policy',
  }
}
