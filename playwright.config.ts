import fs from 'node:fs'
import path from 'node:path'
import { chromium, defineConfig } from '@playwright/test'

function resolveChromiumExecutablePath(): string | undefined {
  if (process.env.CI) return undefined
  try {
    const defaultPath = chromium.executablePath()
    if (defaultPath && fs.existsSync(defaultPath)) return undefined
  } catch {
    // Fall back to locally installed Chromium/Chrome/Edge binaries below.
  }

  const candidates: string[] = []
  const localAppData = process.env.LOCALAPPDATA
  if (localAppData) {
    const pwCache = path.join(localAppData, 'ms-playwright')
    if (fs.existsSync(pwCache)) {
      const dirs = fs
        .readdirSync(pwCache)
        .filter((d) => /^chromium-\d+$/i.test(d))
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
      for (const dir of dirs) {
        candidates.push(path.join(pwCache, dir, 'chrome-win64', 'chrome.exe'))
      }
    }
  }

  candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  )

  return candidates.find((p) => fs.existsSync(p))
}

const executablePath = resolveChromiumExecutablePath()

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'fa-IR',
    timezoneId: 'Asia/Tehran',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: 'mobile-iphone',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
})
