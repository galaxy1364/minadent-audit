# Minadent v3.8.0 — Turnkey Automated Deploy Script
# Run this in PowerShell to push to GitHub and deploy to Vercel (minadent-audit)

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  Minadent v3.8.1 — International Standards & Ergonomics  " -ForegroundColor Cyan
Write-Host "  Target: https://minadent-audit.vercel.app              " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$ErrorActionPreference = "Stop"

try {
    Write-Host "`n[1/4] Staging all modified and new files..." -ForegroundColor Yellow
    git add -A
    Write-Host "✓ Files staged successfully." -ForegroundColor Green

    Write-Host "`n[2/4] Committing v3.8.1 international standards & ergonomics release..." -ForegroundColor Yellow
    $status = git status --porcelain
    if ($status) {
        git commit -m "feat(standards-v3.8.1): Layout multi-tier wide desktop expansion, ConfirmAction & AI command bar dark mode, mobile bottom-sheet ergonomics, WCAG 40px touch targets, Vazirmatn ligature enhancements, and test suite"
        Write-Host "✓ Commit created successfully." -ForegroundColor Green
    } else {
        Write-Host "ℹ No pending changes to commit." -ForegroundColor Gray
    }

    Write-Host "`n[3/4] Pulling latest and pushing changes to GitHub origin main..." -ForegroundColor Yellow
    git pull origin main --rebase
    git push origin main
    Write-Host "✓ Pushed to GitHub main. Vercel webhook triggered automatically!" -ForegroundColor Green

    Write-Host "`n[4/4] Triggering direct Vercel production deployment..." -ForegroundColor Yellow
    npx --yes vercel deploy --prod --yes
    Write-Host "✓ Vercel production deploy finished." -ForegroundColor Green

    Write-Host "`n==========================================================" -ForegroundColor Green
    Write-Host "🎉 SUCCESS! Minadent v3.8.1 is now live on:" -ForegroundColor Green
    Write-Host "   https://minadent-audit.vercel.app" -ForegroundColor Green
    Write-Host "==========================================================" -ForegroundColor Green

} catch {
    Write-Host "`n❌ Error during deployment: $_" -ForegroundColor Red
    exit 1
}
