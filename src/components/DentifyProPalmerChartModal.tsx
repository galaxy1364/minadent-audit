import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  Layers,
  Mic,
  PenTool,
  Check,
  Sparkles,
  User,
  Plus,
  Coins,
  Shield,
  Activity,
  Award,
} from 'lucide-react'
import { toPersianDigits, formatCurrency } from '../lib/persianDate'
import { h } from '../lib/haptics'
import { showToast } from './ui'
import { WheelSelectField } from './ui/WheelPicker'
import { useBackDismiss } from '../lib/useBackDismiss'
import { fetchDoctors } from '../lib/api'
import { formatDoctorTitle } from '../lib/doctorName'
import { ToothGlyph } from './ToothGlyph'
import { PalmerMark } from './PalmerMark'
import { toothSideLabel, toothLabel } from '../lib/toothLabel'

export interface DentifyProPalmerChartModalProps {
  open: boolean
  onClose: () => void
  patientName?: string
  fileNumber?: string
  onSaveTreatment?: (data: {
    tooth: string
    surfaces: string[]
    procedure: string
    doctor: string
    fee: number
    discountPercent: number
    finalFee: number
  }) => void
}

type SurfaceKey = 'B' | 'L' | 'M' | 'D' | 'O'

interface SurfaceMeta {
  key: SurfaceKey
  label: string
  faLabel: string
}

const SURFACES: SurfaceMeta[] = [
  { key: 'B', label: 'BUCCAL', faLabel: 'باکال' },
  { key: 'L', label: 'LINGUAL', faLabel: 'لینگوال' },
  { key: 'M', label: 'MESIAL', faLabel: 'مزیال' },
  { key: 'D', label: 'DISTAL', faLabel: 'دیستال' },
  { key: 'O', label: 'OCCLUSAL', faLabel: 'اوکالوزال' },
]

const PROCEDURES = [
  { id: 'p1', name: 'ترمیم کامپوزیت زیبایی', baseFee: 2400000, category: 'ترمیم' },
  { id: 'p2', name: 'روکش تمام زیرکونیا مولتی‌لیر', baseFee: 6500000, category: 'پروتز' },
  { id: 'p3', name: 'جراحی کاشت فیکسچر ایمپلنت', baseFee: 18000000, category: 'جراحی' },
  { id: 'p4', name: 'عصب‌کشی (اندودنتیک) تخصصی', baseFee: 3800000, category: 'اندو' },
  { id: 'p5', name: 'ترمیم آمالگام ۳ سطحی', baseFee: 1900000, category: 'ترمیم' },
  { id: 'p6', name: 'روکش PFM متال پرسلن', baseFee: 4200000, category: 'پروتز' },
  { id: 'p7', name: 'لمینت سرامیکی E-max', baseFee: 7500000, category: 'زیبایی' },
  { id: 'p8', name: 'جرم‌گیری و بروساژ دو فک', baseFee: 1200000, category: 'پریو' },
]

const FALLBACK_DOCTORS = ['پزشک معالج کلینیک']

function quadrantToothToFdi(
  quadrant: 'UR' | 'UL' | 'LR' | 'LL',
  num: number,
  teethType: 'permanent' | 'deciduous'
): number {
  if (teethType === 'deciduous') {
    const base = { UR: 50, UL: 60, LL: 70, LR: 80 }[quadrant]
    return base + Math.min(5, Math.max(1, num))
  }
  const base = { UR: 10, UL: 20, LL: 30, LR: 40 }[quadrant]
  return base + Math.min(8, Math.max(1, num))
}

function toothDisplayDigit(num: number, teethType: 'permanent' | 'deciduous'): string {
  if (teethType === 'deciduous') {
    return ({ 1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'E' } as Record<number, string>)[num] || String(num)
  }
  return toPersianDigits(num)
}

