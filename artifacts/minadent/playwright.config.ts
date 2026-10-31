import { defineConfig, devices } from '@playwright/test'

/**
 * MOD-TEST — منبع واحد پیکربندی برای تست‌های `e2e/`.
 *
 * این فایل عمداً کوچک است: `webServer` خودش `vite preview` را روی یک
 * build واقعی بالا می‌آورد، پس تست‌ها به همان باندلی می‌رسند که در
 * production تحویل کاربر می‌شود، نه سرور dev با HMR.
 */

const port = Number(process.env.E2E_PORT || 4173)
const basePath = process.env.BASE_PATH || '/'

export default defineConfig({
  testDir: './e2e',
  // MOD-TEST-002 | Cap the parallelism, and give each test room to breathe.
  //
  // Playwright's default is `ceil(cpus / 2)` workers. On the 24-core / 16GB
  // machine this was developed on that is 12 concurrent browser contexts, each
  // mounting the whole app — charts, IndexedDB, and in demo mode a full
  // synthetic clinic write before the first assertion. The suite did not
  // report a product bug; it starved itself:
  //
  //   - demo-mode on the iPhone project exceeded the 30s timeout, having taken
  //     10-13s when the same three tests were run alone with one worker;
  //   - the other failure was not a timeout at all but `Target page, context
  //     or browser has been closed` — the browser died under memory pressure.
  //
  // So four workers: enough to keep a full run in single-digit minutes, few
  // enough that the box can actually serve them. The timeout moves to 60s
  // because seeding a demo clinic is real work, not a hung page.
  timeout: 60_000,
  workers: process.env.CI ? 2 : 4,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    // Network fixtures must not escape interception through a service worker.
    // The dedicated PWA suite explicitly enables and verifies the real worker.
    serviceWorkers: 'block',
    baseURL: `http://127.0.0.1:${port}${basePath}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Uses Chromium with an iPhone viewport rather than the real WebKit
    // engine — this sandbox only ships Chromium's system libraries, and the
    // layout/a11y checks here don't depend on engine-specific quirks.
    { name: 'iphone', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    ...(process.env.E2E_ALL_BROWSERS === '1'
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'iphone-webkit', use: { ...devices['iPhone 13'] } },
        ]
      : []),
  ],
  // The previous command was `PORT=${port} BASE_PATH=${basePath} pnpm run
  // build && …`, which is a Unix shell assignment and does not exist on
  // Windows, so `webServer` could never start there. It is now a Node script
  // that sets the variables itself and therefore behaves identically on every
  // platform.
  // MOD-TEST-001 | The 120s budget could not cover the work this server does.
  //
  // `webServer` does not just start a server: `e2e-server.mjs` type-checks the
  // app, type-checks the tests, and then runs a full `vite build` — because the
  // point of the suite is to hit the same bundle production gets. A cold build
  // of this app is ~90s on its own, and it sits behind two `tsc` passes.
  //
  // At 120s the server was declared dead while it was still compiling, so every
  // run ended in "Timed out waiting 120000ms from config.webServer" and not one
  // test executed. A suite that cannot start cannot catch the layout and
  // date-drift bugs that were sitting in the tree.
  //
  // 300s leaves room for a slow cold build on CI. Set `E2E_SKIP_BUILD=1` to
  // reuse an existing `dist/public` and get a server in a couple of seconds.
  webServer: {
    command: 'node scripts/e2e-server.mjs',
    url: `http://127.0.0.1:${port}${basePath}`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
})
