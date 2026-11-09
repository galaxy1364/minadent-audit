import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { APP_VERSION, AUDIT_LOOP_PHASES, AUDIT_RELEASE_ID } from './appVersion'

const appRoot = join(__dirname, '..', '..')

describe('PHASE 4 RELEASE LOOP — MD-PWA-MOBILE-001: استانداردهای PWA، APK/TWA و iOS WebClip/IPA', () => {
  it('مانیفست PWA (manifest.json) دارای id، scope، shortcuts، آیکون‌های maskable و فایل‌های فیزیکی معتبر است', () => {
    const manifestRaw = readFileSync(join(appRoot, 'public', 'manifest.json'), 'utf8')
    const manifest = JSON.parse(manifestRaw)

    expect(manifest.id).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.display).toBe('standalone')
    expect(manifest.dir).toBe('rtl')
    expect(manifest.lang).toBe('fa')
    expect(Array.isArray(manifest.categories)).toBe(true)
    expect(manifest.categories).toContain('medical')
    expect(Array.isArray(manifest.shortcuts)).toBe(true)
    expect(manifest.shortcuts.length).toBeGreaterThanOrEqual(3)

    // بررسی وجود فیزیکی تمام آیکون‌های معرفی‌شده در public/
    for (const icon of manifest.icons) {
      const cleanPath = String(icon.src).replace(/^\//, '')
      expect(existsSync(join(appRoot, 'public', cleanPath))).toBe(true)
    }
  })

  it('فایل index.html دارای متاتگ‌های استاندارد iOS WebClip، Android PWA و viewport-fit=cover است', () => {
    const html = readFileSync(join(appRoot, 'index.html'), 'utf8')
    expect(html).toContain('lang="fa" dir="rtl"')
    expect(html).toContain('viewport-fit=cover')
    expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"')
    expect(html).toContain('name="mobile-web-app-capable" content="yes"')
    expect(html).toContain('rel="apple-touch-icon"')
  })

  it('سرویس‌ورکر آفلاین (sw.js) با نسخه فعلی پکیج همگام بوده و چرخه نصب، کش آفلاین و اعلان‌ها را پوشش می‌دهد', () => {
    const pkg = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8'))
    const sw = readFileSync(join(appRoot, 'public', 'sw.js'), 'utf8')

    expect(sw).toContain(`const CACHE_NAME = 'minadent-v${pkg.version}'`)
    expect(sw).toContain("self.addEventListener('install'")
    expect(sw).toContain("self.addEventListener('activate'")
    expect(sw).toContain("self.addEventListener('fetch'")
    expect(sw).toContain("self.addEventListener('push'")
    expect(sw).toContain("self.addEventListener('notificationclick'")
  })

  it('شناسه رهگیری ممیزی (AUDIT_RELEASE_ID) و ۴ فاز چرخه ممیزی در appVersion.ts و version.json ثبت و قابل پیگیری هستند', () => {
    expect(AUDIT_RELEASE_ID).toMatch(/^MD-AUDIT-(20261105-LOOP4|20261106-\d+)$/)
    expect(AUDIT_LOOP_PHASES).toEqual([
      'MD-FIN-LOOP-01',
      'MD-CLINICAL-LOOP-02',
      'MD-ARCH-LOOP-03',
      'MD-RELEASE-LOOP-04',
    ])

    const versionJson = JSON.parse(readFileSync(join(appRoot, 'public', 'version.json'), 'utf8'))
    expect(versionJson.version).toBe(APP_VERSION)
    expect(versionJson.auditReleaseId).toBe(AUDIT_RELEASE_ID)
  })
})
