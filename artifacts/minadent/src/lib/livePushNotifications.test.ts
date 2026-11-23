import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  NOTIFICATION_LOGO_BADGE,
  NOTIFICATION_LOGO_ICON,
  ensureLivePushSubscription,
  showReminderNotification,
} from './notifications'

const swPath = path.resolve(process.cwd(), 'public/sw.js')
const manifestPath = path.resolve(process.cwd(), 'public/manifest.json')
const appPath = path.resolve(process.cwd(), 'src/App.tsx')

describe('Always-Live Mobile Push Notifications & Brand Logo Lock', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('locks official Minadent logo icon (/icon-192.png) & transparent monochrome Android badge (/badge-96.png)', () => {
    expect(NOTIFICATION_LOGO_ICON).toBe('/icon-192.png')
    expect(NOTIFICATION_LOGO_BADGE).toBe('/badge-96.png')
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/icon-192.png'))).toBe(true)
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/badge-96.png'))).toBe(true)
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/favicon-32.png'))).toBe(true)
  })

  it('precaches brand logo icons and enforces logo icon/badge + pushsubscriptionchange + App Badge in public/sw.js', () => {
    const sw = fs.readFileSync(swPath, 'utf8')
    expect(sw).toContain("'/icon-192.png'")
    expect(sw).toContain("'/badge-96.png'")
    expect(sw).toContain("'/icon-maskable-192.png'")
    expect(sw).toContain("'/favicon-32.png'")
    expect(sw).toContain("icon: data.icon || '/icon-192.png'")
    expect(sw).toContain("badge: data.badge || '/badge-96.png'")
    expect(sw).toContain("self.addEventListener('pushsubscriptionchange'")
    expect(sw).toContain("self.addEventListener('sync'")
    expect(sw).toContain("self.addEventListener('periodicsync'")
    expect(sw).toContain("type: 'PUSH_SUBSCRIPTION_CHANGED'")
    expect(sw).toContain('setAppBadge')
    expect(sw).toContain('clearAppBadge')
    expect(sw).toContain("title: 'مشاهده در مینادنتال'")
  })

  it('wires silent live push keep-alive and badge clearing into App.tsx on mount and visibilitychange', () => {
    const app = fs.readFileSync(appPath, 'utf8')
    expect(app).toContain('ensureLivePushSubscription')
    expect(app).toContain('attachPushSubscriptionChangeListener')
    expect(app).toContain('clearAppNotificationBadge')
    expect(app).toContain("document.addEventListener('visibilitychange'")
  })

  it('keeps manifest.json aligned with Minadent brand icon & standalone launch', () => {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    expect(manifest.display).toBe('standalone')
    expect(manifest.icons.some((i: { src: string }) => i.src === '/icon-192.png')).toBe(true)
    expect(manifest.icons.some((i: { src: string }) => i.src === '/icon-512.png')).toBe(true)
  })

  it('passes official Minadent logo icon & badge to ServiceWorker showNotification', async () => {
    const showNotification = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: { permission: 'granted' },
    })
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: Promise.resolve({ showNotification }) },
    })

    await showReminderNotification('نوبت بیمار', 'ساعت ۱۶:۳۰ — دکتر امیری', 'apt-123', '/#/appointments')

    expect(showNotification).toHaveBeenCalledTimes(1)
    expect(showNotification).toHaveBeenCalledWith(
      'نوبت بیمار',
      expect.objectContaining({
        body: 'ساعت ۱۶:۳۰ — دکتر امیری',
        tag: 'apt-123',
        icon: '/icon-192.png',
        badge: '/badge-96.png',
        dir: 'rtl',
        lang: 'fa',
        data: { url: '/#/appointments' },
      })
    )
  })

  it('never prompts when Notification.permission is not granted in ensureLivePushSubscription', async () => {
    const requestPermission = vi.fn()
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: { permission: 'default', requestPermission },
    })
    const res = await ensureLivePushSubscription()
    expect(res).toEqual({ active: false })
    expect(requestPermission).not.toHaveBeenCalled()
  })

  it('locks flush top SubViewHeader back-bar positioning (zero overlap) and Settings iPhone/Android Push card', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8')
    const settings = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Settings.tsx'), 'utf8')
    const mobilePatients = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MobilePatientsDemo.tsx'), 'utf8')
    expect(css).toMatch(/\.sticky-below-header\s*\{[\s\S]*?top:\s*0;/)
    expect(settings).toContain('sticky={false}')
    expect(settings).toContain('فعال‌سازی اعلان زنده روی این گوشی')
    expect(settings).toContain('ارسال اعلان آزمایشی با لوگو')
    expect(mobilePatients).toContain('sticky={false}')
  })
})
