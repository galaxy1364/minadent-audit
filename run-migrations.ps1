<#
    ==============================================================================
    Minadent | one-shot runner for EXACTLY two DDL migrations
    ==============================================================================

    Applies, in this order, and nothing else:
      1) supabase/migrations/20260930_051_close_role_blind_rls.sql
      2) supabase/migrations/20260930_052_harden_public_booking.sql

    `supabase db push` is NEVER invoked. It applies every unrecorded file in the
    directory, and 14 of the 49 migration files here contain data statements
    (including backfills that recompute encounter totals and rewrite staff roles
    in a live clinic database). This script reads two files by name and runs
    those two files, in one transaction, and nothing else.

    Before applying, it captures the complete current state of everything the two
    migrations touch (RLS enablement, every RLS policy on the eight tables 051
    rewrites, the two policies 052 touches on online_booking_requests, and every
    obr_* constraint) and writes a ready-to-run restore script. That restore
    script is the rollback path -- scripts/restore-production.mjs restores ROWS
    only and cannot reverse DDL.

    The capture is catalog metadata: policy names/expressions, constraint
    names/definitions, and RLS booleans. It contains no application rows and no
    patient data.

    Usage:
      1. Edit the ONE marked line below ($DatabasePassword).
      2. .\run-migrations.ps1

    Rollback:
      .\rollback-migrations.ps1

    Requires psql on PATH or installed under Program Files. Nothing else.
    ==============================================================================
#>

