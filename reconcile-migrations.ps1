<#
    ==============================================================================
    Minadent | reconcile the migration history table (records 037-053)
    ==============================================================================

    This script records the 17 out-of-band migrations (037-053) in
    supabase_migrations.schema_migrations WITHOUT applying any DDL or data
    changes. It only writes bookkeeping rows so `supabase db push` stops
    seeing them as pending.

    Usage:
      1. Edit the ONE marked line below ($DatabasePassword).
      2. .\reconcile-migrations.ps1
    ==============================================================================
#>

[CmdletBinding()]
param(
    [string] $RepoRoot = 'C:\Users\mosta\Desktop\Minadent-Audit\Minadent-Audit\artifacts\minadent',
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
$PoolerRegion = 'eu-west-1'
$PoolerIndex  = '1'
$ProjectRef   = 'gkxkihdibkmpryopbkkz'
$DirectHost   = "db.$ProjectRef.supabase.co"
$PoolerUser   = "postgres.$ProjectRef"
$DbName       = 'postgres'

$MigrationFile = 'supabase\migrations\20261010_reconcile_migration_history.sql'

function Say  { param([string]$m, [string]$Color) if ($Color) { Write-Host $m -ForegroundColor $Color } else { Write-Host $m } }
function Step { param([string]$m) Write-Host ''; Write-Host "== $m" -ForegroundColor Cyan }
function Die  { param([string]$m, [int]$code = 1) Write-Host ''; Write-Host "ABORT: $m" -ForegroundColor Red; exit $code }

# GATE 1 -- password placeholder
Step 'Gate 1/4  password placeholder'
if ($DatabasePassword -eq 'PASTE_THE_SUPABASE_DATABASE_PASSWORD_HERE' -or $DatabasePassword -eq '' -or $DatabasePassword -match 'PASTE_|YOUR-PASSWORD|CHANGE_ME|xxxx') {
    Say ''
    Say 'REFUSING TO RUN: the database password placeholder has not been replaced.' -Color Yellow
    Say "  Edit `$DatabasePassword in this script."
    Say '  Nothing was changed. Exiting.' -Color Green
    exit 2
}
Say '  Password placeholder replaced (value not shown).'

# GATE 2 -- locate the migration file
Step 'Gate 2/4  migration file'
$migPath = Join-Path $RepoRoot $MigrationFile
if (-not (Test-Path -LiteralPath $migPath)) { Die "migration file not found: $migPath" }
$body = [System.IO.File]::ReadAllText($migPath)
Say "  file: $migPath ($($body.Length) bytes)"

# GATE 3 -- locate psql
Step 'Gate 3/4  psql'
function Find-Psql {
    $found = New-Object System.Collections.Generic.List[string]
    $cmd = Get-Command 'psql' -ErrorAction SilentlyContinue
    if ($cmd) { $found.Add($cmd.Source) }
    foreach ($b in @('C:\Program Files\PostgreSQL','C:\Program Files (x86)\PostgreSQL','C:\ProgramData\chocolatey\bin','C:\tools')) {
        if (-not (Test-Path -LiteralPath $b)) { continue }
        if ((Get-Item -LiteralPath $b).PSIsContainer) {
            Get-ChildItem -LiteralPath $b -Directory -ErrorAction SilentlyContinue | ForEach-Object {
                foreach ($rel in @('bin\psql.exe','tools\bin\psql.exe','pgsql\bin\psql.exe')) {
                    $p = Join-Path $_.FullName $rel
                    if (Test-Path -LiteralPath $p) { $found.Add($p) }
                }
            }
        }
    }
    foreach ($r in @((Join-Path $env:USERPROFILE 'scoop\apps'),(Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'),(Join-Path $env:LOCALAPPDATA 'Programs'))) {
        if (Test-Path -LiteralPath $r) {
            Get-ChildItem -LiteralPath $r -Recurse -Filter 'psql.exe' -File -Depth 6 -ErrorAction SilentlyContinue | ForEach-Object { $found.Add($_.FullName) }
        }
    }
    foreach ($p in $found.ToArray() | Select-Object -Unique) {
        try { $null = & $p '--version' 2>&1; if ($LASTEXITCODE -eq 0) { return $p } } catch { }
    }
    return $null
}
$PsqlExe = Find-Psql
if (-not $PsqlExe) {
    Say 'psql was NOT found. Install PostgreSQL client tools.' -Color Yellow
    Say '  winget install --id PostgreSQL.PostgreSQL -e'
    exit 3
}
Say "  psql: $PsqlExe"

# Connection
$env:PGPASSWORD = $DatabasePassword
$env:PGOPTIONS = '-c lock_timeout=10s -c statement_timeout=600s -c client_min_messages=warning'
$env:PGAPPNAME = 'minadent-reconcile-migrations'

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
        try { $null = [System.Net.Dns]::GetHostAddresses($c); Say "    pooler resolves: $c"; return $c } catch { }
    }
    return $null
}

Step 'Connecting'
$ConnHost = $null; $ConnPort = '5432'; $ConnUser = $null
try {
    Invoke-Psql -SqlArgs @('-c','SELECT 1;') -Host_ $DirectHost -Port_ '5432' -User_ 'postgres' -Label 'direct' -Quiet | Out-Null
    $ConnHost = $DirectHost; $ConnUser = 'postgres'
    Say "  connected: direct  $DirectHost`:5432"
} catch {
    Say '  direct failed; retrying via pooler' -Color Yellow
    $ph = Resolve-PoolerHost
    if (-not $ph) { Die 'no pooler host resolved' 4 }
    Invoke-Psql -SqlArgs @('-c','SELECT 1;') -Host_ $ph -Port_ '5432' -User_ $PoolerUser -Label 'pooler' -Quiet | Out-Null
    $ConnHost = $ph; $ConnUser = $PoolerUser
    Say "  connected: pooler  $ph`:5432"
}

# GATE 4 -- confirmation
Step 'Gate 4/4  confirmation'
Say ''
Say '  ========================================================================='
Say '   RECONCILIATION: records 17 out-of-band migrations (037-053)'
Say "   host    : $ConnHost`:$ConnPort"
Say "   project : $ProjectRef"
Say ''
Say '   This writes ONLY bookkeeping rows to schema_migrations.'
Say '   No DDL, no data changes. Idempotent (ON CONFLICT DO NOTHING).'
Say '  ========================================================================='
Say ''
$answer = Read-Host '  Type YES to record the migrations, anything else to abort'
if ($answer -cne 'YES') {
    Say '  Aborted. Nothing was changed.' -Color Green
    exit 5
}

# Apply
Step 'Recording migrations'
try {
    Invoke-Psql -SqlArgs @('-f', $migPath) -Host_ $ConnHost -Port_ $ConnPort -User_ $ConnUser -Label 'reconcile' | Out-Null
} catch {
    Say "  FAILED: $($_.Exception.Message)" -Color Red
    exit 6
}
Say '  Done.' -Color Green

Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
Remove-Item Env:\PGAPPNAME -ErrorAction SilentlyContinue
exit 0
