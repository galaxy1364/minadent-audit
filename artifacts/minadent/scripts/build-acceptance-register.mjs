import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const output = path.join(root, 'docs/acceptance')
fs.mkdirSync(output, { recursive: true })
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex')
const source = '64eb63f244e69d92c1f467969ae836e133ce92f9'
const baselineDir = 'audit-output/acceptance-2026-10-31/'
const cases = new Map()
const load = (relative) => {
  const body = fs.readFileSync(path.join(root, relative))
  return { json: JSON.parse(body), artifact: { path: relative, sha256: hash(body) } }
}
const add = (kind, file, title, observation) => {
  const id = `MD-${kind.toUpperCase()}-${hash(file + '\0' + title).slice(0, 16)}`
  const existing = cases.get(id)
  if (existing && (existing.file !== file || existing.title !== title)) throw Error('Case ID collision')
  const entry = existing || { id, kind, file, title, observations: [] }
  entry.observations.push(observation)
  cases.set(id, entry)
}
const unit = load(baselineDir + 'unit-staff-capacity-final.json')
for (const file of unit.json.testResults)
  for (const result of file.assertionResults) {
    const name = file.name.replaceAll('\\', '/').split('/artifacts/minadent/').pop()
    add('unit', name, result.fullName, {
      sourceCommit: source,
      status: result.status,
      environment: 'unit-jsdom',
      artifact: unit.artifact,
    })
  }