[CmdletBinding()]
param(
    # Override only if the repo moved.
    [string] $RepoRoot = 'C:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent',
    # Captures land outside the repo, next to this script.
    [string] $BackupRoot = 'C:\Users\mosta\Desktop\Minadent-Audit\backups\ddl-051-052',
    # Optional: force the pooler host instead of DNS-discovering it.
    # Format: aws-<index>-<region>.pooler.supabase.com  (copy from Dashboard > Connect > Session pooler)
    [string] $PoolerHostOverride = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$global:LASTEXITCODE = 0

# ==============================================================================
# >>> EDIT THIS ONE LINE <<<
# ==============================================================================
$DatabasePassword = 'PASTE_THE_SUPABASE_DATABASE_PASSWORD_HERE'
# ==============================================================================
# ------------------------------------------------------------------------------
# POOLER DEFAULTS -- VERIFIED READ-ONLY 2026-10-02, DO NOT "TIDY" THESE
# ------------------------------------------------------------------------------
# These were previously $PoolerRegion = 'ap-south-1' and $PoolerIndex = '0'.
# That pair is wrong, and it was not a harmless guess: index 0 rejects this
# project in ALL TWELVE probed regions with
#     "tenant/user postgres.gkxkihdibkmpryopbkkz not found",
# so the script reached the pooler step, failed to authenticate, and exited 4
# without ever connecting. Never once.
#
# WHY THE POOLER IS MANDATORY HERE, not merely preferable:
#   The direct host db.gkkxihdibkmpryopbkkz.supabase.co DOES NOT RESOLVE on this
#   machine. That is not a bad project ref and not an auth failure. This
#   machine's resolver returns no AAAA records for anything at all
#   (ipv6.google.com fails too), and a Supabase direct host is IPv6-only unless
#   the project has the IPv4 add-on. So the direct host is unreachable here BY
#   CONSTRUCTION, and the pooler is the only route to the database. The
#   direct-connection attempt above will always fail; it is kept only so this
#   script is correct on a machine with IPv6.
#
# WHY THE INDEX CANNOT BE DERIVED FROM THE REGION:
#   The pooler host is aws-<index>-<region>.pooler.supabase.com, but the index
#   is allocated per project and is not a function of the region. A project in
#   eu-west-1 may be on any index. Probing "index 0 everywhere" is a false
#   negative, not a fallback. Take both values from Supabase Dashboard >
#   Project > Connect > Session pooler, or pass -PoolerHostOverride.
#
# SESSION mode is required, not the transaction pooler: this script runs DDL
# and that needs a real session.
# ------------------------------------------------------------------------------
$PoolerRegion = 'eu-west-1'
$PoolerIndex  = '1'

$ProjectRef   = 'gkxkihdibkmpryopbkkz'
$DirectHost   = "db.$ProjectRef.supabase.co"
$PoolerUser   = "postgres.$ProjectRef"     # pooler username is postgres.<REF>, NOT postgres
$DbName       = 'postgres'

# The two migrations. Order matters. Nothing else is ever read.
$MigrationRel = @(
    'supabase\migrations\20260930_051_close_role_blind_rls.sql',
    'supabase\migrations\20260930_052_harden_public_booking.sql'
)

$RbacTables = @(
    'payment_plans','doctor_schedules','personal_finance_items','lab_orders',
    'cash_register_sessions','sms_templates','notification_logs','sms_logs'
)
$ObrConstraints = @(
    'obr_full_name_len','obr_phone_len','obr_phone_format','obr_reason_len',
    'obr_notes_len','obr_preferred_time_len','obr_clinic'
)

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-Utf8 { param([string]$Path, [string]$Text) [System.IO.File]::WriteAllText($Path, $Text, $Utf8NoBom) }

# -ForegroundColor is NOT a common parameter, so Say takes an explicit -Color.
function Say  { param([string]$m, [string]$Color) if ($Color) { Write-Host $m -ForegroundColor $Color } else { Write-Host $m } }
function Step { param([string]$m) Write-Host ''; Write-Host "== $m" -ForegroundColor Cyan }
function Die  { param([string]$m, [int]$code = 1) Write-Host ''; Write-Host "ABORT: $m" -ForegroundColor Red; exit $code }

# ------------------------------------------------------------------------------
# GATE 1 -- refuse to run while the password placeholder is unreplaced.
# Deliberately before anything else: no connection, no file write, no touch of
# the database, no network of any kind.
# ------------------------------------------------------------------------------
Step 'Gate 1/6  password placeholder'
if ($DatabasePassword -eq 'PASTE_THE_SUPABASE_DATABASE_PASSWORD_HERE' -or
    $DatabasePassword -eq '' -or
    $DatabasePassword -match 'PASTE_|YOUR-PASSWORD|CHANGE_ME|xxxx') {
    Say ''
    Say 'REFUSING TO RUN: the database password placeholder has not been replaced.' -Color Yellow
    Say ''
    Say '  Edit this line in run-migrations.ps1 and put the real password between the quotes:'
    Say ''
    Say "    `$DatabasePassword = 'PASTE_THE_SUPABASE_DATABASE_PASSWORD_HERE'" -Color White
    Say ''
    Say '  Password location (one line):'
    Say '  Supabase Dashboard > Project gkxkihdibkmpryopbkkz > Settings > Database > Reset password'
    Say '  (the "Database password" field, not the anon/service_role API keys).'
    Say ''
    Say '  No connection was opened and nothing was written. Exiting.' -Color Green
    exit 2
}
Say '  Password placeholder replaced (value not shown).'

# ------------------------------------------------------------------------------
# GATE 2 -- resolve both migration files, confirm they exist, and prove no other
# migration is in scope. Hashes are printed for the audit trail.
# ------------------------------------------------------------------------------
Step 'Gate 2/6  migration files'
$migDir = Join-Path $RepoRoot 'supabase\migrations'
if (-not (Test-Path -LiteralPath $migDir)) { Die "migration directory not found: $migDir" }

$allMigrations = @(Get-ChildItem -LiteralPath $migDir -Filter '*.sql' -File | Sort-Object Name)
$migPaths = @()
foreach ($rel in $MigrationRel) {
    $p = Join-Path $RepoRoot $rel
    if (-not (Test-Path -LiteralPath $p)) { Die "required migration missing: $p" }
    $full = (Resolve-Path -LiteralPath $p).Path
    if (-not $full.StartsWith((Resolve-Path -LiteralPath $migDir).Path, [System.StringComparison]::OrdinalIgnoreCase)) {
        Die "refusing a migration file outside $migDir : $full"
    }
    $body = [System.IO.File]::ReadAllText($full)
    # We wrap both files in a single BEGIN/COMMIT. That is only safe if neither
    # file manages its own transaction.
    if ($body -match '(?im)^[ \t]*(begin|commit|rollback)[ \t]*;') {
        Die "$([System.IO.Path]::GetFileName($full)) contains explicit transaction control; aborting."
    }
    $hash = (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash
    Say ("  {0,-52} {1} bytes  sha256={2}" -f [System.IO.Path]::GetFileName($full), $body.Length, $hash.Substring(0,16))
    $migPaths += $full
}
$untouched = $allMigrations.Count - $migPaths.Count
Say "  The other $($allMigrations.Count - $migPaths.Count) migration files present are deliberately NOT touched ($($allMigrations.Count) total)."
Say '  `supabase db push` is never invoked by this script -- it would apply every'
Say '  unrecorded file, including the data backfills in 030_recompute_*.sql.'

# ------------------------------------------------------------------------------
# GATE 3 -- locate psql. If absent: print install instructions and stop. Never
# silently skip the migrations.
# ------------------------------------------------------------------------------
Step 'Gate 3/6  psql'
function Find-Psql {
    $found = New-Object System.Collections.Generic.List[string]
    $cmd = Get-Command 'psql' -ErrorAction SilentlyContinue
    if ($cmd) { $found.Add($cmd.Source) }

    $bases = @(
        'C:\Program Files\PostgreSQL',
        'C:\Program Files (x86)\PostgreSQL',
        'C:\ProgramData\chocolatey\lib',
        'C:\ProgramData\chocolatey\bin',
        'C:\tools'
    )
    foreach ($b in $bases) {
        if (-not (Test-Path -LiteralPath $b)) { continue }
        if ((Get-Item -LiteralPath $b).PSIsContainer) {
            Get-ChildItem -LiteralPath $b -Directory -ErrorAction SilentlyContinue | ForEach-Object {
                foreach ($rel in @('bin\psql.exe', 'tools\bin\psql.exe', 'pgsql\bin\psql.exe')) {
                    $p = Join-Path $_.FullName $rel
                    if (Test-Path -LiteralPath $p) { $found.Add($p) }
                }
            }
        } else {
            Get-ChildItem -LiteralPath $b -Filter 'psql.exe' -File -ErrorAction SilentlyContinue |
                ForEach-Object { $found.Add($_.FullName) }
        }
    }

    $userRoots = @(
        (Join-Path $env:USERPROFILE 'scoop\apps'),
        (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'),
        (Join-Path $env:LOCALAPPDATA 'Programs')
    )
    foreach ($r in $userRoots) {
        if (Test-Path -LiteralPath $r) {
            Get-ChildItem -LiteralPath $r -Recurse -Filter 'psql.exe' -File -Depth 6 -ErrorAction SilentlyContinue |
                ForEach-Object { $found.Add($_.FullName) }
        }
    }

    foreach ($p in $found.ToArray() | Select-Object -Unique) {
        try {
            $null = & $p '--version' 2>&1
            if ($LASTEXITCODE -eq 0) { return $p }
        } catch { }
    }
    return $null
}

$PsqlExe = Find-Psql
if (-not $PsqlExe) {
    Say ''
    Say 'psql was NOT found on this machine. The migrations will NOT be skipped silently.' -Color Yellow
    Say ''
    Say 'Install PostgreSQL client tools -- any ONE of these is enough (the full server is not required):'
    Say ''
    Say '  winget (recommended):'
    Say '    winget install --id PostgreSQL.PostgreSQL -e'
    Say '    (or, lighter, the official libpq binaries zip from'
    Say '     https://www.enterprisedb.com/download-postgresql-binaries -- unzip, add its bin\ to PATH)'
    Say ''
    Say '  Chocolatey:'
    Say '    choco install postgresql16'
    Say ''
    Say '  Scoop:'
    Say '    scoop install postgresql'
    Say ''
    Say '  Or download the EDB installer: https://www.enterprisedb.com/downloads/postgres-installer'
    Say '  and just run psql from "C:\Program Files\PostgreSQL\<version>\bin\psql.exe".'
    Say ''
    Say 'Then re-run this script. Nothing was connected to and nothing was changed.' -Color Green
    exit 3
}
Say "  psql: $PsqlExe"
$verLine = (& $PsqlExe '--version' 2>&1 | Out-String).Trim()
Say "  $($verLine)"

# ------------------------------------------------------------------------------
# Connection helper. The password is passed ONLY through the PGPASSWORD
# environment variable -- never on the command line, where it would land in
# shell history and in the process table for anyone running `ps`.
# ------------------------------------------------------------------------------
$env:PGPASSWORD = $DatabasePassword
# Fail fast instead of queueing behind clinic traffic. DDL here is metadata-only,
# so anything slower than this is a lock we should not be holding.
$env:PGOPTIONS = '-c lock_timeout=10s -c statement_timeout=600s -c client_min_messages=warning'
$env:PGAPPNAME = 'minadent-ddl-runner'

function Invoke-Psql {
    param(
        [string[]] $SqlArgs,
        [string]   $Host_,
        [string]   $Port_,
        [string]   $User_,
        [string]   $Label,
        [switch]   $Quiet
    )
    $argv = @('-X', '-q', '-v', 'ON_ERROR_STOP=1',
              '-h', $Host_, '-p', $Port_, '-U', $User_, '-d', $DbName) + $SqlArgs
    $out = & $PsqlExe @argv 2>&1
    $code = $LASTEXITCODE
    if (-not $Quiet -and $out) { $out | ForEach-Object { Write-Host "    $_" } }
    if ($code -ne 0) { throw "$Label failed (psql exit $code)" }
    return @($out | ForEach-Object { "$_" })
}

# Documented connection strings, printed for the record. The real call uses
# -h/-p/-U/-d plus PGPASSWORD so the secret is never in argv.
$DirectConnString  = "postgresql://postgres:$DatabasePassword@$DirectHost`:5432/$DbName"
$PoolerConnString  = "postgresql://$PoolerUser`:$DatabasePassword@<POOLER-HOST>:5432/$DbName"

function Resolve-PoolerHost {
    $cands = New-Object System.Collections.Generic.List[string]
    if ($PoolerHostOverride) { $cands.Add($PoolerHostOverride) }
    else {
        $regions = @($PoolerRegion, 'ap-south-1', 'ap-southeast-1', 'me-central-1',
                     'eu-central-1', 'us-west-2', 'us-east-1', 'sa-east-1')
        foreach ($r in ($regions | Select-Object -Unique)) { $cands.Add("aws-$PoolerIndex-$r.pooler.supabase.com") }
    }
    foreach ($c in $cands) {
        try {
            $null = [System.Net.Dns]::GetHostAddresses($c)
            Say "    pooler host resolves: $c"
            return $c
        } catch { Say "    pooler host does not resolve: $c" }
    }
    return $null
}

# ------------------------------------------------------------------------------
# GATE 4 -- capture the complete pre-state of everything 051 and 052 touch.
# Catalog metadata only: policy/constraint definitions and RLS booleans.
# No application rows, no patient data.
# ------------------------------------------------------------------------------
Step 'Gate 4/6  capture pre-state for rollback'
$stamp   = (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss')
$stampDir = Join-Path $BackupRoot $stamp
if (-not (Test-Path -LiteralPath $stampDir)) {
    New-Item -ItemType Directory -Path $stampDir -Force | Out-Null
}
Say "  capture directory: $stampDir"

$restoreSqlPath = Join-Path $stampDir 'restore-pre-state.sql'
$jsonPath       = Join-Path $stampDir 'pre-state.json'
$txtPath        = Join-Path $stampDir 'pre-state.txt'

# --- psql script 1/2: writes the restore SQL and the JSON copy ----------------
$captureSql = @'
-- =============================================================================
-- Minadent | pre-state capture for 20260930_051 + 20260930_052
-- Produces: restore-pre-state.sql  and  pre-state.json
-- Catalog metadata ONLY: RLS booleans, policy definitions, constraint
-- definitions. No application rows are selected, so there is no patient data in
-- the output.
-- =============================================================================
\set ON_ERROR_STOP on
\pset pager off
\pset format unaligned
\pset tuples_only on

\o __RESTORE_SQL__

SELECT '-- ==========================================================================';
SELECT '-- Minadent | restore of the DDL state as it was before 051 and 052';
SELECT '-- generated: ' || to_char(now(), 'YYYY-MM-DD HH24:MI:SS') || '  db=' || current_database();
SELECT '-- reverses: 20260930_051_close_role_blind_rls.sql';
SELECT '--           20260930_052_harden_public_booking.sql';
SELECT '-- scope:    RLS enablement, RLS policies, obr_* CHECK constraints.';
SELECT '--           No row data is touched by either migration or by this restore.';
SELECT '-- run in a transaction (rollback-migrations.ps1 does this for you):';
SELECT '--   psql -h HOST -p PORT -U USER -d postgres -1 -f restore-pre-state.sql';
SELECT '-- ==========================================================================';
SELECT '';

SELECT '-- --------------------------------------------------------------------------';
SELECT '-- 1. RLS enablement as it was before 051';
SELECT '-- 051 runs ALTER TABLE ... ENABLE ROW LEVEL SECURITY on all eight tables, so';
SELECT '-- only the tables that were DISABLED beforehand need a restoring statement.';
SELECT 'ALTER TABLE public.' || quote_ident(c.relname) || ' DISABLE ROW LEVEL SECURITY;'
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relkind = 'r'
   AND c.relname = ANY (ARRAY['payment_plans','doctor_schedules','personal_finance_items',
                              'lab_orders','cash_register_sessions','sms_templates',
                              'notification_logs','sms_logs'])
   AND NOT c.relrowsecurity
 ORDER BY c.relname;

SELECT '';
SELECT '-- --------------------------------------------------------------------------';
SELECT '-- 2. Policies on the eight RBAC tables';
SELECT '-- 051 drops every policy granting to authenticated without a';
SELECT '-- has_module_permission() check, then creates four clinic_authenticated_rbac*';
SELECT '-- policies per table. The restore drops those four names on every one of the';
SELECT '-- eight tables, then recreates the exact prior policy set row for row.';
SELECT 'DROP POLICY IF EXISTS ' || quote_ident(w.nm) || ' ON public.' || quote_ident(v.tb) || ';'
  FROM (VALUES ('payment_plans'),('doctor_schedules'),('personal_finance_items'),
               ('lab_orders'),('cash_register_sessions'),('sms_templates'),
               ('notification_logs'),('sms_logs')) AS v(tb)
 CROSS JOIN (VALUES ('clinic_authenticated_rbac'),('clinic_authenticated_rbac_write'),
                    ('clinic_authenticated_rbac_update'),('clinic_authenticated_rbac_delete')) AS w(nm)
 WHERE EXISTS (SELECT 1 FROM information_schema.tables
                WHERE table_schema = 'public' AND table_name = v.tb);

SELECT 'DROP POLICY IF EXISTS ' || quote_ident(p.policyname) || ' ON public.' || quote_ident(p.tablename) || ';'
  FROM pg_policies p
 WHERE p.schemaname = 'public'
   AND p.tablename = ANY (ARRAY['payment_plans','doctor_schedules','personal_finance_items',
                                 'lab_orders','cash_register_sessions','sms_templates',
                                 'notification_logs','sms_logs'])
 ORDER BY p.tablename, p.policyname;

SELECT 'CREATE POLICY ' || quote_ident(p.policyname) || ' ON public.' || quote_ident(p.tablename)
    || CASE WHEN p.permissive = 'PERMISSIVE' THEN '' ELSE ' AS RESTRICTIVE' END
    || CASE WHEN p.cmd = '*' THEN '' ELSE ' FOR ' || p.cmd END
    || CASE WHEN coalesce(array_length(p.roles, 1), 0) = 0 THEN ''
            ELSE ' TO ' || (SELECT string_agg(quote_ident(x::text), ', ' ORDER BY x::text)
                              FROM unnest(p.roles) AS x) END
    || CASE WHEN p.cmd IN ('*','SELECT','UPDATE','DELETE') AND p.qual IS NOT NULL
            THEN ' USING (' || regexp_replace(p.qual, E'[\n\r]+', ' ', 'g') || ')'
            ELSE '' END
    || CASE WHEN p.cmd IN ('*','INSERT','UPDATE') AND p.with_check IS NOT NULL
            THEN ' WITH CHECK (' || regexp_replace(p.with_check, E'[\n\r]+', ' ', 'g') || ')'
            ELSE '' END
    || ';'
  FROM pg_policies p
 WHERE p.schemaname = 'public'
   AND p.tablename = ANY (ARRAY['payment_plans','doctor_schedules','personal_finance_items',
                                 'lab_orders','cash_register_sessions','sms_templates',
                                 'notification_logs','sms_logs'])
 ORDER BY p.tablename, p.policyname;

SELECT '';
SELECT '-- --------------------------------------------------------------------------';
SELECT '-- 3. Policies on online_booking_requests';
SELECT '-- 052 replaces staff_manage_booking_requests. It does NOT touch';
SELECT '-- public_can_submit_booking_request, which it only asserts still exists; that';
SELECT '-- policy is recreated here solely so this file is a complete restore of the';
SELECT '-- table''s pre-migration policy set.';
SELECT 'DROP POLICY IF EXISTS ' || quote_ident(p.policyname) || ' ON public.online_booking_requests;'
  FROM pg_policies p
 WHERE p.schemaname = 'public' AND p.tablename = 'online_booking_requests'
   AND p.policyname IN ('staff_manage_booking_requests','public_can_submit_booking_request')
   AND EXISTS (SELECT 1 FROM information_schema.tables
                WHERE table_schema = 'public' AND table_name = 'online_booking_requests')
 ORDER BY p.policyname;

SELECT 'CREATE POLICY ' || quote_ident(p.policyname) || ' ON public.' || quote_ident(p.tablename)
    || CASE WHEN p.permissive = 'PERMISSIVE' THEN '' ELSE ' AS RESTRICTIVE' END
    || CASE WHEN p.cmd = '*' THEN '' ELSE ' FOR ' || p.cmd END
    || CASE WHEN coalesce(array_length(p.roles, 1), 0) = 0 THEN ''
            ELSE ' TO ' || (SELECT string_agg(quote_ident(x::text), ', ' ORDER BY x::text)
                              FROM unnest(p.roles) AS x) END
    || CASE WHEN p.cmd IN ('*','SELECT','UPDATE','DELETE') AND p.qual IS NOT NULL
            THEN ' USING (' || regexp_replace(p.qual, E'[\n\r]+', ' ', 'g') || ')'
            ELSE '' END
    || CASE WHEN p.cmd IN ('*','INSERT','UPDATE') AND p.with_check IS NOT NULL
            THEN ' WITH CHECK (' || regexp_replace(p.with_check, E'[\n\r]+', ' ', 'g') || ')'
            ELSE '' END
    || ';'
  FROM pg_policies p
 WHERE p.schemaname = 'public' AND p.tablename = 'online_booking_requests'
   AND p.policyname IN ('staff_manage_booking_requests','public_can_submit_booking_request')
   AND EXISTS (SELECT 1 FROM information_schema.tables
                WHERE table_schema = 'public' AND table_name = 'online_booking_requests')
 ORDER BY p.policyname;

SELECT '';
SELECT '-- --------------------------------------------------------------------------';
SELECT '-- 4. obr_* constraints on online_booking_requests';
SELECT '-- 052 adds seven named CHECK constraints. A constraint that was already';
SELECT '-- present before the capture is left alone; only the seven names that were';
SELECT '-- ABSENT from the pre-state are dropped here, because those are exactly the';
SELECT '-- ones 052 created.';
SELECT 'ALTER TABLE public.online_booking_requests DROP CONSTRAINT IF EXISTS ' || quote_ident(a.nm) || ';'
  FROM unnest(ARRAY['obr_full_name_len','obr_phone_len','obr_phone_format','obr_reason_len',
                    'obr_notes_len','obr_preferred_time_len','obr_clinic']) AS a(nm)
 WHERE to_regclass('public.online_booking_requests') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM pg_constraint k
                    WHERE k.conrelid = to_regclass('public.online_booking_requests')
                      AND k.conname::text = a.nm)
 ORDER BY a.nm;

SELECT '';
SELECT '-- end of restore script';
\o __JSON_PATH__

SELECT jsonb_pretty(jsonb_build_object(
  'captured_at_utc',      to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'project_ref',          'gkxkihdibkmpryopbkkz',
  'migrations_applied_by_this_run', ARRAY['20260930_051_close_role_blind_rls.sql',
                                           '20260930_052_harden_public_booking.sql'],
  'contains_patient_data', false,
  'content_note',         'pg_policies, pg_constraint and pg_class metadata only',
  'rbac_table_policies',
    (SELECT coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) FROM (
       SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
         FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = ANY (ARRAY['payment_plans','doctor_schedules','personal_finance_items',
                                     'lab_orders','cash_register_sessions','sms_templates',
                                     'notification_logs','sms_logs'])
        ORDER BY tablename, policyname) s),
  'obr_constraints',
    (SELECT coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) FROM (
       SELECT conname, pg_get_constraintdef(k.oid) AS definition, convalidated
         FROM pg_constraint k
        WHERE k.conrelid = to_regclass('public.online_booking_requests')
          AND left(k.conname::text, 4) = 'obr_'
        ORDER BY conname) s),
  'booking_policies',
    (SELECT coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) FROM (
       SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
         FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'online_booking_requests'
          AND policyname IN ('staff_manage_booking_requests','public_can_submit_booking_request')
        ORDER BY policyname) s),
  'rls_state',
    (SELECT coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) FROM (
       SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r'
          AND c.relname = ANY (ARRAY['payment_plans','doctor_schedules','personal_finance_items',
                                     'lab_orders','cash_register_sessions','sms_templates',
                                     'notification_logs','sms_logs'])
        ORDER BY c.relname) s)
));
\o

