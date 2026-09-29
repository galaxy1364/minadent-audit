// supabase/functions/send-push/index.ts
//
// On-demand Web Push send — the push equivalent of send-sms. Called
// directly from ClinicalAlarmCenter/Reminders.tsx so a staff member can
// push the exact alert they're looking at to every device registered for
// this clinic (including ones that are closed right now), reusing the
// same title/body already shown in the alarm list. Deployed WITH JWT
// verification (unlike the cron functions), since this is meant to be
// called from the logged-in app, not by pg_cron.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { sendPushToClinic } from '../_shared/webPush.ts';

const CLINIC_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface PushRequest {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders });

  try {
    // Requires a real signed-in session (JWT verification is on for this
    // function) — only staff already inside the app can trigger a push,
    // never an anonymous caller.
    const authHeader = req.headers.get('Authorization') ?? '';
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // A valid session alone isn't enough — this can carry patient names
    // and clinical detail (the same content ClinicalAlarmCenter shows),
    // so the caller must actually be a clinic staff member whose role has
    // reminders access, the same has_module_permission('/reminders') gate
    // RLS uses for manual_reminders and push_subscriptions themselves.
    const { data: allowed, error: permErr } = await userClient.rpc('has_module_permission', { p_module: '/reminders' });
    if (permErr || allowed !== true) {
      return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const body: PushRequest = await req.json();
    if (!body?.title || !body?.body) {
      return new Response(JSON.stringify({ error: 'title and body are required' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const result = await sendPushToClinic(admin, CLINIC_ID, {
      title: body.title,
      body: body.body,
      url: body.url,
      tag: body.tag,
    });

    return new Response(JSON.stringify(result), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err: any) {
    console.error('[send-push] Fatal:', err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
