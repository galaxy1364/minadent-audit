<#
    ==============================================================================
    Minadent | rollback runner for the 051 / 052 DDL migrations
    ==============================================================================

    Reverses exactly what run-migrations.ps1 applied, using the restore script
    that run-migrations.ps1 generated BEFORE it touched anything:

      1. RLS enablement on the eight tables 051 touched, back to its prior value.
      2. Every RLS policy on those eight tables, dropped and recreated from the
         captured prior definitions (051 replaced them wholesale).
      3. staff_manage_booking_requests on online_booking_requests, recreated from
         the captured definition (052 replaced it).
      4. The seven obr_* CHECK constraints 052 added, dropped -- but only those
         that were absent from the pre-state capture.

    Why this and not scripts/restore-production.mjs: that script restores ROWS.
    Both of these migrations are DDL, so a row restore cannot undo them. This is
    the only rollback path that exists for them.

    The restore script is executed in a single transaction: it either fully
    reverts or changes nothing.

    Usage:
      1. Edit the ONE marked line below ($DatabasePassword).
      2. .\rollback-migrations.ps1                     (uses the newest capture)
      3. .\rollback-migrations.ps1 -BackupDir <path>   (a specific capture)
      4. .\rollback-migrations.ps1 -List               (show available captures)
    ==============================================================================
#>

[CmdletBinding()]
param(
    [string] $BackupRoot = 'C:\Users\mosta\Desktop\Minadent-Audit\backups\ddl-051-052',
    # Leave empty to use the most recent capture.
    [string] $BackupDir  = '',
    [switch] $List
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$global:LASTEXITCODE = 0

# ==============================================================================
# >>> EDIT THIS ONE LINE (must match run-migrations.ps1) <<<
# ==============================================================================
$DatabasePassword = 'PASTE_THE_SUPABASE_DATABASE_PASSWORD_HERE'
# ==============================================================================
# ------------------------------------------------------------------------------
# POOLER DEFAULTS -- VERIFIED READ-ONLY 2026-10-02, DO NOT "TIDY" THESE
# Must stay identical to run-migrations.ps1; a rollback that cannot reach the
# database is worse than no rollback.
#
# Previously $PoolerRegion = 'ap-south-1' and $PoolerIndex = '0'. Both wrong.
# Index 0 rejects this project in all twelve probed regions with
# "tenant/user postgres.gkxkihdibkmpryopbkkz not found".
#
# WHY THE POOLER IS MANDATORY HERE: the direct host
# db.gkxkihdibkmpryopbkkz.supabase.co does not resolve on this machine. Not a
# bad project ref, not an auth failure -- this machine's resolver returns no
# AAAA records for anything (ipv6.google.com fails too) and a Supabase direct
# host is IPv6-only, so it is unreachable by construction here.
#
# WHY THE INDEX CANNOT BE DERIVED FROM THE REGION: it is allocated per project
# and is not a function of the region. Copy both from Supabase Dashboard >
# Project > Connect > Session pooler (session mode -- this script runs DDL).
# ------------------------------------------------------------------------------
$PoolerRegion = 'eu-west-1'
$PoolerIndex  = '1'

$ProjectRef = 'gkxkihdibkmpryopbkkz'
$DirectHost = "db.$ProjectRef.supabase.co"
$PoolerUser = "postgres.$ProjectRef"      # pooler username is postgres.<REF>, NOT postgres
$DbName     = 'postgres'

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-Utf8 { param([string]$Path, [string]$Text) [System.IO.File]::WriteAllText($Path, $Text, $Utf8NoBom) }

# -ForegroundColor is NOT a common parameter, so Say takes an explicit -Color.
function Say  { param([string]$m, [string]$Color) if ($Color) { Write-Host $m -ForegroundColor $Color } else { Write-Host $m } }
function Step { param([string]$m) Write-Host ''; Write-Host "== $m" -ForegroundColor Cyan }
function Die  { param([string]$m, [int]$code = 1) Write-Host ''; Write-Host "ABORT: $m" -ForegroundColor Red; exit $code }

# ------------------------------------------------------------------------------
# -List mode: show every capture, newest last. Nothing else happens.
# ------------------------------------------------------------------------------
if ($List) {
    Step 'Available pre-state captures'
    if (-not (Test-Path -LiteralPath $BackupRoot)) {
        Say "  none -- $BackupRoot does not exist. Run run-migrations.ps1 first."
        exit 0
    }
    Get-ChildItem -LiteralPath $BackupRoot -Directory | Sort-Object Name | ForEach-Object {
        $r = Join-Path $_.FullName 'restore-pre-state.sql'
        $ok = if (Test-Path -LiteralPath $r) { "restore script present ($((Get-Item -LiteralPath $r).Length) bytes)" } else { 'INCOMPLETE' }
        Write-Host ("  {0}  {1}" -f $_.Name, $ok)
    }
    exit 0
}

# ------------------------------------------------------------------------------
# GATE 1 -- refuse while the password placeholder is unreplaced. No connection,
# no file write, nothing at all.
# ------------------------------------------------------------------------------
Step 'Gate 1/5  password placeholder'
if ($DatabasePassword -eq 'PASTE_THE_SUPABASE_DATABASE_PASSWORD_HERE' -or
    $DatabasePassword -eq '' -or
    $DatabasePassword -match 'PASTE_|YOUR-PASSWORD|CHANGE_ME|xxxx') {
    Say ''
    Say 'REFUSING TO RUN: the database password placeholder has not been replaced.' -Color Yellow
    Say ''
    Say '  Edit this line in rollback-migrations.ps1:'
    Say ''
    Say "    `$DatabasePassword = 'PASTE_THE_SUPABASE_DATABASE_PASSWORD_HERE'" -Color White
    Say ''
    Say '  Password location (one line):'
    Say '  Supabase Dashboard > Project gkxkihdibkmpryopbkkz > Settings > Database > Reset password'
    Say ''
    Say '  No connection was opened and nothing was written. Exiting.' -Color Green
    exit 2
}
Say '  Password placeholder replaced (value not shown).'

# ------------------------------------------------------------------------------
# GATE 2 -- locate the restore script. Refuse to invent one.
# ------------------------------------------------------------------------------
Step 'Gate 2/5  locate the pre-state capture'
if (-not $BackupDir) {
    if (-not (Test-Path -LiteralPath $BackupRoot)) { Die "no captures found under $BackupRoot" }
    $newest = Get-ChildItem -LiteralPath $BackupRoot -Directory |
              Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'restore-pre-state.sql') } |
              Sort-Object Name | Select-Object -Last 1
    if (-not $newest) { Die "no restore-pre-state.sql under $BackupRoot -- run run-migrations.ps1 first, or pass -BackupDir" }
    $BackupDir = $newest.FullName
}
if (-not (Test-Path -LiteralPath $BackupDir)) { Die "BackupDir not found: $BackupDir" }