\pset format aligned
\pset tuples_only off
'@

# --- psql script 2/2: human-readable dump for the clinic's own audit trail ----
$captureTxtSql = @'
\set ON_ERROR_STOP on
\pset pager off
\pset format aligned
\pset tuples_only off
\o __TXT_PATH__
\pset title 'policies on the eight RBAC tables'
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
  FROM pg_policies
 WHERE schemaname = 'public'
   AND tablename = ANY (ARRAY['payment_plans','doctor_schedules','personal_finance_items',
                              'lab_orders','cash_register_sessions','sms_templates',
                              'notification_logs','sms_logs'])
 ORDER BY tablename, policyname;
\pset title 'constraints named obr_% on online_booking_requests'
SELECT conname, pg_get_constraintdef(oid) AS definition, convalidated
  FROM pg_constraint
 WHERE conrelid = to_regclass('public.online_booking_requests')
   AND left(conname::text, 4) = 'obr_'
 ORDER BY conname;
\pset title 'policies on online_booking_requests'
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
  FROM pg_policies
 WHERE schemaname = 'public' AND tablename = 'online_booking_requests'
 ORDER BY policyname;
\pset title 'row level security state'
SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relkind = 'r'
   AND c.relname = ANY (ARRAY['payment_plans','doctor_schedules','personal_finance_items',
                              'lab_orders','cash_register_sessions','sms_templates',
                              'notification_logs','sms_logs'])
 ORDER BY c.relname;
