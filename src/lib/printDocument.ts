/**
 * MOD-FIX-011 | پوسته‌ی مشترک اسناد چاپی
 *
 * چهار جا در برنامه پنجره‌ی چاپ دستی می‌ساختند — رسید مالی، نسخه،
 * رضایت‌نامه و پرونده‌ی کامل بیمار. هر چهارتا یک نقص مشترک داشتند و
 * مهدی روی گوشی گیرش افتاد:
 *
 *   «پرینت وارد می‌شم، گزینه پرینت یا دانلود یا ارسال نداره،
 *    و گزینه برگشت نداره — باید برنامه را ببندم و دوباره وارد شوم.»
 *
 * The cause is that `window.open('', '_blank')` behaves very differently
 * inside an installed PWA than in a browser tab. There is no address bar,
 * no back gesture, and no tab strip — the generated document *is* the
 * whole screen. A document that renders nothing but content is therefore
 * a dead end, and killing the app is the only way out.
 *
 * The old code also called `win.print()` on a timer. On iOS Safari that
 * frequently does nothing at all, which is why the screen looked like a
 * plain page rather than a print dialog. Printing is now a button the
 * person presses, so a silent failure is impossible: either the dialog
 * opens or the button is visibly still there.
 *
 * Every control lives inside the generated document rather than the app,
 * because the app is not on screen at that moment.
 */

export interface PrintDocumentOptions {
  /** عنوان پنجره و سند. */
  title: string
  /** استایل مخصوص همین سند. پوسته استایل نوار ابزار را خودش می‌افزاید. */
  styles: string
  /** بدنه‌ی HTML سند. */
  bodyHtml: string
  /**
   * متن ساده برای «ارسال برای بیمار». اگر ندهید، دکمه‌ی اشتراک‌گذاری
   * ساخته نمی‌شود — دکمه‌ای که کاری نمی‌کند از نبودنش بدتر است.
   */
  shareText?: string
}

/** نوار ابزار هرگز روی کاغذ نمی‌آید. */
const TOOLBAR_STYLES = `
  .mnd-bar {
    position: sticky; top: 0; z-index: 999;
    display: flex; gap: 8px; align-items: center;
    padding: 10px 12px; margin: -28px -28px 20px;
    background: #ffffff; border-bottom: 1px solid #e2e8f0;
    font-family: 'Vazirmatn', Tahoma, Arial, sans-serif;
  }
  .mnd-bar button {
    font-family: inherit; font-size: 13px; font-weight: bold;
    padding: 9px 16px; border-radius: 10px; cursor: pointer;
    border: 1px solid #cbd5e1; background: #f8fafc; color: #334155;
    min-height: 40px;
  }
  .mnd-bar button.primary { background: #0d9488; border-color: #0d9488; color: #fff; }
  .mnd-bar .mnd-spacer { flex: 1; }
  @media print { .mnd-bar { display: none !important; } body { padding-top: 10px !important; } }
`

function resolveAssetUrl(assetPath: string): string {
  const base = import.meta.env?.BASE_URL || '/'
  const relPath = `${base.endsWith('/') ? base : `${base}/`}${assetPath.replace(/^\/+/, '')}`
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    try {
      return new URL(relPath, window.location.origin).href
    } catch {
      return relPath
    }
  }
  return relPath
}

/**
 * Self-hosted Vazirmatn @font-face embedded in every printed / PDF document (DS-P04).
 * Zero external CDN dependencies.
 */
function buildPrintFontFaces(): string {
  const arabicWoff2 = resolveAssetUrl('fonts/vazirmatn-arabic-wght-normal.woff2')
  const latinWoff2 = resolveAssetUrl('fonts/vazirmatn-latin-wght-normal.woff2')
  return `
  @font-face {
    font-family: 'Vazirmatn';
    font-style: normal;
    font-weight: 100 900;
    font-display: swap;
    src: url('${arabicWoff2}') format('woff2');
    unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F;
  }
  @font-face {
    font-family: 'Vazirmatn';
    font-style: normal;
    font-weight: 100 900;
    font-display: swap;
    src: url('${latinWoff2}') format('woff2');
    unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
  }
  `
}

/**
 * Closing a script-opened window normally works, but not in every PWA
 * shell, so history.back() is tried next and an explanatory line is shown
 * only if both fail. Silently doing nothing is what created the trap in
 * the first place.
 */

/** HTML-escape for values that land inside markup. */
export function escapeHtml(value: string): string {
  if (value === null || value === undefined) return ''
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function resolvePrintToolbarUrl(): string {
  const base = import.meta.env?.BASE_URL || '/'
  const relPath = `${base.endsWith('/') ? base : `${base}/`}print-toolbar.js`
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    try {
      return new URL(relPath, window.location.origin).href
    } catch {
      return relPath
    }
  }
  return relPath
}

/**
 * Builds a complete printable document that a person can always leave.
 */
export function buildPrintDocument(options: PrintDocumentOptions): string {
  const { title, styles, bodyHtml, shareText } = options
  const safeTitle = escapeHtml(title)
  const safeStyles = String(styles || '').replace(/<\/style/gi, '<\\/style')

  // Escape every attribute value, including quotes in patient-provided text.
  const shareButton = shareText
    ? `<button id="mnd-share" data-action="share" data-share-text="${escapeHtml(shareText)}" data-share-title="${safeTitle}">ارسال برای بیمار</button>`
    : ''

  return `<!DOCTYPE html><html dir="rtl" lang="fa"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<style>${buildPrintFontFaces()}${safeStyles}${TOOLBAR_STYLES}</style>
</head><body>
<div class="mnd-bar">
  <button data-action="back">‹ بازگشت</button>
  <button class="primary" data-action="print">چاپ</button>
  ${shareButton}
  <span class="mnd-spacer"></span>
</div>
<p id="mnd-hint" style="display:none;margin:0 0 16px;padding:10px 12px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:12px;color:#92400e;">
  برای بازگشت، این صفحه را ببندید یا از حرکت بازگشت دستگاه استفاده کنید.
</p>
${bodyHtml}
<script src="${resolvePrintToolbarUrl()}" defer></script>
</body></html>`
}

/**
 * Opens an HTML print document safely via Blob URL without deprecated document.write().
 */
export function openPrintHtml(html: string): Window | null {
  if (typeof window === 'undefined') return null
  if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const win = window.open(url, '_blank')
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    if (win && typeof win.focus === 'function') {
      try {
        win.focus()
      } catch {
        // Ignore cross-context focus errors
      }
    }
    return win
  }
  return null
}

/** Convenience helper combining buildPrintDocument + openPrintHtml. */
export function openPrintDocument(options: PrintDocumentOptions): Window | null {
  return openPrintHtml(buildPrintDocument(options))
}
