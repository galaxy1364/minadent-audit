export interface WheelOption {
  value: string
  label: string
  sub?: string
}

export const PROSTHETIC_WORK_TYPES: WheelOption[] = [
  { value: 'روکش تمام زیرکونیا', label: 'روکش تمام زیرکونیا (Monolithic)' },
  { value: 'روکش تمام زیرکونیا مولتی‌لیر', label: 'روکش زیرکونیا مولتی‌لیر (Multi-Layer)' },
  { value: 'روکش متال سرامیک (PFM)', label: 'روکش متال سرامیک (PFM)' },
  { value: 'ونیر پرسلن / لمینیت E.max', label: 'روکش و لمینت IPS e.max' },
  { value: 'پست و کور ریخته‌گری', label: 'روکش و پست و کور (Post & Core)' },
  { value: 'بریج چند دندانی', label: 'بریج چند دندانی (Multi-Unit Bridge)' },
  { value: 'روکش و اباتمنت ایمپلنت', label: 'روکش و اباتمنت ایمپلنت (Ti-Base)' },
  { value: 'فلیپر موقت (Flipper)', label: 'فلیپر موقت (Flipper)' },
  { value: 'دست‌دندان کامل دو فک', label: 'دست‌دندان کامل دو فک (Full Denture)' },
  { value: 'دست‌دندان نیم‌فک (تک‌فک)', label: 'دست‌دندان نیم‌فک / تک‌فک (Single Arch)' },
  { value: 'پروتز پارسیل کروم‌کبالت', label: 'پروتز پارسیل کروم‌کبالت (RPD)' },
  { value: 'پروتز انعطاف‌پذیر والپلاست', label: 'پروتز انعطاف‌پذیر والپلاست (Valplast)' },
  { value: 'اوردنچر متکی بر ایمپلنت', label: 'اوردنچر متکی بر ایمپلنت (Overdenture)' },
  { value: 'روکش موقت PMMA', label: 'روکش موقت PMMA / کامپوزیتی' },
  { value: 'اینله و اونله زیرکونیا', label: 'اینله / آنله / اندوکرون سرامیکی' },
  { value: 'نایت‌گارد و اسپلینت اکلوزال', label: 'نایت‌گارد / اسپلینت اکلوزال' },
  { value: 'ریتینر شفاف و فضا نگهدار', label: 'ریتینر شفاف / فضا نگهدار' },
]

export const CROWN_MATERIAL_MODELS: WheelOption[] = [
  { value: 'Zirconia Multi-Layer', label: 'Zirconia Multi-Layer' },
  { value: 'IPS e.max Press', label: 'IPS e.max Press' },
  { value: 'IPS e.max CAD', label: 'IPS e.max CAD' },
  { value: 'PFM Metal-Ceramic', label: 'PFM Metal-Ceramic' },
  { value: 'Zirconia HT (High Translucency)', label: 'Zirconia HT' },
  { value: 'PMMA Temp', label: 'PMMA Temp' },
  { value: 'PEEK Bio-Polymer', label: 'PEEK Bio-Polymer' },
  { value: 'Titanium Grade 5 (Ti-Base)', label: 'Titanium Grade 5' },
  { value: 'Acryl High-Impact (Lucitone)', label: 'Acryl High-Impact' },
  { value: 'Valplast Thermoplastic', label: 'Valplast Thermoplastic' },
  { value: 'Chrome-Cobalt Cast', label: 'Chrome-Cobalt Cast' },
  { value: 'Composite Indirect (Ceramage)', label: 'Composite Indirect' },
]

export const VITA_SHADE_OPTIONS: WheelOption[] = [
  { value: 'A1', label: 'A1' },
  { value: 'A2', label: 'A2' },
  { value: 'A3', label: 'A3' },
  { value: 'A3.5', label: 'A3.5' },
  { value: 'A4', label: 'A4' },
  { value: 'B1', label: 'B1' },
  { value: 'B2', label: 'B2' },
  { value: 'B3', label: 'B3' },
  { value: 'B4', label: 'B4' },
  { value: 'C1', label: 'C1' },
  { value: 'C2', label: 'C2' },
  { value: 'C3', label: 'C3' },
  { value: 'C4', label: 'C4' },
  { value: 'D2', label: 'D2' },
  { value: 'D3', label: 'D3' },
  { value: 'D4', label: 'D4' },
  { value: '1M1', label: '1M1' },
  { value: '1M2', label: '1M2' },
  { value: '2M1', label: '2M1' },
  { value: '2M2', label: '2M2' },
  { value: '3M2', label: '3M2' },
  { value: 'BL1', label: 'BL1' },
  { value: 'BL2', label: 'BL2' },
  { value: 'BL3', label: 'BL3' },
  { value: 'BL4', label: 'BL4' },
]

export const TOOTH_POSITION_OPTIONS: WheelOption[] = [
  { value: 'دندان ۶ بالا راست (UR6)', label: 'دندان ۶ بالا راست (UR6)' },
  { value: 'فک بالا کامل (Maxilla Full)', label: 'فک بالا کامل (Maxilla)' },
  { value: 'فک پایین کامل (Mandible Full)', label: 'فک پایین کامل (Mandible)' },
  { value: 'هر دو فک (Full Mouth)', label: 'هر دو فک (Full Mouth)' },
  { value: 'قدامی بالا (۱۱ تا ۲۳)', label: 'قدامی بالا (۱۱ تا ۲۳)' },
  { value: 'قدامی پایین (۳۳ تا ۴۳)', label: 'قدامی پایین (۳۳ تا ۴۳)' },
  { value: 'دندان ۱ بالا راست (UR1 / 11)', label: 'دندان ۱ بالا راست (۱۱)' },
  { value: 'دندان ۲ بالا راست (UR2 / 12)', label: 'دندان ۲ بالا راست (۱۲)' },
  { value: 'دندان ۳ بالا راست (UR3 / 13)', label: 'دندان ۳ بالا راست (۱۳)' },
  { value: 'دندان ۴ بالا راست (UR4 / 14)', label: 'دندان ۴ بالا راست (۱۴)' },
  { value: 'دندان ۵ بالا راست (UR5 / 15)', label: 'دندان ۵ بالا راست (۱۵)' },
  { value: 'دندان ۷ بالا راست (UR7 / 17)', label: 'دندان ۷ بالا راست (۱۷)' },
  { value: 'دندان ۱ بالا چپ (UL1 / 21)', label: 'دندان ۱ بالا چپ (۲۱)' },
  { value: 'دندان ۶ بالا چپ (UL6 / 26)', label: 'دندان ۶ بالا چپ (۲۶)' },
  { value: 'دندان ۶ پایین چپ (LL6 / 36)', label: 'دندان ۶ پایین چپ (۳۶)' },
  { value: 'دندان ۶ پایین راست (LR6 / 46)', label: 'دندان ۶ پایین راست (۴۶)' },
]