\o
'@

$sqlDir = Join-Path $stampDir '_sql'
if (-not (Test-Path -LiteralPath $sqlDir)) { New-Item -ItemType Directory -Path $sqlDir -Force | Out-Null }
$sqlPaths = @(
    (Join-Path $sqlDir 'capture.sql'),
    (Join-Path $sqlDir 'capture-txt.sql')
)
$PathFwd = { param($p) ($p -replace '\\', '/') }

Write-Utf8 $sqlPaths[0] ($captureSql.Replace('__RESTORE_SQL__', (& $PathFwd $restoreSqlPath)).Replace('__JSON_PATH__', (& $PathFwd $jsonPath)))
Write-Utf8 $sqlPaths[1] ($captureTxtSql.Replace('__TXT_PATH__', (& $PathFwd $txtPath)))

Say "  direct connection string: $DirectConnString"
Say "  pooler connection string: $PoolerConnString"
Say '  (shown here for the record; psql itself receives the password via PGPASSWORD only)'

# --- connect ------------------------------------------------------------------
$ConnHost = $null; $ConnPort = $null; $ConnUser = $null; $ConnMode = $null

try {
    Invoke-Psql -SqlArgs @('-c', 'SELECT 1;') -Host_ $DirectHost -Port_ '5432' -User_ 'postgres' -Label 'direct connection test' -Quiet | Out-Null
    $ConnHost = $DirectHost; $ConnPort = '5432'; $ConnUser = 'postgres'; $ConnMode = 'DIRECT'
    Say "  connected: direct  $DirectHost`:5432  as postgres"
} catch {
    Say ''
    Say '  Direct connection (port 5432) failed. That is expected on an IPv4-only'
    Say '  network: Supabase direct connections are IPv6-only unless the project has'
    Say '  the IPv4 add-on. Falling back to the shared Session pooler (IPv4).' -Color Yellow
    Say ''
    $ph = Resolve-PoolerHost
    if (-not $ph) {
        Say ''
        Say '  No pooler host could be resolved by DNS.' -Color Yellow
        Say '  Copy the Session pooler host from Supabase Dashboard > Connect > Session'
        Say '  pooler (it looks like aws-0-<region>.pooler.supabase.com) and either pass'
        Say '  it as -PoolerHostOverride or edit $PoolerRegion / $PoolerIndex above.'
        Say '  The migrations have NOT been applied. Exiting.' -Color Green
        exit 4
    }
    Invoke-Psql -SqlArgs @('-c', 'SELECT 1;') -Host_ $ph -Port_ '5432' -User_ $PoolerUser -Label 'pooler connection test' -Quiet | Out-Null
    $ConnHost = $ph; $ConnPort = '5432'; $ConnUser = $PoolerUser; $ConnMode = 'POOLER'
    Say "  connected: POOLER (session mode)  $ph`:5432  as $PoolerUser"
    Say '  NOTE: you are on the shared pooler. Not every DDL is permitted there; if a'
    Say '  statement is rejected, fix the pooler or use a session-mode/direct route.'
}

