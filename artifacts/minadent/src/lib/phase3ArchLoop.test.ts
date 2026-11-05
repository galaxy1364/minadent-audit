import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const srcDir = join(__dirname, '..')

describe('PHASE 3 ARCH LOOP — MD-THEME-UNIFY-001: حذف فایل‌های مرده React Native و اتصال موتور تم به تنظیمات', () => {
  it('فایل‌های مرده و بلااستفاده banketTheme.ts و theme/index.ts از کدبیس حذف شده‌اند', () => {
    expect(existsSync(join(srcDir, 'theme', 'banketTheme.ts'))).toBe(false)
    expect(existsSync(join(srcDir, 'theme', 'index.ts'))).toBe(false)
  })

  it('موتور تم بالینی (themeSystem.ts) به تب ظاهر در Settings.tsx متصل شده است', () => {
    const settingsSrc = readFileSync(join(srcDir, 'pages', 'Settings.tsx'), 'utf8')
    expect(settingsSrc).toContain('CLINICAL_THEMES')
    expect(settingsSrc).toContain('applyTheme')
    expect(settingsSrc).toContain('getActiveTheme')
  })
})

describe('PHASE 3 ARCH LOOP — MD-CLINICAL-TOOLS-WIRE-002: اتصال موتورهای ایمنی بالینی و صحت کدملی به صفحات اصلی', () => {
  it('الگوریتم صحت‌سنجی کدملی ایران (validateIranianNationalIdChecksum) در ثبت بیمار (Patients.tsx) متصل شده است', () => {
    const patientsSrc = readFileSync(join(srcDir, 'pages', 'Patients.tsx'), 'utf8')
    expect(patientsSrc).toContain('validateIranianNationalIdChecksum')
  })

  it('موتور بررسی منع مصرف و تداخلات بالینی رویه (evaluateProcedureContraindications) در صفحه درمان‌ها (Treatments.tsx) متصل شده است', () => {
    const treatmentsSrc = readFileSync(join(srcDir, 'pages', 'Treatments.tsx'), 'utf8')
    expect(treatmentsSrc).toContain('evaluateProcedureContraindications')
  })
})