export function DentifyProPalmerChartModal({
  open,
  onClose,
  patientName = 'بیمار انتخاب‌نشده',
  fileNumber = '—',
  onSaveTreatment,
}: DentifyProPalmerChartModalProps) {
  // Tooth selection: Quadrant and Number
  const [activeQuadrant, setActiveQuadrant] = useState<'UR' | 'UL' | 'LR' | 'LL'>('UR')
  const [selectedToothNum, setSelectedToothNum] = useState<number>(6)
  const [selectedSurfaces, setSelectedSurfaces] = useState<SurfaceKey[]>(['O', 'B'])
  const [isVoiceRecording, setIsVoiceRecording] = useState(false)
  const [teethType, setTeethType] = useState<'permanent' | 'deciduous'>('permanent')

  // Procedure and Financial
  const [selectedProcedure, setSelectedProcedure] = useState<string>(PROCEDURES[0].name)
  const [baseFee, setBaseFee] = useState<number>(PROCEDURES[0].baseFee)
  const [discountPercent, setDiscountPercent] = useState<number>(0)
  const [clinicDoctors, setClinicDoctors] = useState<string[]>(FALLBACK_DOCTORS)
  const [selectedDoctor, setSelectedDoctor] = useState<string>(FALLBACK_DOCTORS[0])
  const [rootCanalsOpen, setRootCanalsOpen] = useState(false)
  const [canalCount, setCanalCount] = useState<number>(3)

  useEffect(() => {
    if (!open) return
    let active = true
    fetchDoctors()
      .then((docs) => {
        if (!active) return
        const names = docs
          .filter((d) => d.is_active !== false)
          .map((d) => {
            const title = formatDoctorTitle(d.name || d.specialty, 'پزشک')
            return d.specialty ? `${title} (${d.specialty})` : title
          })
        if (names.length > 0) {
          setClinicDoctors(names)
          setSelectedDoctor((prev) => (names.includes(prev) ? prev : names[0]))
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [open])

  // Hardware/gesture predictive back & Escape dismiss integration for APK, IPA, and PWA
  useBackDismiss(open, onClose)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        h.cancel()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const activeToothNum = teethType === 'deciduous' ? Math.min(5, selectedToothNum) : selectedToothNum
  const selectedFdi = quadrantToothToFdi(activeQuadrant, activeToothNum, teethType)
  const toothNotation = `${activeQuadrant}${toothDisplayDigit(activeToothNum, teethType)}`
  const finalFee = Math.round(baseFee * (1 - discountPercent / 100))

  const toggleSurface = (key: SurfaceKey) => {
    h.select()
    setSelectedSurfaces((prev) =>
      prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]
    )
  }

  const handleProcedureChange = (name: string) => {
    h.tap()
    const proc = PROCEDURES.find((p) => p.name === name)
    if (proc) {
      setSelectedProcedure(proc.name)
      setBaseFee(proc.baseFee)
    }
  }

  const handleVoiceRecordToggle = () => {
    h.select()
    if (!isVoiceRecording) {
      setIsVoiceRecording(true)
      showToast('info', 'در حال ضبط فرمان صوتی... دندان و سطوح را بیان کنید')
      setTimeout(() => {
        setIsVoiceRecording(false)
        setSelectedToothNum(6)
        setSelectedSurfaces(['O', 'B', 'M'])
        showToast('success', 'فرمان صوتی تشخیص داده شد: دندان UR6 با سطوح اوکالوزال، باکال و مزیال')
      }, 2500)
    } else {
      setIsVoiceRecording(false)
    }
  }

  const handleSave = () => {
    h.success()
    if (onSaveTreatment) {
      onSaveTreatment({
        tooth: toothNotation,
        surfaces: selectedSurfaces,
        procedure: selectedProcedure,
        doctor: selectedDoctor,
        fee: baseFee,
        discountPercent,
        finalFee,
      })
    }
    showToast('success', `درمان دندان ${toothNotation} با موفقیت ثبت شد`)
    onClose()
  }

  const modalContent = (
    <div
      className="app-modal-overlay fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="palmer-chart-title"
      data-testid="dentify-pro-palmer-chart-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          h.cancel()
          onClose()
        }
      }}
    >
      <div
        className="w-full max-w-2xl clinical-bento-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[90dvh] transition-transform animate-slide-up"
        dir="rtl"
      >
        {/* Header matching Photo 5 & 7 */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-l from-emerald-50/70 via-teal-50/40 to-transparent dark:from-emerald-950/30 dark:via-slate-900/80 dark:to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <Layers size={22} />
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2">
                <h2
                  id="palmer-chart-title"
                  className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100"
                >
                  چارت دندانی پالمر (Palmer Dental Chart)
                </h2>
                <span className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-2xs font-bold">
                  {toPersianDigits(fileNumber)}
                </span>
              </div>
              <p className="text-2xs sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                پرونده بالینی: {patientName} • ثبت تعاملی سطوح و درمان‌ها
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              h.cancel()
              onClose()
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors press-scale cursor-pointer touch-manipulation"
            aria-label="بستن پنجره"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4">
          {/* Controls Bar: Teeth Type & Voice Dictation */}
          <div className="flex items-center justify-between gap-2 flex-wrap pb-1">
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  h.select()
                  setTeethType('permanent')
                }}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  teethType === 'permanent'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                دائمی (۱-۸)
              </button>
              <button
                type="button"
                onClick={() => {
                  h.select()
                  setTeethType('deciduous')
                  setSelectedToothNum((prev) => Math.min(5, prev))
                }}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  teethType === 'deciduous'
                    ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                شیری (A-E)
              </button>
            </div>

            <button
              type="button"
              onClick={handleVoiceRecordToggle}
              className={`min-h-[44px] px-3.5 py-2 rounded-2xl text-xs font-black flex items-center gap-1.5 transition-all press-scale cursor-pointer shadow-2xs touch-manipulation ${
                isVoiceRecording
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <Mic size={15} />
              <span>{isVoiceRecording ? 'در حال شنیدن...' : 'ثبت صوتی بالینی'}</span>
            </button>
          </div>

          {/* True 4-Quadrant Anatomical Palmer Cross (+) */}
          <div className="p-2.5 sm:p-3.5 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between gap-2 text-2xs font-bold text-slate-600 dark:text-slate-300 flex-wrap">
              <span>فک بالا (ماگزیلا)</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200">
                <PalmerMark fdi={selectedFdi} size={18} />
                <span>{toothSideLabel(selectedFdi)}</span>
              </span>
              <span>چارت پالمر</span>
            </div>

            {(() => {
              const renderCrossQuadrant = (
                quadrant: 'UR' | 'UL' | 'LR' | 'LL',
                title: string,
                bracketCode: string,
                jaw: 'upper' | 'lower'
              ) => {
                const isLeftSide = quadrant === 'UL' || quadrant === 'LL'
                const nums =
                  teethType === 'deciduous'
                    ? isLeftSide
                      ? [1, 2, 3, 4, 5]
                      : [5, 4, 3, 2, 1]
                    : isLeftSide
                      ? [1, 2, 3, 4, 5, 6, 7, 8]
                      : [8, 7, 6, 5, 4, 3, 2, 1]

                return (
                  <div
                    className={`p-1.5 sm:p-2.5 rounded-2xl border transition-all cursor-pointer min-w-0 ${
                      activeQuadrant === quadrant
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    }`}
                    onClick={() => setActiveQuadrant(quadrant)}
                  >
                    <div className="flex items-center justify-between text-2xs font-bold text-slate-500 dark:text-slate-400 mb-1 px-0.5">
                      {isLeftSide ? (
                        <>
                          <span className="truncate">{title}</span>
                          <span className="shrink-0">{bracketCode}</span>
                        </>
                      ) : (
                        <>
                          <span className="shrink-0">{bracketCode}</span>
                          <span className="truncate">{title}</span>
                        </>
                      )}
                    </div>
                    <div
                      className={
                        teethType === 'deciduous'
                          ? 'grid grid-cols-5 gap-0.5 sm:gap-1 w-full min-w-0'
                          : 'grid grid-cols-4 lg:grid-cols-8 gap-0.5 sm:gap-1 w-full min-w-0'
                      }
                    >
                      {nums.map((n) => {
                        const fdi = quadrantToothToFdi(quadrant, n, teethType)
                        const isSelected = activeQuadrant === quadrant && activeToothNum === n
                        return (
                          <button
                            key={n}
                            type="button"
                            aria-label={`دندان ${toothLabel(fdi)}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              h.tap()
                              setActiveQuadrant(quadrant)
                              setSelectedToothNum(n)
                            }}
                            className={`w-full min-w-0 min-h-[44px] rounded-xl p-0.5 flex flex-col items-center justify-center transition-all press-scale touch-manipulation [&_svg]:w-full [&_svg]:max-w-[26px] sm:[&_svg]:max-w-[30px] [&_svg]:h-auto ${
                              isSelected
                                ? 'bg-emerald-700 text-white shadow-xs ring-2 ring-emerald-400'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            {jaw === 'lower' && (
                              <span className="text-2xs font-extrabold leading-none mb-0.5 select-none">
                                {toothDisplayDigit(n, teethType)}
                              </span>
                            )}
                            <ToothGlyph
                              number={fdi}
                              condition="healthy"
                              surfaces={[]}
                              size={26}
                              selected={isSelected}
                            />
                            {jaw === 'upper' && (
                              <span className="text-2xs font-extrabold leading-none mt-0.5 select-none">
                                {toothDisplayDigit(n, teethType)}
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              }

              return (
                <div dir="ltr" data-testid="palmer-modal-cross-grid" className="space-y-1.5">
                  {/* Upper Jaw: UR (Patient Right on viewer Left) | UL (Patient Left on viewer Right) */}
                  <div className="grid grid-cols-[minmax(0,1fr)_2px_minmax(0,1fr)] gap-1 sm:gap-2 items-stretch">
                    {renderCrossQuadrant('UR', 'بالا راست', 'UR ┘', 'upper')}
                    <div className="w-0.5 bg-slate-300 dark:bg-slate-600 rounded-full" aria-hidden="true" />
                    {renderCrossQuadrant('UL', 'بالا چپ', '└ UL', 'upper')}
                  </div>

                  {/* Horizontal Occlusal Cross Line (+) */}
                  <div className="h-0.5 w-full bg-slate-300 dark:bg-slate-600 rounded-full" aria-hidden="true" />

                  {/* Lower Jaw: LR (Patient Right on viewer Left) | LL (Patient Left on viewer Right) */}
                  <div className="grid grid-cols-[minmax(0,1fr)_2px_minmax(0,1fr)] gap-1 sm:gap-2 items-stretch">
                    {renderCrossQuadrant('LR', 'پایین راست', 'LR ┐', 'lower')}
                    <div className="w-0.5 bg-slate-300 dark:bg-slate-600 rounded-full" aria-hidden="true" />
                    {renderCrossQuadrant('LL', 'پایین چپ', '┌ LL', 'lower')}
                  </div>
                </div>
              )
            })()}

            <div className="text-center text-2xs font-bold text-slate-500 dark:text-slate-400">
              فک پایین (مندیبل)
            </div>
          </div>

          {/* 2D Interactive Tooth Geometric Diagram (Photo 5 & 8 Match) */}
          <div className="p-4 rounded-3xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/60 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    setRootCanalsOpen(!rootCanalsOpen)
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-purple-100 hover:bg-purple-200 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-3xs font-black transition-all press-scale touch-manipulation"
                >
                  کانال‌های ریشه (اندو)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    showToast('info', 'ابزار قلم بالینی فعال گردید')
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-3xs font-black flex items-center gap-1 transition-all press-scale touch-manipulation"
                >
                  <PenTool size={11} />
                  <span>قلم و ترسیم آزاد بالینی</span>
                </button>
              </div>

              <div className="text-right">
                <span className="text-xs font-black text-slate-900 dark:text-slate-100">
                  سطوح هندسی دندان {toothNotation}
                </span>
                <span className="text-3xs text-slate-400 block mt-0.5">
                  کلیک روی هر سطح جهت انتخاب / لغو
                </span>
              </div>
            </div>

            {/* Geometric SVG Box */}
            <div className="flex items-center justify-center py-2">
              <div className="relative w-48 h-48 select-none">
                {/* SVG 5-Segment Diamond Diagram */}
                <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-md">
                  {/* Top Trapezoid: Buccal (B) */}
                  <polygon
                    points="30,30 170,30 140,65 60,65"
                    className={`cursor-pointer transition-colors duration-150 stroke-white dark:stroke-slate-900 stroke-2 ${
                      selectedSurfaces.includes('B')
                        ? 'fill-[#10b981]'
                        : 'fill-slate-200 dark:fill-slate-700 hover:fill-emerald-200'
                    }`}
                    onClick={() => toggleSurface('B')}
                  />
                  <text
                    x="100"
                    y="50"
                    textAnchor="middle"
                    className="text-xs font-black fill-slate-800 dark:fill-slate-100 pointer-events-none"
                  >
                    باکال (B)
                  </text>

                  {/* Bottom Trapezoid: Lingual (L) */}
                  <polygon
                    points="60,135 140,135 170,170 30,170"
                    className={`cursor-pointer transition-colors duration-150 stroke-white dark:stroke-slate-900 stroke-2 ${
                      selectedSurfaces.includes('L')
                        ? 'fill-[#10b981]'
                        : 'fill-slate-200 dark:fill-slate-700 hover:fill-emerald-200'
                    }`}
                    onClick={() => toggleSurface('L')}
                  />
                  <text
                    x="100"
                    y="158"
                    textAnchor="middle"
                    className="text-xs font-black fill-slate-800 dark:fill-slate-100 pointer-events-none"
                  >
                    لینگوال (L)
                  </text>

                  {/* Right Trapezoid: Mesial (M) */}
                  <polygon
                    points="170,30 170,170 140,135 140,65"
                    className={`cursor-pointer transition-colors duration-150 stroke-white dark:stroke-slate-900 stroke-2 ${
                      selectedSurfaces.includes('M')
                        ? 'fill-[#10b981]'
                        : 'fill-slate-200 dark:fill-slate-700 hover:fill-emerald-200'
                    }`}
                    onClick={() => toggleSurface('M')}
                  />
                  <text
                    x="155"
                    y="105"
                    textAnchor="middle"
                    className="text-2xs font-black fill-slate-800 dark:fill-slate-100 pointer-events-none"
                  >
                    M
                  </text>

                  {/* Left Trapezoid: Distal (D) */}
                  <polygon
                    points="30,30 60,65 60,135 30,170"
                    className={`cursor-pointer transition-colors duration-150 stroke-white dark:stroke-slate-900 stroke-2 ${
                      selectedSurfaces.includes('D')
                        ? 'fill-[#10b981]'
                        : 'fill-slate-200 dark:fill-slate-700 hover:fill-emerald-200'
                    }`}
                    onClick={() => toggleSurface('D')}
                  />
                  <text
                    x="45"
                    y="105"
                    textAnchor="middle"
                    className="text-2xs font-black fill-slate-800 dark:fill-slate-100 pointer-events-none"
                  >
                    D
                  </text>

                  {/* Center Square: Occlusal (O) */}
                  <rect
                    x="60"
                    y="65"
                    width="80"
                    height="70"
                    className={`cursor-pointer transition-colors duration-150 stroke-white dark:stroke-slate-900 stroke-2 ${
                      selectedSurfaces.includes('O')
                        ? 'fill-[#10b981]'
                        : 'fill-slate-300 dark:fill-slate-600 hover:fill-emerald-200'
                    }`}
                    onClick={() => toggleSurface('O')}
                  />
                  <text
                    x="100"
                    y="105"
                    textAnchor="middle"
                    className="text-xs font-black fill-slate-800 dark:fill-slate-100 pointer-events-none"
                  >
                    اوکالوزال (O)
                  </text>
                </svg>
              </div>
            </div>

            {/* Active Selected Badges */}
            <div className="flex items-center justify-center gap-1.5 flex-wrap pt-1">
              {selectedSurfaces.length === 0 ? (
                <span className="text-3xs text-slate-400 font-medium">
                  هیچ سطحی انتخاب نشده است
                </span>
              ) : (
                selectedSurfaces.map((s) => (
                  <span
                    key={s}
                    className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-mono text-3xs font-black shadow-2xs"
                  >
                    {s} ({SURFACES.find((meta) => meta.key === s)?.faLabel})
                  </span>
                ))
              )}
            </div>

            {/* Root Canal Details (if toggled) */}
            {rootCanalsOpen && (
              <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-900/60 space-y-2 animate-in fade-in">
                <div className="flex items-center justify-between text-xs font-bold text-purple-900 dark:text-purple-200">
                  <span>تعداد کانال‌های ریشه: {toPersianDigits(canalCount)} کانال</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCanalCount(c)}
                        className={`w-6 h-6 rounded-lg text-3xs font-black ${
                          canalCount === c
                            ? 'bg-purple-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                        }`}
                      >
                        {toPersianDigits(c)}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-3xs text-slate-500">
                  طول کارکرد ریشه‌ها (Working Length) بر اساس اپکس‌لوکیتور و رادیوگرافی ثبت خواهد شد.
                </p>
              </div>
            )}
          </div>

          {/* Procedure Selection & Instant Discounts */}
          <div className="space-y-3">
            <label className="block text-xs font-black text-slate-800 dark:text-slate-200 text-right">
              انتخاب درمان دندانپزشکی
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PROCEDURES.map((proc) => {
                const isSelected = selectedProcedure === proc.name
                return (
                  <button
                    key={proc.id}
                    type="button"
                    onClick={() => handleProcedureChange(proc.name)}
                    className={`p-2.5 rounded-2xl text-right border transition-all press-scale cursor-pointer flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 dark:border-teal-400 shadow-2xs'
                        : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="text-xs font-black text-slate-900 dark:text-slate-100 leading-tight">
                      {proc.name}
                    </span>
                    <span className="text-3xs font-mono font-bold text-teal-700 dark:text-teal-300">
                      {toPersianDigits(formatCurrency(proc.baseFee))} تومان
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Fee & Instant Discount Row */}
          <div className="p-3.5 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                تخفیف آنی کلینیک:
              </span>
              <div className="flex items-center gap-1.5">
                {[0, 5, 10, 15, 20].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      h.select()
                      setDiscountPercent(pct)
                    }}
                    className={`px-2.5 py-1 rounded-xl text-xs font-mono font-black transition-all press-scale cursor-pointer ${
                      discountPercent === pct
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600'
                    }`}
                  >
                    {pct === 0 ? 'اصلی' : `${toPersianDigits(pct)}٪`}
                  </button>
                ))}
              </div>
            </div>

            {/* Attending Doctor */}
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700">
              <WheelSelectField
                label="پزشک معالج"
                value={selectedDoctor}
                onChange={setSelectedDoctor}
                accentColor="#10B981"
                options={clinicDoctors.map((doc) => ({ value: doc, label: doc }))}
              />
            </div>

            {/* Calculated Fee Total */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-700 text-xs font-black">
              <span className="text-slate-600 dark:text-slate-300">مبلغ نهایی قابل پرداخت:</span>
              <div className="flex items-center gap-2">
                {discountPercent > 0 && (
                  <span className="text-3xs line-through text-slate-400">
                    {toPersianDigits(formatCurrency(baseFee))} تومان
                  </span>
                )}
                <span className="text-sm font-mono text-emerald-700 dark:text-emerald-300">
                  {toPersianDigits(formatCurrency(finalFee))} تومان
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer matching Photo 5 */}
        <div className="p-3.5 sm:p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              h.cancel()
              onClose()
            }}
            className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black transition-all press-scale cursor-pointer"
          >
            انصراف
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all press-scale shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <Check size={16} strokeWidth={2.5} />
            <span>مرحله ۱: بررسی و ثبت درمان</span>
          </button>
        </div>
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent
}
