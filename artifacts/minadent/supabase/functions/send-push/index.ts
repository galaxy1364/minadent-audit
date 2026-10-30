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
  // Set by the "send test push to my device" button (Reminders.tsx) so a
  // staff member can verify delivery on their own phone without also
  // paging every other device registered for the clinic.
  onlySelf?: boolean;
  // Seconds to wait, server-side, before actually dispatching the push.
  // Exists so the closed-app delivery test is real: the client fires this
  // request and the staff member then has time to fully close the app
  // before the notification is sent, instead of a same-tab
  // request-then-close that never proves anything about the closed state.
  // Capped to keep a single invocation from hanging indefinitely.
  delaySeconds?: number;
}

const MAX_DELAY_SECONDS = 60;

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

    const { data: profile, error: profileError } = await userClient.from('users')
      .select('clinic_id, is_active').eq('id', userData.user.id).maybeSingle();
    if (profileError || !profile?.clinic_id || profile.is_active !== true) {
      return new Response(JSON.stringify({ error: 'active clinic profile required' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const body: PushRequest = await req.json();
    if (typeof body?.title !== 'string' || !body.title.trim() || body.title.length > 200 ||
      typeof body?.body !== 'string' || !body.body.trim() || body.body.length > 4000) {
      return new Response(JSON.stringify({ error: 'title and body are required' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    if (body.url !== undefined) {
      let internal = false;
      try { internal = typeof body.url === 'string' && body.url.startsWith('/') && new URL(body.url, 'https://internal.invalid').origin === 'https://internal.invalid'; } catch { /* invalid URL */ }
      if (!internal || body.url.length > 2048) return new Response(JSON.stringify({ error: 'push URL must stay inside the clinic app' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    // Leave room for the shared notification metadata and encryption overhead.
    if (new TextEncoder().encode(JSON.stringify({ title: body.title, body: body.body, url: body.url, tag: body.tag })).length > 3000) {
      return new Response(JSON.stringify({ error: 'push payload is too large' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const delaySeconds = Math.max(0, Math.min(body.delaySeconds ?? 0, MAX_DELAY_SECONDS));

    const dispatch = async () => {
      if (delaySeconds > 0) {
        await new Promise((resolve) => setTimeout(resolve, delaySeconds * 1000));
      }
      return sendPushToClinic(
        admin,
        profile.clinic_id,
        {
          title: body.title,
          body: body.body,
          url: body.url,
          tag: body.tag,
        },
        body.onlySelf ? userData.user.id : undefined,
      );
    };

    if (delaySeconds > 0) {
      // A delayed test send must confirm the request was accepted BEFORE
      // staff are told to close the app — if we waited for dispatch to
      // finish before responding, the phone couldn't be closed until
      // after the push already went out, defeating the point of the
      // delay. `EdgeRuntime.waitUntil` keeps this invocation alive to run
      // `dispatch` in the background after the response is already sent.
      // (Requires a real registered push_subscriptions row for onlySelf
      // sends; there's no way to report `sent`/`failed` counts back
      // synchronously in this path — check Edge Function logs for those.)
      const { data: precheckSubs } = await admin
        .from('push_subscriptions')
        .select('id')
        .eq('clinic_id', profile.clinic_id)
        .eq('user_id', body.onlySelf ? userData.user.id : '')
        .limit(1);
      if (body.onlySelf && (!precheckSubs || precheckSubs.length === 0)) {
        return new Response(JSON.stringify({ accepted: false, error: 'no registered device for this user' }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      // @ts-ignore -- EdgeRuntime is a Deno Deploy/Supabase Edge global, not in the TS lib defs
      EdgeRuntime.waitUntil(dispatch());
      return new Response(JSON.stringify({ accepted: true, delaySeconds }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const result = await dispatch();
    return new Response(JSON.stringify(result), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err: any) {
    console.error('[send-push] Fatal:', err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