for (const [folder, project] of [
  ['desktop', 'desktop'],
  ['iphone', 'iphone'],
  ['firefox', 'firefox'],
  ['webkit', 'iphone-webkit'],
]) {
  for (const kind of ['browser', 'capacity']) {
    const artifact = load(`${baselineDir}ci-64eb-${folder}/audit-output/ci/${project}/${kind}.json`)
    const walk = (suite, parents = []) => {
      const titles = [...parents, suite.title].filter(Boolean)
      for (const spec of suite.specs || [])
        for (const execution of spec.tests || [])
          for (const result of execution.results || [])
            add('e2e', spec.file.replaceAll('\\', '/'), [...titles, spec.title].join(' > '), {
              sourceCommit: source,
              run: '41243386532',
              project,
              phase: kind,
              status: result.status,
              environment: 'local-browser-intercepted-http-on-linux',
              annotations: execution.annotations || [],
              artifact: artifact.artifact,
            })
      for (const child of suite.suites || []) walk(child, titles)
    }
    walk(artifact.json)
  }
}
const register = {
  schemaVersion: 1,
  assessedOn: '2026-11-01',
  sourceCommit: source,
  meaning: 'Observed test executions, not standard certification or server/device validation',
  cases: [...cases.values()].sort((a, b) => a.id.localeCompare(b.id)),
}
fs.writeFileSync(path.join(output, 'baseline-test-register.json'), JSON.stringify(register, null, 2))
const domains = [
  ['PAT', 'پرونده و پذیرش', [2, 1, 1, 1, 1], 'CRUD، تکراری، بایگانی و پیوست با بازخوانی مستقل', 'local_browser'],
  ['APT', 'نوبت و تقویم', [2, 1, 1, 0, 1], 'رقابت رزرو، تداخل پزشک/یونیت، مرز روز تهران', 'live_test_backend'],
  ['TRT', 'درمان و چارت', [2, 1, 1, 1, 1], 'برنامه‌ریزی تا تکمیل/لغو، قیمت، تاریخ قطعی و سابقه', 'local_browser'],
  ['LAB', 'لابراتوار', [2, 1, 1, 0, 1], 'تمام مراحل، بازسازی/برگشت، هزینه و ارسال تکراری', 'local_browser'],
  ['IMP', 'ایمپلنت', [1, 1, 1, 0, 1], 'گردش جراحی تا پروتز، قطعات/لات و سهم بدون دوباره‌شماری', 'local_browser'],
  ['FIN', 'مالی مطب', [2, 2, 1, 0, 1], 'دریافت/استرداد، تطبیق مستقل، ضدثبت تکراری و ممیزی', 'local_browser'],
  ['INST', 'اقساط', [2, 1, 1, 0, 1], 'وصول جزئی/معوق/تسویه زودتر و تطبیق اصل قرارداد', 'local_browser'],
  ['CHQ', 'چک پرداخت', [2, 1, 1, 0, 1], 'وصول/برگشت/ابطال/جایگزینی و یک بار ثبت اثر مالی', 'local_browser'],
  ['GUA', 'ضمانت', [2, 1, 1, 0, 1], 'ضمانت درآمد نیست؛ استرداد واقعی و اقساط/ایمپلنت', 'local_browser'],
  [
    'DOC',
    'کارکرد و تسویه پزشک',
    [2, 1, 1, 0, 1],
    'تمام قراردادها و پزشک مالک؛ پرداخت مدیر، بستن ماه و ضدتسویه تکراری',
    'local_browser',
  ],
  ['INS', 'بیمه', [1, 1, 0, 0, 1], 'مطالبه/رد/اصلاح، سهم بیمار/بیمه و تطبیق مستقل', 'local_browser'],
  ['INV', 'انبار', [1, 1, 0, 0, 1], 'مصرف/برگشت هم‌زمان، موجودی، انقضا و لات', 'local_browser'],
  ['RX', 'نسخه', [1, 1, 0, 0, 1], 'اعتبار داده، چاپ، مجوزها و بازخوانی پرونده', 'local_browser'],
  ['RAD', 'رادیولوژی', [1, 1, 0, 0, 1], 'فایل مجاز، دسترسی لینک، ذخیره/بازیابی و بازبینی انسانی', 'physical_device'],
  [
    'STAFF',
    'پرسنل و نقش‌ها',
    [1, 1, 1, 0, 1],
    'شش حساب مستقل، کلینیک دیگر، کاربر غیرفعال و درخواست مستقیم API',
    'live_test_backend',
  ],
  ['REM', 'یادآوری و پیامک', [1, 1, 0, 0, 1], 'زمان‌بندی، لغو، retry، ضدتکرار و رسید تحویل واقعی', 'external_provider'],
  ['SYNC', 'سینک و آفلاین', [1, 1, 1, 1, 0], 'دو دستگاه واردشده، قطع/وصل، تعارض و بازیابی صف', 'live_test_backend'],
  [
    'BAK',
    'پشتیبان',
    [1, 1, 0, 1, 0],
    'بازیابی مستقل رمز‌شدهٔ ابری و محلی در محیط خالی با روابط/رسانه',
    'independent_restore',
  ],
  ['RPT', 'گزارش‌ها', [1, 1, 1, 0, 1], 'جمع‌ها و خروجی‌ها در برابر دفتر مستقل و دادهٔ پایدار', 'local_browser'],
  ['WAIT', 'سالن انتظار', [1, 1, 1, 0, 0], 'حریم خصوصی، فراخوان، خوانایی، ساختار و ساعت موبایل', 'physical_device'],
  [
    'UX',
    'طراحی و دسترس‌پذیری',
    [1, 0, 1, 0, 1],
    'قواعد قابل‌اعمال WCAG2.2، دو تم، صفحه‌کلید و صفحه‌خوان/دستگاه',
    'physical_device',
  ],
  [
    'SEC',
    'امنیت',
    [1, 1, 1, 1, 0],
    'کنترل‌به‌کنترل ASVS5 L2، دامنهٔ کاربرد، API، نشست، وابستگی و ماسک داده',
    'live_test_backend',
  ],
  [
    'ANDROID',
    'Android بومی',
    [1, 0, 1, 0, 0],
    'به‌روزرسانی با امضای اصلی و حفظ داده روی دستگاه واقعی',
    'physical_android',
  ],
  ['IOS', 'iOS بومی', [0, 0, 0, 0, 0], 'ساخت/امضای معتبر، نصب، مجوزها و داده روی آیفون واقعی', 'physical_ios'],
  [
    'LOCAL50K',
    'ظرفیت محلی',
    [2, 2, 1, 1, 1],
    '۵۰هزار پرونده با سابقه مرتبط، رسانه، مقادیر مستقل و p95/p99',
    'local_browser',
  ],
  [
    'SERVER50K',
    'ظرفیت سرور',
    [0, 0, 0, 0, 0],
    '۵۰هزار پرونده فقط سرور آزمایشی، کاربران هم‌زمان، p95/p99 و خطا',
    'server_staging',
  ],
]
const requirements = domains.map(([key, name, , expected, environment]) => ({
  id: `MD-${key}-ACCEPT-001`,
  module: key,
  name,
  expected,
  environments: [environment],
}))
requirements.push({
  id: 'MD-RELEASE-ACCEPT-001',
  module: 'RELEASE',
  name: 'انتشار و برگشت',
  expected: 'همان کد و محیط تأییدشده، مهاجرت نام‌دار، smoke و rollback بدون از دست رفتن داده',
  environments: ['release_validation'],
})
const policy = {
  schemaVersion: 1,
  assessedOn: '2026-11-01',
  scope: 'Next comprehensive release; current production 3.8.13 remains unchanged',
  status: 'mandatory_acceptance_incomplete',
  standards: [
    {
      name: 'OWASP ASVS',
      version: '5.0.0',
      target: 'Applicable L2 controls individually assessed; not certified',
      url: 'https://asvs.owasp.org/',
    },
    {
      name: 'WCAG',
      version: '2.2 AA',
      target: 'Automated and manual applicable criteria; not certified',
      url: 'https://www.w3.org/TR/WCAG22/',
    },
    {
      name: 'ISO/IEC 25010',
      version: '2023',
      target: 'Quality model reference only; licensed full clauses not assessed',
      url: 'https://www.iso.org/standard/78176.html',
    },
  ],
  required: requirements,
}
fs.writeFileSync(path.join(output, 'release-policy.json'), JSON.stringify(policy, null, 2))
const report = {
  schemaVersion: 1,
  fingerprint: null,
  cases: requirements.map((r) => ({
    id: r.id,
    status: [
      'physical_device',
      'physical_android',
      'physical_ios',
      'external_provider',
      'independent_restore',
      'live_test_backend',
      'server_staging',
    ].includes(r.environments[0])
      ? 'blocked'
      : 'not_run',
    environment: r.environments[0],
    fingerprint: null,
    expected: r.expected,
    observed: 'Comprehensive acceptance not completed; baseline component tests do not satisfy this entire control',
    evidence: [],
  })),
}
fs.writeFileSync(path.join(output, 'next-release-results.json'), JSON.stringify(report, null, 2))
const scores = {
  assessedOn: '2026-11-01',
  version: 'Production 3.8.13 baseline',
  meaning:
    'Conservative reviewer assessment of evidenced readiness, not reliability probability, certification or a count-derived quality grade',
  rubric: {
    dimensions: ['workflow', 'data_and_finance', 'security', 'failure_and_recovery', 'performance_and_ux'],
    perDimension: {
      0: 'No sufficient evidence',
      1: 'Partial evidence or limited environment',
      2: 'Positive and failure paths have relevant evidence; full domain can still be incomplete',
    },
  },
  sourceCommit: source,
  evidence: [
    'baseline-test-register.json',
    '../../audit-output/acceptance-2026-10-31/CLINICAL-UPGRADE-FA.md',
    '../../audit-output/acceptance-2026-10-31/UI-ALL-ROUTES-FA.md',
  ],
  modules: domains.map(([id, name, dimensions, gap]) => ({
    id,
    name,
    dimensions,
    scoreOutOf10: dimensions.reduce((a, b) => a + b, 0),
    remainingAcceptance: gap,
  })),
}
fs.writeFileSync(path.join(output, 'module-readiness.json'), JSON.stringify(scores, null, 2))
const table = scores.modules
  .map((m) => `| ${m.id} | ${m.name} | ${m.scoreOutOf10}/10 | ${m.remainingAcceptance} |`)
  .join('\n')
