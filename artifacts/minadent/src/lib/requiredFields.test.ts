/**
 * MOD-FIX-028 | فیلد اجباری باید *قبل* از قفل شدن معلوم باشد
 *
 * ممیزی از دید کاربر: از ۳۳ فیلدی که ویزاردها واقعاً روی آن‌ها متوقف
 * می‌شوند، فقط ۵ تا علامت `*` داشتند. بقیه ساکت بودند و کاربر تازه
 * وقتی «بعدی» را می‌زد و پیام قرمز می‌گرفت می‌فهمید چه چیزی جا مانده —
 * در فرم سفارش لابراتوار، «لابراتوار» و «بیمار» هر دو همین‌طور بودند.
 *
 * استاندارد پروژه می‌گوید «هیچ فیلد اجباری که فقط هشدار بدهد». این تست
 * عکسش را قفل می‌کند: هر مرحله‌ای که `validate` آن با «الزامی است»
 * جلوی کاربر را می‌گیرد، باید در همان مرحله دست‌کم یک نشانه‌ی اجباری
 * بودن داشته باشد — یا `*` در برچسب، یا prop به‌نام `required`.
 *
 * این تست منبع را می‌خواند چون چیزی که می‌سنجد قرارداد نگارشِ فرم‌هاست،
 * نه رفتار زمان اجرا؛ همان الگویی که `patientFinanceOverview.test.tsx`
 * برای قفل کردن ساختار به کار می‌برد.
 */
import { describe, it, expect } from 'vitest'
import ts from 'typescript'

const pages = import.meta.glob('../pages/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

interface Step {
  file: string
  line: number
  message: string
  body: string
}

/** Every wizard step whose validator blocks with an «الزامی است» message. */
function blockingSteps(): Step[] {
  const found: Step[] = []
  for (const [file, source] of Object.entries(pages)) {
    const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const visit = (node: ts.Node) => {
      if (ts.isObjectLiteralExpression(node)) {
        const properties = node.properties.filter(ts.isPropertyAssignment)
        const validate = properties.find((p) => p.name.getText(parsed) === 'validate')
        const content = properties.find((p) => p.name.getText(parsed) === 'content')
        if (validate && content && validate.initializer.getText(parsed).includes('الزامی است')) {
          found.push({
            file: file.replace('../pages/', ''),
            line: parsed.getLineAndCharacterOfPosition(validate.getStart(parsed)).line + 1,
            message: /'([^']*الزامی است[^']*)'/.exec(validate.getText(parsed))?.[1] ?? 'required step',
            body: content.initializer.getText(parsed),
          })
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(parsed)
  }
  return found
}

const MARKED = [
  /label="[^"]*\*"/, // <Input label="نام لابراتوار *" />
  /\*<\/label>/, // <label>رویه درمانی *</label>
  /\brequired\b/, // <PatientSelect required />
]

describe('🔴 هر فیلد اجباری، علامت اجباری دارد', () => {
  const steps = blockingSteps()

  it('چنین مرحله‌هایی اصلاً پیدا می‌شوند — وگرنه تست بی‌اثر است', () => {
    // A regex that silently stops matching turns this whole file into a
    // test that always passes.
    expect(steps.length).toBeGreaterThan(20)
  })

  it.each(steps.map((s) => [`${s.file}:${s.line} — ${s.message}`, s] as const))('%s', (_name, step) => {
    const marked = MARKED.some((re) => re.test(step.body))
    expect(marked, `این مرحله جلوی کاربر را می‌گیرد ولی هیچ فیلدی در آن علامت اجباری ندارد`).toBe(true)
  })
})
