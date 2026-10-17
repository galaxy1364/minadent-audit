import { defineConfig, devices } from '@playwright/test'
import { AUDIT_ORIGIN } from '../tests/network-guard'

/**
 * Phase A AUDIT ONLY. Intentionally requires an explicit enable switch.
 * Neither this switch nor Playwright routing is OS-level egress isolation.
 * No webServer, globalSetup, shared app fixture, or production origin.
 *
 * NOTE FOR CHATGPT:
 * When placed in config/, testDir points to '../tests' (or '../e2e-phase-a-safe').
 * outputDir points to '../test-results'.
 */
if (process.env.MINADENT_AUDIT_E2E_ENABLE !== 'EXPLICITLY_REVIEWED') {
  throw new Error(
    'PHASE A E2E LOCKED: independent network containment and the audit-only build ' +
      'must be reviewed before setting MINADENT_AUDIT_E2E_ENABLE=EXPLICITLY_REVIEWED.',
  )
}

export default defineConfig({
  testDir: '../tests',
  testMatch: '**/*.spec.ts',
  timeout: 30_000,
  expect: { timeout: 15_000 },
  forbidOnly: true,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: '../test-results',
  use: {
    baseURL: `${AUDIT_ORIGIN}/`,
    serviceWorkers: 'block',
    storageState: { cookies: [], origins: [] },
    trace: 'off',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'isolated-desktop-chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          args: [
            '--disable-background-networking',
            '--disable-default-apps',
            '--disable-extensions',
            '--disable-sync',
            '--no-first-run',
          ],
        },
      },
    },
  ],
})
