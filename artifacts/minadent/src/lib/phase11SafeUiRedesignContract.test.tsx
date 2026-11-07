/**
 * phase11SafeUiRedesignContract.test.tsx
 *
 * PHASE 11: MD-UIUX-SAFE-EVOLUTION-LOOP-11
 *
 * سوئیت تست سختگیرانه و تخصصی قرارداد بازطراحی امن رابط کاربری (UI/UX Safe Redesign Contract):
 * 1. MD-UIUX-SAFE-TESTID-PRESERVATION-001: حفظ قطعی شناسه‌های تست (data-testid) و عدم شکست رگرسیون در تغییرات ظاهری
 * 2. MD-UIUX-ALLOWED-VS-LOCKED-MATRIX-002: تفکیک شفاف عناصر مجاز به تغییر (استایل، رنگ، چیدمان) از هسته قفل‌شده (دیتا، محاسبات، تست‌ها)
 * 3. MD-UIUX-PHOTO-TO-UI-PIPELINE-003: تایید مراحل ۵ گانه استاندارد تبدیل عکس به کامپوننت بدون دستکاری لاجیک
 * 4. MD-UIUX-BUILD-VERSION-3816-004: ارتقا و انطباق ۱۰۰٪ شماره نسخه ۳.۸.۱۶ در کلیه لایه‌های بیلد
 */

import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Roadmap from '../pages/Roadmap'
import { APP_VERSION, AUDIT_EXTENDED_LOOP_PHASES } from './appVersion'
import packageJson from '../../package.json'
import versionJson from '../../public/version.json'
import fs from 'node:fs'
import path from 'node:path'

