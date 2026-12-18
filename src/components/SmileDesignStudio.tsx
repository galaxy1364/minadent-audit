// SmileDesignStudio.tsx — 3D Dynamic Smile Design & Duchenne Lip Dynamics Studio
// Implements Fradeani Esthetic Analysis, Coachman DSD & Golden Proportion (Chiche & Pinault)
import React, { useState, useMemo } from 'react'
import { evaluateSmileDynamics, SmileAssessmentReport, SmileArcType } from '../lib/smileDynamicsEngine'
import { analyzeDigitalSmileDesign, VitaShade } from '../lib/digitalSmileDesign'
import { Card, Button, Badge, showToast } from './ui'
import { toPersianDigits, parseLocalizedNumber } from '../lib/persianDate'
import { clinicLocalDate } from '../lib/clinicDate'
import { h } from '../lib/haptics'
import { createSmileDesignCase } from '../lib/api'
import { Sparkles, Smile, CheckCircle2, Copy, Sliders, Scissors } from 'lucide-react'

interface SmileDesignStudioProps {
  patientId?: string
  patientName?: string
  gender?: 'FEMALE' | 'MALE'
  onSavePlan?: (report: SmileAssessmentReport, prescription: string) => Promise<void>
}

export function SmileDesignStudio({
  patientId = 'demo-patient',
  patientName = 'بیمار زیباجو',
  gender: initialGender = 'FEMALE',
  onSavePlan,
}: SmileDesignStudioProps) {
  // ── State for Dynamic Smile Parameters ──
  const [gender, setGender] = useState<'FEMALE' | 'MALE'>(initialGender)
  const [smileStateMode, setSmileStateMode] = useState<'REST' | 'POSED' | 'DUCHENNE'>('DUCHENNE')

  // Spatial & Proportional Inputs
  const [midlineDeviationMm, setMidlineDeviationMm] = useState<number>(0.0)
  const [incisalCantingDeg, setIncisalCantingDeg] = useState<number>(0.0)
  const [incisalDisplayRestMm, setIncisalDisplayRestMm] = useState<number>(gender === 'FEMALE' ? 3.0 : 1.8)
  const [gingivalExposureDuchenneMm, setGingivalExposureDuchenneMm] = useState<number>(1.5)
  const [smileArc, setSmileArc] = useState<SmileArcType>('CONSONANT')

  // Tooth Dimensions
  const [centralWidthMm, setCentralWidthMm] = useState<number>(8.5)
  const [centralLengthMm, setCentralLengthMm] = useState<number>(10.5)
  const [targetShade, setTargetShade] = useState<VitaShade>('BL1_BLEACH')

  // Phonetic & Etiology Inputs
  const [fSoundQuality] = useState<'PERFECT_WET_DRY_BORDER' | 'TOO_LABIAL_IMPACT' | 'TOO_LINGUAL_DEFICIT'>(
    'PERFECT_WET_DRY_BORDER'
  )
  const [sSoundSpaceMm] = useState<number>(1.2)
  const [isApeDetected, setIsApeDetected] = useState<boolean>(false)
  const [isHypermobileLip, setIsHypermobileLip] = useState<boolean>(false)
  const [hasVme, setHasVme] = useState<boolean>(false)

  const [saving, setSaving] = useState(false)

  // ── Derived Apparent Widths for Golden Proportion ──
  // Golden Proportion: Central 1.618 : Lateral 1.000 : Canine 0.618
  const lateralApparentWidthMm = Number((centralWidthMm * 0.618).toFixed(1))
  const canineApparentWidthMm = Number((lateralApparentWidthMm * 0.618).toFixed(1))

  // ── Core Engine Evaluations ──
  const smileReport = useMemo<SmileAssessmentReport>(() => {
    return evaluateSmileDynamics({
      patientId,
      gender,
      dentalMidlineDeviationMm: midlineDeviationMm,
      incisalCantingDegrees: incisalCantingDeg,
      incisalDisplayAtRestMm: incisalDisplayRestMm,
      continuousGingivalExposureMm: gingivalExposureDuchenneMm,
      smileArc,
      fSoundLipContactQuality: fSoundQuality,
      sSoundClosestSpeakingSpaceMm: sSoundSpaceMm,
      isAlteredPassiveEruptionDetected: isApeDetected,
      isUpperLipHypermobile: isHypermobileLip,
      hasVerticalMaxillaryExcessVme: hasVme,
    })
  }, [
    patientId,
    gender,
    midlineDeviationMm,
    incisalCantingDeg,
    incisalDisplayRestMm,
    gingivalExposureDuchenneMm,
    smileArc,
    fSoundQuality,
    sSoundSpaceMm,
    isApeDetected,
    isHypermobileLip,
    hasVme,
  ])

  const dsdReport = useMemo(() => {
    return analyzeDigitalSmileDesign({
      patientId,
      centralIncisorWidthMm: centralWidthMm,
      centralIncisorLengthMm: centralLengthMm,
      lateralIncisorApparentWidthMm: lateralApparentWidthMm,
      canineApparentWidthMm: canineApparentWidthMm,
      midlineDeviationMm,
      gingivalDisplayOnFullSmileMm: gingivalExposureDuchenneMm,
      targetShade,
    })
  }, [
    patientId,
    centralWidthMm,
    centralLengthMm,
    lateralApparentWidthMm,
    canineApparentWidthMm,
    midlineDeviationMm,
    gingivalExposureDuchenneMm,
    targetShade,
  ])

  const handleCopyLabOrder = () => {
    h.tap()
    navigator.clipboard.writeText(dsdReport.labPrescriptionFa)
    showToast('success', 'دستور کار لابراتوار DSD در حافظه کلیپ‌بورد کپی شد')
  }

  const handleSave = async () => {
    try {
      setSaving(true)
      await createSmileDesignCase({
        patient_id: patientId,
        doctor_id: null,
        exam_date: clinicLocalDate(),
        gender,
        central_incisor_width_mm: centralWidthMm,
        central_incisor_length_mm: centralLengthMm,
        lateral_incisor_width_mm: lateralApparentWidthMm,
        canine_width_mm: canineApparentWidthMm,
        midline_deviation_mm: midlineDeviationMm,
        incisal_canting_degrees: incisalCantingDeg,
        incisal_display_at_rest_mm: incisalDisplayRestMm,
        continuous_gingival_exposure_mm: gingivalExposureDuchenneMm,
        smile_arc: smileArc,
        target_shade: targetShade,
        golden_proportion_compliance: dsdReport.goldenProportionCompliancePercent,
        notes: `Esthetic diagnosis: ${smileReport.smileArcGuidanceFa}. Lab prescription: ${dsdReport.labPrescriptionFa}`,
      })

      if (onSavePlan) {
        await onSavePlan(smileReport, dsdReport.labPrescriptionFa)
      }
      h.confirm()
      showToast('success', 'طرح آنالیز لبخند با موفقیت در پایگاه داده محلی و پرونده ثبت شد')
    } catch (err) {
      console.error(err)
      showToast('error', 'خطا در ذخیره طرح لبخند')
    } finally {
      setSaving(false)
    }
  }

  // ── SVG Dynamic Canvas Calculations ──
  // Upper Lip Y level changes based on mode & gingival exposure
  const lipElevationOffset =
    smileStateMode === 'REST' ? 20 : smileStateMode === 'POSED' ? -10 : -18 - gingivalExposureDuchenneMm * 3.5

  const midlinePixelShift = midlineDeviationMm * 8

  return (
    <div className="space-y-6 text-slate-800 dark:text-slate-100" dir="rtl">
      {/* ── Studio Header & Controls ── */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-fuchsia-600 via-pink-600 to-rose-600 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-6 h-6 text-amber-300 animate-pulse" />
            <h2 className="text-lg font-black tracking-tight">
              استودیو طراحی سه‌بعدی و پویای لبخند (3D Dynamic Smile Design)
            </h2>
          </div>
          <p className="text-xs text-fuchsia-100 font-medium">
            تحلیل جامع زیبایی بر پایه استانداردهای Fradeani، Lombardi و Coachman DSD — پرونده: {patientName}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Gender Selector */}
          <div className="bg-white/20 p-1 rounded-xl flex items-center text-xs font-bold backdrop-blur-md">
            <button
              onClick={() => {
                h.tap()
                setGender('FEMALE')
              }}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                gender === 'FEMALE' ? 'bg-white text-pink-700 shadow-sm' : 'text-white hover:bg-white/10'
              }`}
            >
              بانو (Female)
            </button>
            <button
              onClick={() => {
                h.tap()
                setGender('MALE')
              }}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                gender === 'MALE' ? 'bg-white text-indigo-700 shadow-sm' : 'text-white hover:bg-white/10'
              }`}
            >
              آقا (Male)
            </button>
          </div>

          <Button
            variant="secondary"
            onClick={handleCopyLabOrder}
            className="!bg-white/20 !text-white !border-white/30 hover:!bg-white/30 text-xs flex items-center gap-1.5"
          >
            <Copy size={14} />
            کپی دستور لابراتوار
          </Button>

          <Button
            variant="primary"
            onClick={handleSave}
            disabled={saving}
            className="!bg-amber-400 !text-slate-900 hover:!bg-amber-300 font-bold text-xs flex items-center gap-1.5"
          >
            <CheckCircle2 size={14} />
            {saving ? 'در حال ثبت...' : 'ثبت در پرونده بالینی'}
          </Button>
        </div>
      </div>

      {/* ── Main Workspace: Visualizer & Live Proportions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ── Left/Main 7 cols: Interactive SVG Smile Visualizer ── */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="p-4 border border-slate-200 dark:border-slate-800 bg-slate-950 text-white overflow-hidden shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Smile className="w-5 h-5 text-pink-400" />
                <span className="text-sm font-bold text-slate-200">شبیه‌ساز بصری لبخند و خط انسیزال</span>
              </div>

              {/* Smile Animation State Toggle */}
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-2xs">
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    setSmileStateMode('REST')
                  }}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    smileStateMode === 'REST' ? 'bg-pink-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  استراحت ("M")
                </button>
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    setSmileStateMode('POSED')
                  }}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    smileStateMode === 'POSED' ? 'bg-pink-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  لبخند ملایم (Posed)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    setSmileStateMode('DUCHENNE')
                  }}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    smileStateMode === 'DUCHENNE'
                      ? 'bg-rose-600 text-white font-bold shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  لبخند ماکزیمم (Duchenne)
                </button>
              </div>
            </div>

            {/* SVG Visual Canvas */}
            <div className="relative w-full h-[320px] my-2 select-none flex items-center justify-center">
              <svg viewBox="0 0 500 320" className="w-full h-full">
                <defs>
                  <linearGradient id="toothShadeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fdfefe" />
                    <stop offset="60%" stopColor="#f3f5f8" />
                    <stop offset="100%" stopColor="#dce2e8" />
                  </linearGradient>
                  <linearGradient id="gingivaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f43f5e" />
                    <stop offset="100%" stopColor="#be123c" />
                  </linearGradient>
                  <linearGradient id="lipGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fb7185" />
                    <stop offset="100%" stopColor="#e11d48" />
                  </linearGradient>
                </defs>

                {/* Facial Reference Horizontal Line (Interpupillary line parallel) */}
                <line x1="20" y1="40" x2="480" y2="40" stroke="#334155" strokeDasharray="4,4" strokeWidth="1.2" />
                <text x="25" y="35" fill="#64748b" fontSize="10" fontFamily="sans-serif">
                  خط افقی بین‌مردمکی (Interpupillary Plane)
                </text>

                {/* Facial True Vertical Midline */}
                <line x1="250" y1="20" x2="250" y2="300" stroke="#475569" strokeDasharray="4,4" strokeWidth="1.2" />
                <text x="255" y="32" fill="#64748b" fontSize="9" fontFamily="sans-serif">
                  خط وسط صورت (Facial Midline)
                </text>

                {/* Dynamic Dental Midline */}
                <line
                  x1={250 + midlinePixelShift}
                  y1="50"
                  x2={250 + midlinePixelShift}
                  y2="280"
                  stroke={Math.abs(midlineDeviationMm) > 2.0 ? '#f43f5e' : '#38bdf8'}
                  strokeWidth="1.5"
                />

                {/* Gingival Display / Gummy Smile Area Overlay */}
                {smileStateMode === 'DUCHENNE' && gingivalExposureDuchenneMm > 0 && (
                  <path
                    d={`M 140 120 Q 250 ${120 - gingivalExposureDuchenneMm * 4} 360 120 L 360 145 Q 250 145 140 145 Z`}
                    fill="url(#gingivaGrad)"
                    opacity="0.8"
                  />
                )}

                {/* ── Maxillary Anterior Teeth Group with Incisal Canting Rotation ── */}
                <g transform={`rotate(${incisalCantingDeg}, 250, 180) translate(${midlinePixelShift}, 0)`}>
                  {/* Right Canine (13) */}
                  <path
                    d="M 125 140 C 130 135, 150 138, 155 142 L 150 205 C 145 215, 130 210, 125 200 Z"
                    fill="url(#toothShadeGrad)"
                    stroke="#94a3b8"
                    strokeWidth="1"
                  />
                  {/* Right Lateral Incisor (12) - Golden Ratio Apparent Width */}
                  <path
                    d="M 160 135 C 165 130, 190 132, 195 136 L 195 208 C 190 212, 165 212, 160 208 Z"
                    fill="url(#toothShadeGrad)"
                    stroke="#94a3b8"
                    strokeWidth="1"
                  />
                  {/* Right Central Incisor (11) - Dominant Central */}
                  <path
                    d="M 200 130 C 205 125, 245 125, 248 130 L 248 220 C 245 222, 205 222, 200 220 Z"
                    fill="url(#toothShadeGrad)"
                    stroke="#cbd5e1"
                    strokeWidth="1.2"
                  />

                  {/* Left Central Incisor (21) */}
                  <path
                    d="M 252 130 C 255 125, 295 125, 300 130 L 300 220 C 295 222, 255 222, 252 220 Z"
                    fill="url(#toothShadeGrad)"
                    stroke="#cbd5e1"
                    strokeWidth="1.2"
                  />
                  {/* Left Lateral Incisor (22) */}
                  <path
                    d="M 305 136 C 310 132, 335 130, 340 135 L 340 208 C 335 212, 310 212, 305 208 Z"
                    fill="url(#toothShadeGrad)"
                    stroke="#94a3b8"
                    strokeWidth="1"
                  />
                  {/* Left Canine (23) */}
                  <path
                    d="M 345 142 C 350 138, 370 135, 375 140 L 375 200 C 370 210, 355 215, 345 205 Z"
                    fill="url(#toothShadeGrad)"
                    stroke="#94a3b8"
                    strokeWidth="1"
                  />

                  {/* Incisal Curve Line (Smile Arc) */}
                  <path
                    d={
                      smileArc === 'CONSONANT'
                        ? 'M 130 203 Q 250 228 370 203'
                        : smileArc === 'FLAT'
                          ? 'M 130 212 L 370 212'
                          : 'M 130 222 Q 250 202 370 222'
                    }
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2"
                    strokeDasharray="3,3"
                  />
                </g>

                {/* ── Dynamic Lips Overlays ── */}
                {/* Upper Lip Curtain */}
                <path
                  d={`M 90 ${135 + lipElevationOffset} Q 250 ${105 + lipElevationOffset} 410 ${135 + lipElevationOffset} C 360 ${90 + lipElevationOffset}, 140 ${90 + lipElevationOffset}, 90 ${135 + lipElevationOffset} Z`}
                  fill="url(#lipGrad)"
                  opacity="0.9"
                />

                {/* Lower Lip Shelf (Follows smile arc) */}
                <path d="M 80 225 Q 250 265 420 225 C 380 285, 120 285, 80 225 Z" fill="url(#lipGrad)" opacity="0.95" />

                {/* Incisal Canting Degree Annotation */}
                {Math.abs(incisalCantingDeg) > 0.1 && (
                  <g transform="translate(380, 70)">
                    <rect width="105" height="24" rx="6" fill="#1e293b" stroke="#f43f5e" strokeWidth="1" />
                    <text x="8" y="16" fill="#fda4af" fontSize="10" fontFamily="sans-serif">
                      شیب انسیزال: {incisalCantingDeg}°
                    </text>
                  </g>
                )}

                {/* Gummy Smile Exposure Callout */}
                {gingivalExposureDuchenneMm > 3.0 && smileStateMode === 'DUCHENNE' && (
                  <g transform="translate(15, 100)">
                    <rect width="125" height="32" rx="6" fill="#be123c" opacity="0.9" />
                    <text x="6" y="15" fill="#ffffff" fontSize="9.5" fontWeight="bold" fontFamily="sans-serif">
                      گامی اسمایل: {gingivalExposureDuchenneMm}mm
                    </text>
                    <text x="6" y="27" fill="#ffe4e6" fontSize="8" fontFamily="sans-serif">
                      نمایش لثه مارژینال شدید
                    </text>
                  </g>
                )}
              </svg>
            </div>

            {/* Quick Metrics Bar Under Canvas */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-center">
              <div className="p-2 bg-slate-900 rounded-xl">
                <span className="text-3xs text-slate-400 block">نسبت عرض به طول سانترال</span>
                <span
                  className={`text-xs font-black ${dsdReport.isCentralRatioIdeal ? 'text-emerald-400' : 'text-amber-400'}`}
                >
                  {toPersianDigits(dsdReport.widthToLengthRatioPercent)}٪ (
                  {dsdReport.isCentralRatioIdeal ? 'ایده‌آل' : 'نیاز به اصلاح'})
                </span>
              </div>

              <div className="p-2 bg-slate-900 rounded-xl">
                <span className="text-3xs text-slate-400 block">انطباق نسبت طلایی</span>
                <span className="text-xs font-black text-cyan-400">
                  {toPersianDigits(dsdReport.goldenProportionCompliancePercent)}٪
                </span>
              </div>

              <div className="p-2 bg-slate-900 rounded-xl">
                <span className="text-3xs text-slate-400 block">قوس لبخند (Smile Arc)</span>
                <span className="text-xs font-bold text-slate-200">
                  {smileArc === 'CONSONANT'
                    ? 'موازی (Consonant)'
                    : smileArc === 'FLAT'
                      ? 'تخت (Flat)'
                      : 'معکوس (Reverse)'}
                </span>
              </div>

              <div className="p-2 bg-slate-900 rounded-xl">
                <span className="text-3xs text-slate-400 block">شید رنگ هدف (Vita)</span>
                <span className="text-xs font-black text-amber-300 font-mono">{targetShade}</span>
              </div>
            </div>
          </Card>

          {/* ── Etiological Gummy Smile Treatment Triage ── */}
          {smileReport.gummySmileTreatmentPlanFa && smileReport.gummySmileTreatmentPlanFa.length > 0 && (
            <Card className="p-4 border border-rose-300 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20">
              <div className="flex items-center gap-2 mb-3 text-rose-700 dark:text-rose-400 font-bold text-sm">
                <Scissors className="w-4 h-4" />
                <span>پروتکل مداخله و جراحی لبخند لثه‌ای (Gummy Smile Etiological Triage)</span>
              </div>
              <ul className="space-y-2">
                {smileReport.gummySmileTreatmentPlanFa.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200 leading-relaxed bg-white/80 dark:bg-slate-900/60 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/40"
                  >
                    <span className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0 text-3xs font-bold mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* ── Aesthetic & Phonetic Interventions List ── */}
          <Card className="p-4 border border-slate-200 dark:border-slate-800">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              مداخلات زیبایی و بازسازی‌های توصیه‌شده (Clinical Recommendations):
            </h4>
            <div className="space-y-2">
              {smileReport.aestheticInterventionsFa.map((rec, i) => (
                <div
                  key={i}
                  className="text-xs text-slate-700 dark:text-slate-300 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-750 flex items-start gap-2"
                >
                  <span className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                  <span className="leading-relaxed">{rec}</span>
                </div>
              ))}
              {smileReport.aestheticInterventionsFa.length === 0 && (
                <p className="text-xs text-emerald-600 font-semibold p-2">
                  تمامی پارامترهای زیبایی، انسیزال و دینامیک لبخند در محدوده ایده‌آل و هارمونیک قرار دارند.
                </p>
              )}
            </div>
          </Card>
        </div>

        {/* ── Right 5 cols: Interactive Parameter Sliders & Settings ── */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="p-4 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Sliders size={15} className="text-fuchsia-600" />
                تنظیمات انسیزال و دینامیک لب
              </span>
              <Badge color="accent">Fradeani Index</Badge>
            </div>

            {/* 1. Continuous Gingival Exposure on Full Smile */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  نمایش لثه در لبخند ماکزیمم دوشن:
                </span>
                <span
                  className={`font-mono font-bold ${gingivalExposureDuchenneMm > 3 ? 'text-rose-600 font-black' : 'text-indigo-600'}`}
                >
                  {gingivalExposureDuchenneMm.toFixed(1)} mm
                </span>
              </div>
              <input
                type="range"
                min="0.0"
                max="8.0"
                step="0.5"
                value={gingivalExposureDuchenneMm}
                onChange={(e) => setGingivalExposureDuchenneMm(parseFloat(e.target.value))}
                className="w-full accent-rose-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">
                بیش از ۳.۰ میلی‌متر نشان‌دهنده لبخند لثه‌ای (Gummy Smile) است
              </span>
            </div>

            {/* 2. Incisal Display at Rest ("M" Sound) */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  نمایش لبه انسیزال در استراحت (صدای M):
                </span>
                <span className="font-mono font-bold text-indigo-600">{incisalDisplayRestMm.toFixed(1)} mm</span>
              </div>
              <input
                type="range"
                min="0.0"
                max="6.0"
                step="0.2"
                value={incisalDisplayRestMm}
                onChange={(e) => setIncisalDisplayRestMm(parseFloat(e.target.value))}
                className="w-full accent-fuchsia-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">نرمال بانوان ۲.۵ الی ۴mm، آقایان ۱ الی ۲.۵mm</span>
            </div>

            {/* 3. Incisal Plane Canting */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  شیب پلن انسیزال (Incisal Canting):
                </span>
                <span
                  className={`font-mono font-bold ${Math.abs(incisalCantingDeg) > 2 ? 'text-rose-600' : 'text-indigo-600'}`}
                >
                  {incisalCantingDeg.toFixed(1)}°
                </span>
              </div>
              <input
                type="range"
                min="-6.0"
                max="6.0"
                step="0.5"
                value={incisalCantingDeg}
                onChange={(e) => setIncisalCantingDeg(parseFloat(e.target.value))}
                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-3xs text-slate-400 block">
                آستانه تشخیص ناخوشایند زیبایی &gt; ۲.۰ درجه نسبت به خط بین‌مردمکی
              </span>
            </div>

            {/* 4. Midline Deviation */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">انحراف خط وسط دندانی از صورت:</span>
                <span
                  className={`font-mono font-bold ${Math.abs(midlineDeviationMm) > 2 ? 'text-amber-600' : 'text-indigo-600'}`}
                >
                  {midlineDeviationMm.toFixed(1)} mm
                </span>
              </div>
              <input
                type="range"
                min="-4.0"
                max="4.0"
                step="0.5"
                value={midlineDeviationMm}
                onChange={(e) => setMidlineDeviationMm(parseFloat(e.target.value))}
                className="w-full accent-cyan-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
            </div>

            {/* 5. Central Dimensions */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="space-y-1">
                <span className="text-3xs font-bold text-slate-600 dark:text-slate-400 block">عرض سانترال (mm)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={centralWidthMm}
                  onChange={(e) => setCentralWidthMm(parseLocalizedNumber(e.target.value, 8.5))}
                  className="w-full min-h-[44px] p-2.5 text-base sm:text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center"
                />
              </div>

              <div className="space-y-1">
                <span className="text-3xs font-bold text-slate-600 dark:text-slate-400 block">طول سانترال (mm)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={centralLengthMm}
                  onChange={(e) => setCentralLengthMm(parseLocalizedNumber(e.target.value, 10.5))}
                  className="w-full min-h-[44px] p-2.5 text-base sm:text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center"
                />
              </div>
            </div>

            {/* 6. Smile Arc */}
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                تطابق انحنای لبخند (Smile Arc):
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['CONSONANT', 'FLAT', 'REVERSE_INVERTED'] as SmileArcType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      h.tap()
                      setSmileArc(type)
                    }}
                    className={`py-1.5 px-1 rounded-lg text-2xs font-bold transition-all text-center ${
                      smileArc === type
                        ? 'bg-fuchsia-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {type === 'CONSONANT' ? 'موازی' : type === 'FLAT' ? 'تخت' : 'معکوس'}
                  </button>
                ))}
              </div>
            </div>

            {/* 7. Shade Picker */}
            <div className="space-y-1 pt-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                شید رنگ پرسلن انتخابی (Vita / Bleach):
              </span>
              <select
                value={targetShade}
                onChange={(e) => setTargetShade(e.target.value as VitaShade)}
                className="w-full min-h-[44px] p-2.5 text-base sm:text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                <option value="BL1_BLEACH">BL1 Bleach (سوپر هالیوودی بسیار سفید)</option>
                <option value="BL2_BLEACH">BL2 Bleach (سفید بلیچ نچرال)</option>
                <option value="A1">A1 (بسیار روشن طبیعی)</option>
                <option value="A2">A2 (طبیعی نرمال دندان آسیایی)</option>
                <option value="A3">A3 (کمی گرم‌تر)</option>
                <option value="B1">B1 (روشن با تم زردی کمتر)</option>
                <option value="B2">B2 (طبیعی با تم B)</option>
              </select>
            </div>
          </Card>

          {/* ── Etiological Checkboxes (Gummy Smile Diagnostic Triage) ── */}
          <Card className="p-4 border border-slate-200 dark:border-slate-800 space-y-3">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block pb-1 border-b border-slate-100 dark:border-slate-800">
              ارزیابی اتیولوژی لبخند لثه‌ای (Etiology Triage):
            </span>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={isApeDetected}
                onChange={(e) => setIsApeDetected(e.target.checked)}
                className="mt-0.5 rounded text-fuchsia-600 focus:ring-fuchsia-500"
              />
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200 block">
                  رویش ناکامل غیرفعال (Altered Passive Eruption - APE)
                </span>
                <span className="text-3xs text-slate-400">تاج‌های کلینیکی کوتاه و پنهان‌ماندن لبه CEJ زیر استخوان</span>
              </div>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={isHypermobileLip}
                onChange={(e) => setIsHypermobileLip(e.target.checked)}
                className="mt-0.5 rounded text-fuchsia-600 focus:ring-fuchsia-500"
              />
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200 block">
                  تحرک بیش از حد لب بالا (Hypermobile Upper Lip)
                </span>
                <span className="text-3xs text-slate-400">انقباض شدید عضله بالابرنده لب با حرکت بیش از ۸ میلی‌متر</span>
              </div>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={hasVme}
                onChange={(e) => setHasVme(e.target.checked)}
                className="mt-0.5 rounded text-fuchsia-600 focus:ring-fuchsia-500"
              />
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200 block">
                  رشد بیش از حد عمودی فک بالا (Vertical Maxillary Excess - VME)
                </span>
                <span className="text-3xs text-slate-400">ناهنجاری اسکلتی که نیازمند جراحی فک لوفورت یک است</span>
              </div>
            </label>
          </Card>
        </div>
      </div>
    </div>
  )
}
