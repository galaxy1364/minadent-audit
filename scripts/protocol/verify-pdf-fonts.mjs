import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { execFileSync } from 'node:child_process'
import { chromium } from '@playwright/test'

const root = process.cwd()
const outDir = path.join(root, 'test-results')
const pdfPath = path.join(outDir, 'ds-p04-print.pdf')

function resolveChromium() {
  const candidates = []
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

function resolvePdfFontsBin() {
  const localAppData = process.env.LOCALAPPDATA
  if (localAppData) {
    const winGetLink = path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'pdffonts.exe')
    if (fs.existsSync(winGetLink)) return winGetLink
    const pkgsDir = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages')
    if (fs.existsSync(pkgsDir)) {
      for (const pkg of fs.readdirSync(pkgsDir)) {
        if (/poppler/i.test(pkg)) {
          const pkgRoot = path.join(pkgsDir, pkg)
          for (const sub of fs.readdirSync(pkgRoot)) {
            const candidate = path.join(pkgRoot, sub, 'Library', 'bin', 'pdffonts.exe')
            if (fs.existsSync(candidate)) return candidate
          }
        }
      }
    }
  }
  return 'pdffonts'
}

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0]
  const filePath = path.join(root, 'dist', cleanUrl === '/' ? 'index.html' : cleanUrl)
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath)
    const contentType =
      ext === '.woff2'
        ? 'font/woff2'
        : ext === '.css'
          ? 'text/css'
          : ext === '.js'
            ? 'application/javascript'
            : 'text/html; charset=utf-8'
    res.writeHead(200, { 'Content-Type': contentType })
    fs.createReadStream(filePath).pipe(res)
  } else {
    res.writeHead(404)
    res.end('Not found')
  }
})

await new Promise((resolve) => server.listen(4179, '127.0.0.1', resolve))
try {
  const executablePath = resolveChromium()
  const browser = await chromium.launch(executablePath ? { executablePath } : {})
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:4179/', { waitUntil: 'domcontentloaded' })
  await page.setContent(`<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8">
<style>
  @font-face {
    font-family: 'Vazirmatn';
    font-style: normal;
    font-weight: 100 900;
    src: url('http://127.0.0.1:4179/fonts/vazirmatn-arabic-wght-normal.woff2') format('woff2');
  }
  @font-face {
    font-family: 'Vazirmatn';
    font-style: normal;
    font-weight: 100 900;
    src: url('http://127.0.0.1:4179/fonts/vazirmatn-latin-wght-normal.woff2') format('woff2');
  }
  body { font-family: 'Vazirmatn', sans-serif; padding: 24px; font-size: 16px; }
</style>
</head>
<body>
  <h1>رسید مالی کلینیک مینادنتال</h1>
  <p>مبلغ قابل پرداخت: ۱٬۵۰۰٬۰۰۰ تومان (1500000 Toman)</p>
</body>
</html>`)
  await page.evaluate(() => globalThis.document.fonts.ready)
  fs.mkdirSync(outDir, { recursive: true })
  await page.pdf({ path: pdfPath, format: 'A5', printBackground: true })
  await browser.close()

  const pdfFontsBin = resolvePdfFontsBin()
  const output = execFileSync(pdfFontsBin, [pdfPath], { encoding: 'utf8' })
  console.log(output)
  if (!/Vazirmatn/i.test(output) || !/\byes\b/i.test(output)) {
    console.error('[DS-P04 FAIL] Embedded Vazirmatn font not detected in PDF output!')
    process.exit(1)
  }
  console.log('[DS-P04 PASS] Embedded Vazirmatn verified inside generated A5 PDF via pdffonts.')
} finally {
  server.close()
}
