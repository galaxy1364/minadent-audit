import { test, expect } from '@playwright/test'
import { signInWithDemoData, waitForAppReady } from './support/harness'

test.describe('Patients Module Live Browser QA (Desktop + Mobile)', () => {
  test('verifies all Patients tabs, progressive disclosure drawers, and 360 dossier with zero errors or overflow', async ({
    page,
  }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await signInWithDemoData(page)

    // 1. Desktop 1440x900
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/#/patients')
    await waitForAppReady(page)

    await expect(page.getByTestId('floot-patients-hero')).toBeVisible()
    await expect(page.getByTestId('floot-patient-tabs')).toBeVisible()
    const firstCard = page.getByTestId('floot-patient-card').first()
    await expect(firstCard).toBeVisible()

    // Check horizontal overflow on desktop
    const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    expect(desktopOverflow).toBe(false)

    // Toggle Quick Action & Timeline drawer on first patient card
    const quickActionBtn = firstCard.getByRole('button', { name: /اقدام سریع/ }).first()
    await quickActionBtn.click()
    await expect(firstCard.getByText(/خلاصه روند درمان/)).toBeVisible()

    // Switch to Quick Intake tab & verify gender + clinical risk toggles
    const tabsRail = page.getByTestId('floot-patient-tabs')
    await tabsRail.getByRole('button', { name: 'پذیرش سریع' }).click()
    const intakePanel = page.getByTestId('floot-quick-intake-panel')
    await expect(intakePanel).toBeVisible()
    await expect(intakePanel.getByRole('button', { name: /حساسیت پنی‌سیلین/ })).toBeVisible()

    // Switch to Medical History & verify live clinic risk radar
    await tabsRail.getByRole('button', { name: 'سوابق پزشکی' }).click()
    const medPanel = page.getByTestId('floot-medical-history-panel')
    await expect(medPanel).toBeVisible()
    await expect(medPanel.getByText(/بیمار دارای هشدار پزشکی فعال/)).toBeVisible()

    // Switch to Consents & verify Patient Selector auto-fill
    await tabsRail.getByRole('button', { name: 'مدارک و رضایت' }).click()
    const consentPanel = page.getByTestId('floot-consents-panel')
    await expect(consentPanel).toBeVisible()
    await expect(consentPanel.getByText(/انتخاب بیمار برای درج خودکار در رضایت‌نامه/)).toBeVisible()

    // Back to directory & open unified filter/sort panel
    await tabsRail.getByRole('button', { name: 'بیماران', exact: true }).click()
    await page.getByTestId('patients-unified-controls-trigger').click()
    await expect(page.getByTestId('patients-unified-controls-panel')).toBeVisible()
    await page.getByRole('button', { name: 'بستن پنل فیلتر بیماران' }).click()

    // Open Patient 360° Dossier via patient name button (works on both desktop and mobile)
    await firstCard.locator('button[title="مشاهده پرونده کامل ۳۶۰ درجه"]').click()
    await waitForAppReady(page)
    await expect(page.getByText('نمای کلی').first()).toBeVisible()
    await expect(page.getByTestId('patient-overview-snapshot')).toBeVisible()
    await expect(page.getByText('بالینی').first()).toBeVisible()
    await expect(page.getByText('مالی').first()).toBeVisible()

    // 2. Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/patients')
    await waitForAppReady(page)
    await expect(page.getByTestId('floot-patient-card').first()).toBeVisible()
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    expect(mobileOverflow).toBe(false)

    expect(pageErrors).toEqual([])
  })
})
