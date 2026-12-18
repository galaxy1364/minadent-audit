export const implantStages: { value: string; label: string; color: string; icon: string }[] = [
  { value: 'planned', label: 'طرح', color: 'slate', icon: '📋' },
  { value: 'surgery_done', label: 'جراحی', color: 'primary', icon: '🔪' },
  { value: 'lab', label: 'لابراتوار', color: 'accent', icon: '🧪' },
  { value: 'healing', label: 'هیلینگ', color: 'warning', icon: '⏳' },
  { value: 'impression', label: 'قالب', color: 'accent', icon: '🦷' },
  { value: 'crown_delivery', label: 'تحویل', color: 'secondary', icon: '👑' },
  { value: 'completed', label: 'تکمیل', color: 'success', icon: '✅' },
  { value: 'failed', label: 'ناموفق', color: 'error', icon: '❌' },
]

export const implantBrands = [
  {
    value: 'straumann',
    label: 'استراومن (Straumann)',
    models: ['BLT', 'BLX', 'TLX', 'ITI', 'SLActive', 'SLActive HB'],
  },
  {
    value: 'nobel_biocare',
    label: 'نوبل بیوکر (Nobel Biocare)',
    models: ['Replace', 'NobelActive', 'Branemark', 'NobelReplace Tapered', 'Speedy Groovy'],
  },
  {
    value: 'osstem',
    label: 'اسستم (Osstem)',
    models: ['GS-II', 'GS-III', 'SS-II', 'MS-II', 'TS-II', 'TS-III', 'SA', 'CA'],
  },
  { value: 'dentium', label: 'دنتیوم (Dentium)', models: ['SuperLine', 'SimpleLine', 'Implantium', 'Nuvia', 'Dio'] },
  {
    value: 'mega_gen',
    label: 'مگا جن (MegaGen)',
    models: ['AnyRidge', 'AnyOne', 'XPEED', 'Rescue', 'MegaGen ER', 'MegaGen Bio-Tem'],
  },
  { value: 'neobiotech', label: 'نئوبایوتک (NeoBiotech)', models: ['NB', 'Spline', 'IS-II Active', 'IS-III Active'] },
  {
    value: 'biohorizons',
    label: 'بیوهورایزن (BioHorizons)',
    models: ['Tapered Internal', 'Tapered External', 'Laser-Lok', 'MiniLok'],
  },
  { value: 'zimmer', label: 'زیمر (Zimmer)', models: ['Tapered Screw-Vent', 'SVT', 'AdVent', 'SwissPlus'] },
  { value: 'muller', label: 'مولر (Müller)', models: ['Müller Standard', 'Müller Premium', 'Müller Bio-Tem'] },
  { value: 'bio_teen', label: 'بایو-تین (BioTeen)', models: ['BT-Active', 'BT-Classic', 'BT-Bio-Tem'] },
  { value: 'dio', label: 'دیو (DIO)', models: ['DIO SM', 'DIO UF', 'DIO Navi', 'DIO Implant'] },
  { value: 'hiossen', label: 'هیوسن (Hiossen)', models: ['OneStop', 'SureTek', 'PlusTek', 'Sequence'] },
  { value: 'dentis', label: 'دنتیس (Dentis)', models: ['Dentis OneQ', 'Dentis Q-Implant', 'Dentis S-Line'] },
  { value: 'kavo', label: 'کاوو (KaVo)', models: ['KaVo Imp', 'KaVo AB'] },
  { value: 'thermax', label: 'ترمکس (Thermax)', models: ['Thermax Bio', 'Thermax Standard'] },
  { value: 'sic', label: 'اس‌آی‌سی (SIC Invent)', models: ['SIC max', 'SIC ace', 'SIC vantage'] },
  { value: 'other', label: 'سایر (وارد کردن دستی نام)', models: [] },
]

export const componentTypes: { value: string; label: string }[] = [
  { value: 'fixture', label: 'فیکسچر (Fixture)' },
  { value: 'healing_abutment', label: 'هیلینگ آباتمنت (Healing Abutment)' },
  { value: 'impression_post', label: 'پست قالب‌گیری (Impression Post)' },
  { value: 'abutment', label: 'آباتمنت (Abutment)' },
  { value: 'crown', label: 'روکش (Crown)' },
  { value: 'screw', label: 'پیچ (Screw)' },
  { value: 'other', label: 'سایر' },
]

export const successStatuses: { value: string; label: string; color: string }[] = [
  { value: 'pending', label: 'جاری', color: 'slate' },
  { value: 'in_progress', label: 'هیلینگ', color: 'info' },
  { value: 'success', label: 'موفق', color: 'success' },
  { value: 'failed', label: 'ناموفق', color: 'error' },
]