fs.writeFileSync(
  path.join(output, 'READINESS-FA.md'),
  `# آمادگی مستند پیش از انتشار — ۱ نوامبر ۲۰۲۶\n\nاین نمره‌ها قضاوت محافظه‌کارانهٔ آمادگی بر اساس شواهد نسخهٔ عمومی ۳.۸.۱۳ هستند؛ درصد قابلیت اعتماد یا گواهی استاندارد نیستند. نبود شاهد، اثبات خرابی نیست. هر یک از پنج محور گردش کار، صحت داده/حساب، امنیت، بازیابی خطا و کارایی/تجربهٔ کاربر صفر تا دو امتیاز دارد. امتیاز یک یعنی شواهد جزئی یا محیط محدود. برابری نمره به معنی برابری خطر نیست؛ تسویه، نقش و پشتیبانِ تأییدنشده با نمرهٔ صفحات دیگر جبران نمی‌شوند.\n\n| شناسه بخش | بخش | نمره | پذیرش لازم و کمبود اصلی |\n|---|---|---:|---|\n${table}\n\n۲۷ کنترل جامع در release-policy.json مستقل از شمار آزمون‌های واحد اجباری‌اند. نتیجهٔ آن‌ها در next-release-results.json اجرا‌نشده/مسدود ثبت شده؛ قبول جامع یا انتشار بعدی صادر نمی‌شود. دروازهٔ مخزن، تنظیم مدیریتی Vercel یا قفل تغییرناپذیر نیست. سایت فعلی در این مرحله تغییر نکرده است.\n\nشناسه‌های دقیق هر تست واحد و مرورگر، نتیجهٔ هر موتور/مرحله، نسخه و هش فایل شاهد در baseline-test-register.json هستند. گذر آزمون واحد به معنی تأیید بند استاندارد نیست. استانداردهای مرجع و محدودیت ارزیابی در release-policy.json آمده‌اند.\n`
)
console.log(
  JSON.stringify({
    registeredCases: cases.size,
    unitCases: [...cases.values()].filter((c) => c.kind === 'unit').length,
    e2eCases: [...cases.values()].filter((c) => c.kind === 'e2e').length,
    requiredControls: requirements.length,
    scoredModules: scores.modules.length,
  })
)
