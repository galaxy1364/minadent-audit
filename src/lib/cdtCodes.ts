/**
 * cdtCodes.ts — ADA (American Dental Association) CDT Dental Procedure Terminology
 *
 * Provides international standardized procedure coding (CDT-2024 / ADA / FHIR Dental):
 * Maps Persian clinic procedures to official dental CDT codes for medical interoperability,
 * insurance claims, and international dental records.
 */

export interface CdtProcedure {
  code: string
  category:
    | 'Diagnostic'
    | 'Preventive'
    | 'Restorative'
    | 'Endodontics'
    | 'Periodontics'
    | 'Implant Services'
    | 'Oral & Maxillofacial Surgery'
    | 'Prosthodontics'
    | 'Orthodontics'
  englishTitle: string
  persianTitle: string
  keywords: string[]
  toothSpecific: boolean
}

export const CDT_PROCEDURES: CdtProcedure[] = [
  // ── Diagnostic (D0100 - D0999) ──
  {
    code: 'D0120',
    category: 'Diagnostic',
    englishTitle: 'Periodic oral evaluation - established patient',
    persianTitle: 'معاینه دوره‌ای دهان و دندان',
    keywords: ['معاینه دوره‌ای', 'چکاپ', 'ویزیت مجدد', 'معاینه عمومی', 'periodic evaluation'],
    toothSpecific: false,
  },
  {
    code: 'D0140',
    category: 'Diagnostic',
    englishTitle: 'Limited oral evaluation - problem focused',
    persianTitle: 'معاینه اورژانس و موردی دندانپزشکی',
    keywords: ['معاینه اورژانس', 'درد شدید', 'ویزیت فوری', 'problem focused'],
    toothSpecific: true,
  },
  {
    code: 'D0220',
    category: 'Diagnostic',
    englishTitle: 'Intraoral - periapical first radiographic image',
    persianTitle: 'رادیوگرافی پری‌اپیکال دندان (تک‌گرافی PA)',
    keywords: ['پری‌اپیکال', 'تک دندان', 'رادیوگرافی pa', 'گرافی پری اپیکال', 'periapical'],
    toothSpecific: true,
  },
  {
    code: 'D0330',
    category: 'Diagnostic',
    englishTitle: 'Panoramic radiographic image',
    persianTitle: 'رادیوگرافی پانورامیک کل فک (OPG)',
    keywords: ['پانورامیک', 'opg', 'عکس کامل فک', 'پانورکس', 'panoramic'],
    toothSpecific: false,
  },
  {
    code: 'D0367',
    category: 'Diagnostic',
    englishTitle: 'Cone beam CT capture and interpretation - both jaws',
    persianTitle: 'سی‌تی‌اسکن سه‌بعدی فک و صورت (CBCT)',
    keywords: ['cbct', 'سی تی اسکن', 'اسکن سه بعدی فک', 'گرافی ایمپلنت'],
    toothSpecific: false,
  },

  // ── Preventive (D1000 - D1999) ──
  {
    code: 'D1110',
    category: 'Preventive',
    englishTitle: 'Prophylaxis - adult',
    persianTitle: 'جرم‌گیری و بروساژ دندان‌های دائمی',
    keywords: ['جرم‌گیری', 'جرم گیری', 'بروساژ', 'پروفیلاکسی', 'prophylaxis'],
    toothSpecific: false,
  },
  {
    code: 'D1206',
    category: 'Preventive',
    englishTitle: 'Topical application of fluoride varnish',
    persianTitle: 'فلورایدتراپی موضعی (وارنیش فلوراید)',
    keywords: ['فلوراید', 'فلورایدتراپی', 'وارنیش', 'fluoride'],
    toothSpecific: false,
  },
  {
    code: 'D1351',
    category: 'Preventive',
    englishTitle: 'Pit and fissure sealant - per tooth',
    persianTitle: 'فیشورسیلانت (شیارپوش دندان)',
    keywords: ['فیشورسیلانت', 'فیشور سیلانت', 'شیارپوش', 'sealant'],
    toothSpecific: true,
  },

  // ── Restorative (D2000 - D2999) ──
  {
    code: 'D2140',
    category: 'Restorative',
    englishTitle: 'Amalgam - one surface, primary or permanent',
    persianTitle: 'ترمیم آمالگام یک سطحی',
    keywords: ['آمالگام یک سطحی', 'آمالگام ۱ سطحی', 'ترمیم نقره‌ای ۱ سطح', 'amalgam 1 surface'],
    toothSpecific: true,
  },
  {
    code: 'D2150',
    category: 'Restorative',
    englishTitle: 'Amalgam - two surfaces, primary or permanent',
    persianTitle: 'ترمیم آمالگام دو سطحی',
    keywords: ['آمالگام دو سطحی', 'آمالگام ۲ سطحی', 'ترمیم am ۲', 'amalgam 2 surfaces'],
    toothSpecific: true,
  },
  {
    code: 'D2391',
    category: 'Restorative',
    englishTitle: 'Resin-based composite - one surface, posterior',
    persianTitle: 'ترمیم کامپوزیت خلفی یک سطحی',
    keywords: ['کامپوزیت یک سطحی', 'کامپوزیت ۱ سطحی', 'ترمیم همرنگ ۱ سطح', 'composite 1 surface'],
    toothSpecific: true,
  },
  {
    code: 'D2392',
    category: 'Restorative',
    englishTitle: 'Resin-based composite - two surfaces, posterior',
    persianTitle: 'ترمیم کامپوزیت خلفی دو سطحی',
    keywords: ['کامپوزیت دو سطحی', 'کامپوزیت ۲ سطحی', 'ترمیم همرنگ ۲ سطح', 'composite 2 surfaces'],
    toothSpecific: true,
  },
  {
    code: 'D2740',
    category: 'Restorative',
    englishTitle: 'Crown - porcelain/ceramic substrate',
    persianTitle: 'روکش تمام سرامیک (زیرکونیا / E.max)',
    keywords: ['روکش سرامیکی', 'زیرکونیا', 'ایماکس', 'e.max', 'all ceramic crown', 'zirconia'],
    toothSpecific: true,
  },
  {
    code: 'D2750',
    category: 'Restorative',
    englishTitle: 'Crown - porcelain fused to high noble metal',
    persianTitle: 'روکش پرسلن متصل به فلز (PFM)',
    keywords: ['روکش pfm', 'پی اف ام', 'روکش فلز سرامیک', 'pfm crown'],
    toothSpecific: true,
  },
  {
    code: 'D2950',
    category: 'Restorative',
    englishTitle: 'Core buildup, including any pins when required',
    persianTitle: 'بازسازی تاج دندان (بیلداپ / کور)',
    keywords: ['بیلداپ', 'کور', 'buildup', 'core buildup', 'بازسازی تاج'],
    toothSpecific: true,
  },

  // ── Endodontics (D3000 - D3999) ──
  {
    code: 'D3310',
    category: 'Endodontics',
    englishTitle: 'Endodontic therapy, anterior tooth (excluding final restoration)',
    persianTitle: 'درمان ریشه دندان قدامی (عصب‌کشی قدامی)',
    keywords: ['عصب‌کشی قدامی', 'اندو قدامی', 'درمان ریشه ۱ کانال', 'anterior rct'],
    toothSpecific: true,
  },
  {
    code: 'D3320',
    category: 'Endodontics',
    englishTitle: 'Endodontic therapy, premolar tooth (excluding final restoration)',
    persianTitle: 'درمان ریشه دندان پره‌مولار (عصب‌کشی آسیاب کوچک)',
    keywords: ['عصب‌کشی پره‌مولار', 'اندو پرمولار', 'درمان ریشه ۲ کانال', 'premolar rct'],
    toothSpecific: true,
  },
  {
    code: 'D3330',
    category: 'Endodontics',
    englishTitle: 'Endodontic therapy, molar tooth (excluding final restoration)',
    persianTitle: 'درمان ریشه دندان مولار (عصب‌کشی آسیاب بزرگ)',
    keywords: ['عصب‌کشی مولار', 'اندو مولار', 'درمان ریشه ۳ کانال', 'عصب کشی آسیا', 'molar rct'],
    toothSpecific: true,
  },

  // ── Periodontics (D4000 - D4999) ──
  {
    code: 'D4341',
    category: 'Periodontics',
    englishTitle: 'Periodontal scaling and root planing - four or more teeth per quadrant',
    persianTitle: 'اسکیلینگ و تسطیح ریشه عمیق هر کوادرانت (SRP)',
    keywords: ['srp', 'جرم‌گیری عمیق', 'روت پلنینگ', 'تسطیح ریشه', 'scaling root planing'],
    toothSpecific: false,
  },

  // ── Implant Services (D6000 - D6199) ──
  {
    code: 'D6010',
    category: 'Implant Services',
    englishTitle: 'Surgical placement of implant body: endosteal implant',
    persianTitle: 'جراحی کاشت فیکسچر ایمپلنت (فیکسچر اندوستئال)',
    keywords: ['کاشت ایمپلنت', 'فیکسچر', 'جراحی ایمپلنت', 'implant placement', 'endosteal'],
    toothSpecific: true,
  },
  {
    code: 'D6057',
    category: 'Implant Services',
    englishTitle: 'Custom fabricated abutment - includes placement',
    persianTitle: 'نصب و تنظیم اباتمنت سفارشی ایمپلنت',
    keywords: ['اباتمنت', 'نصب اباتمنت', 'custom abutment'],
    toothSpecific: true,
  },
  {
    code: 'D6058',
    category: 'Implant Services',
    englishTitle: 'Abutment supported porcelain/ceramic crown',
    persianTitle: 'روکش تمام سرامیک متصل به اباتمنت ایمپلنت',
    keywords: ['روکش ایمپلنت سرامیکی', 'پروتز ایمپلنت سرامیک', 'implant crown ceramic'],
    toothSpecific: true,
  },

  // ── Oral & Maxillofacial Surgery (D7000 - D7999) ──
  {
    code: 'D7140',
    category: 'Oral & Maxillofacial Surgery',
    englishTitle: 'Extraction, erupted tooth or exposed root',
    persianTitle: 'کشیدن ساده دندان بیرون‌آمده یا ریشه اکسپوز',
    keywords: ['کشیدن دندان', 'کشیدن ساده', 'اکسترکشن', 'extraction'],
    toothSpecific: true,
  },
  {
    code: 'D7210',
    category: 'Oral & Maxillofacial Surgery',
    englishTitle: 'Surgical removal of erupted tooth requiring removal of bone and/or sectioning of tooth',
    persianTitle: 'جراحی کشیدن دندان با بریدن استخوان یا سکشن دندان',
    keywords: ['جراحی کشیدن دندان', 'کشیدن جراحی', 'سکشن دندان', 'surgical extraction'],
    toothSpecific: true,
  },
  {
    code: 'D7240',
    category: 'Oral & Maxillofacial Surgery',
    englishTitle: 'Removal of impacted tooth - completely bony',
    persianTitle: 'جراحی خارج کردن دندان عقل نهفته در استخوان (کامپلت بونی)',
    keywords: ['عقل نهفته', 'عقل بونی', 'جراحی دندان عقل', 'impacted tooth bony'],
    toothSpecific: true,
  },
  {
    code: 'D7953',
    category: 'Oral & Maxillofacial Surgery',
    englishTitle: 'Bone replacement graft for ridge preservation - per site',
    persianTitle: 'پیوند استخوان جهت حفظ ستیغ استخوانی (Bone Graft)',
    keywords: ['پیوند استخوان', 'بون گرفت', 'حفظ ریج', 'bone graft', 'ridge preservation'],
    toothSpecific: true,
  },
]

