/**
 * forensicOdontology.ts — Interpol DVI Matcher & Forensic Dental Identification Engine
 *
 * Implements international forensic odontology & disaster victim identification standards (Interpol DVI, ABFO):
 * 1. Ante-Mortem (AM Yellow Form) vs Post-Mortem (PM Pink Form) Dental Charting:
 *    - 32 adult teeth (FDI notation 11-48).
 *    - Tooth presence, anatomical surfaces (MODBL), materials (Amalgam, Composite, PFM, Ceramic, Gold).
 *    - Endodontic root canal obturation, posts, implant fixtures, and anatomical anomalies.
 * 2. Automated Rigorous Matching Algorithm:
 *    - Concordant Matches: Corroborative individualizing points.
 *    - Explainable Discrepancies: Plausible temporal progression (e.g. restoration added or tooth extracted after AM record).
 *    - Unexplainable Discrepancies: Biologically impossible conflicts (e.g. tooth recorded extracted in AM, but present in PM)
 *      triggering immediate IRREFUTABLE EXCLUSION.
 * 3. ABFO Forensic Identification Categorization:
 *    - Positive Identification, Probable Identification, Possible Identification, Exclusion, Indeterminate.
 * 4. Persian forensic legal report & coroner certification for Legal Medicine Organization (پزشکی قانونی).
 */

export type ToothPresence =
  | 'PRESENT'
  | 'MISSING_ANTEMORTEM' // Healed extraction socket
  | 'MISSING_POSTMORTEM_LOST' // Fresh postmortem avulsion / socket open
  | 'UNERUPTED_IMPACTED'

export type RestorationMaterial =
  'VIRGIN_SOUND' | 'AMALGAM' | 'COMPOSITE_RESIN' | 'GOLD_CAST' | 'CERAMIC_CROWN' | 'PFM_CROWN' | 'VENEER'

export type AbfoConclusion =
  'POSITIVE_IDENTIFICATION' | 'PROBABLE_IDENTIFICATION' | 'POSSIBLE_IDENTIFICATION' | 'EXCLUSION' | 'INDETERMINATE'

export interface ForensicToothRecord {
  toothFdi: number // 11-48
  presence: ToothPresence
  material: RestorationMaterial
  surfaces: string[] // e.g. ["M", "O", "D"]
  hasEndodonticObturation: boolean
  hasImplantFixture: boolean
  uniqueNotesFa?: string // e.g. "پیچ ایمپلنت اشترومن نئودنت با روکش پیچ‌شونده"
}

export interface AnteMortemDviFile {
  amRecordId: string
  subjectFullName: string
  nationalId?: string
  recordDateIso: string
  teeth: ForensicToothRecord[]
}

export interface PostMortemDviFile {
  pmCaseNumber: string
  remainsIdentifier: string
  examinationDateIso: string
  teeth: ForensicToothRecord[]
}

export interface ToothComparisonDetail {
  toothFdi: number
  amTooth?: ForensicToothRecord
  pmTooth?: ForensicToothRecord
  status: 'CONCORDANT_MATCH' | 'EXPLAINABLE_DISCREPANCY' | 'UNEXPLAINABLE_EXCLUSION' | 'CONSISTENT_SOUND'
  detailFa: string
}

export interface ForensicDviReport {
  abfoConclusion: AbfoConclusion
  conclusionFa: string
  confidenceScorePercent: number
  isExclusion: boolean
  totalTeethCompared: number
  concordantPointsCount: number
  explainableDiscrepanciesCount: number
  unexplainableDiscrepanciesCount: number
  detailedComparisons: ToothComparisonDetail[]
  coronerLegalCertificateFa: string
  forensicSummaryFa: string
}

/**
 * Compares an Ante-Mortem (AM) dental chart against Post-Mortem (PM) forensic remains
 * adhering to Interpol DVI and ABFO guidelines.
 */
