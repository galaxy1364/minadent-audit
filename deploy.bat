@echo off
chcp 65001 >nul
echo ==========================================================
echo   Minadent v3.8.0 - Full-Spectrum Deployment Pipeline
echo   Target: https://minadent-audit.vercel.app
echo ==========================================================

echo Starting deployment at %date% %time% > deploy-log.txt
echo [1/4] Staging files...
git add -A >> deploy-log.txt 2>&1

echo [2/4] Committing v3.8.0 changes...
git commit -m "feat(clinical-safety-v3.8.0): endodontic irrigation safety, All-on-4 biomechanics, Malamed anesthesia MRD, cryptographic signatures, Dexie v16 persistence & mobile ergonomics (v3.8.0)" >> deploy-log.txt 2>&1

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
