# ENA DENTAL AUDIT — Package Integrity Verification Script
# Runs inside Sandbox to verify the SHA-256 integrity of all staged files.

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$packageRoot = Split-Path -Parent $scriptDir
$manifestPath = Join-Path $packageRoot "MANIFEST_SHA256.csv"

Write-Host "====================================================" -ForegroundColor Cyan
Write-Host " ENA DENTAL AUDIT — PHASE A PACKAGE INTEGRITY CHECK " -ForegroundColor Cyan
Write-Host "====================================================" -ForegroundColor Cyan

if (-not (Test-Path $manifestPath)) {
    Write-Error "MANIFEST_SHA256.csv not found at: $manifestPath"
    exit 1
}

$manifest = Import-Csv $manifestPath
$allPassed = $true

foreach ($row in $manifest) {
    $filePath = Join-Path $packageRoot $row.relative_path
    if (-not (Test-Path $filePath)) {
        Write-Host "[-] MISSING: $($row.relative_path)" -ForegroundColor Red
        $allPassed = $false
        continue
    }

    # Normalize LF for text files to avoid CRLF mismatch across environments
    $content = [System.IO.File]::ReadAllText($filePath)
    $contentLf = $content -replace "`r`n", "`n"
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($contentLf)
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    $hashBytes = $sha256.ComputeHash($bytes)
    $actualHash = -join ($hashBytes | ForEach-Object { "{0:x2}" -f $_ })

    if ($actualHash -eq $row.sha256_hash) {
        Write-Host "[+] MATCH:   $($row.relative_path)" -ForegroundColor Green
    } else {
        # Check raw binary hash fallback
        $rawHash = (Get-FileHash -Path $filePath -Algorithm SHA256).Hash.ToLower()
        if ($rawHash -eq $row.sha256_hash) {
            Write-Host "[+] MATCH (raw): $($row.relative_path)" -ForegroundColor Green
        } else {
            Write-Host "[-] MISMATCH: $($row.relative_path)" -ForegroundColor Red
            Write-Host "    Expected: $($row.sha256_hash)"
            Write-Host "    Actual:   $actualHash"
            $allPassed = $false
        }
    }
}

if ($allPassed) {
    Write-Host "`n>>> ALL PACKAGE FILES VERIFIED 100% <<<" -ForegroundColor Green
    exit 0
} else {
    Write-Host "`n>>> INTEGRITY CHECK FAILED <<<" -ForegroundColor Red
    exit 1
}