export function matchForensicDentalProfiles(
  amProfile: AnteMortemDviFile,
  pmProfile: PostMortemDviFile
): ForensicDviReport {
  const comparisons: ToothComparisonDetail[] = []
  let concordantPoints = 0
  let explainableDiscrepancies = 0
  let unexplainableDiscrepancies = 0

  const amMap = new Map<number, ForensicToothRecord>()
  for (const t of amProfile.teeth) {
    amMap.set(t.toothFdi, t)
  }

  const pmMap = new Map<number, ForensicToothRecord>()
  for (const t of pmProfile.teeth) {
    pmMap.set(t.toothFdi, t)
  }

  // Compare all 32 adult teeth
  for (let fdi = 11; fdi <= 48; fdi++) {
    // Skip invalid FDI teeth (e.g. 19, 29, 39, 49)
    const unit = fdi % 10
    if (unit < 1 || unit > 8) continue

    const am = amMap.get(fdi)
    const pm = pmMap.get(fdi)

    if (!am && !pm) continue

    // Scenario 1: Only in PM, AM not recorded
    if (!am && pm) {
      comparisons.push({
        toothFdi: fdi,
        pmTooth: pm,
        status: 'EXPLAINABLE_DISCREPANCY',
        detailFa: `دندان ${fdi} در جسد موجود است ولی در پرونده پرتوتیپ ثبت نشده بود (ناقص بودن سوابق بالینی).`,
      })
      explainableDiscrepancies++
      continue
    }

    // Scenario 2: In AM, not in PM
    if (am && !pm) {
      comparisons.push({
        toothFdi: fdi,
        amTooth: am,
        status: 'EXPLAINABLE_DISCREPANCY',
        detailFa: `دندان ${fdi} در پرونده بالینی وجود دارد اما بخش مربوطه از فک در بقایای جسد یافت نشده است.`,
      })
      explainableDiscrepancies++
      continue
    }

    if (am && pm) {
      // 1. Check biologically impossible unexplainable discrepancies (EXCLUSION)
      if (am.presence === 'MISSING_ANTEMORTEM' && pm.presence === 'PRESENT') {
        unexplainableDiscrepancies++
        comparisons.push({
          toothFdi: fdi,
          amTooth: am,
          pmTooth: pm,
          status: 'UNEXPLAINABLE_EXCLUSION',
          detailFa: `رد قطعی هویت (Exclusion): دندان شماره ${fdi} در پرونده پزشکی بیمار کشیده شده و غایب بوده است، اما در جسد دندان طبیعی سالم و دست‌نخورده وجود دارد! (امکان رویش مجدد دندان دائمی غیرممکن است).`,
        })
        continue
      }

      if (
        am.hasEndodonticObturation &&
        pm.presence === 'PRESENT' &&
        !pm.hasEndodonticObturation &&
        pm.material === 'VIRGIN_SOUND'
      ) {
        unexplainableDiscrepancies++
        comparisons.push({
          toothFdi: fdi,
          amTooth: am,
          pmTooth: pm,
          status: 'UNEXPLAINABLE_EXCLUSION',
          detailFa: `رد قطعی هویت (Exclusion): دندان ${fdi} در سوابق دارای درمان ریشه عمیق با گوتاپرکا بوده اما در جسد دندان کاملاً دست‌نخورده و فاقد روت کانال است.`,
        })
        continue
      }

      // 2. Check Positive Concordance
      let isConcordant = false

      // Endodontic obturation match
      if (am.hasEndodonticObturation && pm.hasEndodonticObturation) {
        concordantPoints += 2 // High individualizer
        isConcordant = true
      }

      // Implant fixture match
      if (am.hasImplantFixture && pm.hasImplantFixture) {
        concordantPoints += 3 // Very high individualizer
        isConcordant = true
      }

      // Material & surface match
      if (am.material !== 'VIRGIN_SOUND' && am.material === pm.material) {
        const sortedAmSurfaces = [...am.surfaces].sort().join('')
        const sortedPmSurfaces = [...pm.surfaces].sort().join('')
        if (sortedAmSurfaces === sortedPmSurfaces) {
          concordantPoints += 2 // Exact restoration match
          isConcordant = true
        } else {
          // Extension of restoration (e.g. MO became MOD) is explainable
          explainableDiscrepancies++
          comparisons.push({
            toothFdi: fdi,
            amTooth: am,
            pmTooth: pm,
            status: 'EXPLAINABLE_DISCREPANCY',
            detailFa: `گسترش ترمیم دندان ${fdi} از سطح ${sortedAmSurfaces} به ${sortedPmSurfaces} (تغییرات قابل توجیه در گذر زمان).`,
          })
          continue
        }
      }

      // Both missing antemortem
      if (am.presence === 'MISSING_ANTEMORTEM' && pm.presence === 'MISSING_ANTEMORTEM') {
        concordantPoints += 1
        isConcordant = true
      }

      if (isConcordant) {
        comparisons.push({
          toothFdi: fdi,
          amTooth: am,
          pmTooth: pm,
          status: 'CONCORDANT_MATCH',
          detailFa: `تطابق قطعی شناسه دندانی ${fdi}: جنس ترمیم ${pm.material} با سطوح [${pm.surfaces.join(',')}] و انطباق ویژگی‌های آناتومیک.`,
        })
      } else if (am.material === 'VIRGIN_SOUND' && pm.material === 'VIRGIN_SOUND') {
        comparisons.push({
          toothFdi: fdi,
          amTooth: am,
          pmTooth: pm,
          status: 'CONSISTENT_SOUND',
          detailFa: `دندان ${fdi} در هر دو رکورد سالم و دست‌نخورده است.`,
        })
      } else if (am.material === 'VIRGIN_SOUND' && pm.material !== 'VIRGIN_SOUND') {
        // Tooth restored after AM dental record date
        explainableDiscrepancies++
        comparisons.push({
          toothFdi: fdi,
          amTooth: am,
          pmTooth: pm,
          status: 'EXPLAINABLE_DISCREPANCY',
          detailFa: `دندان ${fdi} در پرونده اولیه سالم بوده ولی متعاقباً در جسد دارای ترمیم ${pm.material} است (درمان جدید پس از تاریخ ویزیت).`,
        })
      }
    }
  }

  // 3. Final ABFO Identification Conclusion
  const isExclusion = unexplainableDiscrepancies > 0
  let abfoConclusion: AbfoConclusion = 'INDETERMINATE'
  let conclusionFa = ''
  let confidenceScorePercent = 0

  if (isExclusion) {
    abfoConclusion = 'EXCLUSION'
    conclusionFa = `رد قطعی و ۱۰۰٪ هویت (Absolute Exclusion): وجود ${unexplainableDiscrepancies} مورد تناقض بیولوژیکی غیرقابل توجیه بین سوابق پزشکی و جسد.`
    confidenceScorePercent = 0
  } else if (concordantPoints >= 6) {
    abfoConclusion = 'POSITIVE_IDENTIFICATION'
    conclusionFa = `احراز هویت قطعی (Positive Identification): تطابق بی‌چون‌وچرای شاخص‌های دندانی با ${concordantPoints} امتیاز انطباق اختصاصی و فاقد هرگونه تناقض.`
    confidenceScorePercent = Math.min(99, 85 + concordantPoints * 2)
  } else if (concordantPoints >= 3) {
    abfoConclusion = 'PROBABLE_IDENTIFICATION'
    conclusionFa =
      'احراز هویت با احتمال بالا (Probable Identification): وجود مشخصات دندانی کاملاً همخوان بدون داشتن اندیکاتورهای نادر انحصاری.'
    confidenceScorePercent = 75 + concordantPoints * 2
  } else if (concordantPoints >= 1) {
    abfoConclusion = 'POSSIBLE_IDENTIFICATION'
    conclusionFa =
      'احراز هویت ممکن (Possible Identification): همخوانی اولیه اما نیازمند سوابق رادیوگرافی بیشتر یا تست ژنتیک DNA.'
    confidenceScorePercent = 50
  } else {
    abfoConclusion = 'INDETERMINATE'
    conclusionFa = 'غیرقابل تعیین (Indeterminate): داده‌های کافی برای نتیجه‌گیری دندانپزشکی قانونی وجود ندارد.'
    confidenceScorePercent = 10
  }

  const coronerLegalCertificateFa =
    `گواهی کارشناسی دندانپزشکی قانونی (سازمان پزشکی قانونی کشور): ` +
    `در مقایسه سوابق پیش از مرگ (AM-${amProfile.amRecordId} متعلق به ${amProfile.subjectFullName}) با جسد مجهول‌الهویه (PM-${pmProfile.pmCaseNumber})، ` +
    `نتیجه بررسی طبق پروتکل جهانی اینترپل DVI: ${conclusionFa}`

  const forensicSummaryFa = `خلاصه اودنتولوژی قانونی: ${concordantPoints} امتیاز تطابق مثبت، ${explainableDiscrepancies} اختلاف قابل توجیه زمانی، ${unexplainableDiscrepancies} اختلاف غیرقابل توجیه.`

  return {
    abfoConclusion,
    conclusionFa,
    confidenceScorePercent,
    isExclusion,
    totalTeethCompared: comparisons.length,
    concordantPointsCount: concordantPoints,
    explainableDiscrepanciesCount: explainableDiscrepancies,
    unexplainableDiscrepanciesCount: unexplainableDiscrepancies,
    detailedComparisons: comparisons,
    coronerLegalCertificateFa,
    forensicSummaryFa,
  }
}