# --- run the capture ----------------------------------------------------------
Invoke-Psql -SqlArgs (@('-f', $sqlPaths[0], '-f', $sqlPaths[1])) -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'pre-state capture' -Quiet | Out-Null

foreach ($p in @($restoreSqlPath, $jsonPath)) {
    if (-not (Test-Path -LiteralPath $p)) { Die "capture did not produce $p" }
}
$restoreText = [System.IO.File]::ReadAllText($restoreSqlPath)
if ($restoreText.Length -lt 400) { Die "restore-pre-state.sql is suspiciously small ($($restoreText.Length) bytes)" }
if ($restoreText -notmatch 'DROP POLICY IF EXISTS clinic_authenticated_rbac ON public\.') {
    Die 'restore-pre-state.sql is missing the section-2 drop; refusing to apply without a usable rollback.'
}
$jsonText = [System.IO.File]::ReadAllText($jsonPath)
if ($jsonText.Trim().Length -lt 2) { Die 'pre-state.json is empty' }
try { $pre = $jsonText | ConvertFrom-Json } catch { Die "pre-state.json is not valid JSON: $($_.Exception.Message)" }

Say "  restore script : $restoreSqlPath  ($($restoreText.Length) bytes)"
Say "  json reference : $jsonPath"
Say "  text dump      : $txtPath"
Say "  captured policies on the 8 tables : $(@($pre.rbac_table_policies).Count)"
Say "  captured obr_* constraints        : $(@($pre.obr_constraints).Count)"
Say "  captured booking policies         : $(@($pre.booking_policies).Count)"
Say '  This capture contains catalog metadata only -- policy/constraint definitions'
Say '  and RLS booleans. No application rows, no patient data.'

