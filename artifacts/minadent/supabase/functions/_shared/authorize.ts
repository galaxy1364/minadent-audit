import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export class DispatchError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

/** A service credential is accepted only for explicit internal clinic dispatch. */
export async function authorizeDispatch(req: Request, module: string, requestedClinic?: unknown) {
  const authorization = req.headers.get('Authorization') || '';
  const token = authorization.match(/^Bearer (.+)$/i)?.[1];
  if (!token) throw new DispatchError(401, 'ورود به حساب لازم است');
  const url = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const admin = createClient(url, serviceKey);
  if (serviceKey && token === serviceKey) {
    if (typeof requestedClinic !== 'string' || !requestedClinic.trim()) throw new DispatchError(400, 'شناسه کلینیک برای ارسال داخلی الزامی است');
    return { admin, clinicId: requestedClinic, actorId: 'internal-service' };
  }
  const client = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') || '', {
    global: { headers: { Authorization: authorization } },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new DispatchError(401, 'نشست معتبر نیست');
  const { data: staff, error: profileError } = await admin.from('users')
    .select('id, clinic_id, role, is_active').eq('id', data.user.id).maybeSingle();
  if (profileError || !staff || staff.is_active !== true || !staff.clinic_id) throw new DispatchError(403, 'حساب فعال کلینیک لازم است');
  const { data: allowed, error: permissionError } = await client.rpc('has_module_permission', { p_module: module });
  if (permissionError || allowed !== true) throw new DispatchError(403, 'مجوز ارسال پیام ندارید');
  if (requestedClinic && requestedClinic !== staff.clinic_id) throw new DispatchError(403, 'کلینیک درخواست با حساب مطابقت ندارد');
  return { admin, clinicId: staff.clinic_id as string, actorId: data.user.id };
}

export function normalizeDispatchPhone(value: unknown): string {
  if (typeof value !== 'string') throw new DispatchError(400, 'شماره موبایل نامعتبر است');
  const digits = value.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/\s|-/g, '');
  const national = digits.replace(/^(?:\+98|0098)/, '0');
  if (!/^09\d{9}$/.test(national)) throw new DispatchError(400, 'شماره موبایل نامعتبر است');
  return national;
}

export async function claimSmsDispatch(admin: ReturnType<typeof createClient>, clinicId: string, phone: string, actorId: string) {
  const { data, error } = await admin.rpc('claim_sms_dispatch', { p_clinic_id: clinicId, p_recipient: phone, p_actor_id: actorId });
  // A missing/unavailable limiter must not silently turn dispatch into an open relay.
  if (error) throw new DispatchError(503, 'کنترل ارسال پیام در دسترس نیست؛ دوباره تلاش کنید');
  if (data !== true) throw new DispatchError(429, 'سقف ارسال پیام تکمیل شده است؛ کمی بعد تلاش کنید');
}