// Mock haptics & chimes
vi.mock('./haptics', () => ({
  h: {
    tap: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('./chimes', () => ({
  chimes: {
    playSuccess: vi.fn(),
    playChime: vi.fn(),
  },
}))

// Mock dexie db
vi.mock('./db', () => ({
  db: {
    patients: { count: vi.fn().mockResolvedValue(120) },
    treatments: { count: vi.fn().mockResolvedValue(350) },
    sync_queue: { count: vi.fn().mockResolvedValue(0) },
  },
}))

describe('PHASE 11 — MD-UIUX-SAFE-EVOLUTION-LOOP-11: قرارداد بازطراحی امن رابط کاربری و حفاظت ۱۰۰٪ از لاجیک و دیتا', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('MD-UIUX-SAFE-TESTID-PRESERVATION-001: رندر تب نقشه راه تغییرات ظاهری و حفظ شناسه‌های تست قرارداد', async () => {
    render(
      <MemoryRouter>
        <Roadmap />
      </MemoryRouter>
    )

    // بررسی وجود دکمه تب نقشه راه تغییرات ظاهری با data-testid اختصاصی
    const uiuxTabBtn = screen.getByTestId('tab-uiux-evolution')
    expect(uiuxTabBtn).toBeTruthy()
    expect(uiuxTabBtn.textContent).toContain('نقشه راه دگرگونی امن UI/UX و ظاهر')

    // سوییچ به تب نقشه راه تغییرات ظاهری
    fireEvent.click(uiuxTabBtn)

    // بررسی حضور کانتینر اصلی و بنر تضمین امنیت صفر خرابی
    await waitFor(() => {
      expect(screen.getByTestId('uiux-evolution-container')).toBeTruthy()
      expect(screen.getByTestId('uiux-safety-guarantee-banner')).toBeTruthy()
      expect(screen.getByTestId('uiux-matrix-allowed-column')).toBeTruthy()
      expect(screen.getByTestId('uiux-matrix-locked-column')).toBeTruthy()
      expect(screen.getByTestId('uiux-steps-protocol')).toBeTruthy()
    })

    // بررسی متن بنر تضمین سلامت دیتا
    const banner = screen.getByTestId('uiux-safety-guarantee-banner')
    expect(banner.textContent).toContain('مرکز دگرگونی امن رابط کاربری و بازطراحی بر اساس عکس الگو')
    expect(banner.textContent).toContain('ضمانت ۱۰۰٪ صفر خرابی دیتا')
    expect(banner.textContent).toContain('حفظ ۱۰۰٪ تمام data-testidها')
    expect(banner.textContent).toContain('عدم دستکاری جداول Dexie & Supabase')
  })

  it('MD-UIUX-ALLOWED-VS-LOCKED-MATRIX-002: راستی‌آزمایی دقیق ماتریس عناصر مجاز در برابر هسته قفل‌شده', async () => {
    render(
      <MemoryRouter>
        <Roadmap />
      </MemoryRouter>
    )

    fireEvent.click(screen.getByTestId('tab-uiux-evolution'))

    await waitFor(() => {
      expect(screen.getByTestId('uiux-matrix-allowed-column')).toBeTruthy()
    })

    const allowedCol = screen.getByTestId('uiux-matrix-allowed-column')
    const lockedCol = screen.getByTestId('uiux-matrix-locked-column')

    // ستون سبز: عناصر آزاد برای اعمال طرح کاربر
    expect(allowedCol.textContent).toContain('عناصر کاملاً آزاد و قابل تغییر طبق عکس کاربر')
    expect(allowedCol.textContent).toContain('پالت‌های رنگی، گرادیانت‌ها و شیشه‌مورفیسم')
    expect(allowedCol.textContent).toContain('چیدمان، گریدها و ساختار کارت‌ها (Bento Grid)')
    expect(allowedCol.textContent).toContain('تایپوگرافی و زیبایی فونت‌ها')
    expect(allowedCol.textContent).toContain('دکمه‌ها، آیکون‌ها، تب‌ها و فرم‌ها')

    // ستون قرمز: هسته قفل‌شده و محافظت‌شده جهت ایمنی کلینیک
    expect(lockedCol.textContent).toContain('هسته قفل‌شده و محافظت‌شده جهت ایمنی کلینیک')
    expect(lockedCol.textContent).toContain('شناسه‌های تست (data-testid)')
    expect(lockedCol.textContent).toContain('اسکیما و جداول دیتابیس (Dexie / Supabase)')
    expect(lockedCol.textContent).toContain('فرمول‌های مالی و استقلال دو دفتر')
    expect(lockedCol.textContent).toContain('کنترل‌های ایمنی بالینی و دسترسی')
  })

  it('MD-UIUX-PHOTO-TO-UI-PIPELINE-003: تایید ۵ مرحله استاندارد تبدیل عکس کاربر به رابط کاربری بدون شکست رگرسیون', async () => {
    render(
      <MemoryRouter>
        <Roadmap />
      </MemoryRouter>
    )

    fireEvent.click(screen.getByTestId('tab-uiux-evolution'))

    await waitFor(() => {
      expect(screen.getByTestId('uiux-steps-protocol')).toBeTruthy()
    })

    const protocol = screen.getByTestId('uiux-steps-protocol')
    expect(protocol.textContent).toContain('پروتکل اجرایی ۵ مرحله‌ای تبدیل عکس به رابط کاربری (5-Step Photo-to-UI Pipeline)')
    expect(protocol.textContent).toContain('دریافت تصویر از کاربر')
    expect(protocol.textContent).toContain('تحلیل توکن‌های طراحی')
    expect(protocol.textContent).toContain('اعمال جراحی استایل‌ها')
    expect(protocol.textContent).toContain('تست خودکار رگرسیون')
    expect(protocol.textContent).toContain('بیلد و استقرار ورسل')
  })

  it('MD-UIUX-BUILD-VERSION-3816-004: ارتقا و یکپارچگی نسخه ۳.۸.۱۶+ در تمام لایه‌ها و ثبت فاز ۱۱ در چرخه‌های ممیزی', () => {
    // بررسی شماره نسخه در appVersion (حداقل ۳.۸.۱۶)
    expect(APP_VERSION).toMatch(/^3\.8\.(1[6-9]|[2-9]\d)$/)
    expect(packageJson.version).toMatch(/^3\.8\.(1[6-9]|[2-9]\d)$/)
    expect(versionJson.version).toMatch(/^3\.8\.(1[6-9]|[2-9]\d)$/)

    // بررسی ثبت فاز ۱۱ در آرایه چرخه‌های ممیزی
    expect(AUDIT_EXTENDED_LOOP_PHASES).toContain('MD-UIUX-SAFE-EVOLUTION-LOOP-11')

    // بررسی وجود شماره نسخه در service worker (sw.js)
    const swPath = path.resolve(__dirname, '../../public/sw.js')
    if (fs.existsSync(swPath)) {
      const swContent = fs.readFileSync(swPath, 'utf8')
      expect(swContent).toMatch(/3\.8\.(1[6-9]|[2-9]\d)/)
    }

    // بررسی وجود شماره نسخه در android/app/build.gradle
    const gradlePath = path.resolve(__dirname, '../../../../android/app/build.gradle')
    if (fs.existsSync(gradlePath)) {
      const gradleContent = fs.readFileSync(gradlePath, 'utf8')
      expect(gradleContent).toMatch(/versionName\s+["']3\.8\.(1[6-9]|[2-9]\d)["']/)
      expect(gradleContent).toMatch(/versionCode\s+30080(1[6-9]|[2-9]\d)/)
    }
  })
})