$rollbackCmd = ".\rollback-migrations.ps1 -BackupDir `"$stampDir`""

# ------------------------------------------------------------------------------
# GATE 5 -- print the target and require explicit confirmation from stdin.
# ------------------------------------------------------------------------------
Step 'Gate 5/6  confirmation'
Say ''
Say '  ========================================================================='
Say '   TARGET DATABASE (LIVE PRODUCTION)'
Say "   host    : $ConnHost`:$ConnPort   ($ConnMode)"
Say "   user    : $ConnUser"
Say "   project : $ProjectRef"
Say ''
Say '   WILL APPLY, in this order, inside ONE transaction:'
Say "     1) $($migPaths[0])"
Say "     2) $($migPaths[1])"
Say '   No other migration file. No data changes. No row-level writes.'
Say "   Rollback captured at: $stampDir"
Say '  ========================================================================='
Say ''
$answer = Read-Host '  Type YES to apply to production, anything else to abort'
if ($answer -cne 'YES') {
    Say ''
    Say '  Aborted by operator. Nothing was applied. The pre-state capture above is'
    Say '  still on disk and is harmless.' -Color Green
    exit 5
}

# ------------------------------------------------------------------------------
# APPLY -- both files, in order, in one transaction. If 052 fails (for example a
# CHECK constraint that existing booking rows violate), the transaction rolls
# back and 051 is not committed either, so the database is left untouched.
# ------------------------------------------------------------------------------
Step 'Applying migrations'
$wrapperPath = Join-Path $stampDir 'apply-051-052.sql'
$header = @(
    '-- Generated apply wrapper. Contents: BEGIN, 051, 052, COMMIT. Nothing else.',
    # Parenthesised: in an array literal the comma operator binds tighter than '+'.
    ('-- Generated {0} by run-migrations.ps1' -f (Get-Date).ToUniversalTime().ToString('u')),
    'BEGIN;'
)
$body = @()
foreach ($p in $migPaths) { $body += [System.IO.File]::ReadAllText($p) }
Write-Utf8 $wrapperPath (($header + $body + @('COMMIT;')) -join "`n")
Say "  transaction file: $wrapperPath"

