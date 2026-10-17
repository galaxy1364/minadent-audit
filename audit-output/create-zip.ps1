$ErrorActionPreference = "Stop"
$transferDir = Join-Path $PSScriptRoot "chatgpt-transfer"
$zipPath = Join-Path $PSScriptRoot "minadent-phase-a-chatgpt-audit.zip"

if (Test-Path $zipPath) {
    Remove-Item $zipPath -Force
}

Write-Host "Compressing $transferDir to $zipPath..."
Compress-Archive -Path "$transferDir\*" -DestinationPath $zipPath -CompressionLevel Optimal

$item = Get-Item $zipPath
$sizeKB = [math]::Round($item.Length / 1KB, 2)
$fileCount = (Get-ChildItem -Path $transferDir -Recurse -File).Count

Write-Host "Done! File: $zipPath"
Write-Host "Size: $sizeKB KB"
Write-Host "Files: $fileCount"
