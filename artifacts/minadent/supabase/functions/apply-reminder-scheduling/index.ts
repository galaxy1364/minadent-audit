// supabase/functions/apply-reminder-scheduling/index.ts
//
// ONE-TIME setup function for migration 046_reminder_scheduling.sql.
//
// WHY THIS EXISTS: this project has no CI/CD pipeline that runs
// `supabase db push`; migrations are applied by hand (see run-migrations).
// pg_cron jobs need the project URL + service role key available to
// Postgres itself (via `ALTER DATABASE ... SET app.settings.*`) so a cron
// job — which has no HTTP request context — can call an Edge Function.
// Those values must never be committed to a SQL file in git, so this
// function reads them from the Edge Function's own environment (Deno.env,
// already-configured secrets) and applies them directly over a Postgres
// connection, the same pattern run-migrations already uses with
// SUPABASE_DB_URL.
//
// Call once with: POST /functions/v1/apply-reminder-scheduling
// Safe to re-run — every statement is idempotent.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CLINIC_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders })

  const results: string[] = []
  const errors: string[] = []

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  const dbUrl = Deno.env.get('SUPABASE_DB_URL') ?? ''

  if (!supabaseUrl || !serviceKey || !dbUrl) {
    return new Response(
      JSON.stringify({ error: 'SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_DB_URL must all be set as function secrets' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }

  // Deployed with --no-verify-jwt (needed so it can be invoked directly
  // during setup without a user session). This function modifies Vault
  // secrets and cron jobs, so it must not be callable by an arbitrary
  // caller who finds the URL — require the service-role key explicitly.
  const authHeader = req.headers.get('Authorization') ?? ''
  if (authHeader !== `Bearer ${serviceKey}`) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }

  try {
    const { Pool } = await import('https://deno.land/x/postgres@v0.17.0/mod.ts')
    const pool = new Pool(dbUrl, 1, true)
    const connection = await pool.connect()

    try {
      // 1. Delivery/audit columns
      await connection.queryObject(`ALTER TABLE lab_orders ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz, ADD COLUMN IF NOT EXISTS reminder_status text`)
      await connection.queryObject(`ALTER TABLE implant_cases ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz, ADD COLUMN IF NOT EXISTS reminder_stage text, ADD COLUMN IF NOT EXISTS reminder_status text`)
      await connection.queryObject(`ALTER TABLE manual_reminders ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz, ADD COLUMN IF NOT EXISTS reminder_status text`)
      results.push('✅ reminder_sent_at/reminder_status columns added to lab_orders, implant_cases, manual_reminders')

      // 2. Lead-time clinic setting
      await connection.queryObject(`
        INSERT INTO clinic_settings (clinic_id, key, value)
        VALUES ('${CLINIC_ID}', 'reminder_lead_days', '{"value": 3}')
        ON CONFLICT (clinic_id, key) DO NOTHING
      `)
      results.push('✅ clinic_settings.reminder_lead_days seeded')

      // 3. Extensions
      await connection.queryObject(`CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions`)
      await connection.queryObject(`CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions`)
      results.push('✅ pg_cron / pg_net extensions enabled')

      // 4. Vault secrets pg_cron jobs need to reach the Edge Functions.
      // Sourced from this function's own env secrets, never from a
      // committed file. Vault is used instead of ALTER DATABASE ... SET
      // (a custom GUC) because the managed "postgres" role on Supabase is
      // not a real superuser and can't ALTER DATABASE SET arbitrary
      // settings.
      await connection.queryObject(`CREATE EXTENSION IF NOT EXISTS supabase_vault`)
      await connection.queryObject(`
        DELETE FROM vault.secrets WHERE name IN ('reminder_supabase_url', 'reminder_service_role_key')
      `)
      await connection.queryObject(`SELECT vault.create_secret('${supabaseUrl.replace(/'/g, "''")}', 'reminder_supabase_url', 'project URL for reminder cron')`)
      await connection.queryObject(`SELECT vault.create_secret('${serviceKey.replace(/'/g, "''")}', 'reminder_service_role_key', 'service role key for reminder cron')`)
      results.push('✅ reminder_supabase_url / reminder_service_role_key stored in Vault')

      // 5. Trigger function
      await connection.queryObject(`
        CREATE OR REPLACE FUNCTION public.trigger_reminder_function(function_name text)
        RETURNS void
        LANGUAGE plpgsql
        SECURITY DEFINER
        SET search_path = public, extensions, vault
        AS $f$
        DECLARE
          project_url  text;
          service_key  text;
        BEGIN
          IF function_name NOT IN ('send-daily-reminders', 'send-clinical-reminders') THEN
            RAISE EXCEPTION 'trigger_reminder_function: % is not an allowed target', function_name;
          END IF;

          SELECT decrypted_secret INTO project_url FROM vault.decrypted_secrets WHERE name = 'reminder_supabase_url';
          SELECT decrypted_secret INTO service_key FROM vault.decrypted_secrets WHERE name = 'reminder_service_role_key';

          IF project_url IS NULL OR project_url = '' OR service_key IS NULL OR service_key = '' THEN
            RAISE WARNING 'trigger_reminder_function(%): vault secrets not configured, skipping', function_name;
            RETURN;
          END IF;

          PERFORM net.http_post(
            url     := project_url || '/functions/v1/' || function_name,
            headers := jsonb_build_object(
              'Content-Type',  'application/json',
              'Authorization', 'Bearer ' || service_key
            ),
            body := '{}'::jsonb
          );
        END;
        $f$
      `)
      // SECURITY DEFINER + a Vault-held service-role key means this must
      // not be callable via the public PostgREST RPC surface by anon/
      // authenticated roles (PostgreSQL grants EXECUTE to PUBLIC by
      // default) — only the owning role (postgres, same as pg_cron jobs).
      await connection.queryObject(`REVOKE ALL ON FUNCTION public.trigger_reminder_function(text) FROM PUBLIC`)
      await connection.queryObject(`REVOKE ALL ON FUNCTION public.trigger_reminder_function(text) FROM anon, authenticated`)
      results.push('✅ trigger_reminder_function() created and locked to the allow-listed targets, EXECUTE revoked from anon/authenticated/PUBLIC')

      // 6. Cron jobs — unschedule any existing ones with the same name
      // first so this is safe to re-run.
      await connection.queryObject(`
        DO $d$
        BEGIN
          PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'send-daily-appointment-reminders';
        EXCEPTION WHEN OTHERS THEN NULL;
        END $d$;
      `)
      await connection.queryObject(`
        DO $d$
        BEGIN
          PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'send-clinical-reminders-hourly';
        EXCEPTION WHEN OTHERS THEN NULL;
        END $d$;
      `)
      await connection.queryObject(`
        SELECT cron.schedule(
          'send-daily-appointment-reminders',
          '0 4 * * *',
          $c$ SELECT public.trigger_reminder_function('send-daily-reminders') $c$
        )
      `)
      await connection.queryObject(`
        SELECT cron.schedule(
          'send-clinical-reminders-hourly',
          '0 * * * *',
          $c$ SELECT public.trigger_reminder_function('send-clinical-reminders') $c$
        )
      `)
      results.push('✅ cron jobs registered: send-daily-appointment-reminders (04:00 UTC daily), send-clinical-reminders-hourly (hourly)')

      // 7. Verify registration
      const jobs = await connection.queryObject(`SELECT jobname, schedule, active FROM cron.job WHERE jobname IN ('send-daily-appointment-reminders','send-clinical-reminders-hourly')`)
      results.push(`✅ verified in cron.job: ${JSON.stringify(jobs.rows)}`)
    } finally {
      connection.release()
      await pool.end()
    }
  } catch (err) {
    errors.push(`DB error: ${err instanceof Error ? err.message : String(err)}`)
  }

  return new Response(
    JSON.stringify({ results, errors }),
    { status: errors.length ? 500 : 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  )
})