try {
    Invoke-Psql -SqlArgs @('-f', $wrapperPath) -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'apply' | Out-Null
} catch {
    Say ''
    Say "  MIGRATION FAILED: $($_.Exception.Message)" -Color Red
    Say '  Both files run in one transaction, so nothing was committed and the'
    Say '  database is unchanged. Most likely cause: existing online_booking_requests'
    Say '  rows that violate a new obr_* CHECK constraint.'
    Say "  Inspect the rows first, e.g.:  psql -h $ConnHost -p $ConnPort -U $ConnUser -d $DbName"
    Say '    -c "SELECT id, left(full_name,40), phone, char_length(coalesce(reason,''''))'
    Say '        FROM online_booking_requests ORDER BY created_at DESC LIMIT 20;"'
    Say "  Rollback (only needed if you committed manually):  $rollbackCmd"
    exit 6
}
Say '  COMMITTED.'

# ------------------------------------------------------------------------------
# GATE 6 -- re-query and verify. PASS/FAIL per check, non-zero exit on failure.
# ------------------------------------------------------------------------------
Step 'Gate 6/6  verification'
$results = New-Object System.Collections.Generic.List[object]
function Add-Check {
    param([string]$Name, [bool]$Ok, [string]$Detail)
    $results.Add([pscustomobject]@{ Check = $Name; Ok = $Ok; Detail = $Detail })
    $tag = if ($Ok) { 'PASS' } else { 'FAIL' }
    $col = if ($Ok) { 'Green' } else { 'Red' }
    Write-Host ("  [{0}] {1}  {2}" -f $tag, $Name, $Detail) -ForegroundColor $col
}

$tblArr = ($RbacTables | ForEach-Object { "'$_'" }) -join ','
$obrArr = ($ObrConstraints | ForEach-Object { "'$_'" }) -join ','
$fourNames = (@('clinic_authenticated_rbac','clinic_authenticated_rbac_write','clinic_authenticated_rbac_update','clinic_authenticated_rbac_delete') | ForEach-Object { "'$_'" }) -join ','

$r = Invoke-Psql -SqlArgs @('-t','-A','-F','|','-c',
    "SELECT count(*)::text FROM pg_policies WHERE schemaname='public' AND tablename = ANY (ARRAY[$tblArr]) AND 'authenticated' = ANY(roles) AND coalesce(qual,'') NOT ILIKE '%has_module_permission%' AND coalesce(with_check,'') NOT ILIKE '%has_module_permission%';") -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'check role-blind' -Quiet
Add-Check 'no role-blind authenticated policies remain on the 8 tables' ([int](($r | Select-Object -Last 1).Trim()) -eq 0) ("found=$(($r | Select-Object -Last 1).Trim()) expected=0")

$r = Invoke-Psql -SqlArgs @('-t','-A','-F','|','-c',
    "SELECT coalesce(string_agg(t || '=' || c, ' '), '') FROM (SELECT v.t, (SELECT count(*) FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=v.t AND p.policyname IN (ARRAY[$fourNames])) AS c FROM unnest(ARRAY[$tblArr]) AS v(t) WHERE to_regclass('public.'||v.t) IS NOT NULL) s;") -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'check rbac policies' -Quiet
$pairStr = (($r | Select-Object -Last 1).Trim())
$pairs = @($pairStr -split ' ' | Where-Object { $_ -ne '' })
$bad = @($pairs | Where-Object { -not $_.EndsWith('=4') })
Add-Check 'all four clinic_authenticated_rbac* policies present per table' ($pairs.Count -gt 0 -and $bad.Count -eq 0) ("$pairStr" + $(if ($bad.Count) { "  <-- wrong: $($bad -join ',')" } else { '' }))

$r = Invoke-Psql -SqlArgs @('-t','-A','-c',
    "SELECT count(*)::text FROM pg_constraint WHERE conrelid = to_regclass('public.online_booking_requests') AND conname::text = ANY (ARRAY[$obrArr]);") -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'check obr constraints' -Quiet
Add-Check 'all seven obr_* constraints present' ([int](($r | Select-Object -Last 1).Trim()) -eq 7) ("found=$(($r | Select-Object -Last 1).Trim()) expected=7")

$r = Invoke-Psql -SqlArgs @('-t','-A','-c',
    "SELECT count(*)::text FROM pg_policies WHERE schemaname='public' AND tablename='online_booking_requests' AND policyname='public_can_submit_booking_request';") -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'check public policy' -Quiet
Add-Check 'public booking INSERT policy still present' ([int](($r | Select-Object -Last 1).Trim()) -ge 1) ("found=$(($r | Select-Object -Last 1).Trim()) expected>=1")

$r = Invoke-Psql -SqlArgs @('-t','-A','-c',
    "SELECT count(*)::text FROM pg_policies WHERE schemaname='public' AND tablename='online_booking_requests' AND policyname='staff_manage_booking_requests' AND coalesce(with_check,'') LIKE '%has_module_permission%';") -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'check staff policy gated' -Quiet
Add-Check 'staff booking policy gated by has_module_permission' ([int](($r | Select-Object -Last 1).Trim()) -ge 1) ("found=$(($r | Select-Object -Last 1).Trim()) expected>=1")

$failed = @($results | Where-Object { -not $_.Ok })

$env:PGPASSWORD = $null
Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
Remove-Item Env:\PGAPPNAME   -ErrorAction SilentlyContinue

Say ''
if ($failed.Count -gt 0) {
    Write-Host '  VERIFICATION FAILED.' -ForegroundColor Red
    Say ''
    Say '  Do not deploy. Run the rollback now:'
    Say ''
    Say "    $rollbackCmd" -Color White
    Say ''
    Say "  (equivalently, manually:"
    Say "     psql -h $ConnHost -p $ConnPort -U $ConnUser -d $DbName -1 -f `"$restoreSqlPath`" )"
    exit 7
}

Say '  All checks passed.' -Color Green
Say ''
Say '  Next steps for you:'
Say '    1. Re-run the app on a phone: booking form must still submit, and a'
Say '       receptionist must still see Billing and Appointments as before.'
Say '    2. Only then deploy. Do not run `supabase db push` (it would apply 47 more'
Say '       files, including data backfills).'
Say "    3. Rollback, if needed, and it is safe at any time:  $rollbackCmd"
exit 0
