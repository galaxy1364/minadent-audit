// PeriodontalPlasticStudio.tsx — Periodontal Plastic Surgery & Cairo Root Coverage Studio
// Implements Cairo (2011) Classification (RT1, RT2, RT3), MCAT Tunnel Technique & Connective Tissue Grafting (SCTG/CAF)
import React, { useState, useMemo } from 'react'
import { evaluatePeriodontalPlasticSurgery, PeriodontalPlasticReport } from '../lib/periodontalPlasticSurgeryEngine'
import { Card, Button, Badge, showToast } from './ui'
import { toPersianDigits } from '../lib/persianDate'
import { clinicLocalDate } from '../lib/clinicDate'
import { escapeHtml } from '../lib/printDocument'
import { h } from '../lib/haptics'
import { createPerioPlasticCase } from '../lib/api'
import {
  Scissors,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Shield,
  Sliders,
  Droplet,
  Copy,
  Printer,
  AlertOctagon,
  Cigarette,
  Save,
  Loader2,
} from 'lucide-react'

interface PeriodontalPlasticStudioProps {
  patientId?: string
  patientName?: string
  initialToothFdi?: number
  onSavePlan?: (report: PeriodontalPlasticReport, notes: string) => Promise<void>
}

export function PeriodontalPlasticStudio({
  patientId = 'pt-demo',
  patientName = 'بیمار پریودنتال',
  initialToothFdi = 11,
  onSavePlan,
}: PeriodontalPlasticStudioProps) {
  // ── State for Clinical Recession Parameters ──
  const [toothFdi, setToothFdi] = useState<number>(initialToothFdi)
  const [isAestheticZone, setIsAestheticZone] = useState<boolean>(true)
  const [buccalRecessionDepthMm, setBuccalRecessionDepthMm] = useState<number>(3.0)
  const [interproximalAttachmentLossMm, setInterproximalAttachmentLossMm] = useState<number>(0.0)
  const [keratinizedTissueWidthMm, setKeratinizedTissueWidthMm] = useState<number>(1.5)
  const [gingivalThicknessMm, setGingivalThicknessMm] = useState<number>(0.7)
  const [hasNccl, setHasNccl] = useState<boolean>(false)
  const [isSmoker, setIsSmoker] = useState<boolean>(false)
  const [saving, setSaving] = useState<boolean>(false)

  // ── Engine Evaluation ──
  const report = useMemo<PeriodontalPlasticReport>(() => {
    return evaluatePeriodontalPlasticSurgery({
      patientId,
      toothFdi,
      isAestheticZone,
      buccalRecessionDepthMm,
      interproximalAttachmentLossMm,
      keratinizedTissueWidthMm,
      gingivalThicknessMm,
      hasNonCariousCervicalLesionNccl: hasNccl,
      patientIsActiveSmoker: isSmoker,
    })
  }, [
    patientId,
    toothFdi,
    isAestheticZone,
    buccalRecessionDepthMm,
    interproximalAttachmentLossMm,
    keratinizedTissueWidthMm,
    gingivalThicknessMm,
    hasNccl,
    isSmoker,
  ])

  // Handle Tooth Selection
  const handleToothChange = (fdi: number) => {
    h.tap()
    setToothFdi(fdi)
    // Automatically flag anterior teeth as aesthetic zone
    const isAnterior = [13, 12, 11, 21, 22, 23, 14, 24].includes(fdi)
    setIsAestheticZone(isAnterior)
  }

  // Copy Operative Plan to Clipboard
  const handleCopyPlan = () => {
    h.confirm()
    const text = `📋 طرح درمان جراحی پلاستیک پریودنتال و پوشش ریشه (Cairo Classification)
بیمار: ${patientName} | دندان: ${toothFdi}
--------------------------------------------------
تشخیص طبقه‌بندی کایرو: ${report.cairoClassification}
${report.cairoDescriptionFa}
پیش‌بینی پوشش ریشه (Predictability): ${report.rootCoveragePredictabilityFa}
روش جراحی انتخابی: ${report.approachNameFa}
محل برداشت پیوند: ${report.donorSiteSelectionFa}
آماده‌سازی سطح ریشه: ${report.rootSurfaceConditioningFa}
مدیریت فنوتیپ لثه: ${report.phenotypeModificationGuidanceFa}
${report.surgicalPrecautionsFa.length > 0 ? `ملاحظات جراحی:\n• ${report.surgicalPrecautionsFa.join('\n• ')}` : ''}
--------------------------------------------------
سامانه هوشمند مینادنت (Minadent Surgical Engine)`

    navigator.clipboard.writeText(text)
    showToast('success', 'طرح درمان جراحی پلاستیک لثه کپی شد')
  }

  // Print Operative Work Order
  const handlePrint = () => {
    h.tap()
    const printWin = window.open('', '_blank', 'width=800,height=900')
    if (!printWin) return

    const html = `
      <html dir="rtl" lang="fa">
        <head>
          <title>طرح جراحی پلاستیک پریودنتال — ${escapeHtml(patientName)}</title>
          <style>
            body { font-family: Tahoma, Arial, sans-serif; padding: 32px; color: #1e293b; background: #fff; line-height: 1.6; }
            .header { border-bottom: 3px solid #059669; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
            .title { font-size: 20px; font-weight: bold; color: #065f46; margin: 0; }
            .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; font-weight: bold; font-size: 13px; }
            .badge-rt1 { background: #d1fae5; color: #065f46; }
            .badge-rt2 { background: #fef3c7; color: #92400e; }
            .badge-rt3 { background: #fee2e2; color: #991b1b; }
            .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
            .card-title { font-weight: bold; font-size: 14px; color: #334155; margin-bottom: 8px; }
            .warn { background: #fffbeb; border-right: 4px solid #f59e0b; padding: 12px; margin-bottom: 16px; color: #92400e; font-size: 13px; }
            .footer { margin-top: 32px; font-size: 11px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 12px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">طرح درمان جراحی پلاستیک پریودنتال و پوشش ریشه</h1>
              <p style="margin: 4px 0 0 0; color: #64748b; font-size: 13px;">استاندارد کایرو ۲۰۱۱ و تکنیک‌های پیشرفته تونل MCAT و پیوند بافت همبند (SCTG)</p>
            </div>
            <div style="text-align: left;">
              <span style="font-size: 14px; font-weight: bold;">بیمار: ${escapeHtml(patientName)}</span><br/>
              <span style="font-size: 12px; color: #64748b;">دندان انتخابی: ${escapeHtml(String(toothFdi))}</span>
            </div>
          </div>

          <div class="card">
            <div class="card-title">تشخیص رده‌بندی کایرو (Cairo Recession Type)</div>
            <p><strong>${escapeHtml(report.cairoClassification)}:</strong> ${escapeHtml(report.cairoDescriptionFa)}</p>
            <p><strong>پیش‌بینی پوشش ریشه (Predictability):</strong> ${escapeHtml(report.rootCoveragePredictabilityFa)}</p>
          </div>

          <div class="card">
            <div class="card-title">روش جراحی و فلاپ انتخابی</div>
            <p><strong>تکنیک جراحی:</strong> ${escapeHtml(report.approachNameFa)}</p>
            <p><strong>محل برداشت پیوند (Donor Site):</strong> ${escapeHtml(report.donorSiteSelectionFa)}</p>
            <p><strong>آماده‌سازی سطح ریشه:</strong> ${escapeHtml(report.rootSurfaceConditioningFa)}</p>
            <p><strong>تغییر فنوتیپ بافتی:</strong> ${escapeHtml(report.phenotypeModificationGuidanceFa)}</p>
          </div>

          ${
            report.surgicalPrecautionsFa.length > 0
              ? `
            <div class="warn">
              <strong>هشدارها و الزامات جراحی:</strong><br/>
              ${report.surgicalPrecautionsFa.map((p) => `• ${escapeHtml(p)}`).join('<br/>')}
            </div>
          `
              : ''
          }

          <div class="footer">
            کلینیک تخصصی دندانپزشکی مینادنت • گزارش خودکار موتور محاسباتی جراحی پریودنتال
          </div>
        </body>
      </html>
    `
    printWin.document.write(html)
    printWin.document.close()
    printWin.focus()
  }

  // Save Plan Action
  const handleSave = async () => {
    setSaving(true)
    try {
      await createPerioPlasticCase({
        patient_id: patientId,
        doctor_id: null,
        exam_date: clinicLocalDate(),
        tooth_fdi: toothFdi,
        is_aesthetic_zone: isAestheticZone,
        buccal_recession_depth_mm: buccalRecessionDepthMm,
        interproximal_loss_mm: interproximalAttachmentLossMm,
        keratinized_tissue_width_mm: keratinizedTissueWidthMm,
        gingival_thickness_mm: gingivalThicknessMm,
        has_nccl: hasNccl,
        patient_is_smoker: isSmoker,
        cairo_classification: report.cairoClassification,
        surgical_approach: report.approachNameFa,
        root_coverage_predictability: report.rootCoveragePredictabilityFa,
        notes: `Cairo ${report.cairoClassification} on tooth ${toothFdi}. Donor site: ${report.donorSiteSelectionFa}`,
      })

      if (onSavePlan) {
        await onSavePlan(report, `Cairo ${report.cairoClassification} on tooth ${toothFdi}`)
      }
      h.confirm()
      showToast('success', 'طرح درمان جراحی لثه در پایگاه داده محلی و پرونده بیمار ذخیره شد')
    } catch (err) {
      console.error(err)
      showToast('error', 'خطا در ثبت طرح درمان')
    } finally {
      setSaving(false)
    }
  }

  // ── SVG Diagram Calculations ──
  // Base SVG viewBox 400 x 380
  const cejY = 170
  // Each mm of recession shifts gingival margin apically (downwards) by 12px
  const gingivalMarginY = cejY + buccalRecessionDepthMm * 11
  // Interproximal papilla loss moves interdental peak apically
  const papillaY = 145 + interproximalAttachmentLossMm * 10
  // Keratinized tissue band extends below the gingival margin
  const mgjY = gingivalMarginY + keratinizedTissueWidthMm * 9

  return (
    <div className="space-y-6 animate-fade-in" dir="rtl">
      {/* ── Studio Header Banner ── */}
      <Card className="p-4 sm:p-6 bg-gradient-to-r from-emerald-900/10 via-teal-900/10 to-cyan-900/10 dark:from-emerald-950/40 dark:via-teal-950/40 dark:to-cyan-950/40 border-emerald-500/30">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/20">
              <Scissors className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-800 dark:text-slate-100">
                  استودیو جراحی پلاستیک پریودنتال و پوشش ریشه (Cairo RT1-RT3)
                </h2>
                <Badge
                  color={
                    report.cairoClassification === 'CAIRO_RT1'
                      ? 'success'
                      : report.cairoClassification === 'CAIRO_RT2'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {report.cairoClassification}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                سنجش عمق تحلیل، افت اتصال بین‌دندانی، فنوتیپ بافت، تکنیک تونل MCAT و پیوند بافت همبند SCTG
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="secondary" size="sm" onClick={handleCopyPlan} title="کپی خلاصه طرح درمان">
              <Copy className="w-4 h-4 ml-1.5" />
              کپی طرح
            </Button>
            <Button variant="secondary" size="sm" onClick={handlePrint} title="چاپ طرح جراحی">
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

      {/* ── Tooth Quick Selector ── */}
      <Card className="p-3 bg-white dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap ml-2">
            انتخاب دندان مورد بررسی (FDI):
          </span>
          <div className="flex items-center gap-1.5">
            {[13, 12, 11, 21, 22, 23, 24, 33, 32, 31, 41, 42, 43, 44].map((fdi) => (
              <button
                key={fdi}
                type="button"
                onClick={() => handleToothChange(fdi)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all ${
                  toothFdi === fdi
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 scale-105'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {toPersianDigits(fdi)}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* ── Main Dual Layout: Visualizer & Controls ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ── Left Column: Interactive SVG Recession Visualizer (7 cols) ── */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="p-4 sm:p-6 bg-slate-900 text-slate-100 relative overflow-hidden border-slate-800">
            <div className="flex items-center justify-between mb-3 text-xs">
              <span className="font-bold flex items-center gap-1.5 text-emerald-400">
                <Sparkles className="w-4 h-4" />
                شبیه‌ساز آناتومیک تحلیل لثه و پیش‌بینی پوشش ریشه (Tooth #{toothFdi})
              </span>
              <div className="flex items-center gap-2">
                <span className="text-3xs bg-slate-800 px-2 py-0.5 rounded text-slate-300">
                  {isAestheticZone ? 'ناحیه زیبایی (Aesthetic Zone)' : 'ناحیه غیرزیبایی'}
                </span>
              </div>
            </div>

            {/* SVG Visualizer Canvas */}
            <div className="relative flex justify-center items-center py-2 bg-slate-950/60 rounded-xl border border-slate-800/80">
              <svg viewBox="0 0 400 360" className="w-full max-w-[360px] h-auto drop-shadow-2xl">
                <defs>
                  {/* Tooth Enamel Gradient */}
                  <linearGradient id="enamelGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#f1f5f9" />
                    <stop offset="50%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#e2e8f0" />
                  </linearGradient>

                  {/* Exposed Dentin/Cementum Gradient */}
                  <linearGradient id="rootGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#d97706" />
                    <stop offset="50%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>

                  {/* Keratinized Gingiva Gradient */}
                  <linearGradient id="keratinizedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f472b6" />
                    <stop offset="100%" stopColor="#ec4899" />
                  </linearGradient>

                  {/* Alveolar Mucosa (dark red) */}
                  <linearGradient id="alveolarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#be123c" />
                    <stop offset="100%" stopColor="#881337" />
                  </linearGradient>

                  {/* SCTG Connective Tissue Overlay */}
                  <linearGradient id="graftGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#34d399" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#059669" stopOpacity="0.8" />
                  </linearGradient>
                </defs>

                {/* 1. Underlying Alveolar Bone Base */}
                <rect x="50" y="160" width="300" height="190" fill="#1e293b" rx="8" />

                {/* 2. Tooth Root Structure (extends downwards) */}
                <path
                  d="M 160 170 C 160 250, 180 320, 200 330 C 220 320, 240 250, 240 170 Z"
                  fill="url(#rootGrad)"
                  stroke="#78350f"
                  strokeWidth="1.5"
                />

                {/* NCCL Wedge Abfraction Defect (if active) */}
                {hasNccl && (
                  <path
                    d={`M 158 ${cejY + 6} L 174 ${cejY + 14} L 160 ${cejY + 22} Z`}
                    fill="#78350f"
                    stroke="#451a03"
                    strokeWidth="1"
                  />
                )}

                {/* 3. Anatomical Crown (Upper section) */}
                <path
                  d="M 155 170 C 150 110, 155 70, 200 65 C 245 70, 250 110, 245 170 C 230 175, 170 175, 155 170 Z"
                  fill="url(#enamelGrad)"
                  stroke="#94a3b8"
                  strokeWidth="2"
                />

                {/* CEJ (Cementoenamel Junction) Marker Line */}
                <path
                  d="M 155 170 Q 200 176 245 170"
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="2.5"
                  strokeDasharray="4 2"
                />
                <text x="252" y="173" fill="#38bdf8" fontSize="10" fontWeight="bold">
                  CEJ اصلی
                </text>

                {/* 4. Alveolar Mucosa Layer (Below MGJ) */}
                <rect
                  x="50"
                  y={mgjY}
                  width="300"
                  height={Math.max(10, 350 - mgjY)}
                  fill="url(#alveolarGrad)"
                  opacity="0.85"
                />

                {/* 5. Keratinized Gingival Band (Between gingivalMarginY and mgjY) */}
                <path
                  d={`
                    M 50 ${papillaY}
                    C 100 ${papillaY}, 140 ${gingivalMarginY}, 200 ${gingivalMarginY}
                    C 260 ${gingivalMarginY}, 300 ${papillaY}, 350 ${papillaY}
                    L 350 ${mgjY}
                    L 50 ${mgjY}
                    Z
                  `}
                  fill="url(#keratinizedGrad)"
                  opacity="0.9"
                />

                {/* Free Gingival Margin Contour */}
                <path
                  d={`
                    M 50 ${papillaY}
                    C 100 ${papillaY}, 140 ${gingivalMarginY}, 200 ${gingivalMarginY}
                    C 260 ${gingivalMarginY}, 300 ${papillaY}, 350 ${papillaY}
                  `}
                  fill="none"
                  stroke="#fbcfe8"
                  strokeWidth="3"
                />

                {/* Interdental Papillae Peak (Mesial & Distal) */}
                <circle cx="120" cy={papillaY} r="3.5" fill="#f43f5e" />
                <circle cx="280" cy={papillaY} r="3.5" fill="#f43f5e" />
                <text x="75" y={papillaY - 6} fill="#fda4af" fontSize="9">
                  پاپیلا اینترپروگزیمال
                </text>

                {/* Mucogingival Junction (MGJ) Line */}
                <line x1="50" y1={mgjY} x2="350" y2={mgjY} stroke="#fde047" strokeWidth="1.5" strokeDasharray="3 3" />
                <text x="260" y={mgjY - 4} fill="#fde047" fontSize="9">
                  خط موکوژینژیوال (MGJ)
                </text>

                {/* Buccal Recession Depth Dimension Arrow */}
                {buccalRecessionDepthMm > 0 && (
                  <g>
                    <line
                      x1="200"
                      y1={cejY}
                      x2="200"
                      y2={gingivalMarginY}
                      stroke="#ef4444"
                      strokeWidth="2"
                      markerEnd="url(#arrow)"
                    />
                    <line x1="188" y1={cejY} x2="212" y2={cejY} stroke="#ef4444" strokeWidth="1.5" />
                    <line
                      x1="188"
                      y1={gingivalMarginY}
                      x2="212"
                      y2={gingivalMarginY}
                      stroke="#ef4444"
                      strokeWidth="1.5"
                    />
                    <rect
                      x="206"
                      y={cejY + (gingivalMarginY - cejY) / 2 - 9}
                      width="58"
                      height="18"
                      rx="4"
                      fill="#7f1d1d"
                      opacity="0.9"
                    />
                    <text
                      x="210"
                      y={cejY + (gingivalMarginY - cejY) / 2 + 4}
                      fill="#fca5a5"
                      fontSize="10"
                      fontWeight="bold"
                    >
                      {buccalRecessionDepthMm.toFixed(1)} mm
                    </text>
                  </g>
                )}

                {/* SCTG Graft Simulation Overlay if RT1 / RT2 */}
                {(report.cairoClassification === 'CAIRO_RT1' || report.cairoClassification === 'CAIRO_RT2') && (
                  <g opacity="0.65">
                    <rect
                      x="165"
                      y={cejY + 4}
                      width="70"
                      height={Math.max(12, buccalRecessionDepthMm * 11 + 10)}
                      rx="6"
                      fill="url(#graftGrad)"
                      stroke="#10b981"
                      strokeWidth="1.5"
                      strokeDasharray="2 2"
                    />
                    <text x="175" y={cejY + 20} fill="#ffffff" fontSize="9" fontWeight="bold">
                      پیوند SCTG
                    </text>
                  </g>
                )}
              </svg>
            </div>

            {/* Quick Diagnostic Ribbon under Visualizer */}
            <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-800 text-center">
              <div className="bg-slate-800/60 p-2 rounded-lg">
                <span className="text-3xs text-slate-400 block">کلاس تشخیصی کایرو</span>
                <span
                  className={`text-xs font-bold ${report.cairoClassification === 'CAIRO_RT1' ? 'text-emerald-400' : report.cairoClassification === 'CAIRO_RT2' ? 'text-amber-400' : 'text-rose-400'}`}
                >
                  {report.cairoClassification}
                </span>
              </div>
              <div className="bg-slate-800/60 p-2 rounded-lg">
                <span className="text-3xs text-slate-400 block">عرض لثه کراتینیزه (KTW)</span>
                <span
                  className={`text-xs font-bold font-mono ${keratinizedTissueWidthMm < 2.0 ? 'text-rose-400' : 'text-emerald-400'}`}
                >
                  {keratinizedTissueWidthMm.toFixed(1)} mm
                </span>
              </div>
              <div className="bg-slate-800/60 p-2 rounded-lg">
                <span className="text-3xs text-slate-400 block">فنوتیپ بافتی</span>
                <span className={`text-xs font-bold ${gingivalThicknessMm < 0.8 ? 'text-amber-400' : 'text-teal-400'}`}>
                  {gingivalThicknessMm < 0.8 ? 'نازک (< 0.8mm)' : 'ضخیم (>= 1.0mm)'}
                </span>
              </div>
            </div>
          </Card>

          {/* ── Surgical Technique & Recommendations Card ── */}
          <Card className="p-4 sm:p-5 bg-white dark:bg-slate-900 space-y-3">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 border-b pb-2 border-slate-200 dark:border-slate-800">
              <Scissors className="w-4 h-4 text-emerald-600" />
              تکنیک جراحی انتخابی و پروتکل بافت پیوندی (Flap & SCTG Design)
            </h3>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800/50">
                <span className="font-bold text-emerald-800 dark:text-emerald-300 block mb-1">
                  {report.approachNameFa}
                </span>
                <p className="text-emerald-700 dark:text-emerald-400 leading-relaxed text-2xs">
                  {report.donorSiteSelectionFa}
                </p>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="font-bold text-slate-800 dark:text-slate-200 block mb-1 flex items-center gap-1">
                  <Droplet className="w-3.5 h-3.5 text-cyan-600" />
                  آماده‌سازی شیمیایی سطح ریشه (Root Conditioning):
                </span>
                <p className="text-slate-600 dark:text-slate-400 text-2xs leading-relaxed">
                  {report.rootSurfaceConditioningFa}
                </p>
              </div>

              <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-800/50">
                <span className="font-bold text-blue-800 dark:text-blue-300 block mb-1 flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-blue-600" />
                  اصلاح فنوتیپ و پیشگیری از ریلپس:
                </span>
                <p className="text-blue-700 dark:text-blue-400 text-2xs leading-relaxed">
                  {report.phenotypeModificationGuidanceFa}
                </p>
              </div>

              {report.surgicalPrecautionsFa.length > 0 && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-300 dark:border-amber-800/50 text-amber-800 dark:text-amber-300">
                  <span className="font-bold block mb-1 flex items-center gap-1 text-2xs">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    هشدارهای بالینی قبل از جراحی:
                  </span>
                  <ul className="list-disc list-inside text-3xs space-y-1">
                    {report.surgicalPrecautionsFa.map((prec, i) => (
                      <li key={i}>{prec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* ── Right Column: Interactive Sliders & Diagnostics (5 cols) ── */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="p-4 sm:p-5 bg-white dark:bg-slate-900 space-y-4">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 border-b pb-2 border-slate-200 dark:border-slate-800">
              <Sliders className="w-4 h-4 text-emerald-600" />
              سنجه‌های بالینی تحلیل لثه (Cairo Parameters)
            </h3>

            {/* Buccal Recession Depth Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  عمق تحلیل لثه در باکال (Buccal Recession):
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {buccalRecessionDepthMm.toFixed(1)} mm
                </span>
              </div>
              <input
                type="range"
                min="0.0"
                max="8.0"
                step="0.5"
                value={buccalRecessionDepthMm}
                onChange={(e) => setBuccalRecessionDepthMm(parseFloat(e.target.value))}
                className="w-full accent-emerald-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">فاصله حاشیه آزاد لثه تا محل خط CEJ</span>
            </div>

            {/* Interproximal Attachment Loss Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  تخریب اتصال بین‌دندانی (Interproximal Loss):
                </span>
                <span
                  className={`font-mono font-bold ${interproximalAttachmentLossMm > 0 ? 'text-amber-600' : 'text-emerald-600'}`}
                >
                  {interproximalAttachmentLossMm.toFixed(1)} mm
                </span>
              </div>
              <input
                type="range"
                min="0.0"
                max="6.0"
                step="0.5"
                value={interproximalAttachmentLossMm}
                onChange={(e) => setInterproximalAttachmentLossMm(parseFloat(e.target.value))}
                className="w-full accent-emerald-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">
                {interproximalAttachmentLossMm === 0
                  ? 'صفر میلی‌متر: فاقد تخریب بین‌دندانی (شرط کلاس RT1 و پوشش ۱۰۰٪)'
                  : interproximalAttachmentLossMm <= buccalRecessionDepthMm
                    ? 'کمتر از باکال: کلاس RT2 (پوشش نسبی ۶۰-۸۰٪)'
                    : 'فراتر از باکال: کلاس RT3 (منع جراحی پوشش ریشه)'}
              </span>
            </div>

            {/* Keratinized Tissue Width (KTW) Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">عرض لثه کراتینیزه (KTW):</span>
                <span
                  className={`font-mono font-bold ${keratinizedTissueWidthMm < 2.0 ? 'text-rose-600 font-black' : 'text-emerald-600'}`}
                >
                  {keratinizedTissueWidthMm.toFixed(1)} mm
                </span>
              </div>
              <input
                type="range"
                min="0.0"
                max="6.0"
                step="0.5"
                value={keratinizedTissueWidthMm}
                onChange={(e) => setKeratinizedTissueWidthMm(parseFloat(e.target.value))}
                className="w-full accent-emerald-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">
                {keratinizedTissueWidthMm < 2.0
                  ? 'کمتر از ۲.۰ میلی‌متر: عرض ناکافی و آسیب‌پذیر نسبت به التهاب'
                  : 'بیش از ۲.۰ میلی‌متر: عرض ایده‌آل لثه کراتینیزه'}
              </span>
            </div>

            {/* Gingival Thickness Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  ضخامت بافت لثه (Phenotype Thickness):
                </span>
                <span className="font-mono font-bold text-teal-600">{gingivalThicknessMm.toFixed(1)} mm</span>
              </div>
              <input
                type="range"
                min="0.3"
                max="2.0"
                step="0.1"
                value={gingivalThicknessMm}
                onChange={(e) => setGingivalThicknessMm(parseFloat(e.target.value))}
                className="w-full accent-teal-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">
                {gingivalThicknessMm < 0.8
                  ? 'فنوتیپ نازک (< 0.8mm): الزام به پیوند همبند SCTG'
                  : 'فنوتیپ ضخیم (>= 1.0mm): مقاومت بالاتر در برابر تحلیل'}
              </span>
            </div>

            {/* Checkbox Options */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={isAestheticZone}
                  onChange={(e) => setIsAestheticZone(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                />
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  موقعیت در ناحیه قدامی / زیبایی لبخند (Aesthetic Zone)
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={hasNccl}
                  onChange={(e) => setHasNccl(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                />
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  وجود ضایعه طوقی غیرپوسیدگی / ابفرکشن (NCCL Wedge Defect)
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs text-rose-700 dark:text-rose-400">
                <input
                  type="checkbox"
                  checked={isSmoker}
                  onChange={(e) => setIsSmoker(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500 w-4 h-4"
                />
                <span className="font-semibold flex items-center gap-1">
                  <Cigarette className="w-3.5 h-3.5" />
                  بیمار مصرف‌کننده فعال دخانیات / سیگار است
                </span>
              </label>
            </div>
          </Card>

          {/* ── Predictability & Staging Summary Card ── */}
          <Card
            className={`p-4 sm:p-5 border-2 ${
              report.cairoClassification === 'CAIRO_RT1'
                ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500'
                : report.cairoClassification === 'CAIRO_RT2'
                  ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-500'
                  : 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-500'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`p-2.5 rounded-xl ${
                  report.cairoClassification === 'CAIRO_RT1'
                    ? 'bg-emerald-600 text-white'
                    : report.cairoClassification === 'CAIRO_RT2'
                      ? 'bg-amber-600 text-white'
                      : 'bg-rose-600 text-white'
                }`}
              >
                {report.cairoClassification === 'CAIRO_RT1' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : report.cairoClassification === 'CAIRO_RT2' ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <AlertOctagon className="w-5 h-5" />
                )}
              </div>
              <div className="space-y-1 text-xs">
                <span className="font-black text-sm block text-slate-900 dark:text-slate-100">
                  {report.cairoDescriptionFa}
                </span>
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  {report.rootCoveragePredictabilityFa}
                </p>
                <p className="text-3xs text-slate-500 dark:text-slate-400 pt-1">
                  طبقه‌بندی استاندارد کایرو ۲۰۱۱، جایگزین طبقه‌بندی سنتی میلر (Miller 1985) با تکیه بر سطح اتصال
                  اینترپروگزیمال.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
