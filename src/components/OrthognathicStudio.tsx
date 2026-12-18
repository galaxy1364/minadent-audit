// OrthognathicStudio.tsx — Orthognathic Surgical Planning & Cephalometric Jaw Biomechanics Studio
// Implements Epker & Wolford LeFort I, BSSO, Genioplasty, and Holdaway Soft-to-Hard Prediction Ratios
import React, { useState, useMemo } from 'react'
import { evaluateOrthognathicPlan, OrthognathicSurgicalReport } from '../lib/orthognathicPlanningEngine'
import { Card, Button, Badge, showToast } from './ui'
import { h } from '../lib/haptics'
import { parseLocalizedNumber } from '../lib/persianDate'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  Scissors,
  ShieldAlert,
  Sparkles,
  Copy,
  Eye,
} from 'lucide-react'

interface OrthognathicStudioProps {
  patientId?: string
  patientName?: string
  patientAge?: number
  onSavePlan?: (report: OrthognathicSurgicalReport) => Promise<void>
}

export function OrthognathicStudio({
  patientId = 'demo-ortho-patient',
  patientName = 'بیمار کاندید جراحی فک',
  patientAge = 24,
  onSavePlan,
}: OrthognathicStudioProps) {
  // ── State for Surgical Osteotomy Movements ──
  const [skeletalClass, setSkeletalClass] = useState<
    'CLASS_II_RETROGNATHIC' | 'CLASS_III_PROGNATHIC' | 'ASYMMETRY_CROSSBITE'
  >('CLASS_II_RETROGNATHIC')
  const [leFortAdvancementMm, setLeFortAdvancementMm] = useState<number>(3.0)
  const [leFortImpactionMm, setLeFortImpactionMm] = useState<number>(2.0)
  const [bssoAdvancementMm, setBssoAdvancementMm] = useState<number>(7.0)
  const [mandibularAsymmetryShiftMm, setMandibularAsymmetryShiftMm] = useState<number>(0.0)
  const [genioplastyAdvancementMm, setGenioplastyAdvancementMm] = useState<number>(4.0)
  const [genioplastyVerticalReductionMm, setGenioplastyVerticalReductionMm] = useState<number>(0.0)
  const [transverseExpansionMm, setTransverseExpansionMm] = useState<number>(3.0)
  const [hasPreExistingIanDeficit, setHasPreExistingIanDeficit] = useState<boolean>(false)

  // Simulation View Controls
  const [showPreOpGhost, setShowPreOpGhost] = useState<boolean>(true)
  const [showSkeletalBones, setShowSkeletalBones] = useState<boolean>(true)
  const [saving, setSaving] = useState(false)

  // ── Core Engine Evaluation ──
  const surgicalPlan = useMemo<OrthognathicSurgicalReport>(() => {
    return evaluateOrthognathicPlan({
      patientId,
      skeletalClassification: skeletalClass,
      maxillaryLeFortAdvancementMm: leFortAdvancementMm,
      maxillaryLeFortImpactionMm: leFortImpactionMm,
      mandibularBssoAdvancementMm: bssoAdvancementMm,
      mandibularAsymmetryCorrectionMm: mandibularAsymmetryShiftMm,
      genioplastyAdvancementMm: genioplastyAdvancementMm,
      genioplastyVerticalReductionMm: genioplastyVerticalReductionMm,
      transverseExpansionRequiredMm: transverseExpansionMm,
      patientAgeYears: patientAge,
      hasPreExistingIanSensoryDeficit: hasPreExistingIanDeficit,
    })
  }, [
    patientId,
    skeletalClass,
    leFortAdvancementMm,
    leFortImpactionMm,
    bssoAdvancementMm,
    mandibularAsymmetryShiftMm,
    genioplastyAdvancementMm,
    genioplastyVerticalReductionMm,
    transverseExpansionMm,
    patientAge,
    hasPreExistingIanDeficit,
  ])

  // Cephalometric Angular Correlation

  // Soft-tissue pixel shifts based on Epker/Holdaway ratios:
  // 1. Upper Lip = 0.6x Maxillary Advancement
  const upperLipShiftPx = leFortAdvancementMm * 0.6 * 4
  const upperLipVerticalPx = -leFortImpactionMm * 2
  // 2. Lower Lip = 0.75x Mandibular Advancement
  const lowerLipShiftPx = bssoAdvancementMm * 0.75 * 4
  // 3. Chin Soft Tissue Pogonion = 0.9x Genioplasty + 0.75x Mandible
  const chinShiftPx = (genioplastyAdvancementMm * 0.9 + bssoAdvancementMm * 0.75) * 4
  const chinVerticalPx = -genioplastyVerticalReductionMm * 3

  const handleCopyReport = () => {
    h.tap()
    const summary = `${surgicalPlan.clinicalSummaryFa}\n\nدستورات جراحی:\n${surgicalPlan.surgicalProceduresFa.join('\n')}\n\nپیش‌بینی بافت نرم:\n${surgicalPlan.softTissueAestheticPredictionsFa.join('\n')}\n\nراهنمای تثبیت استخوانی:\n${surgicalPlan.fixationGuidanceFa}`
    navigator.clipboard.writeText(summary)
    showToast('success', 'خلاصه طرح جراحی ارتوگناتیک در کلیپ‌بورد کپی شد')
  }

  const handleSave = async () => {
    if (!onSavePlan) {
      showToast('success', 'طرح جراحی ارتوگناتیک در پرونده بیمار ثبت شد')
      return
    }
    try {
      setSaving(true)
      await onSavePlan(surgicalPlan)
      showToast('success', 'طرح جراحی ارتوگناتیک با موفقیت ذخیره شد')
    } catch {
      showToast('error', 'خطا در ذخیره‌سازی طرح جراحی')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 text-slate-800 dark:text-slate-100" dir="rtl">
      {/* ── Studio Header ── */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-cyan-700 via-teal-700 to-indigo-800 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Activity className="w-6 h-6 text-cyan-300 animate-pulse" />
            <h2 className="text-lg font-black tracking-tight">
              استودیو شبیه‌ساز جراحی ارتوگناتیک و بیومکانیک فک (Epker & Wolford)
            </h2>
          </div>
          <p className="text-xs text-cyan-100 font-medium">
            برنامه‌ریزی استئوتومی لوفورت یک ماگزیلا، BSSO مندیبل، ژنیوپلاستی و پیش‌بینی بافت نرم — پرونده: {patientName}{' '}
            (سن: {patientAge} سال)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Classification Selector */}
          <select
            value={skeletalClass}
            onChange={(e) => {
              h.tap()
              const val = e.target.value as 'CLASS_II_RETROGNATHIC' | 'CLASS_III_PROGNATHIC' | 'ASYMMETRY_CROSSBITE'
              setSkeletalClass(val)
              if (val === 'CLASS_II_RETROGNATHIC') {
                setBssoAdvancementMm(7)
                setLeFortAdvancementMm(3)
              } else if (val === 'CLASS_III_PROGNATHIC') {
                setBssoAdvancementMm(-5)
                setLeFortAdvancementMm(4)
              }
            }}
            className="bg-white/20 text-white text-xs font-bold p-2 rounded-xl backdrop-blur-md border border-white/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <option value="CLASS_II_RETROGNATHIC" className="text-slate-900">
              کلاس ۲ اسکلتی (رتروگناتیک مندیبل)
            </option>
            <option value="CLASS_III_PROGNATHIC" className="text-slate-900">
              کلاس ۳ اسکلتی (پروگناتیک مندیبل)
            </option>
            <option value="ASYMMETRY_CROSSBITE" className="text-slate-900">
              عدم تقارن و انحراف فک (Asymmetry)
            </option>
          </select>

          <Button
            variant="secondary"
            onClick={handleCopyReport}
            className="!bg-white/20 !text-white !border-white/30 hover:!bg-white/30 text-xs flex items-center gap-1.5"
          >
            <Copy size={14} />
            کپی پلن جراحی
          </Button>

          <Button
            variant="primary"
            onClick={handleSave}
            disabled={saving}
            className="!bg-cyan-400 !text-slate-900 hover:!bg-cyan-300 font-bold text-xs flex items-center gap-1.5"
          >
            <CheckCircle2 size={14} />
            {saving ? 'در حال ثبت...' : 'ثبت پلن جراحی'}
          </Button>
        </div>
      </div>

      {/* ── Main Workspace: Lateral Cephalometric SVG Simulator & Movement Sliders ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ── Left 7 Cols: Lateral Profile SVG Simulator ── */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="p-4 border border-slate-200 dark:border-slate-800 bg-slate-950 text-white overflow-hidden shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-cyan-400" />
                <span className="text-sm font-bold text-slate-200">
                  شبیه‌ساز سفالومتری لترال و مورفینگ بافت نرم (Holdaway Prediction)
                </span>
              </div>

              <div className="flex items-center gap-3 text-2xs">
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={showPreOpGhost}
                    onChange={(e) => setShowPreOpGhost(e.target.checked)}
                    className="rounded text-cyan-500 focus:ring-0"
                  />
                  <span>پروفایل اولیه (Ghost)</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={showSkeletalBones}
                    onChange={(e) => setShowSkeletalBones(e.target.checked)}
                    className="rounded text-teal-500 focus:ring-0"
                  />
                  <span>استخوان‌های اسکلتی</span>
                </label>
              </div>
            </div>

            {/* SVG Cephalometric Canvas */}
            <div className="relative w-full h-[340px] my-2 select-none flex items-center justify-center">
              <svg viewBox="0 0 480 340" className="w-full h-full">
                <defs>
                  <linearGradient id="boneGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#475569" />
                    <stop offset="100%" stopColor="#334155" />
                  </linearGradient>
                  <linearGradient id="softTissueGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.9" />
                  </linearGradient>
                </defs>

                {/* Grid & Reference Planes */}
                {/* Frankfort Horizontal Plane (Po - Or) */}
                <line x1="60" y1="90" x2="420" y2="90" stroke="#1e293b" strokeDasharray="3,3" strokeWidth="1" />
                <text x="65" y="85" fill="#475569" fontSize="9" fontFamily="sans-serif">
                  پلن افقی فرانکفورت (FH Plane)
                </text>

                {/* Sella-Nasion Line (SN Line) */}
                <line x1="140" y1="75" x2="330" y2="70" stroke="#334155" strokeWidth="1.2" />
                <circle cx="140" cy="75" r="3" fill="#94a3b8" />
                <text x="130" y="70" fill="#94a3b8" fontSize="9">
                  S (Sella)
                </text>
                <circle cx="330" cy="70" r="3" fill="#38bdf8" />
                <text x="335" y="70" fill="#38bdf8" fontSize="9">
                  N (Nasion)
                </text>

                {/* ── Skeletal Bone Landmarks ── */}
                {showSkeletalBones && (
                  <g opacity="0.85">
                    {/* Cranial Base & Posterior Skull */}
                    <path
                      d="M 140 75 C 90 90, 80 160, 110 220 L 170 230"
                      fill="none"
                      stroke="#475569"
                      strokeWidth="2"
                    />

                    {/* Maxillary LeFort Segment (Movable) */}
                    <g transform={`translate(${leFortAdvancementMm * 3}, ${-leFortImpactionMm * 2.5})`}>
                      <path
                        d="M 280 135 L 350 145 L 340 185 L 280 175 Z"
                        fill="url(#boneGrad)"
                        stroke="#0ea5e9"
                        strokeWidth="1.5"
                      />
                      {/* Point A (Subspinale) */}
                      <circle cx="345" cy="155" r="3" fill="#38bdf8" />
                      <text x="352" y="158" fill="#38bdf8" fontSize="8">
                        A
                      </text>
                      {/* Maxillary Incisor Crown */}
                      <path d="M 340 185 L 344 210 L 338 210 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
                    </g>

                    {/* Mandibular BSSO Segment (Movable) */}
                    <g transform={`translate(${bssoAdvancementMm * 3.5}, 0)`}>
                      {/* Ramus & Body */}
                      <path
                        d="M 170 170 L 195 240 L 290 240 L 330 230 L 330 250 L 290 260 L 180 255 Z"
                        fill="url(#boneGrad)"
                        stroke="#14b8a6"
                        strokeWidth="1.5"
                      />
                      {/* Point B (Supramentale) */}
                      <circle cx="328" cy="225" r="3" fill="#2dd4bf" />
                      <text x="335" y="228" fill="#2dd4bf" fontSize="8">
                        B
                      </text>
                      {/* Mandibular Incisor Crown */}
                      <path d="M 330 225 L 332 205 L 327 205 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
                    </g>

                    {/* Osseous Genioplasty Chin Segment (Movable) */}
                    <g
                      transform={`translate(${(bssoAdvancementMm * 0.75 + genioplastyAdvancementMm) * 3.5}, ${-genioplastyVerticalReductionMm * 3})`}
                    >
                      <path
                        d="M 315 250 C 335 250, 345 265, 335 280 C 320 288, 300 280, 295 260 Z"
                        fill="#0f766e"
                        stroke="#2dd4bf"
                        strokeWidth="1.5"
                      />
                      {/* Pogonion (Pog) */}
                      <circle cx="340" cy="265" r="3" fill="#facc15" />
                      <text x="345" y="268" fill="#facc15" fontSize="8">
                        Pog
                      </text>
                    </g>
                  </g>
                )}

                {/* ── Soft-Tissue Lateral Silhouette (Ghost: Pre-Op) ── */}
                {showPreOpGhost && (
                  <path
                    d="M 330 70 C 340 95, 345 110, 365 130 C 360 135, 345 138, 340 145 C 345 152, 355 160, 352 175 C 345 185, 340 195, 344 210 C 340 225, 335 240, 345 265 C 340 285, 320 300, 260 305"
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="1.5"
                    strokeDasharray="4,4"
                    opacity="0.6"
                  />
                )}

                {/* ── Soft-Tissue Lateral Silhouette (Post-Op Predicted Morphed) ── */}
                <path
                  d={`M 330 70 C 340 95, 345 110, ${365 + upperLipShiftPx * 0.3} ${130 + upperLipVerticalPx * 0.2} C ${360 + upperLipShiftPx * 0.4} 135, ${340 + upperLipShiftPx * 0.7} ${145 + upperLipVerticalPx * 0.5}, ${342 + upperLipShiftPx} ${155 + upperLipVerticalPx} C ${355 + upperLipShiftPx} 160, ${354 + upperLipShiftPx} 175, ${348 + lowerLipShiftPx} ${195} C ${344 + lowerLipShiftPx * 1.1} 210, ${338 + lowerLipShiftPx * 0.8} 225, ${345 + chinShiftPx} ${265 + chinVerticalPx} C ${340 + chinShiftPx * 0.8} ${285 + chinVerticalPx}, 320 300, 260 305`}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                />

                {/* Soft Tissue Callout Annotations */}
                <g transform="translate(380, 160)">
                  <line x1="-15" y1="0" x2="-2" y2="0" stroke="#38bdf8" strokeWidth="1" />
                  <text x="2" y="3" fill="#38bdf8" fontSize="8.5" fontFamily="sans-serif">
                    لب بالا: +{(leFortAdvancementMm * 0.6).toFixed(1)}mm
                  </text>
                </g>

                <g transform="translate(380, 205)">
                  <line x1="-15" y1="0" x2="-2" y2="0" stroke="#2dd4bf" strokeWidth="1" />
                  <text x="2" y="3" fill="#2dd4bf" fontSize="8.5" fontFamily="sans-serif">
                    لب پایین: +{(bssoAdvancementMm * 0.75).toFixed(1)}mm
                  </text>
                </g>

                <g transform="translate(380, 265)">
                  <line x1="-15" y1="0" x2="-2" y2="0" stroke="#facc15" strokeWidth="1" />
                  <text x="2" y="3" fill="#facc15" fontSize="8.5" fontFamily="sans-serif">
                    چانه: +{(genioplastyAdvancementMm * 0.9 + bssoAdvancementMm * 0.75).toFixed(1)}mm
                  </text>
                </g>
              </svg>
            </div>

            {/* Quick Metrics Bar Under Canvas */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-center">
              <div className="p-2 bg-slate-900 rounded-xl">
                <span className="text-3xs text-slate-400 block">ریسک عود اسکلتی (Relapse)</span>
                <span
                  className={`text-xs font-black ${
                    surgicalPlan.relapseRiskTier === 'HIGH_RELAPSE_RISK'
                      ? 'text-rose-400'
                      : surgicalPlan.relapseRiskTier === 'MODERATE'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                >
                  {surgicalPlan.relapseRiskTier === 'HIGH_RELAPSE_RISK'
                    ? 'بالا (High Risk)'
                    : surgicalPlan.relapseRiskTier === 'MODERATE'
                      ? 'متوسط (Moderate)'
                      : 'پایین (Low)'}
                </span>
              </div>

              <div className="p-2 bg-slate-900 rounded-xl">
                <span className="text-3xs text-slate-400 block">امکان‌پذیری جراحی</span>
                <span
                  className={`text-xs font-black ${surgicalPlan.isPlanSurgicallyFeasible ? 'text-emerald-400' : 'text-rose-400'}`}
                >
                  {surgicalPlan.isPlanSurgicallyFeasible ? 'تأییدشده و ایمن' : 'نیازمند اصلاح'}
                </span>
              </div>

              <div className="p-2 bg-slate-900 rounded-xl">
                <span className="text-3xs text-slate-400 block">وضعیت عصب IAN فک پایین</span>
                <span className={`text-xs font-bold ${bssoAdvancementMm > 8 ? 'text-rose-400' : 'text-cyan-400'}`}>
                  {bssoAdvancementMm > 8 ? 'کشش شدید و ریسک پارستزی' : 'ایمن با محافظت'}
                </span>
              </div>

              <div className="p-2 bg-slate-900 rounded-xl">
                <span className="text-3xs text-slate-400 block">تثبیت داخلی صلب (RIF)</span>
                <span className="text-xs font-black text-amber-300">
                  {bssoAdvancementMm >= 8 ? 'پیچ‌های بای‌کورتیکال' : 'مینی‌پلیت ۲.۰mm'}
                </span>
              </div>
            </div>
          </Card>

          {/* ── Surgical Safety Warnings & SARPE Alerts ── */}
          {surgicalPlan.surgicalSafetyWarningsFa.length > 0 && (
            <Card className="p-4 border border-rose-300 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20">
              <div className="flex items-center gap-2 mb-2 text-rose-700 dark:text-rose-400 font-bold text-sm">
                <ShieldAlert className="w-5 h-5" />
                <span>هشدارهای ایمنی بالینی و استئوتومی ارتوگناتیک:</span>
              </div>
              <ul className="space-y-1.5">
                {surgicalPlan.surgicalSafetyWarningsFa.map((w, idx) => (
                  <li
                    key={idx}
                    className="text-xs text-rose-900 dark:text-rose-200 bg-white/80 dark:bg-slate-900/60 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/40 leading-relaxed flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* ── Soft Tissue Predictions & Procedures ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-4 border border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                <Scissors className="w-4 h-4 text-cyan-600" />
                رویه‌های جراحی استئوتومی الزامی:
              </h4>
              <ul className="space-y-2">
                {surgicalPlan.surgicalProceduresFa.map((proc, i) => (
                  <li
                    key={i}
                    className="text-xs text-slate-700 dark:text-slate-300 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-750"
                  >
                    {proc}
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-4 border border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                پیش‌بینی تغییرات بافت نرم و زیبایی:
              </h4>
              <ul className="space-y-2">
                {surgicalPlan.softTissueAestheticPredictionsFa.map((pred, i) => (
                  <li
                    key={i}
                    className="text-xs text-slate-700 dark:text-slate-300 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-750"
                  >
                    {pred}
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>

        {/* ── Right 5 Cols: Osteotomy Movement Controls ── */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="p-4 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Sliders size={15} className="text-cyan-600" />
                میزان جابجایی سگمنت‌های فکی (Osteotomy Sliders)
              </span>
              <Badge color="primary">Epker Biomechanics</Badge>
            </div>

            {/* 1. Maxillary LeFort I Advancement */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  جلوآوردن ماگزیلا (LeFort I Advancement):
                </span>
                <span className="font-mono font-bold text-cyan-600">{leFortAdvancementMm.toFixed(1)} mm</span>
              </div>
              <input
                type="range"
                min="0.0"
                max="12.0"
                step="0.5"
                value={leFortAdvancementMm}
                onChange={(e) => setLeFortAdvancementMm(parseFloat(e.target.value))}
                className="w-full accent-cyan-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">&gt;= ۳.۰ میلی‌متر نیازمند بخیه Alar Cinch است</span>
            </div>

            {/* 2. Maxillary LeFort I Superior Impaction */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  بالابردن عمودی ماگزیلا (Superior Impaction):
                </span>
                <span className="font-mono font-bold text-teal-600">{leFortImpactionMm.toFixed(1)} mm</span>
              </div>
              <input
                type="range"
                min="0.0"
                max="8.0"
                step="0.5"
                value={leFortImpactionMm}
                onChange={(e) => setLeFortImpactionMm(parseFloat(e.target.value))}
                className="w-full accent-teal-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">جهت اصلاح اپن‌بایت اسکلتی و لبخند لثه‌ای VME</span>
            </div>

            {/* 3. Mandibular BSSO Movement */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  جابجایی BSSO فک پایین (Advancement / Setback):
                </span>
                <span
                  className={`font-mono font-bold ${Math.abs(bssoAdvancementMm) > 8 ? 'text-rose-600 font-black' : 'text-indigo-600'}`}
                >
                  {bssoAdvancementMm > 0 ? `+${bssoAdvancementMm.toFixed(1)}` : bssoAdvancementMm.toFixed(1)} mm
                </span>
              </div>
              <input
                type="range"
                min="-10.0"
                max="14.0"
                step="0.5"
                value={bssoAdvancementMm}
                onChange={(e) => setBssoAdvancementMm(parseFloat(e.target.value))}
                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">
                بیش از ۸ میلی‌متر تنش شدید و نیازمند پیچ‌های بای‌کورتیکال است
              </span>
            </div>

            {/* 4. Mandibular Yaw / Asymmetry Shift */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  انحراف چانه / عدم تقارن فک (Yaw Shift):
                </span>
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                  {mandibularAsymmetryShiftMm.toFixed(1)} mm
                </span>
              </div>
              <input
                type="range"
                min="-6.0"
                max="6.0"
                step="0.5"
                value={mandibularAsymmetryShiftMm}
                onChange={(e) => setMandibularAsymmetryShiftMm(parseFloat(e.target.value))}
                className="w-full accent-slate-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
            </div>

            {/* 5. Osseous Genioplasty */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="space-y-1">
                <span className="text-3xs font-bold text-slate-600 dark:text-slate-400 block">جلوآوردن چانه (mm)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={genioplastyAdvancementMm}
                  onChange={(e) => setGenioplastyAdvancementMm(parseLocalizedNumber(e.target.value))}
                  className="w-full min-h-[44px] p-2.5 text-base sm:text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center"
                />
              </div>

              <div className="space-y-1">
                <span className="text-3xs font-bold text-slate-600 dark:text-slate-400 block">
                  کاهش عمودی چانه (mm)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={genioplastyVerticalReductionMm}
                  onChange={(e) => setGenioplastyVerticalReductionMm(parseLocalizedNumber(e.target.value))}
                  className="w-full min-h-[44px] p-2.5 text-base sm:text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center"
                />
              </div>
            </div>

            {/* 6. Transverse Expansion & SARPE Gatekeeper */}
            <div className="space-y-1 pt-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">گسترش عرضی کام ماگزیلا:</span>
                <span
                  className={`font-mono font-bold ${transverseExpansionMm > 5 ? 'text-rose-600 font-black' : 'text-teal-600'}`}
                >
                  {transverseExpansionMm.toFixed(1)} mm
                </span>
              </div>
              <input
                type="range"
                min="0.0"
                max="9.0"
                step="0.5"
                value={transverseExpansionMm}
                onChange={(e) => setTransverseExpansionMm(parseFloat(e.target.value))}
                className="w-full accent-teal-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span
                className={`text-3xs block ${transverseExpansionMm > 5 ? 'text-rose-600 font-bold' : 'text-slate-400'}`}
              >
                {transverseExpansionMm > 5
                  ? '⚠️ گسترش بیش از ۵mm: استئوتومی لوفورت ممنوع است؛ نیازمند SARPE جراحی است.'
                  : 'گسترش کمتر از ۵mm با سگمنتال لوفورت ۳ تکه قابل انجام است.'}
              </span>
            </div>

            {/* 7. Pre-existing IAN deficit */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={hasPreExistingIanDeficit}
                  onChange={(e) => setHasPreExistingIanDeficit(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500"
                />
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  وجود سابقه اختلال حسی در عصب آلوئولار تحتانی (IAN Deficit)
                </span>
              </label>
            </div>
          </Card>

          {/* Fixation & Operative Guidance Card */}
          <Card className="p-4 border border-slate-200 dark:border-slate-800 space-y-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
              دستورالعمل فیکساسیون و پیچ‌های تیتانیومی (Fixation Protocol):
            </span>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-750">
              {surgicalPlan.fixationGuidanceFa}
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}