$restoreSql = Join-Path $BackupDir 'restore-pre-state.sql'
$jsonPath   = Join-Path $BackupDir 'pre-state.json'
if (-not (Test-Path -LiteralPath $restoreSql)) { Die "restore script missing: $restoreSql" }
$restoreText = [System.IO.File]::ReadAllText($restoreSql)
if ($restoreText.Length -lt 400) { Die "restore script is truncated ($($restoreText.Length) bytes): $restoreSql" }
$pre = $null
if (Test-Path -LiteralPath $jsonPath) {
    $jt = [System.IO.File]::ReadAllText($jsonPath)
    try { $pre = $jt | ConvertFrom-Json } catch { $pre = $null }
}
Say "  capture   : $BackupDir"
Say "  restore   : $restoreSql ($($restoreText.Length) bytes)"
if ($pre) {
    Say "  captured  : $($pre.captured_at_utc)  policies=$(@($pre.rbac_table_policies).Count) obr=$(@($pre.obr_constraints).Count) booking=$(@($pre.booking_policies).Count)"
} else {
    Say '  warning   : pre-state.json is missing or unreadable; post-checks will be name-only.'
}

# ------------------------------------------------------------------------------
# GATE 3 -- locate psql, or print install instructions and stop.
# ------------------------------------------------------------------------------
Step 'Gate 3/5  psql'
function Find-Psql {
    $found = New-Object System.Collections.Generic.List[string]
    $cmd = Get-Command 'psql' -ErrorAction SilentlyContinue
    if ($cmd) { $found.Add($cmd.Source) }
    foreach ($b in @('C:\Program Files\PostgreSQL','C:\Program Files (x86)\PostgreSQL',
                     'C:\ProgramData\chocolatey\lib','C:\ProgramData\chocolatey\bin','C:\tools')) {
        if (-not (Test-Path -LiteralPath $b)) { continue }
        if ((Get-Item -LiteralPath $b).PSIsContainer) {
            Get-ChildItem -LiteralPath $b -Directory -ErrorAction SilentlyContinue | ForEach-Object {
                foreach ($rel in @('bin\psql.exe','tools\bin\psql.exe','pgsql\bin\psql.exe')) {
                    $p = Join-Path $_.FullName $rel
                    if (Test-Path -LiteralPath $p) { $found.Add($p) }
                }
            }
        } else {
            Get-ChildItem -LiteralPath $b -Filter 'psql.exe' -File -ErrorAction SilentlyContinue |
                ForEach-Object { $found.Add($_.FullName) }
        }
    }
    foreach ($r in @((Join-Path $env:USERPROFILE 'scoop\apps'),
                     (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'),
                     (Join-Path $env:LOCALAPPDATA 'Programs'))) {
        if (Test-Path -LiteralPath $r) {
            Get-ChildItem -LiteralPath $r -Recurse -Filter 'psql.exe' -File -Depth 6 -ErrorAction SilentlyContinue |
                ForEach-Object { $found.Add($_.FullName) }
        }
    }
    foreach ($p in $found.ToArray() | Select-Object -Unique) {
        try { $null = & $p '--version' 2>&1; if ($LASTEXITCODE -eq 0) { return $p } } catch { }
    }
    return $null
}
$PsqlExe = Find-Psql
if (-not $PsqlExe) {
    Say ''
    Say 'psql was NOT found. Install the PostgreSQL client tools, e.g.:' -Color Yellow
    Say '  winget install --id PostgreSQL.PostgreSQL -e'
    Say '  choco install postgresql16'
    Say '  scoop install postgresql'
    Say '  https://www.enterprisedb.com/download-postgresql-binaries  (libpq only)'
    Say ''
    Say 'Nothing was connected to and nothing was changed.' -Color Green
    exit 3
}
Say "  psql: $PsqlExe"

# ------------------------------------------------------------------------------
# GATE 4 -- print the target and require explicit confirmation from stdin.
# ------------------------------------------------------------------------------
Step 'Gate 4/5  confirmation'
Say ''
Say '  ========================================================================='
Say '   ROLLBACK TARGET (LIVE PRODUCTION)'
Say "   project : $ProjectRef"
Say "   capture : $BackupDir"
Say ''
Say '   WILL REVERSE (schema only, no row data):'
Say '     - the eight clinic_authenticated_rbac* policies on the eight tables'
Say '     - the pre-051 policies on those tables, recreated as they were'
Say '     - staff_manage_booking_requests on online_booking_requests'
Say '     - the obr_* CHECK constraints that 052 added'
Say ''
Say '   NOTE: this restores the ROLE-BLIND USING (true) policies that 051 closed.'
Say '   Run it only to undo the migration, then fix and re-run 051.'
Say '  ========================================================================='
Say ''
$answer = Read-Host '  Type YES to roll back production, anything else to abort'
if ($answer -cne 'YES') {
    Say ''
    Say '  Aborted by operator. Nothing was changed.' -Color Green
    exit 5
}

# ------------------------------------------------------------------------------
# Connection. Password via PGPASSWORD only, never on the command line.
# ------------------------------------------------------------------------------
$env:PGPASSWORD  = $DatabasePassword
$env:PGOPTIONS   = '-c lock_timeout=10s -c statement_timeout=600s -c client_min_messages=warning'
$env:PGAPPNAME   = 'minadent-ddl-rollback'

function Invoke-Psql {
    param([string[]]$SqlArgs, [string]$Host_, [string]$Port_, [string]$User_, [string]$Label, [switch]$Quiet)
    $argv = @('-X','-q','-v','ON_ERROR_STOP=1','-h',$Host_,'-p',$Port_,'-U',$User_,'-d',$DbName) + $SqlArgs
    $out = & $PsqlExe @argv 2>&1
    $code = $LASTEXITCODE
    if (-not $Quiet -and $out) { $out | ForEach-Object { Write-Host "    $_" } }
    if ($code -ne 0) { throw "$Label failed (psql exit $code)" }
    return @($out | ForEach-Object { "$_" })
}

function Resolve-PoolerHost {
    $regions = @($PoolerRegion,'ap-south-1','ap-southeast-1','me-central-1','eu-central-1','us-west-2','us-east-1','sa-east-1')
    foreach ($r in ($regions | Select-Object -Unique)) {
        $c = "aws-$PoolerIndex-$r.pooler.supabase.com"
        try { $null = [System.Net.Dns]::GetHostAddresses($c); Say "    pooler host resolves: $c"; return $c } catch { }
    }
    return $null
}

Step 'Connecting'
$ConnHost = $null; $ConnPort = $null; $ConnUser = $null
try {
    Invoke-Psql -SqlArgs @('-c','SELECT 1;') -Host_ $DirectHost -Port_ '5432' -User_ 'postgres' -Label 'direct' -Quiet | Out-Null
    $ConnHost = $DirectHost; $ConnPort = '5432'; $ConnUser = 'postgres'
    Say "  connected: direct  $DirectHost`:5432 as postgres"
} catch {
    Say '  direct (IPv6) failed; retrying via the shared Session pooler (IPv4)' -Color Yellow
    $ph = Resolve-PoolerHost
    if (-not $ph) { Die 'no pooler host resolved. Dashboard > Connect > Session pooler, then pass -PoolerHostOverride. Nothing was changed.' 4 }
    Invoke-Psql -SqlArgs @('-c','SELECT 1;') -Host_ $ph -Port_ '5432' -User_ $PoolerUser -Label 'pooler' -Quiet | Out-Null
    $ConnHost = $ph; $ConnPort = '5432'; $ConnUser = $PoolerUser
    Say "  connected: POOLER (session mode)  $ph`:5432 as $PoolerUser"
}

# ------------------------------------------------------------------------------
# Apply the restore inside one transaction.
# ------------------------------------------------------------------------------
Step 'Applying rollback'
$wrapper = Join-Path $BackupDir '_rollback-wrapper.sql'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($wrapper, ("-- rollback wrapper: BEGIN, restore-pre-state.sql, COMMIT`nBEGIN;`n" + $restoreText + "`nCOMMIT;`n"), $utf8)
try {
    Invoke-Psql -SqlArgs @('-f', $wrapper) -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'rollback' | Out-Null
} catch {
    Say ''
    Say "  ROLLBACK FAILED: $($_.Exception.Message)" -Color Red
    Say '  The transaction was rolled back, so the database is still in the'
    Say '  post-migration state. Inspect the psql output above.'
    exit 6
}
Say '  COMMITTED.'

# ------------------------------------------------------------------------------
# GATE 5 -- verify the restore actually matches the capture.
# ------------------------------------------------------------------------------
Step 'Gate 5/5  verification'
$results = New-Object System.Collections.Generic.List[object]
function Add-Check {
    param([string]$Name, [bool]$Ok, [string]$Detail)
    $results.Add([pscustomobject]@{ Check = $Name; Ok = $Ok; Detail = $Detail })
    $tag = if ($Ok) { 'PASS' } else { 'FAIL' }
    $col = if ($Ok) { 'Green' } else { 'Red' }
    Write-Host ("  [{0}] {1}  {2}" -f $tag, $Name, $Detail) -ForegroundColor $col
}

$rbacTables = @('payment_plans','doctor_schedules','personal_finance_items','lab_orders',
                'cash_register_sessions','sms_templates','notification_logs','sms_logs')
$tblArr = ($rbacTables | ForEach-Object { "'$_'" }) -join ','
$fourNames = (@('clinic_authenticated_rbac','clinic_authenticated_rbac_write','clinic_authenticated_rbac_update','clinic_authenticated_rbac_delete') | ForEach-Object { "'$_'" }) -join ','

$r = Invoke-Psql -SqlArgs @('-t','-A','-c',
    "SELECT count(*)::text FROM pg_policies WHERE schemaname='public' AND tablename = ANY (ARRAY[$tblArr]) AND policyname IN (ARRAY[$fourNames]);") -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'check rbac gone' -Quiet
$left = ($r | Select-Object -Last 1).Trim()
Add-Check 'no clinic_authenticated_rbac* policy remains' ([int]$left -eq 0) "found=$left expected=0"

if ($pre) {
    # Name-set equality with the capture, per table.
    $expectLines = @($pre.rbac_table_policies | ForEach-Object { "$($_.tablename)|$($_.policyname)" } | Sort-Object -Unique)
    $live = Invoke-Psql -SqlArgs @('-t','-A','-c',
        "SELECT tablename || '|' || policyname FROM pg_policies WHERE schemaname='public' AND tablename = ANY (ARRAY[$tblArr]) ORDER BY 1;") -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'check policy set' -Quiet
    $liveLines = @($live | Where-Object { "$_".Trim() -ne '' } | ForEach-Object { "$_".Trim() } | Sort-Object -Unique)
    $onlyLive = @(Compare-Object $expectLines $liveLines | Where-Object { $_.SideIndicator -eq '=>' })
    $onlyCap  = @(Compare-Object $expectLines $liveLines | Where-Object { $_.SideIndicator -eq '<=' })
    Add-Check 'policy names on the 8 tables match the pre-state capture exactly' `
             ($onlyLive.Count -eq 0 -and $onlyCap.Count -eq 0) `
             ("captured=$($expectLines.Count) live=$($liveLines.Count) unexpected=$($onlyLive.Count) missing=$($onlyCap.Count)" +
              $(if ($onlyLive.Count) { "  extra: $($onlyLive.InputObject -join ',')" }) +
              $(if ($onlyCap.Count)  { "  lost: $($onlyCap.InputObject -join ',')" }))

    # The restored staff policy must be the role-blind USING (true) form again.
    $capStaff = @($pre.booking_policies | Where-Object { $_.policyname -eq 'staff_manage_booking_requests' })[0]
    if ($capStaff) {
        $liveWcRaw = Invoke-Psql -SqlArgs @('-t','-A','-c',
            "SELECT coalesce(with_check,'') FROM pg_policies WHERE schemaname='public' AND tablename='online_booking_requests' AND policyname='staff_manage_booking_requests';") -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'check staff policy' -Quiet
        $liveWc  = (($liveWcRaw | Select-Object -Last 1).Trim())
        $capNorm = (([string]$capStaff.with_check) -replace '\s+', '')
        $liveNorm = ($liveWc -replace '\s+', '')
        if ($capNorm -eq $liveNorm) {
            Add-Check 'staff_manage_booking_requests restored to its captured WITH CHECK' $true "matches capture"
        } else {
            Add-Check 'staff_manage_booking_requests restored to its captured WITH CHECK' $false `
                     "captured=[$capNorm] live=[$liveNorm] (a re-parsed expression may re-parenthesise; compare by eye if this is the only failure)"
        }
    }

    $expectObr = @($pre.obr_constraints | ForEach-Object { $_.conname } | Sort-Object -Unique)
    $liveObr = @(Invoke-Psql -SqlArgs @('-t','-A','-c',
        "SELECT conname FROM pg_constraint WHERE conrelid = to_regclass('public.online_booking_requests') AND left(conname::text,4)='obr_' ORDER BY 1;") -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'check obr' -Quiet |
        Where-Object { "$_".Trim() -ne '' } | ForEach-Object { "$_".Trim() } | Sort-Object -Unique)
    $obrDiff = @(Compare-Object $expectObr $liveObr)
    Add-Check 'obr_* constraint set matches the pre-state capture exactly' `
             ($obrDiff.Count -eq 0) `
             ("captured=$($expectObr.Count) live=$($liveObr.Count)" + $(if ($obrDiff.Count) { "  diff: $($obrDiff.InputObject -join ',')" } else { '' }))
} else {
    Add-Check 'deep comparison against the capture' $false 'pre-state.json unavailable; only the rbac-drop check ran'
}

Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
Remove-Item Env:\PGAPPNAME   -ErrorAction SilentlyContinue

$failed = @($results | Where-Object { -not $_.Ok })
Say ''
if ($failed.Count -gt 0) {
    Write-Host '  ROLLBACK VERIFICATION FAILED.' -ForegroundColor Red
    Say '  The restore script committed, but the live schema does not match the'
    Say '  capture. Do not deploy. Review the diff above against:'
    Say "    $restoreSql"
    exit 7
}

Say '  Rollback complete and verified.' -Color Green
Say '  Note: the role-blind USING (true) policies are back, which is the pre-051'
Say '  state. Fix 051 and re-run run-migrations.ps1.'
exit 0
