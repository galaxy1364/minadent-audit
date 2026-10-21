@echo off
chcp 65001 >nul
echo ==========================================================
echo   Minadent v3.8.7 - Patient Records Audit & TS Module Fix
echo   Target: https://minadent-audit.vercel.app
echo ==========================================================

echo Starting deployment at %date% %time% > deploy-log.txt
echo [1/4] Staging files...
git add -A >> deploy-log.txt 2>&1

echo [2/4] Committing v3.8.7 changes...
git commit -m "feat(patient-detail-v3.8.7): Add explicit React import in PatientDetail.tsx for TS2686 compliance and complete 0-100 audit" >> deploy-log.txt 2>&1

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
