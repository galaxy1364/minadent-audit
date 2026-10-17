$ErrorActionPreference = "Stop"
$reviewDir = Join-Path $PSScriptRoot "minadent-phase-a-e2e-review"
$zipPath = Join-Path $PSScriptRoot "minadent-phase-a-e2e-review.zip"

if (Test-Path $zipPath) {
    Remove-Item $zipPath -Force
}

Write-Host "Compressing $reviewDir to $zipPath..." -ForegroundColor Cyan
Compress-Archive -Path "$reviewDir\*" -DestinationPath $zipPath -CompressionLevel Optimal

$item = Get-Item $zipPath
$sizeKB = [math]::Round($item.Length / 1KB, 2)
$fileCount = (Get-ChildItem -Path $reviewDir -Recurse -File).Count

Write-Host "`n>>> Done! Archive created successfully. <<<" -ForegroundColor Green
Write-Host "Path:       $zipPath" -ForegroundColor Yellow
Write-Host "File Count: $fileCount" -ForegroundColor Yellow
Write-Host "Size:       $sizeKB KB" -ForegroundColor Yellow