/**
 * Searches and maps a free-text dental procedure title to its corresponding ADA CDT standard code.
 */
export function findCdtCode(procedureName: string): CdtProcedure | null {
  if (!procedureName || !procedureName.trim()) return null
  const query = procedureName.toLowerCase().trim()

  // 1. Direct code match (e.g. "D6010")
  const directMatch = CDT_PROCEDURES.find((p) => p.code.toLowerCase() === query)
  if (directMatch) return directMatch

  // 2. Keyword score matching
  let bestMatch: CdtProcedure | null = null
  let maxScore = 0

  for (const proc of CDT_PROCEDURES) {
    let score = 0
    const pTitle = proc.persianTitle.toLowerCase()
    const eTitle = proc.englishTitle.toLowerCase()

    if (query.includes(pTitle) || pTitle.includes(query)) score += 6
    if (query.includes(eTitle) || eTitle.includes(query)) score += 6

    for (const kw of proc.keywords) {
      const kwLower = kw.toLowerCase()
      if (query.includes(kwLower)) {
        score += 5
      } else {
        // Word-level overlap (e.g. "عصب‌کشی دندان مولار" matching "عصب‌کشی مولار")
        const words = kwLower.split(/\s+/).filter(Boolean)
        if (words.length > 1 && words.every((w) => query.includes(w))) {
          score += 4
        }
      }
    }

    if (score > maxScore) {
      maxScore = score
      bestMatch = proc
    }
  }

  return maxScore >= 3 ? bestMatch : null
}

/**
 * Formats a procedure with its ADA CDT standard code.
 */
export function formatCdtLabel(procedureName: string): string {
  const cdt = findCdtCode(procedureName)
  if (!cdt) return procedureName
  return `${cdt.code} — ${procedureName}`
}
