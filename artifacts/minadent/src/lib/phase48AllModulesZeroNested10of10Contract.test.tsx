import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'

describe('Phase 48: All Modules Zero-Nested 10/10 Enterprise Master Overhaul Contract', () => {
  const pagesDir = path.resolve(__dirname, '../pages')
  const componentsDir = path.resolve(__dirname, '../components')

  it('verifies Billing.tsx has Royal Purple hero, 4 live capsules, and zero bottom dock gap', () => {
    const billingCode = fs.readFileSync(path.join(pagesDir, 'Billing.tsx'), 'utf-8')

    // Royal Purple Hero Card
    expect(billingCode).toContain('data-testid="floot-billing-hero"')
    expect(billingCode).toContain('from-purple-900 via-indigo-900 to-slate-900')
    expect(billingCode).toContain('مالی و خزانه‌داری')

    // 4 Live Capsules
    expect(billingCode).toContain('وصولی ماه جاری')
    expect(billingCode).toContain('مطالبات باز بیماران')
    expect(billingCode).toContain('چک‌های نزد صندوق')
    expect(billingCode).toContain('کل تراکنش‌ها')

    // Cheque Vault Status Rail (Clean, non-nested)
    expect(billingCode).toContain('صندوق صیادی')
    expect(billingCode).toContain('نزد صندوق (در انتظار)')

    // Doctor Settlement Dossier Card
    expect(billingCode).toContain('کارکرد پزشکان؛ مستقل از وصول مطب')
    expect(billingCode).toContain('مجموع سهم محاسبه‌شدهٔ پزشکان')

    // Zero Dock Void
    expect(billingCode).not.toContain("style={{ paddingBottom: 'calc(6rem")
  })

  it('verifies Implants.tsx has Royal Purple hero, 4 capsules, no duplicate search, and zero dock gap', () => {
    const implantsCode = fs.readFileSync(path.join(pagesDir, 'Implants.tsx'), 'utf-8')

    // Royal Purple Hero Card
    expect(implantsCode).toContain('data-testid="floot-implants-hero"')
    expect(implantsCode).toContain('from-purple-900 via-indigo-900 to-slate-900')
    expect(implantsCode).toContain('ایمپلنتولوژی و جراحی')

    // 4 Live Capsules
    expect(implantsCode).toContain('کل کیس‌های ثبت‌شده')
    expect(implantsCode).toContain('فاز جراحی و فیکسچر')
    expect(implantsCode).toContain('دوره هیلینگ')
    expect(implantsCode).toContain('روکش و پروتز نهایی')

    // Unified Stage Selector
    expect(implantsCode).toContain('data-testid="floot-implants-pills"')

    // Zero Duplicate Search Bar (Search Bar matching Photo 1 was removed)
    expect(implantsCode).not.toContain('Search Bar matching Photo 1')

    // Zero Dock Void
    expect(implantsCode).not.toContain('className="space-y-6 pb-24"')
  })

  it('verifies Laboratory.tsx has Royal Purple hero, 4 capsules, no duplicate filter rail', () => {
    const labCode = fs.readFileSync(path.join(pagesDir, 'Laboratory.tsx'), 'utf-8')

    // Royal Purple Hero Card
    expect(labCode).toContain('data-testid="floot-lab-hero"')
    expect(labCode).toContain('from-purple-900 via-indigo-900 to-slate-900')
    expect(labCode).toContain('لابراتوار و پروتز')

    // 4 Live Capsules
    expect(labCode).toContain('کل سفارش‌های فعال')
    expect(labCode).toContain('در حال ساخت لابراتوار')
    expect(labCode).toContain('آماده تحویل به مطب')
    expect(labCode).toContain('تحویل‌شده به بیمار')

    // Single Unified Stage Selector
    expect(labCode).toContain('data-testid="floot-lab-pills"')

    // No duplicate inner filter chips rail
    expect(labCode).not.toContain('Filter Chips Rail matching Photo 5')
  })

  it('verifies Reminders.tsx and Treatments.tsx have Royal Purple hero, 4 capsules, and zero dock void', () => {
    const remindersCode = fs.readFileSync(path.join(pagesDir, 'Reminders.tsx'), 'utf-8')
    const treatmentsCode = fs.readFileSync(path.join(pagesDir, 'Treatments.tsx'), 'utf-8')

    // Reminders
    expect(remindersCode).toContain('data-testid="floot-reminders-hero"')
    expect(remindersCode).toContain('from-purple-900 via-indigo-900 to-slate-900')
    expect(remindersCode).toContain('مرکز یادآوری و آلارم')
    expect(remindersCode).toContain('کل یادآوری‌های فعال')
    expect(remindersCode).not.toContain("style={{ paddingBottom: 'calc(6rem")

    // Treatments
    expect(treatmentsCode).toContain('data-testid="dentalcare-treatments-hero"')
    expect(treatmentsCode).toContain('from-purple-900 via-indigo-900 to-slate-900')
    expect(treatmentsCode).toContain('درمان و چارت دندانپزشکی')
    expect(treatmentsCode).toContain('کل رویه‌های ثبت‌شده')
    expect(treatmentsCode).not.toContain("style={{ paddingBottom: 'calc(6rem")
  })

  it('verifies ui.tsx Modal avoids mobile bottom abyss and PersonalFinance has zero dock gap', () => {
    const uiCode = fs.readFileSync(path.join(componentsDir, 'ui.tsx'), 'utf-8')
    const financeCode = fs.readFileSync(path.join(pagesDir, 'PersonalFinance.tsx'), 'utf-8')

    // Modal avoids mobile center floating black abyss
    expect(uiCode).toContain('items-end sm:items-center')
    expect(uiCode).toContain('rounded-t-3xl sm:rounded-3xl')

    // Personal Finance
    expect(financeCode).toContain('data-testid="floot-personal-finance-hero"')
    expect(financeCode).toContain('from-purple-900 via-indigo-900 to-slate-900')
    expect(financeCode).not.toContain("style={{ paddingBottom: 'calc(6rem")
  })
})
