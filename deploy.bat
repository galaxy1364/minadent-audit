@echo off
chcp 65001 >nul
echo ==========================================================
echo   Minadent v3.8.1 - International Standards & Ergonomics
echo   Target: https://minadent-audit.vercel.app
echo ==========================================================

echo Starting deployment at %date% %time% > deploy-log.txt
echo [1/4] Staging files...
git add -A >> deploy-log.txt 2>&1

echo [2/4] Committing v3.8.1 changes...
git commit -m "feat(standards-v3.8.1): Layout multi-tier wide desktop expansion, ConfirmAction & AI command bar dark mode, mobile bottom-sheet ergonomics, WCAG 40px touch targets, Vazirmatn ligature enhancements, and test suite" >> deploy-log.txt 2>&1

echo [3/4] Pushing to GitHub origin main...
git pull origin main --rebase >> deploy-log.txt 2>&1
git push origin main >> deploy-log.txt 2>&1

echo [4/4] Deploying to Vercel...
node scripts/deploy-vercel.mjs >> deploy-log.txt 2>&1
if %ERRORLEVEL% NEQ 0 (
  npx --yes vercel deploy --prod --yes >> deploy-log.txt 2>&1
)

echo ==========================================================
type deploy-log.txt
echo ==========================================================
echo Deployment output has been written to deploy-log.txt
echo ==========================================================
pause
