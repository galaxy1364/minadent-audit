// TScanOcclusionStudio.tsx — Digital Occlusion & T-Scan Force-Balance Biomechanics Studio
// Implements Kerstein Disclusion Time Reduction (DTR), Center of Force (COF) & Bite Force Heatmap
import React, { useState, useMemo } from 'react'
import { evaluateDigitalOcclusion, ToothForceReading, DigitalOcclusionReport } from '../lib/digitalOcclusionTScanEngine'
import { Card, Button, Badge, showToast } from './ui'
import { h } from '../lib/haptics'
import { createTScanRecording } from '../lib/api'
import { clinicLocalDate } from '../lib/clinicDate'
import { escapeHtml } from '../lib/printDocument'
import { Sliders, AlertTriangle, CheckCircle2, Zap, Clock, Copy, Printer, Save, Loader2, Target } from 'lucide-react'

interface TScanOcclusionStudioProps {
  patientId?: string
  patientName?: string
  onSavePlan?: (report: DigitalOcclusionReport, notes: string) => Promise<void>
}

// 16 Maxillary Arch Teeth for T-Scan Heatmap
const ARCH_TEETH: { fdi: number; side: 'R' | 'L'; zone: 'POSTERIOR' | 'ANTERIOR'; x: number; y: number }[] = [
  // Right Quadrant (18 -> 11)
  { fdi: 18, side: 'R', zone: 'POSTERIOR', x: 70, y: 260 },
  { fdi: 17, side: 'R', zone: 'POSTERIOR', x: 75, y: 215 },
  { fdi: 16, side: 'R', zone: 'POSTERIOR', x: 85, y: 170 },
  { fdi: 15, side: 'R', zone: 'POSTERIOR', x: 100, y: 130 },
  { fdi: 14, side: 'R', zone: 'POSTERIOR', x: 120, y: 95 },
  { fdi: 13, side: 'R', zone: 'ANTERIOR', x: 145, y: 70 },
  { fdi: 12, side: 'R', zone: 'ANTERIOR', x: 170, y: 55 },
  { fdi: 11, side: 'R', zone: 'ANTERIOR', x: 195, y: 50 },
  // Left Quadrant (21 -> 28)
  { fdi: 21, side: 'L', zone: 'ANTERIOR', x: 225, y: 50 },
  { fdi: 22, side: 'L', zone: 'ANTERIOR', x: 250, y: 55 },
  { fdi: 23, side: 'L', zone: 'ANTERIOR', x: 275, y: 70 },
  { fdi: 24, side: 'L', zone: 'POSTERIOR', x: 300, y: 95 },
  { fdi: 25, side: 'L', zone: 'POSTERIOR', x: 320, y: 130 },
  { fdi: 26, side: 'L', zone: 'POSTERIOR', x: 335, y: 170 },
  { fdi: 27, side: 'L', zone: 'POSTERIOR', x: 345, y: 215 },
  { fdi: 28, side: 'L', zone: 'POSTERIOR', x: 350, y: 260 },
]

