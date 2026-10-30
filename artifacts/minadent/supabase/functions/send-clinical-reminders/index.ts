/**
 * send-clinical-reminders — Edge Function
 *
 * Server-side counterpart to ClinicalAlarmCenter/Reminders.tsx for the
 * three categories that used to have NO server-side trigger at all: lab
 * pickups, implant follow-up stages, and manual clinical alarms. Appointment
 * SMS stays in send-daily-reminders; this function is meant to run hourly
 * via pg_cron (see migration 046_reminder_scheduling.sql).
 *
 * Idempotency: each source row tracks reminder_sent_at (+ reminder_stage for
 * implants, since "next action due" changes as a case progresses). A row is
 * only messaged again if its due condition re-triggers after being resolved,
 * or — for implants — after the stage actually changes.
 *
 * Every attempt (sent or failed) is written to sms_logs so staff can see
 * real delivery status instead of assuming a reminder went out.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { sendPushToClinic } from '../_shared/webPush.ts';
import { claimSmsDispatch, normalizeDispatchPhone } from '../_shared/authorize.ts';

const CLINIC_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface SMSProvider {
  send(to: string, message: string): Promise<{ success: boolean; id?: string; error?: string }>;
}

class KavenegarProvider implements SMSProvider {
  private apiKey = Deno.env.get('KAVENEGAR_API_KEY') || '';
  private sender  = Deno.env.get('KAVENEGAR_SENDER') || '';

  async send(to: string, message: string) {
    if (!this.apiKey) return { success: false, error: 'KAVENEGAR_API_KEY not set' };
    const clean   = to.replace(/\D/g, '');
    const number  = clean.startsWith('0') ? clean : `0${clean}`;
    const url     = `https://api.kavenegar.com/v1/${this.apiKey}/sms/send.json`;
    const params  = new URLSearchParams({ receptor: number, message, sender: this.sender });
    try {
      const res  = await fetch(`${url}?${params}`);
      const data = await res.json();
      return data.return?.status === 200
        ? { success: true, id: String(data.entries?.[0]?.messageid ?? '') }
        : { success: false, error: data.return?.message ?? 'Unknown error' };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}

class MagfaProvider implements SMSProvider {
  private username = Deno.env.get('MAGFA_USERNAME') || '';
  private password = Deno.env.get('MAGFA_PASSWORD') || '';
  private sender   = Deno.env.get('MAGFA_SENDER') || '';

  async send(to: string, message: string) {
    if (!this.username) return { success: false, error: 'MAGFA credentials not set' };
    const clean = to.replace(/\D/g, '');
    const auth  = btoa(`${this.username}:${this.password}`);
    try {
      const res  = await fetch('https://sms.magfa.com/api/v2/send', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: [clean], message, sender: this.sender }),
      });
      const data = await res.json();
      return data.status === 0
        ? { success: true, id: String(data.id ?? '') }
        : { success: false, error: data.error ?? 'Unknown error' };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  }
}

function getProvider(): SMSProvider {
  const p = (Deno.env.get('SMS_PROVIDER') || 'kavenegar').toLowerCase();
  return p === 'magfa' ? new MagfaProvider() : new KavenegarProvider();
}

function isoToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });

  // Deployed with --no-verify-jwt so pg_cron (which has no JWT) can call
  // it, which means anyone who finds the URL could otherwise invoke it too.
  // Require the service-role key explicitly instead — the same credential
  // trigger_reminder_function() sends — so this can't be triggered by an
  // arbitrary caller to spam every patient with reminder SMS on demand.
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!serviceKey || authHeader !== `Bearer ${serviceKey}`) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    serviceKey,
  );

  const provider = getProvider();
  const today = isoToday();

  // Clinic-configurable lead time — the same value the "آستانه‌ی هشدار
  // فوری" control in Reminders.tsx writes to clinic_settings, so changing
  // it in the UI genuinely changes when this scheduler fires instead of
  // only changing what's shown on screen.
  let leadDays = 3;
  try {
    const { data: setting } = await supabase
      .from('clinic_settings')
      .select('value')
      .eq('clinic_id', CLINIC_ID)
      .eq('key', 'reminder_lead_days')
      .maybeSingle();
    const v = (setting?.value as any)?.value;
    if (typeof v === 'number' && v > 0) leadDays = v;
  } catch (e) {
    console.error('[send-clinical-reminders] failed to read lead-time setting, using default', e);
  }
  const leadCutoff = addDays(today, leadDays);

  const results = { lab: { sent: 0, failed: 0 }, implant: { sent: 0, failed: 0 }, manual: { sent: 0, failed: 0 } };

  // Every reminder pushed to a device, in addition to whatever SMS did —
  // this is the channel that still reaches staff who opted in to push but
  // whose app or browser tab is fully closed right now. Tracked
  // independent of SMS success (via onPushSent, a separate push_sent_at
  // column — see migration 048): SMS can fail or have no phone on file
  // and still let this item's own row mark "already pushed", so a failed
  // SMS does not make the hourly cron re-push the same alert forever.
  // Returns whether the push actually reached at least one device — the
  // caller only marks a row "pushed" (push_sent_at / push_stage) when this
  // is true, so a clinic with no subscribed staff, or a delivery error,
  // keeps the row eligible for retry on the next hourly run instead of
  // being falsely recorded as delivered.
  async function pushAlert(title: string, body: string): Promise<boolean> {
    try {
      const result = await sendPushToClinic(supabase, CLINIC_ID, { title, body, tag: 'clinical-reminder' });
      return result.sent > 0;
    } catch (e) {
      console.error('[send-clinical-reminders] push send failed (non-fatal):', e);
      return false;
    }
  }

  async function logAndSend(opts: {
    phone: string | null | undefined;
    message: string;
    pushTitle: string;
    onSuccess: () => Promise<void>;
    onPushSent: () => Promise<void>;
    bucket: 'lab' | 'implant' | 'manual';
    /** SMS for this item was already sent on a previous run — don't
     * attempt or log SMS again; this pass is push-only. */
    skipSms?: boolean;
    /** Push for this item was already delivered on a previous run. */
    skipPush?: boolean;
  }) {
    if (!opts.skipPush) {
      const pushed = await pushAlert(opts.pushTitle, opts.message);
      if (pushed) await opts.onPushSent();
    }
    if (opts.skipSms) return;
    if (!opts.phone) {
      results[opts.bucket].failed++;
      await supabase.from('sms_logs').insert({
        id: crypto.randomUUID(),
        clinic_id: CLINIC_ID,
        recipient: '',
        message: opts.message,
        type: 'reminder',
        status: 'failed',
        error: 'no phone number on file',
        sent_at: new Date().toISOString(),
      });
      return;
    }
    let result: { success: boolean; id?: string; error?: string };
    try {
      const phone = normalizeDispatchPhone(opts.phone);
      await claimSmsDispatch(supabase, CLINIC_ID, phone, 'clinical-reminders');
      result = await provider.send(phone, opts.message);
    } catch (error) {
      result = { success: false, error: error instanceof Error ? error.message : 'SMS dispatch denied' };
    }
    await supabase.from('sms_logs').insert({
      id: crypto.randomUUID(),
      clinic_id: CLINIC_ID,
      recipient: opts.phone,
      message: opts.message,
      type: 'reminder',
      status: result.success ? 'sent' : 'failed',
      provider_message_id: result.id ?? null,
      error: result.error ?? null,
      sent_at: new Date().toISOString(),
    });
    if (result.success) {
      results[opts.bucket].sent++;
      await opts.onSuccess();
    } else {
      results[opts.bucket].failed++;
      console.error(`[send-clinical-reminders] ${opts.bucket} SMS failed for ${opts.phone}:`, result.error);
    }
  }

  try {
    // ── Lab pickups: arrived at the clinic with no delivery appointment
    // booked yet, or overdue past their deadline — either way the patient
    // needs to be told, and staff need proof it happened.
    const { data: labOrders, error: labErr } = await supabase
      .from('lab_orders')
      .select('id, deadline, received_at, delivery_appointment_id, status, work_type, reminder_sent_at, push_sent_at, patient:patients ( first_name, last_name, phone )')
      .eq('clinic_id', CLINIC_ID)
      .not('status', 'in', '("cancelled","delivered")')
      .or('reminder_sent_at.is.null,push_sent_at.is.null');

    if (labErr) throw labErr;

    for (const order of labOrders ?? []) {
      const arrivedNoAppt = !!order.received_at && !order.delivery_appointment_id;
      const overdue = !!order.deadline && order.deadline < today;
      if (!arrivedNoAppt && !overdue) continue;

      const patient = order.patient as any;
      const name = `${patient?.first_name || ''} ${patient?.last_name || ''}`.trim() || 'بیمار';
      const message = arrivedNoAppt
        ? `${name} عزیز،\nکار پروتز دندان شما به کلینیک دندانپزشکی مینا رسیده است. لطفاً برای تعیین وقت تحویل تماس بگیرید.`
        : `${name} عزیز،\nموعد تحویل ${order.work_type || 'کار لابراتوار'} شما گذشته است. لطفاً با کلینیک دندانپزشکی مینا تماس بگیرید.`;

      await logAndSend({
        phone: patient?.phone,
        message,
        pushTitle: arrivedNoAppt ? 'کار لابراتوار رسید' : 'تحویل لابراتوار عقب افتاده',
        bucket: 'lab',
        skipSms: !!order.reminder_sent_at,
        skipPush: !!order.push_sent_at,
        onSuccess: async () => {
          await supabase.from('lab_orders').update({
            reminder_sent_at: new Date().toISOString(),
            reminder_status: 'sent',
          }).eq('id', order.id);
        },
        onPushSent: async () => {
          await supabase.from('lab_orders').update({ push_sent_at: new Date().toISOString() }).eq('id', order.id);
        },
      });
    }

    // ── Implant follow-up stages: any dated milestone within the lead
    // window that hasn't already been reminded for at its current stage.
    const { data: implantCases, error: implantErr } = await supabase
      .from('implant_cases')
      .select('id, surgery_date, healing_abutment_date, impression_date, crown_delivery_date, reminder_stage, push_stage, patient:patients ( first_name, last_name, phone )')
      .eq('clinic_id', CLINIC_ID);

    if (implantErr) throw implantErr;

    for (const im of implantCases ?? []) {
      const stages: { key: string; date: string | null; label: string }[] = [
        { key: 'surgery', date: im.surgery_date, label: 'جراحی ایمپلنت' },
        { key: 'healing_abutment', date: im.healing_abutment_date, label: 'نصب هیلینگ آباتمنت' },
        { key: 'impression', date: im.impression_date, label: 'قالب‌گیری ایمپلنت' },
        { key: 'crown_delivery', date: im.crown_delivery_date, label: 'تحویل روکش ایمپلنت' },
      ];

      const due = stages.find((s) => s.date && s.date >= today && s.date <= leadCutoff);
      if (!due) continue;
      const stageKey = `${due.key}:${due.date}`;
      const smsAlreadySent = im.reminder_stage === stageKey;
      const pushAlreadySent = im.push_stage === stageKey;
      if (smsAlreadySent && pushAlreadySent) continue; // already handled this exact stage/date on both channels

      const patient = im.patient as any;
      const name = `${patient?.first_name || ''} ${patient?.last_name || ''}`.trim() || 'بیمار';
      const message = `${name} عزیز،\nیادآوری مرحله‌ی درمان ایمپلنت: ${due.label}\nتاریخ: ${due.date}\n\nکلینیک دندانپزشکی مینا`;

      await logAndSend({
        phone: patient?.phone,
        message,
        pushTitle: `مرحله ایمپلنت: ${due.label}`,
        bucket: 'implant',
        skipSms: smsAlreadySent,
        skipPush: pushAlreadySent,
        onSuccess: async () => {
          await supabase.from('implant_cases').update({
            reminder_sent_at: new Date().toISOString(),
            reminder_stage: stageKey,
            reminder_status: 'sent',
          }).eq('id', im.id);
        },
        onPushSent: async () => {
          await supabase.from('implant_cases').update({ push_stage: stageKey }).eq('id', im.id);
        },
      });
    }

    // ── Manual clinical alarms: staff-created reminders due within the
    // lead window, still pending, not yet messaged.
    const { data: manualReminders, error: manualErr } = await supabase
      .from('manual_reminders')
      .select('id, title, due_date, notes, reminder_sent_at, push_sent_at, patient:patients ( first_name, last_name, phone )')
      .eq('clinic_id', CLINIC_ID)
      .eq('status', 'pending')
      .or('reminder_sent_at.is.null,push_sent_at.is.null')
      .lte('due_date', leadCutoff);

    if (manualErr) throw manualErr;

    for (const mr of manualReminders ?? []) {
      const patient = mr.patient as any;
      const name = `${patient?.first_name || ''} ${patient?.last_name || ''}`.trim() || 'بیمار';
      const message = `${name} عزیز،\nیادآوری: ${mr.title}${mr.notes ? `\n${mr.notes}` : ''}\nسررسید: ${mr.due_date}\n\nکلینیک دندانپزشکی مینا`;

      await logAndSend({
        phone: patient?.phone,
        message,
        pushTitle: `یادآوری: ${mr.title}`,
        bucket: 'manual',
        skipSms: !!mr.reminder_sent_at,
        skipPush: !!mr.push_sent_at,
        onSuccess: async () => {
          await supabase.from('manual_reminders').update({
            reminder_sent_at: new Date().toISOString(),
            reminder_status: 'sent',
          }).eq('id', mr.id);
        },
        onPushSent: async () => {
          await supabase.from('manual_reminders').update({ push_sent_at: new Date().toISOString() }).eq('id', mr.id);
        },
      });
    }

    console.log('[send-clinical-reminders] Done.', results);
    return new Response(
      JSON.stringify({ date: today, leadDays, results }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('[send-clinical-reminders] Fatal:', err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