export function TScanOcclusionStudio({
  patientId = 'pt-demo',
  patientName = 'بیمار اکلوزال',
  onSavePlan,
}: TScanOcclusionStudioProps) {
  // ── State for Occlusal Parameters ──
  const [leftSideForcePercent, setLeftSideForcePercent] = useState<number>(51.5)
  const [anteriorForcePercent, setAnteriorForcePercent] = useState<number>(10.0)

  // Disclusion Time in Seconds
  const [rightLateralDtSec, setRightLateralDtSec] = useState<number>(0.32)
  const [leftLateralDtSec, setLeftLateralDtSec] = useState<number>(0.34)
  const [protrusiveDtSec, setProtrusiveDtSec] = useState<number>(0.28)

  const [hasHeadaches, setHasHeadaches] = useState<boolean>(false)
  const [selectedToothFdi, setSelectedToothFdi] = useState<number>(16)
  const [saving, setSaving] = useState<boolean>(false)

  // Individual tooth forces map (percentage of total bite force)
  const [toothForces, setToothForces] = useState<Record<number, { percent: number; isImplantOrPorcelain: boolean }>>({
    18: { percent: 4.5, isImplantOrPorcelain: false },
    17: { percent: 11.0, isImplantOrPorcelain: false },
    16: { percent: 14.5, isImplantOrPorcelain: true },
    15: { percent: 7.0, isImplantOrPorcelain: false },
    14: { percent: 6.5, isImplantOrPorcelain: false },
    13: { percent: 2.0, isImplantOrPorcelain: false },
    12: { percent: 1.5, isImplantOrPorcelain: false },
    11: { percent: 1.5, isImplantOrPorcelain: false },
    21: { percent: 1.5, isImplantOrPorcelain: false },
    22: { percent: 1.5, isImplantOrPorcelain: false },
    23: { percent: 2.0, isImplantOrPorcelain: false },
    24: { percent: 7.0, isImplantOrPorcelain: false },
    25: { percent: 7.5, isImplantOrPorcelain: false },
    26: { percent: 13.5, isImplantOrPorcelain: true },
    27: { percent: 12.0, isImplantOrPorcelain: false },
    28: { percent: 6.0, isImplantOrPorcelain: false },
  })

  // Derived Right side force percentage
  const rightSideForcePercent = Number((100 - leftSideForcePercent).toFixed(1))
  const posteriorForcePercent = Number((100 - anteriorForcePercent).toFixed(1))

  // ── Engine Evaluation ──
  const individualForcesList: ToothForceReading[] = useMemo(() => {
    return Object.entries(toothForces).map(([fdiStr, val]) => ({
      toothFdi: parseInt(fdiStr, 10),
      percentageOfTotalForce: val.percent,
      hasPorcelainRestorationOrImplant: val.isImplantOrPorcelain,
    }))
  }, [toothForces])

  const report = useMemo<DigitalOcclusionReport>(() => {
    return evaluateDigitalOcclusion({
      patientId,
      leftSideForcePercentage: leftSideForcePercent,
      rightSideForcePercentage: rightSideForcePercent,
      anteriorForcePercentage: anteriorForcePercent,
      posteriorForcePercentage: posteriorForcePercent,
      rightLateralDisclusionTimeSeconds: rightLateralDtSec,
      leftLateralDisclusionTimeSeconds: leftLateralDtSec,
      protrusiveDisclusionTimeSeconds: protrusiveDtSec,
      individualToothForces: individualForcesList,
      hasMyofascialTmdHeadaches: hasHeadaches,
    })
  }, [
    patientId,
    leftSideForcePercent,
    rightSideForcePercent,
    anteriorForcePercent,
    posteriorForcePercent,
    rightLateralDtSec,
    leftLateralDtSec,
    protrusiveDtSec,
    individualForcesList,
    hasHeadaches,
  ])

  // Center of Force (COF) calculation
  // Offset along X-axis: 210 is center. Left side shifts > 210, Right side shifts < 210.
  const cofX = 210 + (leftSideForcePercent - 50) * 4
  // Y-axis: Anterior load shifts upwards (< 160), Posterior load shifts downwards (> 160)
  const cofY = 160 + (posteriorForcePercent - 88) * 3

  // Update single tooth force
  const handleUpdateToothForce = (fdi: number, newPercent: number, isImplant?: boolean) => {
    setToothForces((prev) => ({
      ...prev,
      [fdi]: {
        percent: newPercent,
        isImplantOrPorcelain: isImplant !== undefined ? isImplant : prev[fdi]?.isImplantOrPorcelain || false,
      },
    }))
  }

  // Preset: Introduce Force Spike on Tooth 26
  const handleSetSpikePreset = () => {
    h.warning()
    setToothForces((prev) => ({
      ...prev,
      26: { percent: 27.5, isImplantOrPorcelain: true },
      16: { percent: 8.5, isImplantOrPorcelain: false },
    }))
    setLeftSideForcePercent(64.0)
    showToast('info', 'پرزنت تمرکز بحرانی نیرو (Force Spike > 25%) روی دندان ۲۶ فعال شد')
  }

  // Preset: Introduce Pathologic Disclusion Time (> 0.5s)
  const handleSetProlongedDtPreset = () => {
    h.warning()
    setRightLateralDtSec(1.25)
    setLeftLateralDtSec(0.95)
    setProtrusiveDtSec(0.85)
    setHasHeadaches(true)
    showToast('info', 'پرزنت زمان دیسکلوژن پاتولوژیک و اینترفرانس طرفی فعال شد')
  }

  // Reset to Ideal Balanced MIP
  const handleResetIdeal = () => {
    h.confirm()
    setLeftSideForcePercent(50.2)
    setAnteriorForcePercent(10.0)
    setRightLateralDtSec(0.28)
    setLeftLateralDtSec(0.3)
    setProtrusiveDtSec(0.26)
    setHasHeadaches(false)
    setToothForces({
      18: { percent: 5.0, isImplantOrPorcelain: false },
      17: { percent: 11.5, isImplantOrPorcelain: false },
      16: { percent: 13.0, isImplantOrPorcelain: false },
      15: { percent: 7.0, isImplantOrPorcelain: false },
      14: { percent: 6.5, isImplantOrPorcelain: false },
      13: { percent: 2.0, isImplantOrPorcelain: false },
      12: { percent: 1.5, isImplantOrPorcelain: false },
      11: { percent: 1.5, isImplantOrPorcelain: false },
      21: { percent: 1.5, isImplantOrPorcelain: false },
      22: { percent: 1.5, isImplantOrPorcelain: false },
      23: { percent: 2.0, isImplantOrPorcelain: false },
      24: { percent: 6.5, isImplantOrPorcelain: false },
      25: { percent: 7.5, isImplantOrPorcelain: false },
      26: { percent: 13.0, isImplantOrPorcelain: false },
      27: { percent: 12.0, isImplantOrPorcelain: false },
      28: { percent: 5.0, isImplantOrPorcelain: false },
    })
    showToast('success', 'حالت تعادل اکلوزال فیزیولوژیک (۵۰/۵۰) بازنشانی شد')
  }

  // Copy T-Scan Report
  const handleCopyReport = () => {
    h.confirm()
    const text = `📊 گزارش آنالیز دیجیتال تی-اسکن و بیومکانیک اکلوژن (T-Scan DTR)
بیمار: ${patientName}
--------------------------------------------------
توزیع نیروی دوطرفه: سمت چپ ${leftSideForcePercent.toFixed(1)}٪ | سمت راست ${rightSideForcePercent.toFixed(1)}٪
وضعیت تعادل: ${report.forceBalanceStatusFa}
نیروی قدامی/خلفی: قدامی ${anteriorForcePercent.toFixed(1)}٪ | خلفی ${posteriorForcePercent.toFixed(1)}٪
زمان دیسکلوژن لترال راست: ${rightLateralDtSec.toFixed(2)}s | لترال چپ: ${leftLateralDtSec.toFixed(2)}s
تشخیص دیسکلوژن: ${report.disclusionTimeDiagnosisFa}
${report.isForceSpikeDetected ? `⚠️ تمرکز بحرانی نیرو (Force Spike) روی دندان ${report.highestForceToothFdi} (${report.highestForcePercent}٪)` : 'فاقد اسپایک خطرناک نیرو'}
${report.clinicalCoronoplastyGuidanceFa.length > 0 ? `دستورات کرونوپلاستی DTR:\n• ${report.clinicalCoronoplastyGuidanceFa.join('\n• ')}` : ''}
--------------------------------------------------
سامانه هوشمند مینادنت (Minadent T-Scan Occlusion Engine)`

    navigator.clipboard.writeText(text)
    showToast('success', 'گزارش تی-اسکن اکلوزال کپی شد')
  }

  // Print Occlusal Report
  const handlePrint = () => {
    h.tap()
    const printWin = window.open('', '_blank', 'width=800,height=900')
    if (!printWin) return

    const html = `
      <html dir="rtl" lang="fa">
        <head>
          <title>آنالیز دیجیتال اکلوژن T-Scan — ${escapeHtml(patientName)}</title>
          <style>
            body { font-family: Tahoma, Arial, sans-serif; padding: 32px; color: #1e293b; background: #fff; line-height: 1.6; }
            .header { border-bottom: 3px solid #0284c7; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
            .title { font-size: 20px; font-weight: bold; color: #0369a1; margin: 0; }
            .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
            .card-title { font-weight: bold; font-size: 14px; color: #334155; margin-bottom: 8px; }
            .stat-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 16px; }
            .warn { background: #fff1f2; border-right: 4px solid #f43f5e; padding: 12px; margin-bottom: 16px; color: #9f1239; font-size: 13px; }
            .footer { margin-top: 32px; font-size: 11px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 12px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">کارنامه آنالیز دیجیتال اکلوژن و تعادل نیرو (T-Scan)</h1>
              <p style="margin: 4px 0 0 0; color: #64748b; font-size: 13px;">پایش زمان دیسکلوژن (DTR) و تداخل‌های اکلوزال عضلات جونده</p>
            </div>
            <div style="text-align: left;">
              <span style="font-size: 14px; font-weight: bold;">بیمار: ${escapeHtml(patientName)}</span>
            </div>
          </div>

          <div class="stat-grid">
            <div class="card">
              <div class="card-title">توزیع نیروی دوطرفه فک (Bilateral Balance)</div>
              <p>سمت چپ: <strong>${leftSideForcePercent.toFixed(1)}٪</strong> | سمت راست: <strong>${rightSideForcePercent.toFixed(1)}٪</strong></p>
              <p>${escapeHtml(report.forceBalanceStatusFa)}</p>
            </div>
            <div class="card">
              <div class="card-title">زمان دیسکلوژن طرفی (Disclusion Time)</div>
              <p>لترال راست: <strong>${rightLateralDtSec.toFixed(2)}s</strong> | لترال چپ: <strong>${leftLateralDtSec.toFixed(2)}s</strong></p>
              <p>${escapeHtml(report.disclusionTimeDiagnosisFa)}</p>
            </div>
          </div>

          ${
            report.occlusalTraumaRiskAlertsFa.length > 0
              ? `
            <div class="warn">
              <strong>هشدارهای ترومای اکلوزال و آسیب بافتی:</strong><br/>
              ${report.occlusalTraumaRiskAlertsFa.map((a) => `• ${escapeHtml(a)}`).join('<br/>')}
            </div>
          `
              : ''
          }

          <div class="card">
            <div class="card-title">دستور کار کرونوپلاستی دقیق (DTR Coronoplasty Guidance)</div>
            ${
              report.clinicalCoronoplastyGuidanceFa.length > 0
                ? `
              <ul>
                ${report.clinicalCoronoplastyGuidanceFa.map((g) => `<li>${escapeHtml(g)}</li>`).join('')}
              </ul>
            `
                : '<p>نیازی به تراش انتخابی اکلوژن وجود ندارد؛ تماس‌ها کاملاً فیزیولوژیک هستند.</p>'
            }
          </div>

          <div class="footer">
            کلینیک تخصصی دندانپزشکی مینادنت • استودیو آنالیز دیجیتال تی-اسکن (DTR Protocol)
          </div>
        </body>
      </html>
    `
    printWin.document.write(html)
    printWin.document.close()
    printWin.focus()
  }

  // Save Plan
  const handleSave = async () => {
    setSaving(true)
    try {
      const toothForceArray = Object.entries(toothForces).map(([fdiStr, data]) => ({
        tooth_fdi: Number(fdiStr),
        percent: data.percent,
        is_implant_or_crown: data.isImplantOrPorcelain,
      }))

      await createTScanRecording({
        patient_id: patientId,
        doctor_id: null,
        recording_date: clinicLocalDate(),
        left_side_force_percent: leftSideForcePercent,
        right_side_force_percent: rightSideForcePercent,
        anterior_force_percent: anteriorForcePercent,
        posterior_force_percent: posteriorForcePercent,
        right_lateral_dt_sec: rightLateralDtSec,
        left_lateral_dt_sec: leftLateralDtSec,
        protrusive_dt_sec: protrusiveDtSec,
        is_balanced: report.isOcclusalBalanceHarmonious,
        is_dtr_indicated: report.isDtrTherapyIndicated,
        highest_force_tooth_fdi: report.highestForceToothFdi ?? null,
        highest_force_percent: report.highestForcePercent ?? null,
        tooth_forces: toothForceArray,
        notes: `Balance: ${report.forceBalanceStatusFa}. DT: ${report.disclusionTimeDiagnosisFa}`,
      })

      if (onSavePlan) {
        await onSavePlan(report, `T-Scan Occlusion: L=${leftSideForcePercent}%/R=${rightSideForcePercent}%`)
      }
      h.confirm()
      showToast('success', 'آنالیز دیجیتال اکلوژن تی-اسکن در پایگاه داده محلی و پرونده بیمار ذخیره شد')
    } catch (err) {
      console.error(err)
      showToast('error', 'خطا در ثبت آنالیز تی-اسکن')
    } finally {
      setSaving(false)
    }
  }

  const selectedToothData = toothForces[selectedToothFdi] || { percent: 5.0, isImplantOrPorcelain: false }

  return (
    <div className="space-y-6 animate-fade-in" dir="rtl">
      {/* ── Studio Header Banner ── */}
      <Card className="p-4 sm:p-6 bg-gradient-to-r from-amber-900/10 via-orange-900/10 to-indigo-900/10 dark:from-amber-950/40 dark:via-orange-950/40 dark:to-indigo-950/40 border-amber-500/30">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-600 text-white flex items-center justify-center shadow-lg shadow-amber-600/20">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-800 dark:text-slate-100">
                  استودیو آنالیز دیجیتال تی-اسکن و اکلوژن (T-Scan DTR)
                </h2>
                <Badge
                  color={
                    report.isOcclusalBalanceHarmonious ? 'success' : report.isForceSpikeDetected ? 'danger' : 'warning'
                  }
                >
                  {report.isOcclusalBalanceHarmonious
                    ? 'اکلوژن متعادل ۵۰/۵۰'
                    : report.isForceSpikeDetected
                      ? 'اسپایک بحرانی نیرو'
                      : 'نیاز به تعدیل DTR'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                نقشه حرارتی توزیع نیروهای فک، پایش مرکز فشار (COF) و پروتکل کاهش زمان دیسکلوژن (Kerstein DTR)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="secondary" size="sm" onClick={handleCopyReport} title="کپی خلاصه گزارش">
              <Copy className="w-4 h-4 ml-1.5" />
              کپی
            </Button>
            <Button variant="secondary" size="sm" onClick={handlePrint} title="چاپ کارنامه اکلوزال">
              <Printer className="w-4 h-4 ml-1.5" />
              چاپ
            </Button>
            <Button variant="primary" size="sm" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 ml-1.5 animate-spin" /> : <Save className="w-4 h-4 ml-1.5" />}
              ثبت در پرونده
            </Button>
          </div>
        </div>
      </Card>

      {/* ── Preset Simulation Buttons ── */}
      <Card className="p-3 bg-white dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 text-xs">
          <span className="font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap ml-2">
            سناریوهای شبیه‌سازی بیومکانیک:
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetIdeal}
              className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold hover:bg-emerald-100 flex items-center gap-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              تعادل کامل ۵۰/۵۰
            </button>
            <button
              type="button"
              onClick={handleSetSpikePreset}
              className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-semibold hover:bg-rose-100 flex items-center gap-1"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              اسپایک ایمپلنت (#۲۶ {'>'} ۲۰٪)
            </button>
            <button
              type="button"
              onClick={handleSetProlongedDtPreset}
              className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold hover:bg-amber-100 flex items-center gap-1"
            >
              <Clock className="w-3.5 h-3.5" />
              دیسکلوژن طولانی و اسپاسم ماستر (DT {'>'} ۰.۵s)
            </button>
          </div>
        </div>
      </Card>

      {/* ── Main Dual Layout: 2D Heatmap & Diagnostic Controls ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ── Left Column: 2D Dental Arch Heatmap (7 cols) ── */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="p-4 sm:p-6 bg-slate-900 text-slate-100 relative overflow-hidden border-slate-800">
            <div className="flex items-center justify-between mb-3 text-xs">
              <span className="font-bold flex items-center gap-1.5 text-amber-400">
                <Target className="w-4 h-4" />
                نقشه توزیع نیرو و مرکز بار اکلوزال (Center of Force Heatmap)
              </span>
              <div className="flex items-center gap-2">
                <span className="text-3xs bg-slate-800 px-2 py-0.5 rounded text-slate-300 font-mono">
                  L: {leftSideForcePercent.toFixed(1)}% | R: {rightSideForcePercent.toFixed(1)}%
                </span>
              </div>
            </div>

            {/* SVG 2D Arch Canvas */}
            <div className="relative flex justify-center items-center py-2 bg-slate-950/70 rounded-xl border border-slate-800">
              <svg viewBox="0 0 420 320" className="w-full max-w-[420px] h-auto drop-shadow-2xl">
                <defs>
                  {/* Subtle Grid Pattern */}
                  <pattern id="archGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.8" />
                  </pattern>

                  {/* Force Heatmap Gradients */}
                  <radialGradient id="spikeGlow">
                    <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.9" />
                    <stop offset="70%" stopColor="#e11d48" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#be123c" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Grid Background */}
                <rect width="420" height="320" fill="url(#archGrid)" />

                {/* Arch Guideline Curve */}
                <path
                  d="M 70 260 C 70 120, 140 40, 210 40 C 280 40, 350 120, 350 260"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />

                {/* Midline Axis */}
                <line x1="210" y1="20" x2="210" y2="300" stroke="#475569" strokeWidth="1.5" strokeDasharray="3 3" />
                <text x="215" y="310" fill="#64748b" fontSize="9">
                  خط وسط دندانی (Midline)
                </text>

                {/* Left / Right Hemisphere Indicators */}
                <text x="110" y="295" fill="#94a3b8" fontSize="11" fontWeight="bold">
                  سمت راست ({rightSideForcePercent.toFixed(1)}٪)
                </text>
                <text x="260" y="295" fill="#94a3b8" fontSize="11" fontWeight="bold">
                  سمت چپ ({leftSideForcePercent.toFixed(1)}٪)
                </text>

                {/* Individual Teeth Force Heatmap Nodes */}
                {ARCH_TEETH.map((tooth) => {
                  const tData = toothForces[tooth.fdi] || { percent: 5.0, isImplantOrPorcelain: false }
                  const isSpike = tData.percent > 20.0
                  const isSelected = selectedToothFdi === tooth.fdi

                  // Color based on force tier
                  let fillColor = '#10b981' // Green < 8%
                  let strokeColor = '#059669'
                  if (tData.percent >= 20.0) {
                    fillColor = '#e11d48' // Red Spike
                    strokeColor = '#ffe4e6'
                  } else if (tData.percent >= 15.0) {
                    fillColor = '#f97316' // Orange
                    strokeColor = '#c2410c'
                  } else if (tData.percent >= 8.0) {
                    fillColor = '#eab308' // Amber
                    strokeColor = '#a16207'
                  }

                  const nodeRadius = Math.max(12, Math.min(24, 10 + tData.percent * 0.6))

                  return (
                    <g
                      key={tooth.fdi}
                      className="cursor-pointer transition-all"
                      onClick={() => {
                        h.tap()
                        setSelectedToothFdi(tooth.fdi)
                      }}
                    >
                      {/* Spike Pulsating Aura */}
                      {isSpike && (
                        <circle
                          cx={tooth.x}
                          cy={tooth.y}
                          r={nodeRadius + 10}
                          fill="url(#spikeGlow)"
                          className="animate-pulse"
                        />
                      )}

                      {/* Selection Highlight */}
                      {isSelected && (
                        <circle
                          cx={tooth.x}
                          cy={tooth.y}
                          r={nodeRadius + 4}
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth="2.5"
                        />
                      )}

                      {/* Tooth Node */}
                      <circle
                        cx={tooth.x}
                        cy={tooth.y}
                        r={nodeRadius}
                        fill={fillColor}
                        stroke={strokeColor}
                        strokeWidth={tData.isImplantOrPorcelain ? 2.5 : 1.5}
                        className="transition-all duration-300 hover:scale-110"
                      />

                      {/* Tooth FDI Number */}
                      <text
                        x={tooth.x}
                        y={tooth.y - 1}
                        fill="#ffffff"
                        fontSize="9"
                        fontWeight="bold"
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        {tooth.fdi}
                      </text>

                      {/* Percentage Label */}
                      <text
                        x={tooth.x}
                        y={tooth.y + 10}
                        fill="#ffffff"
                        fontSize="7"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        {tData.percent.toFixed(1)}%
                      </text>

                      {/* Implant Indicator Badge */}
                      {tData.isImplantOrPorcelain && (
                        <circle cx={tooth.x + nodeRadius - 3} cy={tooth.y - nodeRadius + 3} r="3" fill="#38bdf8" />
                      )}
                    </g>
                  )
                })}

                {/* ── Center of Force (COF) Marker ── */}
                <g className="transition-all duration-500">
                  <circle cx={cofX} cy={cofY} r="14" fill="#38bdf8" fillOpacity="0.25" className="animate-ping" />
                  <circle cx={cofX} cy={cofY} r="7" fill="#0284c7" stroke="#ffffff" strokeWidth="2" />
                  <line x1={cofX - 10} y1={cofY} x2={cofX + 10} y2={cofY} stroke="#ffffff" strokeWidth="1.5" />
                  <line x1={cofX} y1={cofY - 10} x2={cofX} y2={cofY + 10} stroke="#ffffff" strokeWidth="1.5" />
                  <rect x={cofX + 12} y={cofY - 10} width="65" height="18" rx="4" fill="#0f172a" opacity="0.9" />
                  <text x={cofX + 16} y={cofY + 3} fill="#38bdf8" fontSize="9" fontWeight="bold">
                    مرکز بار (COF)
                  </text>
                </g>
              </svg>
            </div>

            {/* Heatmap Legend */}
            <div className="flex items-center justify-between text-3xs text-slate-400 mt-3 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                <span>بهینه ({'<'} ۸٪)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                <span>متوسط (۸-۱۵٪)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
                <span>بالا (۱۵-۲۰٪)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 inline-block animate-pulse" />
                <span className="text-rose-400 font-bold">اسپایک تخریبی ({'>'} ۲۰٪)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-sky-400 inline-block" />
                <span>ایمپلنت / پرسلن</span>
              </div>
            </div>
          </Card>

          {/* ── Selective Coronoplasty Guidance Card ── */}
          <Card className="p-4 sm:p-5 bg-white dark:bg-slate-900 space-y-3">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 border-b pb-2 border-slate-200 dark:border-slate-800">
              <Zap className="w-4 h-4 text-amber-600" />
              پروتکل درمانی کرونوپلاستی دقیق (DTR & Equilibration Guidance)
            </h3>

            <div className="space-y-2.5 text-xs">
              {report.clinicalCoronoplastyGuidanceFa.length > 0 ? (
                report.clinicalCoronoplastyGuidanceFa.map((step, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/50 flex items-start gap-2"
                  >
                    <span className="w-5 h-5 rounded-full bg-amber-600 text-white flex items-center justify-center text-3xs font-bold shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="text-amber-800 dark:text-amber-300 text-2xs leading-relaxed font-semibold">{step}</p>
                  </div>
                ))
              ) : (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300 text-2xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  اکلوژن کاملاً پایدار، متقارن و فاقد اینترفرانس طرفی است. نیازی به تراش انتخابی وجود ندارد.
                </div>
              )}

              {/* Trauma & Risk Alerts */}
              {report.occlusalTraumaRiskAlertsFa.length > 0 && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/30 rounded-xl border border-rose-300 dark:border-rose-800/50 text-rose-800 dark:text-rose-300">
                  <span className="font-bold block mb-1 flex items-center gap-1 text-2xs">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    هشدارهای ترومای اکلوزال و آسیب مکانیکی:
                  </span>
                  <ul className="list-disc list-inside text-3xs space-y-1">
                    {report.occlusalTraumaRiskAlertsFa.map((alert, i) => (
                      <li key={i}>{alert}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* ── Right Column: Dynamic Sliders & Selected Tooth Editor (5 cols) ── */}
        <div className="lg:col-span-5 space-y-4">
          {/* Selected Tooth Force Editor */}
          <Card className="p-4 sm:p-5 bg-white dark:bg-slate-900 space-y-3 border-2 border-indigo-500/30">
            <div className="flex items-center justify-between border-b pb-2 border-slate-200 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-indigo-600" />
                تنظیم بار دندان شماره #{selectedToothFdi}
              </span>
              <Badge
                color={
                  selectedToothData.percent > 20 ? 'danger' : selectedToothData.percent > 12 ? 'warning' : 'success'
                }
              >
                {selectedToothData.percent.toFixed(1)}% از کل نیرو
              </Badge>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-600 dark:text-slate-400">سهم دندان از نیروی بایت:</span>
                <span
                  className={`font-mono font-bold ${selectedToothData.percent > 20 ? 'text-rose-600 font-black' : 'text-slate-800 dark:text-slate-200'}`}
                >
                  {selectedToothData.percent.toFixed(1)}٪
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="35.0"
                step="0.5"
                value={selectedToothData.percent}
                onChange={(e) => handleUpdateToothForce(selectedToothFdi, parseFloat(e.target.value))}
                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">
                {selectedToothData.percent > 20
                  ? 'بیش از ۲۰٪: تمرکز بحرانی نیرو (Force Spike) و ریسک شکست پرسلن/استخوان'
                  : 'کمتر از ۲۰٪: محدوده ایمن فیزیولوژیک'}
              </span>

              <label className="flex items-center gap-2 cursor-pointer text-xs pt-2">
                <input
                  type="checkbox"
                  checked={selectedToothData.isImplantOrPorcelain}
                  onChange={(e) =>
                    handleUpdateToothForce(selectedToothFdi, selectedToothData.percent, e.target.checked)
                  }
                  className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                />
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  دارای روکش تمام‌سرامیک، زیرکونیا یا فیکسچر ایمپلنت
                </span>
              </label>
            </div>
          </Card>

          {/* Occlusal Balance & Disclusion Sliders */}
          <Card className="p-4 sm:p-5 bg-white dark:bg-slate-900 space-y-4">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 border-b pb-2 border-slate-200 dark:border-slate-800">
              <Sliders className="w-4 h-4 text-amber-600" />
              سنجه‌های تعادل دوطرفه و زمان دیسکلوژن (DTR)
            </h3>

            {/* Left vs Right Force Balance Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  تعادل بار راست / چپ (Right / Left Balance):
                </span>
                <span className="font-mono font-bold text-amber-600">
                  {leftSideForcePercent.toFixed(1)}% L / {rightSideForcePercent.toFixed(1)}% R
                </span>
              </div>
              <input
                type="range"
                min="35.0"
                max="65.0"
                step="0.5"
                value={leftSideForcePercent}
                onChange={(e) => setLeftSideForcePercent(parseFloat(e.target.value))}
                className="w-full accent-amber-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">
                {Math.abs(leftSideForcePercent - 50) <= 2
                  ? 'محدوده متعادل ایده‌آل (۵۰٪ ± ۲٪)'
                  : `عدم تقارن ${Math.abs(leftSideForcePercent - rightSideForcePercent).toFixed(1)}٪ — ریسک اسپاسم عضله ماستر`}
              </span>
            </div>

            {/* Anterior vs Posterior Force Loading */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  سهم دندان‌های قدامی (Anterior Load):
                </span>
                <span
                  className={`font-mono font-bold ${anteriorForcePercent > 18 ? 'text-rose-600' : 'text-emerald-600'}`}
                >
                  {anteriorForcePercent.toFixed(1)}٪
                </span>
              </div>
              <input
                type="range"
                min="4.0"
                max="30.0"
                step="0.5"
                value={anteriorForcePercent}
                onChange={(e) => setAnteriorForcePercent(parseFloat(e.target.value))}
                className="w-full accent-emerald-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">
                محدوده نرمال در MIP: ۸ تا ۱۲ درصد (خلفی: ۸۸ تا ۹۲ درصد)
              </span>
            </div>

            {/* Disclusion Time - Right Lateral */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  زمان دیسکلوژن حرکت طرفی راست (Right DT):
                </span>
                <span
                  className={`font-mono font-bold ${rightLateralDtSec >= 0.5 ? 'text-rose-600' : 'text-emerald-600'}`}
                >
                  {rightLateralDtSec.toFixed(2)} ثانیه
                </span>
              </div>
              <input
                type="range"
                min="0.10"
                max="2.00"
                step="0.05"
                value={rightLateralDtSec}
                onChange={(e) => setRightLateralDtSec(parseFloat(e.target.value))}
                className="w-full accent-amber-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
            </div>

            {/* Disclusion Time - Left Lateral */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  زمان دیسکلوژن حرکت طرفی چپ (Left DT):
                </span>
                <span
                  className={`font-mono font-bold ${leftLateralDtSec >= 0.5 ? 'text-rose-600' : 'text-emerald-600'}`}
                >
                  {leftLateralDtSec.toFixed(2)} ثانیه
                </span>
              </div>
              <input
                type="range"
                min="0.10"
                max="2.00"
                step="0.05"
                value={leftLateralDtSec}
                onChange={(e) => setLeftLateralDtSec(parseFloat(e.target.value))}
                className="w-full accent-amber-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
            </div>

            {/* TMD Symptoms Checkbox */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-rose-700 dark:text-rose-400">
                <input
                  type="checkbox"
                  checked={hasHeadaches}
                  onChange={(e) => setHasHeadaches(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500 w-4 h-4"
                />
                <span className="font-semibold">
                  بیمار از سردردهای تنشی صبحگاهی و دردهای مایوفاشیال گیجگاهی شکایت دارد
                </span>
              </label>
            </div>
          </Card>

          {/* Diagnosis Summary Card */}
          <Card
            className={`p-4 sm:p-5 border-2 ${
              report.isOcclusalBalanceHarmonious
                ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500'
                : report.isForceSpikeDetected
                  ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-500'
                  : 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-500'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`p-2.5 rounded-xl ${
                  report.isOcclusalBalanceHarmonious
                    ? 'bg-emerald-600 text-white'
                    : report.isForceSpikeDetected
                      ? 'bg-rose-600 text-white'
                      : 'bg-amber-600 text-white'
                }`}
              >
                {report.isOcclusalBalanceHarmonious ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div className="space-y-1 text-xs">
                <span className="font-black text-sm block text-slate-900 dark:text-slate-100">{report.summaryFa}</span>
                <p className="font-semibold text-slate-700 dark:text-slate-300">{report.disclusionTimeDiagnosisFa}</p>
                <p className="text-3xs text-slate-500 dark:text-slate-400 pt-1">
                  پروتکل استاندارد Kerstein DTR جهت قطع فیدبک عضلانی ماستر و رفع فشارهای مخرب اینترفرانس دندان‌های خلفی.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
